import Foundation
import CryptoKit

private struct Failure: Error { let message: String }
private func check(_ value: @autoclosure () throws -> Bool,_ why: @autoclosure () -> String) throws {
    if try !value() {throw Failure(message:why())}
}
private func rejects<E:Error & Equatable>(_ expected:E,_ block:()throws->Void)throws {
    do {try block()} catch let e as E {try check(e==expected,"wrong refusal: \(e)");return}
    catch {throw Failure(message:"unexpected error: \(error)")}
    throw Failure(message:"accepted invalid operation: \(expected)")
}
private struct Receipt:Decodable {
    struct Choice:Decodable {let slot,part,code:Int;let assetID:String?;let removeFactoryWing:Bool;let wheelXMetres:[Double]}
    struct Row:Decodable {let version,id,sha256:String;let slot,part,code,vertices,triangles,bytes:Int}
    let choices:[Choice],rows:[Row]
    let baseSHA256:String
    let sourceWingCuts,packedWingCuts:[Int]
    let packedBodyIndexCount,compositions,triangles:Int
}
private func load(_ folder:URL)throws->NativeAssetCatalog.Verified {
    try NativeAssetCatalog.loadVerified(Data(contentsOf:folder.appendingPathComponent("catalog.json")),packageRoot:folder)
}
private func desc(_ code:NativeBodyKitCode,vehicle:Int=31)throws->NativeBodyAppearanceDescriptor {
    try NativeBodyAppearanceDescriptor(vehicleID:vehicle,equipped:code)
}
@main enum ZxcBodyAssetChecks {
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let a=root.appendingPathComponent("a"),b=root.appendingPathComponent("b")
        let receipt=try JSONDecoder().decode(Receipt.self,from:Data(contentsOf:root.appendingPathComponent("receipt.json")))
        try check(receipt.choices.count==28 && receipt.rows.count==44 && receipt.compositions==5400 && receipt.triangles==5594040,"source coverage")
        try check(receipt.sourceWingCuts==[12312,12486,26184,26358] && receipt.packedWingCuts==[12198,12372,25956,26130] && receipt.packedBodyIndexCount==45948,"source wing ranges")
        let verifiedA=try load(a),verifiedB=try load(b)
        let bindingA=try NativeZxcBodyAssetBinding.VerifiedBase(catalog:verifiedA)
        let bindingB=try NativeZxcBodyAssetBinding.VerifiedBase(catalog:verifiedB)
        let choices=Dictionary(uniqueKeysWithValues:receipt.choices.map{("\($0.slot):\($0.part)",$0)})
        let meshes=Dictionary(uniqueKeysWithValues:receipt.rows.filter{$0.version=="a"}.map{($0.id,$0)})
        var count=0,partsCount=0,triangleCount=0
        for raw in 0..<0x100000 where NativeBodyKitCode.isCanonical(raw) {
            let code=try NativeBodyKitCode(validating:raw),descriptor=try desc(code)
            let expected=try descriptor.parts.map{key->Receipt.Choice in
                guard let choice=choices["\(key.slot.rawValue):\(key.part)"] else{throw Failure(message:"missing choice")}
                return choice
            }
            let ids=expected.compactMap(\.assetID)
            let wing=expected[4].removeFactoryWing
            let masks=wing ? [12198..<12372,25956..<26130] : []
            let p=try bindingA.plan(descriptor,projectedPixels:1000)
            let q=try bindingB.plan(descriptor,projectedPixels:5)
            try check(p.descriptor==descriptor && q.descriptor==descriptor,"durable choice changed")
            try check(p.parts.map{$0.asset.id}==ids && q.parts.map{$0.asset.id}==ids,"part identity \(raw)")
            try check(p.suppressedFactoryWingIndices==masks && q.suppressedFactoryWingIndices==masks,"wing mask \(raw)")
            let actual=[-(0.849+p.wheelStanceMetres),0.849+p.wheelStanceMetres,-(0.870+p.wheelStanceMetres),0.870+p.wheelStanceMetres].map{Double(Float($0))}
            try check(actual==expected[2].wheelXMetres && p.wheelStanceMetres==q.wheelStanceMetres,"wheel presentation \(raw)")
            for (i,selection) in p.parts.enumerated() {
                guard let mesh=meshes[selection.asset.id] else {throw Failure(message:"mesh not found")}
                try check(selection.lod.meshes.count==1 && q.parts[i].lod.meshes.count==1,"mesh groups")
                try check(selection.lod.meshes[0].vertexCount==UInt64(mesh.vertices) && selection.lod.meshes[0].indexCount==UInt64(mesh.triangles*3),"source mesh size")
                try check(selection.asset.collision.mode == .none && q.parts[i].asset.collision.mode == .none,"visual owns collider")
                triangleCount+=mesh.triangles
            }
            count+=1;partsCount+=ids.count
        }
        try check(count==5400 && triangleCount==receipt.triangles,"full composition coverage")
        let none=try desc(.stock.fitting(1,at:.wing))
        let nonePlan=try bindingA.plan(none,projectedPixels:0)
        try check(nonePlan.parts.isEmpty && nonePlan.suppressedFactoryWingIndices.reduce(0,{$0+$1.count})==348,"wing None is removal, not Stock")
        try check(try NativeZxcBodyAssetBinding.choice(for:none.parts[4]) == .suppressFactoryWing,"explicit removal choice")
        try check(try bindingA.nativeParts(none,projectedPixels:0,meshContracts:[],materialContracts:[]).isEmpty,"wing None adds native mesh")
        let full=try desc(NativeBodyKitCode.stock.signatureKit())
        try rejects(NativeAssetCatalogError.unsupported("gltf-node-import-v2")){
            _=try bindingA.nativeParts(full,projectedPixels:0,meshContracts:[.gltfNodeImport,.nativeMesh],materialContracts:["zxc.dry.opaque"])
        }
        try rejects(NativeZxcBodyAssetBinding.Failure.unsupportedKey){_=try bindingA.plan(desc(.stock,vehicle:1),projectedPixels:0)}
        try rejects(NativeAssetCatalogError.invalid("projected size")){_=try bindingA.plan(desc(.stock),projectedPixels:.infinity)}
        // Verified catalog missing a non-front part: reject the entire plan.
        let manifestURL=b.appendingPathComponent("catalog.json")
        let original=try Data(contentsOf:manifestURL)
        guard var manifest=try JSONSerialization.jsonObject(with:original) as? [String:Any],
              let assets=manifest["assets"] as? [[String:Any]],
              let artifacts=manifest["artifacts"] as? [[String:Any]]
        else {throw Failure(message:"manifest shape")}
        manifest["assets"]=assets.filter{$0["id"] as? String != "vehicle.zxc-mobile.arches.part-4"}
        manifest["artifacts"]=artifacts.filter{$0["id"] as? String != "zxc.arches.part-4"}
        try JSONSerialization.data(withJSONObject:manifest).write(to:manifestURL)
        let absent=try NativeZxcBodyAssetBinding.VerifiedBase(catalog:load(b))
        try rejects(NativeAssetCatalogError.missing("vehicle.zxc-mobile.arches.part-4")){_=try absent.plan(full,projectedPixels:1)}
        // Same logical base ID, valid verified manifest but altered base bytes:
        // the old index mask must never be reused on this new revision.
        let baseURL=b.appendingPathComponent("vehicles/zxc-mobile/geometry.json")
        let originalBase=try Data(contentsOf:baseURL)
        var changed=originalBase
        changed[changed.index(before:changed.endIndex)] = 32 // same-length valid JSON whitespace
        try check(changed != originalBase,"base revision fixture")
        var changedArtifacts=artifacts
        guard let i=changedArtifacts.firstIndex(where:{$0["id"] as? String=="zxc.base"}) else {throw Failure(message:"base record")}
        changedArtifacts[i]["sha256"]=SHA256.hash(data:changed).map{String(format:"%02x",$0)}.joined()
        manifest["assets"]=assets;manifest["artifacts"]=changedArtifacts
        try changed.write(to:baseURL)
        try JSONSerialization.data(withJSONObject:manifest).write(to:manifestURL)
        let changedCatalog=try load(b)
        try rejects(NativeZxcBodyAssetBinding.Failure.unsupportedBaseRevision){_=try NativeZxcBodyAssetBinding.VerifiedBase(catalog:changedCatalog)}
        try originalBase.write(to:baseURL);try original.write(to:manifestURL)
        _=try NativeZxcBodyAssetBinding.VerifiedBase(catalog:load(b))
        var garage=NativeBodyGarage()
        _=try garage.equip(full.equipped,for:31)
        let before=garage
        var book=NativeBodyLookBook()
        _=try book.insert(NativeBodyLook(id:"000000000000000000000001",name:"Full ZXC",kit:full.equipped),for:31)
        let saved=try book.exportedJSON()
        _=try bindingA.plan(full,projectedPixels:100)
        _=try bindingB.plan(full,projectedPixels:2)
        try check(garage==before && (try book.exportedJSON())==saved,"assembly changed save")
        _=try garage.toggleStock(for:31);_=try garage.toggleStock(for:31)
        try check(garage.localStates[31]?.equipped==full.equipped,"stock undo")
        print("NATIVE_ZXC_BODY_ASSET_PASS \(count) kits across two pack revisions, \(partsCount) accessory selections per revision, \(triangleCount) source triangles, 116 factory-wing triangles mapped, visual stance exact; missing/changed base/native import rejected")
    }
}
