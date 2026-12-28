import Foundation

private struct Failure: Error { let message: String }
private func check(_ condition: @autoclosure () throws -> Bool, _ why: String) throws {
    if try !condition() { throw Failure(message: why) }
}
private func rejects<E: Error & Equatable>(_ why: String, error expected: E, _ block: () throws -> Void) throws {
    do { try block() }
    catch let actual as E {
        try check(actual == expected, "Wrong failure for " + why + ": " + String(describing: actual))
        return
    } catch { throw Failure(message: "Unexpected error for " + why + ": " + String(describing: error)) }
    throw Failure(message: "Accepted: " + why)
}
private func front(_ kit: NativeBodyKitCode, vehicle: Int = 31) throws -> NativeBodyPartKey {
    try NativeBodyAppearanceDescriptor(vehicleID: vehicle, equipped: kit).parts[0]
}
private func load(_ root: URL) throws -> NativeAssetCatalog.Verified {
    try NativeAssetCatalog.loadVerified(Data(contentsOf: root.appendingPathComponent("catalog.json")), packageRoot: root)
}
@main enum ZxcFrontAssetChecks {
    static func main() throws {
        let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
        let a = root.appendingPathComponent("a"), b = root.appendingPathComponent("b")
        let first = try load(a), second = try load(b)
        let baseA = try first.nativeLOD("vehicle.zxc-mobile", lodID: "authored",
            meshContracts: [.zxcOpaque,.zxcOptics], materialContracts: ["zxc.dry.opaque","zxc.dry.windows","zxc.dry.headlight-covers"])
        let baseB = try second.nativeLOD("vehicle.zxc-mobile", lodID: "authored",
            meshContracts: [.zxcOpaque,.zxcOptics], materialContracts: ["zxc.dry.opaque","zxc.dry.windows","zxc.dry.headlight-covers"])
        try check(baseA.asset.collision.reference == "physics.vehicle-registry.31" &&
                  baseB.asset.collision.reference == baseA.asset.collision.reference, "base physics reference")
        try check(baseA.verifiedPayloads.keys.sorted() == baseB.verifiedPayloads.keys.sorted(), "base resource identities")
        for (id,url) in baseA.verifiedPayloads {
            guard let other=baseB.verifiedPayloads[id] else { throw Failure(message:"base missing") }
            try check(try Data(contentsOf:url) == Data(contentsOf:other), "base bytes changed")
        }
        let vertexCounts: [UInt64] = [100,100,132,556,764], triangleCounts: [UInt64] = [80,80,96,310,360]
        var garage=NativeBodyGarage()
        let stock = try front(.stock)
        try check(try NativeZxcFrontAssetBinding.select(stock, from:first, projectedPixels:1000) == nil,"stock selected accessory")
        try rejects("other vehicle",error:NativeZxcFrontAssetBinding.Failure.unsupportedKey) { _ = try NativeZxcFrontAssetBinding.choice(for:front(.stock,vehicle:1)) }
        let wrongSlot = try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock).parts[1]
        try rejects("other slot",error:NativeZxcFrontAssetBinding.Failure.unsupportedKey) { _ = try NativeZxcFrontAssetBinding.choice(for:wrongSlot) }
        for part in 1...5 {
            let kit=NativeBodyKitCode.stock.fitting(part,at:.front).fitting(2,at:.rear)
            _ = try garage.equip(kit,for:31)
            let key=try front(kit)
            let beforeGarage=garage
            var book=NativeBodyLookBook()
            _ = try book.insert(NativeBodyLook(id:"000000000000000000000001",name:"ZXC",kit:kit),for:31)
            let before=try book.exportedJSON()
            for pixels in [0.0,12,100,99999] {
                guard let x=try NativeZxcFrontAssetBinding.select(key,from:first,projectedPixels:pixels),
                      let y=try NativeZxcFrontAssetBinding.select(key,from:second,projectedPixels:pixels)
                else {throw Failure(message:"selected accessory missing")}
                try check(x.asset.id=="vehicle.zxc-mobile.front.part-\(part)" && x.asset.id==y.asset.id,"stable mapping")
                try check(x.lod.id=="authored" && x.lod.id==y.lod.id,"authored LOD selection")
                try check(x.lod.meshes.count==1 && x.lod.meshes[0].vertexCount==vertexCounts[part-1] &&
                          x.lod.meshes[0].indexCount==triangleCounts[part-1]*3,"source count")
                try check(x.asset.collision.mode == .none && y.asset.collision.mode == .none,"visual owns collider")
                // Even falsely supplied import capability cannot activate a
                // source GLB as native mesh (catalog's existing hard gate).
                try rejects("import-only native",error:NativeAssetCatalogError.unsupported("gltf-node-import-v2")) {
                    _=try NativeZxcFrontAssetBinding.nativeLOD(key,from:first,projectedPixels:pixels,
                        meshContracts:[.gltfNodeImport,.nativeMesh],materialContracts:["zxc.dry.opaque"])
                }
            }
            try rejects("nonfinite projected size",error:NativeAssetCatalogError.invalid("projected size")) { _ = try NativeZxcFrontAssetBinding.select(key,from:first,projectedPixels:.nan) }
            try check(garage==beforeGarage && (try book.exportedJSON())==before,"asset selection rewrote local save")
            _ = try garage.toggleStock(for:31)
            try check(try garage.equippedKit(for:31) == .stock,"stock")
            _ = try garage.toggleStock(for:31)
            try check(try garage.equippedKit(for:31) == kit,"undo lost authored choice")
        }
        // Verify missing/tampered file using actual CryptoKit, not a mock.
        let file=b.appendingPathComponent("vehicles/zxc-mobile/front/part-4.glb")
        let bytes=try Data(contentsOf:file)
        try FileManager.default.removeItem(at:file)
        try rejects("missing actual GLB",error:NativeAssetCatalogError.missing("zxc.front.part-4")) { _=try load(b) }
        var modified=bytes
        modified[modified.startIndex] ^= 1
        try modified.write(to:file)
        try rejects("tampered actual GLB",error:NativeAssetCatalogError.integrity("zxc.front.part-4")) { _=try load(b) }
        try bytes.write(to:file)
        _=try load(b)
        // Missing logical identity in the validated catalog differs from
        // missing bytes. Remove complete part record/artifact, not dangling refs.
        let catalogURL=b.appendingPathComponent("catalog.json")
        let original=try Data(contentsOf:catalogURL)
        guard var manifest=try JSONSerialization.jsonObject(with:original) as? [String:Any],
              let assets=manifest["assets"] as? [[String:Any]],
              let artifacts=manifest["artifacts"] as? [[String:Any]]
        else {throw Failure(message:"manifest")}
        manifest["assets"]=assets.filter{$0["id"] as? String != "vehicle.zxc-mobile.front.part-4"}
        manifest["artifacts"]=artifacts.filter{$0["id"] as? String != "zxc.front.part-4"}
        try JSONSerialization.data(withJSONObject:manifest).write(to:catalogURL)
        let absent=try load(b)
        let sig=try front(.stock.fitting(4,at:.front))
        try rejects("missing logical part",error:NativeAssetCatalogError.missing("vehicle.zxc-mobile.front.part-4")) { _=try NativeZxcFrontAssetBinding.select(sig,from:absent,projectedPixels:100) }
        // Make an otherwise structurally valid but wrong collision owner.
        var wrongAssets=assets
        guard let i=wrongAssets.firstIndex(where:{$0["id"] as? String == "vehicle.zxc-mobile.front.part-4"})
        else {throw Failure(message:"missing fixture")}
        wrongAssets[i]["collision"]=["mode":"external","reference":"physics.vehicle-registry.31"]
        manifest["assets"]=wrongAssets;manifest["artifacts"]=artifacts
        try JSONSerialization.data(withJSONObject:manifest).write(to:catalogURL)
        let wrong=try load(b)
        try rejects("cosmetic collision authority",error:NativeZxcFrontAssetBinding.Failure.unexpectedAsset) { _=try NativeZxcFrontAssetBinding.select(sig,from:wrong,projectedPixels:100) }
        try original.write(to:catalogURL)
        _=try load(b)
        print("NATIVE_ZXC_FRONT_ASSET_PASS 5 actual source front options, 2 byte-distinct equivalent GLB revisions, 40 selections, exact base payloads and collision reference, Stock/undo and saved names unchanged; missing/tampered/import-only/wrong-physics rejected")
    }
}
