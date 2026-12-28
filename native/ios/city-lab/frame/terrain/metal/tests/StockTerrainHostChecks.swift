import Foundation
@main enum StockTerrainHostChecks {
    static func main()throws {
        let a=CommandLine.arguments
        try StockTerrainFixture.require(a.count==4,"terrain fixtures / texture package / source oracle")
        let pack=try StockTerrainFixture.loadPack(URL(fileURLWithPath:a[1])),path=URL(fileURLWithPath:a[2]),textures=try StockTerrainFixture.loadTextures(pack,path)
        let f=try JSONDecoder().decode(StockTerrainFixture.self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
        try f.validate(pack,textures)
        let upload=try textures.verifiedFields(for:pack)
        try StockTerrainFixture.require(upload.map(\.descriptor)==textures.fields.map(\.descriptor) && upload.map(\.bytes)==textures.fields.map(\.bytes) && upload.reduce(0,{$0+$1.bytes.count})==CityStockTerrainTextures.payloadBytes,"authenticated exact source upload fields")
        // Neither the returned field array nor its Data values can mutate
        // the sealed receipt through ordinary Swift value semantics.
        var copy=upload;let rough=try textures.field("rough");var changed=rough.bytes;changed[0]^=1
        copy[2] = .init(descriptor:rough.descriptor,bytes:changed);copy.reverse()
        let admittedAgain=try textures.verifiedFields(for:pack)
        try StockTerrainFixture.require(copy.map(\.descriptor) != upload.map(\.descriptor) && admittedAgain.map(\.bytes)==upload.map(\.bytes) && admittedAgain[2].bytes != changed,"immutable texture receipt across returned copies")
        let u=try CityStockTerrainUniforms(f.frames[0].uniform)
        let full=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[189,170,188,171],nearX:0,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)
        let wrap=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[170,171,188,189],nearX:2160,nearZ:2287,clip:StockTerrainFixture.projection,uniform:u)
        let subset=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[170,188],nearX:-0.01,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)
        try StockTerrainFixture.require(full.entries.count==16 && full.indexCount==28824 && full.drawConstantBytes==1280 && full.patchIDs==wrap.patchIDs && subset.entries.count==8,"stable source draw IDs/shared index counts")
        for (x,y) in zip(full.entries,wrap.entries){try StockTerrainFixture.require(x.constants.count==5 && y.constants[4].x-x.constants[4].x==2160 && y.constants[4].y-x.constants[4].y==2160,"nearest periodic render image")}
        func refuse(_ label:String,_ body:()throws->Void)throws {do{try body()}catch{return};throw StockTerrainFixture.Failure("unexpected admission: "+label)}
        try refuse("duplicate owner"){_=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[189,189],nearX:0,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)}
        try refuse("unqualified owner"){_=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[999],nearX:0,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)}
        try refuse("near pose outside window"){_=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[170,188],nearX:0,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)}
        for (i,j,value) in [(12,3,Float(0.1)),(13,3,1),(11,0,0.4),(0,0,Float.nan)] {
            var bad=f.frames[0].uniform;bad[i][j]=value
            try refuse("unsupported mode or malformed state"){_=try CityStockTerrainUniforms(bad)}
        }
        let bad=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString);try FileManager.default.createDirectory(at:bad,withIntermediateDirectories:false);defer{try? FileManager.default.removeItem(at:bad)}
        let roughURL=bad.appendingPathComponent("rough.bin")
        for t in textures.fields {try t.bytes.write(to:bad.appendingPathComponent(t.descriptor.id+".bin"))}
        func refuseTexture(_ label:String,_ expected:CityStockTerrainError,_ body:()throws->Void)throws {
            do{try body()}catch let e as CityStockTerrainError where e==expected{return}
            throw StockTerrainFixture.Failure("unexpected texture admission: "+label)
        }
        // Alter an actual source payload in a real directory, not synthetic
        // descriptor-only data. Both formerly forgeable paths fail closed.
        try changed.write(to:roughURL)
        try refuseTexture("modified procedural texture bytes despite equal size",.texture){_=try StockTerrainFixture.loadTextures(pack,bad)}
        try Data([0]).write(to:roughURL)
        try refuseTexture("short procedural texture bytes",.texture){_=try StockTerrainFixture.loadTextures(pack,bad)}
        try changed.write(to:roughURL)
        func packChangingDescriptors(_ edit:(inout [[String:Any]])->Void)throws->CityTerrainPack {
            let url=URL(fileURLWithPath:a[1]).appendingPathComponent("TerrainManifest.json")
            guard var manifest=try JSONSerialization.jsonObject(with:Data(contentsOf:url)) as? [String:Any],
                  var material=manifest["material"] as? [String:Any],var descriptors=material["textures"] as? [[String:Any]] else{throw StockTerrainFixture.Failure("source manifest fixture")}
            edit(&descriptors);material["textures"]=descriptors;manifest["material"]=material
            let encoded=try JSONSerialization.data(withJSONObject:manifest)
            #if canImport(CryptoKit)
            return try CityTerrainPack.decode(manifest:encoded,vertices:pack.vertices,indices:pack.indices,vertexShader:pack.sourceVertexShader,fragmentShader:pack.sourceFragmentShader)
            #else
            return try CityTerrainPack.decodeForHost(manifest:encoded,vertices:pack.vertices,indices:pack.indices,vertexShader:pack.sourceVertexShader,fragmentShader:pack.sourceFragmentShader,digest:StockTerrainFixture.digest)
            #endif
        }
        let forgedSHA=try StockTerrainFixture.digest(changed)
        let forged=try packChangingDescriptors{$0[3]["sha256"]=forgedSHA}
        try StockTerrainFixture.require(forged.manifest.material.textures[3].sha256==forgedSHA && forgedSHA != rough.descriptor.sha256,"self-consistent forged source digest actually decoded")
        try refuseTexture("forged SHA matching changed bytes",.source){_=try StockTerrainFixture.loadTextures(forged,bad)}
        try refuseTexture("genuine source receipt against forged pack",.source){_=try textures.verifiedFields(for:forged)}
        // Full descriptor identity, not merely the canonical SHA list.
        let differentRole=try packChangingDescriptors{$0[3]["role"]="different meaning but same bytes"}
        try refuseTexture("different full descriptor against genuine receipt",.texture){_=try textures.verifiedFields(for:differentRole)}
        do {
            _=try packChangingDescriptors{$0.swapAt(2,3)}
            throw StockTerrainFixture.Failure("reordered source descriptors admitted")
        }catch CityTerrainError.invalidMaterial {} // original pack order gate
        try rough.bytes.write(to:roughURL)
        let reloaded=try StockTerrainFixture.loadTextures(pack,bad),reloadedFields=try reloaded.verifiedFields(for:pack)
        try StockTerrainFixture.require(reloadedFields.map(\.bytes)==upload.map(\.bytes),"exact genuine source recovers after rejection")
        #if !canImport(CryptoKit)
        // Linux's test-only digest hook counts real SHA calls. Receipt
        // reuse performs zero additional content hashes (5.43 MB each).
        var digestCalls=0
        let counted=try CityStockTerrainTextures.loadForHost(pack,folder:bad){data in digestCalls+=1;return try StockTerrainFixture.digest(data)}
        try StockTerrainFixture.require(digestCalls==5,"one full digest per source field on load")
        for _ in 0..<1_000 {_=try counted.verifiedFields(for:pack)}
        try StockTerrainFixture.require(digestCalls==5,"no content hashing at receipt reuse")
        print("CITY_STOCK_TERRAIN_DIGEST_PASS loadHashes=5 reuseAdmissions=1000 additionalHashes=0")
        #endif
        print("CITY_STOCK_TERRAIN_HOST_PASS patchIDs=\(full.patchIDs) indices=\(full.indexCount) sharedTextureBytes=\(CityStockTerrainTextures.payloadBytes) negative=13; source SHA seal, immutable exact pre-upload fields; no GPU or full fragment pixel parity claim")
    }
}
