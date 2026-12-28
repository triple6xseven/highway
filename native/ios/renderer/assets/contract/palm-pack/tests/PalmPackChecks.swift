import Foundation

@main
enum PalmPackChecks {
    struct Failure:Error,CustomStringConvertible {let description:String; init(_ s:String){description=s}}
    struct Oracle:Decodable {
        let pin,sourceGLBSha256,packSha256:String
        let positionWords:[UInt32];let colorWords,indices:[UInt16];let rows:[Row]
    }
    struct Row:Decodable {
        let test:String;let player:NativePalmPlayerImage;let time:Double;let hit:NativePalmVisualHit?
        let reduced,pc:Bool;let site:NativePalmPlacement;let matrix:[Float]?
    }
    static func require(_ yes:Bool,_ why:String)throws {if !yes{throw Failure(why)}}
    static func reject(_ reason:String,_ action:()throws->Void)throws {
        do{try action()}catch{return}
        throw Failure("accepted invalid "+reason)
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
        guard proc.terminationStatus==0,let value=String(data:raw,encoding:.utf8)?.split(separator:" ").first else{throw Failure("host SHA-256")}
        return String(value)
    }
    static func hash(_ data:Data)throws->String {try digest{consume in try consume(data)}}
    static func main()throws {
        let a=CommandLine.arguments;try require(a.count==4,"oracle manifest package root")
        let decoder=JSONDecoder(),oracle=try decoder.decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[1])))
        let manifest=try Data(contentsOf:URL(fileURLWithPath:a[2])),root=URL(fileURLWithPath:a[3],isDirectory:true)
        let catalog=try NativeAssetCatalog.decode(manifest)
        let verified=try NativeAssetCatalog.verifyForHost(manifest,packageRoot:root,hash:digest)
        let selected=try verified.nativeLOD("city.foliage.palm",lodID:"authored",meshContracts:[.nativeMesh],materialContracts:["city.palm.vertex-color"])
        guard let artifact=catalog.artifacts.first,let path=selected.verifiedPayloads[artifact.id]else{throw Failure("native Palm descriptor payload")}
        try require(artifact.sha256==oracle.packSha256 && oracle.sourceGLBSha256==NativePalmPack.sourceGLBSHA && oracle.pin==NativePalmPack.sourceRevision,"source and pack digest")
        let pack=try NativePalmPack.loadForHost(selected,artifact:artifact,hash:hash),raw=try Data(contentsOf:path)
        try require(pack.pivot==SIMD3<Float>.zero && pack.restBounds==selected.asset.restBounds && !selected.requiresRuntimeDeformationEnvelope,
                    "actual local root, rigid authored rest bounds")
        try pack.withPayload{v,i in
            try require(v.count==67120 && i.count==10068,"exact borrowed payload slices, no header or second mesh")
            try require(Data(v)==raw.subdata(in:NativePalmPack.vertexRange)&&Data(i)==raw.subdata(in:NativePalmPack.indexRange),"packed immutable bytes")
        }
        try require(oracle.positionWords.count==10068 && oracle.colorWords.count==13424 && oracle.indices.count==5034,"complete independent source oracle")
        for i in 0..<NativePalmPack.vertexCount {
            let p=try pack.positionWords(i),c=try pack.colorWords(i)
            try require([p.x,p.y,p.z]==Array(oracle.positionWords[(3*i)..<(3*i+3)]),"exact source float bits \(i)")
            try require([c.x,c.y,c.z,c.w]==Array(oracle.colorWords[(4*i)..<(4*i+4)]),"exact source UInt16 RGBA \(i)")
            // The future shader's unorm16 input is a linear scalar
            // conversion, not an additional sRGB/color-space transform.
            for k in 0..<4{try require(Float(c[k])/65535==Float(oracle.colorWords[4*i+k])/65535,"normalized source color")}
        }
        for i in 0..<NativePalmPack.indexCount{try require(try pack.index(i)==oracle.indices[i],"exact source index \(i)")}

        var checked=0,hidden=0,nonexact=0,maxMatrixError:Float=0
        for row in oracle.rows {
            let actual=try NativePalmInstance.matrix(site:row.site,player:row.player,time:row.time,hit:row.hit,reduced:row.reduced)
            if let expected=row.matrix {
                guard let actual else{throw Failure("unexpected hidden "+row.test)}
                try require(expected.count==16,"source matrix shape")
                for (i,pair) in zip(actual.elements,expected).enumerated(){
                    let (x,y)=pair
                    let error=abs(x-y);maxMatrixError=max(maxMatrixError,error)
                    if x != y{nonexact+=1}
                    // Arithmetic differences in libm are unrelated to the
                    // exact packed words. Require original Float32 matrix
                    // to within one representable lane ulp (subnormal
                    // signed-zero path has an explicit machine epsilon).
                    let bound=max(y.ulp,Float.ulpOfOne*0.0001)
                    try require(x.isFinite && error<=bound,"actual renderer matrix \(row.test)/\(row.site.id)/\(row.time)/\(i): \(x) vs \(y)")
                }
                checked+=1
            }else{
                try require(actual==nil,"source hidden damage interval \(row.test)/\(row.time)")
                hidden+=1
            }
        }
        try require(checked==398&&hidden==4&&oracle.rows.count==402,"complete actual source renderer matrix coverage")

        var negatives=0
        func corrupt(_ why:String,_ change:(inout Data)->Void)throws {
            var bytes=raw;change(&bytes)
            try reject(why){_=try NativePalmPack.decodeForHost(bytes,selected:selected,artifact:artifact)}
            negatives+=1
        }
        func word(_ data:inout Data,_ at:Int,_ v:UInt32) {
            for j in 0..<4 {data[data.startIndex+at+j]=UInt8(truncatingIfNeeded:v>>(8*j))}
        }
        try corrupt("magic"){ $0[$0.startIndex]=0 }
        try corrupt("version"){ $0[$0.startIndex+8]=2 }
        try corrupt("header width"){ $0[$0.startIndex+10]=0 }
        try corrupt("color not normalized"){word(&$0,12,0)}
        try corrupt("oversized vertex count"){word(&$0,16,UInt32.max)}
        try corrupt("bad index count"){word(&$0,20,5035)}
        try corrupt("bad stride"){ $0[$0.startIndex+24]=16 }
        try corrupt("bad index width"){ $0[$0.startIndex+26]=4 }
        try corrupt("overlapping ranges"){word(&$0,32,128)}
        try corrupt("file byte mismatch"){word(&$0,36,77315)}
        try corrupt("different source GLB digest"){ $0[$0.startIndex+64]^=1 }
        try corrupt("incorrect root pivot"){word(&$0,96,Float(1).bitPattern)}
        try corrupt("unknown layout"){word(&$0,108,2)}
        try corrupt("reserved bytes"){ $0[$0.startIndex+112]=1 }
        try corrupt("truncated file"){ _=$0.popLast() }
        try corrupt("trailing bytes"){ $0.append(0) }
        try corrupt("nonfinite position"){word(&$0,128,Float.nan.bitPattern)}
        try corrupt("incorrect visual bound"){word(&$0,40,Float(-20).bitPattern)}
        try corrupt("reordered triangle ordinal"){ $0[$0.startIndex+67248]=1 }
        // Within original mesh bounds, but impossible for source PC leaf
        // mask: move an attached blade corner away from its rachis.
        try corrupt("broken blade attachment"){
            let at=128+708*20
            word(&$0,at,(Float(bitPattern:oracle.positionWords[708*3])+0.1).bitPattern)
        }
        try corrupt("wrong trunk height"){
            let at=128+17*20+4
            word(&$0,at,(Float(bitPattern:oracle.positionWords[17*3+1])+0.1).bitPattern)
        }
        let forged=try decoder.decode(NativeAssetCatalog.Artifact.self,from:JSONSerialization.data(withJSONObject:[
            "id":artifact.id,"originPath":artifact.originPath,"packagePath":artifact.packagePath,
            "format":artifact.format.rawValue,"bytes":artifact.bytes,"sha256":String(repeating:"0",count:64)]))
        try reject("substituted trusted artifact identity"){_=try NativePalmPack.decodeForHost(raw,selected:selected,artifact:forged)};negatives+=1
        try reject("missing shader"){_=try verified.nativeLOD("city.foliage.palm",lodID:"authored",meshContracts:[.nativeMesh],materialContracts:[])};negatives+=1
        try reject("unknown packed geometry decoder"){_=try verified.nativeLOD("city.foliage.palm",lodID:"authored",meshContracts:[],materialContracts:["city.palm.vertex-color"])};negatives+=1
        try reject("invalid ordinal"){_=try pack.positionWords(-1)};negatives+=1
        try reject("invalid index ordinal"){_=try pack.index(5034)};negatives+=1
        try reject("invalid color ordinal"){_=try pack.colorWords(3356)};negatives+=1
        let site=oracle.rows[0].site,player=oracle.rows[0].player
        try reject("wrong hit identity"){_=try NativePalmInstance.matrix(site:site,player:player,time:1,hit:.init(id:site.id+1,at:0,vx:1,vz:2))};negatives+=1
        try reject("nonfinite hit"){_=try NativePalmInstance.matrix(site:site,player:player,time:1,hit:.init(id:site.id,at:0,vx:.nan,vz:2))};negatives+=1
        try reject("invalid time"){_=try NativePalmInstance.matrix(site:site,player:player,time:-1)};negatives+=1
        // The verified URL cannot authorize suddenly changed bytes. Color
        // can be structurally valid but must fail the exact artifact hash.
        var tampered=raw;tampered[tampered.startIndex+128+12]^=1
        try tampered.write(to:path,options:.atomic)
        try reject("changed color payload after catalog verification"){_=try NativePalmPack.loadForHost(selected,artifact:artifact,hash:hash)};negatives+=1
        try raw.write(to:path,options:.atomic)
        _=try NativePalmPack.loadForHost(selected,artifact:artifact,hash:hash)
        #if canImport(CryptoKit)
        let apple=try NativeAssetCatalog.loadVerified(manifest,packageRoot:root)
        let lane=try apple.nativeLOD("city.foliage.palm",lodID:"authored",meshContracts:[.nativeMesh],materialContracts:["city.palm.vertex-color"])
        _=try NativePalmPack.load(lane,artifact:artifact)
        #endif
        print("NATIVE_PALM_PACK_HOST_PASS positionWords=10068 normalizedColorWords=13424 indices=5034 actualMatrices=\(checked) hidden=\(hidden) nonexactLanes=\(nonexact) maxFloatMatrixError=\(maxMatrixError) negativeControls=\(negatives); CPU only, not GPU/device")
    }
}
