import Foundation

@main struct HeliosPoolPackChecks {
    enum Failure:Error {case test(String)}
    struct Oracle:Decodable {
        let pin,tree,primarySHA256,packSHA256,placementSHA256:String
        let positionWords:[UInt32],tintWords:[UInt8],uvWords:[UInt32],indices:[UInt16],sourceIndices:[UInt32],sourceOrdinals:[UInt32]
        let geometryBounds:NativeAssetBounds
        let quadModes:[String:Int]
        let glows:[NativeHeliosPoolPlacement.Glow],brushes:[[Double]]
        struct Post:Decodable {let serial:Int;let x,y,z,w,h,d,top:Double;let kind:String}
        struct Floor:Decodable {let x,z,altitude:Double;let admitted:Bool;let y,gx,gz:Double?}
        struct Transform:Decodable {let player:[Double];let translation:[Float]}
        let posts:[Post],floor:[Floor],transforms:[Transform]
    }
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws {if try !yes(){throw Failure.test(message)}}
    static func reject(_ message:String,_ action:()throws->Void)throws {
        do {try action()} catch {return};throw Failure.test("Accepted invalid "+message)
    }
    static func digest(_ read:NativeAssetCatalog.ChunkReader)throws->String {
        let proc=Process(),input=Pipe(),output=Pipe()
        if FileManager.default.fileExists(atPath:"/usr/bin/sha256sum"){
            proc.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum")
        }else{proc.executableURL=URL(fileURLWithPath:"/usr/bin/shasum");proc.arguments=["-a","256"]}
        proc.standardInput=input;proc.standardOutput=output
        try proc.run()
        do{try read{try input.fileHandleForWriting.write(contentsOf:$0)};try input.fileHandleForWriting.close()}
        catch{try? input.fileHandleForWriting.close();if proc.isRunning{proc.terminate()};proc.waitUntilExit();throw error}
        let raw=output.fileHandleForReading.readDataToEndOfFile();proc.waitUntilExit()
        guard proc.terminationStatus==0,let value=String(data:raw,encoding:.utf8)?.split(separator:" ").first else{throw Failure.test("host SHA-256")}
        return String(value)
    }
    static func hash(_ data:Data)throws->String {try digest{consume in try consume(data)}}
    static func word(_ data:inout Data,_ at:Int,_ v:UInt32) {for j in 0..<4{data[data.startIndex+at+j]=UInt8(truncatingIfNeeded:v>>(8*j))}}
    static func short(_ data:inout Data,_ at:Int,_ v:UInt16) {for j in 0..<2{data[data.startIndex+at+j]=UInt8(truncatingIfNeeded:v>>(8*j))}}
    static func main()throws {
        let a=CommandLine.arguments;try require(a.count==5,"oracle manifest placement package root")
        let decoder=JSONDecoder(),oracle=try decoder.decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[1])))
        let manifest=try Data(contentsOf:URL(fileURLWithPath:a[2])),placementData=try Data(contentsOf:URL(fileURLWithPath:a[3])),root=URL(fileURLWithPath:a[4],isDirectory:true)
        let catalog=try NativeAssetCatalog.decode(manifest)
        let verified=try NativeAssetCatalog.verifyForHost(manifest,packageRoot:root,hash:digest)
        let placement=try NativeHeliosPoolPlacement.verifyForHost(placementData,hash:hash)
        let selected=try verified.nativeLOD(NativeHeliosPoolPack.assetID,lodID:"authored",meshContracts:[.nativeMesh],materialContracts:[NativeHeliosPoolPack.shaderContract])
        guard let artifact=catalog.artifacts.first,let path=selected.verifiedPayloads[artifact.id]else{throw Failure.test("qualified asset selection")}
        try require(oracle.pin==NativeHeliosPoolPlacement.sourceRevision && oracle.tree==NativeHeliosPoolPlacement.sourceTree && oracle.primarySHA256==NativeHeliosPoolPlacement.primarySourceSHA && oracle.packSHA256==artifact.sha256 && (try hash(placementData))==oracle.placementSHA256,"exact original source, packed and placement receipt digests")
        try require(placement.sourceGeometry.sourceVertexOrdinals==oracle.sourceOrdinals && (try hash(heliosLittleEndianWords(oracle.sourceIndices)))==placement.sourceGeometry.indexSHA256,"actual complete original source ordinals and draw index proof")
        let pack=try NativeHeliosPoolPack.loadForHost(selected,artifact:artifact,placement:placement,hash:hash),raw=try Data(contentsOf:path)
        try require(pack.restBounds==oracle.geometryBounds && pack.placement.canonicalRoot==SIMD3<Float>(-52,0,76) && !selected.requiresRuntimeDeformationEnvelope,"original canonical bounds and root; no imported transform")
        try pack.withPayload{v,i in
            try require(v.count==6624 && i.count==1728,"exact bounded static payload")
            try require(Data(v)==raw.subdata(in:NativeHeliosPoolPack.vertexRange)&&Data(i)==raw.subdata(in:NativeHeliosPoolPack.indexRange),"borrow original packed bytes")
        }
        try require(oracle.positionWords.count==828 && oracle.tintWords.count==1104 && oracle.uvWords.count==552 && oracle.indices.count==864,"complete independent original source oracle")
        for i in 0..<NativeHeliosPoolPack.vertexCount {
            let p=try pack.positionWords(i),c=try pack.tintWords(i),uv=try pack.cornerWords(i)
            try require([p.x,p.y,p.z]==Array(oracle.positionWords[3*i..<3*i+3]),"position bit parity \(i)")
            try require([c.x,c.y,c.z,c.w]==Array(oracle.tintWords[4*i..<4*i+4]),"raw City tint byte parity \(i)")
            try require([uv.x,uv.y]==Array(oracle.uvWords[2*i..<2*i+2]),"original gl_VertexID corner parity \(i)")
            // unorm byte GPU storage round-trips the integer material mode;
            // it is not alpha and must not be used by a transparent shader.
            try require(UInt8((Float(c.w)/255*255).rounded())==oracle.tintWords[4*i+3],"material kind roundtrip \(i)")
        }
        for i in 0..<NativeHeliosPoolPack.indexCount {
            let index=try pack.index(i)
            try require(index==oracle.indices[i] && placement.sourceGeometry.sourceVertexOrdinals[Int(index)]==oracle.sourceIndices[i],"exact triangle winding/ordinal remap \(i)")
        }
        try require(oracle.quadModes==["0":36,"2":78,"4":18,"7":12],"source basin/rim/water/mast/lamp and solar ring partitions")
        try require(placement.deferredEffects.glows==oracle.glows && placement.deferredEffects.groundBrushes==oracle.brushes,"actual City light geometry and original ground brush, not fabricated native effect")
        // Independent source world evidence, never turn visual rest bounds
        // into a collision shape. Descriptor identifies pool and posts only.
        try require(placement.collision.reference==NativeHeliosPoolPlacement.collisionReference && placement.collision.poolIndex==0 &&
                    placement.collision.postSerials==oracle.posts.map(\.serial) && oracle.posts.count==5,
                    "independently authored pool/post collision references")
        try require(oracle.posts[0].w==0.79 && oracle.posts[0].h==4.3 && oracle.posts.dropFirst().allSatisfy{$0.w==0.37 && $0.h==2.4 && $0.kind=="sceneProp"},"actual separate narrow contact solids, not visual lamps/rings")
        try require(oracle.floor.count==33 && oracle.floor[0].admitted && oracle.floor[0].y==0.29 && oracle.floor[5].y==0.36 &&
                    !oracle.floor[7].admitted && !oracle.floor[9].admitted && !oracle.floor[10].admitted,"actual source floor/edge/altitude witnesses only")
        for row in oracle.transforms {
            let actual=try placement.translation(playerX:row.player[0],playerZ:row.player[1])
            try require([actual.x,actual.y,actual.z]==row.translation,"exact nearest tile image including seam ties")
        }
        try require(oracle.transforms.count==105,"all real source transform witnesses")
        var negatives=0
        func badPack(_ name:String,_ edit:(inout Data)->Void)throws {
            var changed=raw;edit(&changed)
            try reject(name){_=try NativeHeliosPoolPack.decodeForHost(changed,selected:selected,artifact:artifact,placement:placement,hash:hash)}
            negatives+=1
        }
        try badPack("magic"){$0[0]^=1}
        try badPack("version"){short(&$0,8,2)}
        try badPack("header"){short(&$0,10,0)}
        try badPack("layout flags"){word(&$0,12,1)}
        try badPack("oversized vertices"){word(&$0,16,UInt32.max)}
        try badPack("misaligned index count"){word(&$0,20,865)}
        try badPack("wrong stride"){short(&$0,24,16)}
        try badPack("wrong index width"){short(&$0,26,4)}
        try badPack("overlap"){word(&$0,32,128)}
        try badPack("wrong file extent"){word(&$0,36,8481)}
        try badPack("wrong bound"){word(&$0,40,Float(-999).bitPattern)}
        try badPack("source hash"){$0[64]^=1}
        try badPack("pivot"){word(&$0,96,0)}
        try badPack("layout ID"){word(&$0,108,99)}
        try badPack("reserved"){$0[112]=1}
        try badPack("truncation"){_=$0.popLast()}
        try badPack("trailing bytes"){$0.append(0)}
        try badPack("nonfinite position"){word(&$0,128,Float.nan.bitPattern)}
        try badPack("wrong material kind"){$0[143]=255}
        try badPack("alternate corner"){word(&$0,144,oracle.uvWords[0]==0 ? Float(1).bitPattern:0)}
        try badPack("invalid index"){short(&$0,6752,276)}
        try badPack("reordered exact original triangle"){short(&$0,6752,oracle.indices[1]);short(&$0,6754,oracle.indices[0])}
        // A structurally plausible tint change must still be rejected by the
        // verified loader's exact artifact digest after prior catalog verify.
        var changed=raw;changed[140]^=1;try changed.write(to:path,options:.atomic)
        try reject("changed authored color after prior verification"){_=try NativeHeliosPoolPack.loadForHost(selected,artifact:artifact,placement:placement,hash:hash)};negatives+=1
        try raw.write(to:path,options:.atomic)
        _=try NativeHeliosPoolPack.loadForHost(selected,artifact:artifact,placement:placement,hash:hash)
        let fakeArtifact=try decoder.decode(NativeAssetCatalog.Artifact.self,from:JSONSerialization.data(withJSONObject:["id":artifact.id,"originPath":artifact.originPath,"packagePath":artifact.packagePath,"format":artifact.format.rawValue,"bytes":artifact.bytes,"sha256":String(repeating:"0",count:64)]))
        try reject("substituted artifact identity"){_=try NativeHeliosPoolPack.decodeForHost(raw,selected:selected,artifact:fakeArtifact,placement:placement,hash:hash)};negatives+=1
        try reject("missing real City shader"){_=try verified.nativeLOD(NativeHeliosPoolPack.assetID,lodID:"authored",meshContracts:[.nativeMesh],materialContracts:[])};negatives+=1
        try reject("no native mesh decoder"){_=try verified.nativeLOD(NativeHeliosPoolPack.assetID,lodID:"authored",meshContracts:[],materialContracts:[NativeHeliosPoolPack.shaderContract])};negatives+=1
        try reject("missing authored LOD"){_=try verified.nativeLOD(NativeHeliosPoolPack.assetID,lodID:"far",meshContracts:[.nativeMesh],materialContracts:[NativeHeliosPoolPack.shaderContract])};negatives+=1
        try reject("position ordinal"){_=try pack.positionWords(-1)};negatives+=1
        try reject("material ordinal"){_=try pack.tintWords(276)};negatives+=1
        try reject("corner ordinal"){_=try pack.cornerWords(276)};negatives+=1
        try reject("index ordinal"){_=try pack.index(864)};negatives+=1
        try reject("nonfinite world placement"){_=try placement.translation(playerX:.nan,playerZ:0)};negatives+=1
        try reject("unbounded world placement"){_=try placement.translation(playerX:1e10,playerZ:0)};negatives+=1
        let originalPlacement=try JSONSerialization.jsonObject(with:placementData) as! [String:Any]
        func badPlacement(_ name:String,_ change:(inout [String:Any])->Void)throws {
            var v=originalPlacement;change(&v)
            try reject(name){_=try NativeHeliosPoolPlacement.decodeForHost(JSONSerialization.data(withJSONObject:v),hash:hash)};negatives+=1
        }
        try badPlacement("wrong tile"){$0["tileID"]=171}
        try badPlacement("wrong independent ID"){$0["id"]="city.placement.helios-pool-east"}
        try badPlacement("wrong world size"){$0["worldSize"]=120}
        try badPlacement("double placement root"){$0["canonicalPositionsAreWorldSpace"]=false}
        try badPlacement("wrong pivot"){$0["canonicalRoot"]=[0,0,0]}
        try badPlacement("unsafe inferred collision"){$0["collision"]=["reference":"derived-mesh-hull","poolIndex":0,"postSerials":[1242,1243,1244,1245,1246]]}
        try badPlacement("wrong contact serial"){$0["collision"]=["reference":NativeHeliosPoolPlacement.collisionReference,"poolIndex":0,"postSerials":[1241,1243,1244,1245,1246]]}
        try badPlacement("bad original ordinal"){
            var g=$0["sourceGeometry"] as! [String:Any],o=g["sourceVertexOrdinals"] as! [UInt32]
            o[0]+=1;g["sourceVertexOrdinals"]=o;$0["sourceGeometry"]=g
        }
        try badPlacement("wrong source index proof"){
            var g=$0["sourceGeometry"] as! [String:Any];g["indexSHA256"]=String(repeating:"0",count:64);$0["sourceGeometry"]=g
        }
        var tamperedPlacement=originalPlacement;let e=originalPlacement["deferredEffects"] as! [String:Any]
        var newEffects=e,glows=e["glows"] as! [[String:Any]];glows[0]["extent"]=1.5;newEffects["glows"]=glows;tamperedPlacement["deferredEffects"]=newEffects
        try reject("plausible changed authored light metadata") { _=try NativeHeliosPoolPlacement.verifyForHost(JSONSerialization.data(withJSONObject:tamperedPlacement),hash:hash) };negatives+=1
        try reject("oversized placement metadata"){_=try NativeHeliosPoolPlacement.verifyForHost(Data(repeating:1,count:32769),hash:hash)};negatives+=1
        #if canImport(CryptoKit)
        let apple=try NativeAssetCatalog.loadVerified(manifest,packageRoot:root)
        let lane=try apple.nativeLOD(NativeHeliosPoolPack.assetID,lodID:"authored",meshContracts:[.nativeMesh],materialContracts:[NativeHeliosPoolPack.shaderContract])
        _=try NativeHeliosPoolPack.load(lane,artifact:artifact,placement:NativeHeliosPoolPlacement.verify(placementData))
        #endif
        print("NATIVE_HELIOS_POOL_HOST_PASS positionWords=828 tintBytes=1104 cornerWords=552 exactIndices=864 sourceOrdinals=276 transforms=105 separatePosts=5 separateFloorProbes=33 negativeControls=\(negatives); CPU only, not GPU/device")
    }
}
