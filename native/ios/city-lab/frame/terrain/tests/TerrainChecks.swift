import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
private struct Failure:Error {let message:String}
private func check(_ value:Bool,_ message:String)throws {if !value{throw Failure(message:message)}}
private func refuse(_ label:String,_ expected:CityTerrainError,_ body:()throws->Void)throws {
    do {try body()}catch let e as CityTerrainError{try check(e==expected,"\(label): got \(e)");return};throw Failure(message:"unexpected admission: "+label)
}
private func hash(_ data:Data)throws->String {
    #if canImport(CryptoKit)
    return SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()
    #else
    let file=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try data.write(to:file);defer{try? FileManager.default.removeItem(at:file)}
    let p=Process(),out=Pipe();p.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum");p.arguments=[file.path];p.standardOutput=out
    try p.run();let result=out.fileHandleForReading.readDataToEndOfFile();p.waitUntilExit()
    guard p.terminationStatus==0,let text=String(data:result,encoding:.utf8)?.split(separator:" ").first else{throw Failure(message:"host SHA256 failed")};return String(text)
    #endif
}
private struct Oracle:Decodable {
    struct Patch:Decodable {let id:Int,originalLocalXZ,heightWords:[UInt32],indices:[UInt16]}
    let pin,tree:String,patches:[Patch],textures:[CityTerrainManifest.Material.Texture],vertexShaderSHA256,fragmentShaderSHA256:String
}
private func mutate(_ data:Data,_ f:(inout [String:Any])->Void)throws->Data {
    var o=try JSONSerialization.jsonObject(with:data) as! [String:Any];f(&o);return try JSONSerialization.data(withJSONObject:o,options:[.sortedKeys])
}
private func setWord(_ bytes:inout Data,_ offset:Int,_ value:UInt32) {
    var v=value.littleEndian;withUnsafeBytes(of:&v){bytes.replaceSubrange(offset..<offset+4,with:$0)}
}
@main struct TerrainChecks {
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        guard a.count==4 else{throw Failure(message:"expected fixtures, world, original-source oracle")}
        let dir=URL(fileURLWithPath:a[1]);func read(_ f:String)throws->Data{try Data(contentsOf:dir.appendingPathComponent(f))}
        let m=try read("TerrainManifest.json"),v=try read("TerrainVertices.bin"),i=try read("TerrainIndices.bin"),vs=try read("TerrainVertex.glsl"),fs=try read("TerrainFragment.glsl")
        let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
        func decode(_ manifest:Data,_ vertices:Data=v,_ indices:Data=i,_ fragment:Data=fs)throws->CityTerrainPack {
            try CityTerrainPack.decodeForHost(manifest:manifest,vertices:vertices,indices:indices,vertexShader:vs,fragmentShader:fragment,digest:hash)
        }
        let pack=try decode(m)
        try check(pack.manifest.sourceRevision==o.pin && pack.manifest.sourceTree==o.tree && pack.manifest.patches.count==16,"source identity")
        try check(pack.manifest.material.textures==o.textures && pack.manifest.material.vertexShaderSHA256==o.vertexShaderSHA256 && pack.manifest.material.fragmentShaderSHA256==o.fragmentShaderSHA256,"actual stock material and texture receipt")
        var vertexCount=0,indexCount=0
        for actual in o.patches {
            let p=try pack.patch(actual.id),idx=try pack.indexWords(for:p)
            try check(idx==actual.indices && Set(idx).count==p.vertexCount,"actual Three triangle-list order")
            try check(actual.originalLocalXZ.count==p.vertexCount*2 && actual.heightWords.count==p.vertexCount,"source mesh count")
            for k in 0..<p.vertexCount {
                let q=try pack.vertex(patch:p,index:k)
                try check(q.x.bitPattern==actual.originalLocalXZ[2*k] && q.z.bitPattern==actual.originalLocalXZ[2*k+1] && q.y.bitPattern==actual.heightWords[k],"original renderer vertex/displacement")
            }
            vertexCount+=p.vertexCount;indexCount+=idx.count
            let a=try p.nearestImage(x:0,z:127),b=try p.nearestImage(x:2160,z:2287),c=try p.nearestImage(x:-2160,z:-2033)
            try check(a.0+2160==b.0 && a.1+2160==b.1 && a.0-2160==c.0 && a.1-2160==c.1,"nearest image retains stable patch ID")
        }
        try check(vertexCount==5308 && indexCount==28824 && pack.residentMeshPayloadBytes==68508,"packed immutable payload sizes")
        let world=try CityTileArchive.load(from:URL(fileURLWithPath:a[2])),cache=try CityTileCache(archive:world,capacity:4),lease=cache.begin()
        let window=try cache.admit([170,171,188,189],lease:lease)!
        try pack.verifySharedHeights(window:window)
        for owner in CityTileGrid.scopeIDs {try check(pack.patches(owner:owner).count==4,"four original subpatches for each owner")}
        let subset=try cache.admit([170,188],lease:lease)!
        try pack.verifySharedHeights(window:subset);try check(!cache.accepts(window),"terrain receipt cannot reactivate stale window")
        // Negative controls with reauthenticated bytes: structural and
        // cross-world witnesses, not only trivial bad-hash rejection.
        var seam=v
        let p=pack.manifest.patches[0]
        var edge:Int?,inner:Int?
        for k in 0..<p.vertexCount {
            let q=try pack.vertex(patch:p,index:k)
            if q.x==30 && q.z==0{edge=k}
            if q.x==0 && q.z==0{inner=k}
        }
        guard let edge,let inner else{throw Failure(message:"missing source sample")}
        setWord(&seam,p.offsetBytes+edge*12+4,Float(0.1).bitPattern)
        let seamHash=try hash(seam),sm=try mutate(m){$0["vertexSHA256"]=seamHash}
        try refuse("reauthenticated cross-patch seam",.invalidSeam){_=try decode(sm,seam)}
        var interior=v;let old=try pack.vertex(patch:p,index:inner).y
        setWord(&interior,p.offsetBytes+inner*12+4,(old+0.001).bitPattern)
        let interiorHash=try hash(interior),im=try mutate(m){$0["vertexSHA256"]=interiorHash}
        let structurallyValid=try decode(im,interior)
        try refuse("reauthenticated interior disagrees with source lattice",.invalidSeam){try structurallyValid.verifySharedHeights(window:subset)}
        var inverted=i;let first=Array(inverted[0..<2]),second=Array(inverted[2..<4]);inverted.replaceSubrange(0..<2,with:second);inverted.replaceSubrange(2..<4,with:first)
        let invertedHash=try hash(inverted),tm=try mutate(m){$0["indexSHA256"]=invertedHash}
        try refuse("reauthenticated inverted source triangle",.invalidTopology){_=try decode(tm,v,inverted)}
        var duplicate=i;duplicate.replaceSubrange(6..<12,with:i[0..<6])
        let duplicateHash=try hash(duplicate),dm=try mutate(m){$0["indexSHA256"]=duplicateHash}
        try refuse("reauthenticated duplicate triangle with same area",.invalidTopology){_=try decode(dm,v,duplicate)}
        var badShader=fs;badShader.append(0x20)
        try refuse("changed stock authored fragment",.invalidMaterial){_=try decode(m,v,i,badShader)}
        let badOwner=try mutate(m){o in var rows=o["patches"] as! [[String:Any]];rows[0]["owner"]=171;o["patches"]=rows}
        try refuse("visual patch owner mismatch",.invalidPatch){_=try decode(badOwner)}
        print("CITY_TERRAIN_HOST_PASS source=\(o.pin) patches=16 vertices=\(vertexCount) drawnIndexWords=\(indexCount) payload=68508 seam=exact sharedLattice=exact material=source-reference negative=6")
    }
}
