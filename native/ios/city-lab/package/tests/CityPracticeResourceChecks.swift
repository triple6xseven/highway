import Foundation

private struct Failure: Error, CustomStringConvertible {
    let description: String
    init(_ text: String) {description=text}
}
@main struct CityPracticeResourceChecks {
    @MainActor static func main() throws {
        let args = CommandLine.arguments
        guard args.count == 3 else {throw Failure("resource root and genuine material witness")}
        let root = URL(fileURLWithPath: args[1], isDirectory: true)
        let bundle = try CityPracticeResourceBundle.load(root: root)
        guard bundle.stageAssets.palmPackageRoot == root,
              bundle.textureFolder == root.appendingPathComponent("textures",isDirectory:true) else {
            throw Failure("nested package ownership")
        }
        let stock = try JSONDecoder().decode(StockTerrainFixture.self, from: Data(contentsOf:URL(fileURLWithPath:args[2])))
        guard let stockDry = stock.frames.first(where: {$0.name == "dry"}) else {throw Failure("original dry witness")}
        let dry = try CityStockTerrainUniforms(stockDry.uniform)
        let stage = try CityPracticeStage.openForHost(bundle.stageAssets,trig:.node24LinuxX64,
            streamDigest:{read in var data=Data();try read{data.append($0)};return try StockTerrainFixture.digest(data)},
            digest:StockTerrainFixture.digest)
        guard stage.readout.snapshot.ticks == 0,
              let frame=try stage.frame(reducedMotion:true),
              let receipt=try stage.textureReceiptForHost(frame,sourceUniform:dry,width:512,height:512,folder:bundle.textureFolder,digest:StockTerrainFixture.digest),
              frame.physicalPalmIDs.count == 12, receipt.bytes == 5430080, receipt.ids.count == 5 else {
            throw Failure("actual native stage and own sealed texture admission")
        }
        try stage.retire()
        let fm = FileManager.default
        let temp=fm.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true)
        try fm.createDirectory(at: temp, withIntermediateDirectories:false)
        defer {try? fm.removeItem(at:temp)}
        let duplicate=temp.appendingPathComponent("CityPracticeAssets",isDirectory:true)
        try fm.copyItem(at:root,to:duplicate)
        // The layout loader does not self-authorize equal-length bytes.
        // The existing actual stage verifies the original content.
        let world=duplicate.appendingPathComponent("world/HeliosOrbitalTiles.json")
        var corrupted=try Data(contentsOf:world);corrupted[corrupted.count/2] ^= 0x80
        try corrupted.write(to:world,options:.atomic)
        let bad=try CityPracticeResourceBundle.load(root:duplicate)
        do {
            _ = try CityPracticeStage.openForHost(bad.stageAssets,trig:.node24LinuxX64,
                streamDigest:{read in var data=Data();try read{data.append($0)};return try StockTerrainFixture.digest(data)},
                digest:StockTerrainFixture.digest)
            throw Failure("same size corrupted world admitted")
        } catch CityStageError.invalidResource {}
        try fm.removeItem(at:world)
        try fm.createSymbolicLink(at:world,withDestinationURL:root.appendingPathComponent("world/HeliosOrbitalTiles.json"))
        do {
            _ = try CityPracticeResourceBundle.load(root:duplicate)
            throw Failure("symlink admitted")
        } catch CityPracticeResourceError.invalidPath {}
        print("CITY_PRACTICE_RESOURCE_HOST_PASS original stage, 12 palms, 5 sealed textures 5430080 bytes, actual owner rejected same-size tampered world, layout rejected symlink; no app activation")
    }
}
