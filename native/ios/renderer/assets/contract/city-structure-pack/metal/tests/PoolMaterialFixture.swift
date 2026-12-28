import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
struct PoolMaterialFixture:Decodable {
    struct Frame:Decodable {
        struct Probe:Decodable {let values:[[Float]],expected:[Float]}
        struct Sample:Decodable {let x,y,kind:Int,rgba:[UInt8]}
        let name:String,uniform,matrix:[[Float]],translation:[Float],player:[Double],probes:[Probe],samples:[Sample],counts:[String:Int]
    }
    let pin,tree,packSHA256,placementSHA256,roughSHA256,vertexShaderSHA256,fragmentShaderSHA256:String,size:Int,frames:[Frame]
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    static func require(_ b:Bool,_ why:String)throws {if !b{throw Failure(why)}}
    static func digest(_ data:Data)throws->String {
        #if canImport(CryptoKit)
        return SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()
        #else
        let t=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString);try data.write(to:t);defer{try? FileManager.default.removeItem(at:t)}
        let p=Process(),out=Pipe();p.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum");p.arguments=[t.path];p.standardOutput=out
        try p.run();let data=out.fileHandleForReading.readDataToEndOfFile();p.waitUntilExit()
        guard p.terminationStatus==0,let digest=String(data:data,encoding:.utf8)?.split(separator:" ").first else{throw Failure("host SHA")};return String(digest)
        #endif
    }
    static func loadPack(catalog:URL,placement:URL,root:URL)throws->NativeHeliosPoolPack {
        let c=try Data(contentsOf:catalog),pl=try Data(contentsOf:placement),descriptor=try NativeAssetCatalog.decode(c)
        guard let artifact=descriptor.artifacts.first else{throw Failure("source artifact")}
        #if canImport(CryptoKit)
        let verified=try NativeAssetCatalog.loadVerified(c,packageRoot:root),p=try NativeHeliosPoolPlacement.verify(pl)
        let selected=try verified.nativeLOD(NativeHeliosPoolPack.assetID,lodID:"authored",meshContracts:[.nativeMesh],materialContracts:[NativeHeliosPoolPack.shaderContract])
        return try NativeHeliosPoolPack.load(selected,artifact:artifact,placement:p)
        #else
        let verified=try NativeAssetCatalog.verifyForHost(c,packageRoot:root,hash:{read in var data=Data();try read{data.append($0)};return try digest(data)}),p=try NativeHeliosPoolPlacement.verifyForHost(pl,hash:digest)
        let selected=try verified.nativeLOD(NativeHeliosPoolPack.assetID,lodID:"authored",meshContracts:[.nativeMesh],materialContracts:[NativeHeliosPoolPack.shaderContract])
        return try NativeHeliosPoolPack.loadForHost(selected,artifact:artifact,placement:p,hash:digest)
        #endif
    }
    static func verifyRough(_ data:Data)throws->HeliosPoolRoughField {
        #if canImport(CryptoKit)
        return try HeliosPoolRoughField.verify(data)
        #else
        return try HeliosPoolRoughField.verifyForHost(data,hash:digest)
        #endif
    }
    struct Fixture {
        let pack:NativeHeliosPoolPack,rough:HeliosPoolRoughField,source:PoolMaterialFixture
        init(_ args:[String])throws {
            guard args.count>=6 else{throw Failure("material oracle rough bytes source catalog placement and package root")}
            source=try JSONDecoder().decode(PoolMaterialFixture.self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
            rough=try verifyRough(Data(contentsOf:URL(fileURLWithPath:args[2])))
            pack=try loadPack(catalog:URL(fileURLWithPath:args[3]),placement:URL(fileURLWithPath:args[4]),root:URL(fileURLWithPath:args[5]))
        }
    }
    func validateHost(_ pack:NativeHeliosPoolPack,_ rough:HeliosPoolRoughField)throws {
        try Self.require(pin==NativeHeliosPoolPlacement.sourceRevision && tree==NativeHeliosPoolPlacement.sourceTree && packSHA256==NativeHeliosPoolPack.packSHA && placementSHA256==NativeHeliosPoolPlacement.manifestSHA && roughSHA256==HeliosPoolRoughField.sha256 && vertexShaderSHA256=="94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db" && fragmentShaderSHA256=="a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7","actual source material and original mesh bytes")
        try Self.require(size==1024 && frames.map(\.name)==["overhead-dry","overhead-wet","overhead-water-later","oblique-dry","oblique-mist","wrapped-overhead"],"source fixed frames")
        var maxError:Float=0,probes=0,samples=0,modes=Set<Int>()
        for f in frames {
            let u=try HeliosPoolMaterialUniforms(f.uniform)
            guard let plan=try HeliosPoolDrawPlan(pack:pack,ownerTiles:[170],playerX:f.player[0],playerZ:f.player[1],clip:f.matrix,uniform:u)else{throw Failure("owned source pool")}
            try Self.require([plan.translation.x,plan.translation.y,plan.translation.z,0]==f.translation && plan.constants.count==5 && plan.collision==pack.placement.collision,"exact source nearest tile image and unchanged independent contact")
            for p in f.probes {
                let a=try HeliosPoolMaterialProbe.evaluate(p.values,uniform:u,rough:rough)
                try Self.require(p.expected.count==4 && a.count==4,"numeric source probe layout")
                for (got,expected) in zip(a,p.expected){let error=abs(got-expected);maxError=max(maxError,error);try Self.require(error<=0.00015,"actual source numeric material \(f.name): \(got) vs \(expected)")}
                probes+=1
            }
            for p in f.samples{try Self.require((0..<size).contains(p.x) && (0..<size).contains(p.y) && p.rgba.count==4 && p.rgba[3]==255 && [0,2,4,7].contains(p.kind),"source stable opaque pixel witness");modes.insert(p.kind);samples+=1}
        }
        try Self.require(probes==96 && samples==212 && modes==[0,2,4,7] && MemoryLayout<SIMD4<Float>>.stride==16,"all independent source modes and fixed ABI")
        print("HELIOS_POOL_MATERIAL_HOST_PROBES frames=6 numeric=\(probes) maxAbsolute=\(maxError) stableSourcePixels=\(samples) modes=0,2,4,7 roughBytes=1048576")
    }
}
