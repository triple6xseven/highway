import Foundation
import CryptoKit
private struct Failure:Error {let message:String}
private func check(_ yes:@autoclosure ()throws->Bool,_ message:String)throws {if try !yes(){throw Failure(message:message)}}
private func hash(_ bytes:Data)->String {SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()}
private func rejects<E:Error & Equatable>(_ wanted:E,_ run:()throws->Void)throws {
    do {try run()} catch let e as E {try check(e==wanted,"wrong refusal: \(e)");return}
    catch {throw Failure(message:"unexpected error: \(error)")}
    throw Failure(message:"invalid pack accepted")
}
private struct Receipt:Decodable {
    struct Row:Decodable {let version,id,artifactID,sourceGLBSHA256,packSHA256,gpuVertexSHA256,indexSHA256,indexedGPUStreamSHA256:String;let vertexCount,indexCount,bytes:Int}
    let schemaVersion,layoutID,flags,headerBytes,vertexStride,indexBytes:Int
    let rows:[Row]
}
private func admission(_ root:URL)throws->(NativeAssetCatalog,NativeAssetCatalog.Verified) {
    let bytes=try Data(contentsOf:root.appendingPathComponent("catalog.json"))
    return (try NativeAssetCatalog.decode(bytes),try NativeAssetCatalog.loadVerified(bytes,packageRoot:root))
}
private func select(_ catalog:NativeAssetCatalog.Verified,_ id:String)throws->NativeAssetCatalog.NativeLOD {
    try catalog.nativeLOD(id,lodID:"authored",meshContracts:[.nativeMesh],materialContracts:["zxc.dry.opaque"])
}
@main enum ZxcNativePackChecks {
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let receipt=try JSONDecoder().decode(Receipt.self,from:Data(contentsOf:root.appendingPathComponent("native-receipt.json")))
        try check(receipt.rows.count==44 && receipt.layoutID==Int(ZxcAccessoryNativePack.layoutID),"pack coverage")
        var words=0,indices=0,bytes=0
        for revision in ["a","b"] {
            let folder=root.appendingPathComponent(revision)
            let (catalog,verified)=try admission(folder)
            let assembly=try NativeZxcBodyAssetBinding.VerifiedBase(catalog:verified)
            let signature=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock.signatureKit())
            let parts=try assembly.nativeParts(signature,projectedPixels:1000,meshContracts:[.nativeMesh],materialContracts:["zxc.dry.opaque"])
            try check(parts.count==5,"full signature actual native admission")
            let none=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock.fitting(1,at:.wing))
            let wing=try assembly.plan(none,projectedPixels:1)
            try check(wing.parts.isEmpty && wing.suppressedFactoryWingIndices.reduce(0,{$0+$1.count})==348,"Wing None")
            for row in receipt.rows where row.version==revision {
                guard let artifact=catalog.artifacts.first(where:{$0.id==row.artifactID}) else{throw Failure(message:"artifact absent")}
                let selected=try select(verified,row.id)
                let pack=try ZxcAccessoryNativePack.load(selected,artifact:artifact)
                try check(pack.assetID==row.id && pack.vertices.count==row.vertexCount && pack.indices.count==row.indexCount,"counts")
                try check(artifact.bytes==UInt64(row.bytes) && artifact.sha256==row.packSHA256,"receipt")
                let gpuDigest=pack.vertices.withUnsafeBufferPointer {hash(Data(buffer:$0))}
                let indexDigest=pack.indices.withUnsafeBufferPointer {hash(Data(buffer:$0))}
                try check(gpuDigest==row.gpuVertexSHA256 && indexDigest==row.indexSHA256,"actual 48-byte GPU ABI or index bits differ")
                var streamSHA=SHA256()
                for index in pack.indices {
                    var v=pack.vertices[Int(index)]
                    withUnsafeBytes(of:&v){streamSHA.update(data:Data($0))}
                }
                let streamDigest=streamSHA.finalize().map{String(format:"%02x",$0)}.joined()
                try check(streamDigest==row.indexedGPUStreamSHA256,"indexed GPU stream digest differs")
                words+=row.vertexCount*12;indices+=row.indexCount;bytes+=row.bytes
            }
        }
        let folder=root.appendingPathComponent("b"),manifestURL=folder.appendingPathComponent("catalog.json")
        let manifestData=try Data(contentsOf:manifestURL)
        guard var manifest=try JSONSerialization.jsonObject(with:manifestData) as? [String:Any],
            let originalArtifacts=manifest["artifacts"] as? [[String:Any]],
            let a=originalArtifacts.firstIndex(where:{$0["id"] as? String=="zxc.front.part-4"}),
            let path=originalArtifacts[a]["packagePath"] as? String else{throw Failure(message:"manifest")}
        let payloadURL=folder.appendingPathComponent(path),original=try Data(contentsOf:payloadURL)
        let badOffsets:[(String,Int,[UInt8])]=[
            ("header version",8,[2,0]),("disk stride",24,[48,0]),("different layout",108,[1,0,0,0]),
            ("reserved",112,[1]),("wrong source digest",64,[original[64]^1]),
            ("root pivot",96,[0,0,128,63]),("NaN position",128,[0,0,192,127]),
            ("raw half word as finish",128+24,[0,0,128,70]),("bad index",original.count-2,[255,255])
        ]
        for (label,offset,value) in badOffsets {
            var changed=original;changed.replaceSubrange(offset..<(offset+value.count),with:value)
            try check(changed != original,"mutation \(label)")
            // Authenticate the *changed* payload against a matching trusted
            // test manifest so that format validation, not just hash refusal,
            // must reject the malformed layout/source/material/index.
            var updated=originalArtifacts;updated[a]["sha256"]=hash(changed)
            manifest["artifacts"]=updated
            try changed.write(to:payloadURL);try JSONSerialization.data(withJSONObject:manifest).write(to:manifestURL)
            let (catalog,verified)=try admission(folder)
            let selected=try select(verified,"vehicle.zxc-mobile.front.part-4")
            guard let artifact=catalog.artifacts.first(where:{$0.id=="zxc.front.part-4"})else{throw Failure(message:"changed artifact absent")}
            try rejects(ZxcAccessoryNativePack.Failure.payload){_=try ZxcAccessoryNativePack.load(selected,artifact:artifact)}
        }
        try original.write(to:payloadURL);try manifestData.write(to:manifestURL)
        let (catalog,verified)=try admission(folder)
        let selected=try select(verified,"vehicle.zxc-mobile.front.part-4")
        guard let artifact=catalog.artifacts.first(where:{$0.id=="zxc.front.part-4"})else{throw Failure(message:"artifact")}
        var changed=original;changed[0]^=1
        try changed.write(to:payloadURL)
        try rejects(ZxcAccessoryNativePack.Failure.integrity){_=try ZxcAccessoryNativePack.load(selected,artifact:artifact)}
        try original.write(to:payloadURL)
        _=try ZxcAccessoryNativePack.load(selected,artifact:artifact)
        print("NATIVE_ZXC_PACK_PASS 44 verified native meshes, \(words) actual GPU ABI float words, \(indices) UInt16 indices, \(bytes) disk bytes; 9 authenticated malformed packs and post-admission tamper rejected")
    }
}
