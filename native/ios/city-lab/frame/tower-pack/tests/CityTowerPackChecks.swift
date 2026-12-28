import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ t:String){description=t}}
private func require(_ yes:Bool,_ what:String)throws{if !yes{throw Fail(what)}}
private func refuse(_ label:String,_ expected:CityTowerPackError,_ body:()throws->Void)throws{
    do{try body()}catch let e as CityTowerPackError{try require(e==expected,"\(label): got \(e)");return};throw Fail("unexpected admission: "+label)
}
private func hash(_ bytes:Data)throws->String{
    #if canImport(CryptoKit)
    return SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()
    #else
    let file=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try bytes.write(to:file);defer{try? FileManager.default.removeItem(at:file)}
    let proc=Process(),out=Pipe();proc.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum");proc.arguments=[file.path];proc.standardOutput=out
    try proc.run();let received=out.fileHandleForReading.readDataToEndOfFile();proc.waitUntilExit()
    guard proc.terminationStatus==0,let digest=String(data:received,encoding:.utf8)?.split(separator:" ").first else{throw Fail("actual SHA-256 tool")}
    return String(digest)
    #endif
}
private func edit(_ bytes:Data,_ change:(inout [String:Any])->Void)throws->Data{
    var o=try JSONSerialization.jsonObject(with:bytes) as! [String:Any];change(&o)
    return try JSONSerialization.data(withJSONObject:o,options:[.sortedKeys])
}
private func editTower(_ bytes:Data,_ change:(inout [String:Any])->Void)throws->Data{
    try edit(bytes){var rows=$0["towers"] as! [[String:Any]];change(&rows[0]);$0["towers"]=rows}
}
private struct Oracle:Decodable {
    struct Row:Decodable {let serial:Int,positionWords:[UInt32],tintBytes:[UInt8],uvWords:[UInt32],indices,sourceIndices,sourceOrdinals:[Int],bodyBounds,restBounds:CityTowerManifest.Bounds}
    struct Translation:Decodable {let serial:Int,x,z:Double,translation:[Float]}
    let pin,tree:String,rows:[Row],transforms:[Translation]
}
@main private struct CityTowerPackChecks {
    @MainActor static func main(){do{try checks()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func checks()throws{
        let args=CommandLine.arguments;try require(args.count==4,"world fixture, tower pack directory, source oracle")
        let worldBytes=try Data(contentsOf:URL(fileURLWithPath:args[1])),archive=try CityTileArchive(data:worldBytes)
        let dir=URL(fileURLWithPath:args[2],isDirectory:true)
        func bytes(_ file:String)throws->Data{try Data(contentsOf:dir.appendingPathComponent(file))}
        let m=try bytes("TowerManifest.json"),v=try bytes("TowerVertices.bin"),i=try bytes("TowerIndices.bin"),vs=try bytes("TowerFacadeVertex.glsl"),fs=try bytes("TowerFacadeFragment.glsl")
        let source=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[3])))
        func load(_ manifest:Data=m,_ vertices:Data=v,_ indices:Data=i,_ fragment:Data=fs,_ physical:CityTileArchive=archive)throws->CityTowerPack{
            try CityTowerPack.decodeForHost(manifest:manifest,vertices:vertices,indices:indices,vertexShader:vs,fragmentShader:fragment,archive:physical,digest:hash)
        }
        func structure(_ manifest:Data=m,_ vertices:Data=v,_ indices:Data=i)throws->CityTowerPack{
            try CityTowerPack.validateStructureForHost(manifest:manifest,vertices:vertices,indices:indices,vertexShader:vs,fragmentShader:fs,archive:archive,digest:hash)
        }
        let pack=try load()
        try require(source.pin==CityTileGrid.sourceRevision&&source.tree==CityTileGrid.sourceTree&&source.rows.map(\.serial)==[428,477],"exact actual source pin/IDs")
        try require(pack.meshPayloadBytes==25476 && pack.sourceVertexShader==vs && pack.sourceFragmentShader==fs,"exact shared resident geometry/source material bytes")
        try pack.withPayload{v,i in try require(v.count==19008 && i.count==6468,"direct actual immutable geometry buffer windows")}
        var vertexCount=0,indexCount=0,bodyOnly=0,words=0
        for row in source.rows {
            let t=try pack.tower(row.serial),c=archive.staticCollider(row.serial)
            try require(c==t.collider && t.sourceVertexOrdinals==row.sourceOrdinals && t.restBounds==row.restBounds && t.bodyBounds==row.bodyBounds,"independent authentic collider/body/source ordinal mapping")
            try require(t.restBounds.max[1]>t.bodyBounds.max[1]+10 && t.storefrontIndexCount==78,"real roof and storefront silhouette not a body-only proxy")
            try require(t.deferredEffects.glows.count==3 && t.deferredEffects.groundBrushes.count==1,"unaltered authored deferred visual effects")
            for k in 0..<t.vertexCount {
                let a=try pack.vertex(serial:t.serial,index:k)
                try require(a.positionWords==Array(row.positionWords[3*k..<3*k+3]),"real source Float32 position bits")
                try require([a.tint.x,a.tint.y,a.tint.z,a.tint.w]==Array(row.tintBytes[4*k..<4*k+4]),"real source tint and integer facade kind")
                try require(a.uvWords==Array(row.uvWords[2*k..<2*k+2]),"original full-tile gl_VertexID lane")
                words+=9;vertexCount+=1
            }
            for k in 0..<t.indexCount {
                let id=Int(try pack.index(serial:t.serial,ordinal:k))
                try require(id==row.indices[k] && t.sourceVertexOrdinals[id]==row.sourceIndices[k],"original triangle ordinal/winding")
                indexCount+=1
            }
            bodyOnly+=t.bodyIndexCount
        }
        try require(vertexCount==792 && indexCount==3234 && words==7128 && bodyOnly==72,"exact original tower geometry completeness")
        print("CITY_TOWER_BODY_ONLY_RED original literal body-only \(bodyOnly/3) triangles, actual authored \(indexCount/3) triangles; loses roof/trim/storefront source silhouette")
        // Real original near-tile model transform, not nearest collider.
        let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin(),all=try cache.admit(CityTileGrid.scopeIDs,lease:lease)!
        let physical=[archive.staticCollider(428)!,archive.staticCollider(477)!]
        var transformCount=0,centroidCounterexamples=0
        for r in source.transforms {
            let placements=try pack.placements(window:all,playerX:r.x,playerZ:r.z)
            try require(placements.map{$0.id.staticSerial}==[428,477] && placements.map{$0.tower.collider}==physical,"two stable actual physical IDs unchanged by periodic image")
            let p=placements.first{$0.id.staticSerial==r.serial}!
            try require(p.id.sourceRevision==source.pin && p.id.cityVersion==4 && p.translationXZ==SIMD2(r.translation[0],r.translation[1]),"original owner tile periodic translation, including near ties")
            let c=p.tower.collider
            func roundSource(_ q:Double)->Double{let f=floor(q);return q-f<0.5 ? f:f+1}
            let wrong=SIMD2(Float(2160*roundSource((r.x-c.x)/2160)),Float(2160*roundSource((r.z-c.z)/2160)))
            if wrong != p.translationXZ{centroidCounterexamples+=1}
            transformCount+=1
        }
        try require(transformCount==24 && centroidCounterexamples==16,"actual periodic owner seam distinguishes collider-centered transform")
        let left=try cache.admit([170],lease:lease)!,right=try cache.admit([188],lease:lease)!,empty=try cache.admit([171,189],lease:lease)!
        try require(!cache.accepts(all) && !cache.accepts(left) && !cache.accepts(right) && cache.accepts(empty),"stage retains existing lease authority")
        try require(try pack.placements(window:left,playerX:0,playerZ:127).map{$0.id.staticSerial} == [428] && pack.placements(window:right,playerX:0,playerZ:127).map{$0.id.staticSerial} == [477] && pack.placements(window:empty,playerX:0,playerZ:127).isEmpty,"only actual owned IDs, never broad-phase or nonresident tower")
        try require(cache.retire(lease),"retire physical cache lease")
        // Authenticity rejection on same-length corruption before structure.
        var corruptV=v;corruptV[0]^=1
        var corruptI=i;corruptI[0]^=1
        var corruptShader=fs;corruptShader[40]^=1
        try refuse("changed vertex bytes",.invalidPayload){_=try load(m,corruptV)}
        try refuse("changed index bytes",.invalidPayload){_=try load(m,v,corruptI)}
        try refuse("changed stock shader source",.invalidPayload){_=try load(m,v,i,corruptShader)}
        try refuse("partial geometry",.invalidPayload){_=try load(m,v,Data(i.prefix(bodyOnly*2)))}
        let selfHash=try hash(corruptV),forgedManifest=try edit(m){$0["vertexSHA256"]=selfHash}
        try refuse("self-rehashed changed payload",.invalidPayload){_=try load(forgedManifest,corruptV)}
        let sourceSwap=try edit(m){$0["sourceRevision"]=String(repeating:"a",count:40)}
        try refuse("wrong source even if structural seam",.invalidSource){_=try structure(sourceSwap)}
        // Structural checks independently exercised in a test-only seam.
        // No production path bypasses exact SHA admission.
        func word(_ data:Data,_ offset:Int,_ value:UInt32)->Data{
            var copy=data,w=value.littleEndian;withUnsafeBytes(of:&w){copy.replaceSubrange(offset..<offset+4,with:$0)};return copy
        }
        let nan=word(v,0,0x7fc00000)
        try refuse("nonfinite original position",.invalidGeometry){_=try structure(m,nan)}
        var tint=v;tint[15]=255
        try refuse("unsupported facade kind",.invalidGeometry){_=try structure(m,tint)}
        let badUV=word(v,16,0x3f000000)
        try refuse("incorrect source corner UV",.invalidGeometry){_=try structure(m,badUV)}
        var badIndex=i;badIndex[0]=255;badIndex[1]=255
        try refuse("out of range original index",.invalidGeometry){_=try structure(m,v,badIndex)}
        var swapped=i;swapped.swapAt(0,2);swapped.swapAt(1,3)
        try refuse("changed original triangle ordering",.invalidGeometry){_=try structure(m,v,swapped)}
        let first=try pack.vertex(serial:428,index:0),paddedBody=word(v,0,(first.position.x-0.21).bitPattern)
        try refuse("literal original body changed to wall SAT padding",.invalidGeometry){_=try structure(m,paddedBody)}
        let small=try editTower(m){$0["restBounds"]=$0["bodyBounds"]}
        try refuse("generic body bounds passed as authored facade",.invalidGeometry){_=try structure(small)}
        let ownerChanged=try editTower(m){$0["owner"]=171}
        try refuse("wrong physical owner",.invalidCollision(428)){_=try structure(ownerChanged)}
        let wrongOrdinal=try editTower(m){row in var ids=row["sourceVertexOrdinals"] as! [Int];ids[0]=ids[1];row["sourceVertexOrdinals"]=ids}
        try refuse("duplicate source ordinal",.invalidGeometry){_=try structure(wrongOrdinal)}
        let wrongDigest=try editTower(m){$0["sourceIndexSHA256"]=String(repeating:"a",count:64)}
        try refuse("wrong original index witness",.invalidGeometry){_=try structure(wrongDigest)}
        let missing=try edit(m){var towers=$0["towers"] as! [[String:Any]];towers.removeLast();$0["towers"]=towers}
        try refuse("missing original tower",.invalidGeometry){_=try structure(missing)}
        let forgedPhysical=try edit(worldBytes){obj in
            var rows=obj["staticRecords"] as! [[String:Any]];let slot=rows.firstIndex{($0["serial"] as? Int)==428}!
            let h=(rows[slot]["h"] as! Double)+1,y=rows[slot]["y"] as! Double
            rows[slot]["h"]=h;rows[slot]["top"]=y+h;obj["staticRecords"]=rows
        }
        let otherArchive=try CityTileArchive(data:forgedPhysical) // valid structural alternate world; never this exact pack
        try refuse("other actual physical collider metadata",.invalidCollision(428)){_=try load(m,v,i,fs,otherArchive)}
        try require(archive.staticCollider(428)==physical[0]&&archive.staticCollider(477)==physical[1],"negative controls cannot mutate physical metadata")
        print("CITY_TOWER_PACK_HOST_PASS vertices=\(vertexCount) exactPositionTintUVLanes=\(words) indices=\(indexCount) geometryBytes=\(pack.meshPayloadBytes) transforms=\(transformCount) wrongCentroidCounterexamples=\(centroidCounterexamples) rejected=18 physicalSerials=428,477 stockShaderSourceOnly=true noMetalClaim")
    }
}
