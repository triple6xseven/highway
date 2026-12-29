import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

@main enum FixtureHostChecks {
    struct Bad: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }
    static func check(_ ok: Bool, _ why: String) throws { if !ok { throw Bad(why) } }
    static func main() {
        do { try run() }
        catch { fputs("CITY_X31_FIXTURE_FAIL: \(error)\n", stderr); exit(1) }
    }
    static func run() throws {
        guard CommandLine.arguments.count == 2 else { throw Bad("exact Generated directory required") }
        let fm = FileManager.default
        let temp = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try fm.createDirectory(at: temp, withIntermediateDirectories: false)
        defer { try? fm.removeItem(at: temp) }
        let root = temp.appendingPathComponent("Generated")
        try fm.copyItem(at: URL(fileURLWithPath: CommandLine.arguments[1]), to: root)
        func load() throws -> CityX31DeviceFixture { try .load(root: root) }
        let loaded = try load()
        try check(loaded.visual.archive.tileIDs == [170,171,188,189] &&
                  loaded.visual.streetCatalogue.sites.count == 140 &&
                  loaded.visual.terrain.templates.count == 4 &&
                  loaded.visual.traffic.asset(.truck).vertices.count == 700, "exact accepted visual owners")
        try check(loaded.perspective.count == 38654 && CityArchiveDigest.hex(loaded.perspective) == CityX31DeviceFixture.perspectiveSHA256 &&
                  loaded.advanced.terrainWest.count == 129503 && loaded.advanced.trafficRegistry.count == 65081 &&
                  loaded.legacy.stageAssets.world.count == 86421, "exact physical and perspective inputs")
        try check(loaded.legacy.stageAssets.terrainVertexShader == loaded.visual.terrain.vertexGLSL &&
                  loaded.legacy.stageAssets.terrainFragmentShader == loaded.visual.terrain.fragmentGLSL, "shared exact shader values")
        let fixture = try JSONSerialization.jsonObject(with: loaded.perspective) as? [String: Any]
        try check(fixture?["pin"] as? String == CityTileGrid.sourceRevision &&
                  fixture?["tree"] as? String == CityTileGrid.sourceTree, "source perspective proof")
        typealias Problem = CityX31DeviceFixture.Failure
        func own(_ expected: Problem) -> (Error)->Bool { { ($0 as? Problem) == expected } }
        var refused = 0
        func rejects(_ label: String, _ match: (Error)->Bool, _ body: () throws->Void) throws {
            do { try body() }
            catch {
                try check(match(error), label + " wrong error " + String(describing: error))
                refused += 1
                return
            }
            throw Bad("accepted " + label)
        }
        let cases: [(String, (Error)->Bool)] = [
            ("fixture-manifest.json", own(.source("fixture-manifest.json"))),
            ("perspective.json", own(.source("perspective.json"))),
            ("CityPracticeAdvancedAssetsV1/traffic-registry.json", { ($0 as? CityPracticeAdvancedResourceError) == .wrongDigest("traffic-registry.json") }),
            ("CityPracticeAdvancedAssetsV1/terrain-west.json", { ($0 as? CityPracticeAdvancedResourceError) == .wrongDigest("terrain-west.json") }),
            ("CityComposedVisualAssetsV1/CityComposedVisualManifest.json", { ($0 as? CityComposedVisualResources.Failure) == .source("CityComposedVisualManifest.json") })
        ]
        for (path, expected) in cases {
            let item = root.appendingPathComponent(path)
            let original = try Data(contentsOf: item)
            var bad = original; bad[bad.count / 2] ^= 128
            try bad.write(to: item)
            try rejects("corrupt " + path, expected) { _ = try load() }
            try original.write(to: item)
        }
        let p = root.appendingPathComponent("perspective.json"), held = temp.appendingPathComponent("hold")
        let data = try Data(contentsOf: p)
        try Data(data.dropLast()).write(to: p)
        try rejects("partial perspective", own(.size("perspective.json"))) { _ = try load() }
        try data.write(to: p)
        let extra = root.appendingPathComponent(".extra")
        try Data().write(to: extra)
        try rejects("extra outer entry", own(.layout(".extra"))) { _ = try load() }
        try fm.removeItem(at: extra); try fm.moveItem(at: p, to: held)
        try rejects("missing perspective", own(.layout("inventory"))) { _ = try load() }
        try fm.createSymbolicLink(at: p, withDestinationURL: held)
        try rejects("linked perspective", own(.layout("perspective.json"))) { _ = try load() }
        try fm.removeItem(at: p)
        try check(mkfifo(p.path, 0o600) == 0, "FIFO setup")
        try rejects("special perspective", own(.layout("perspective.json"))) { _ = try load() }
        try fm.removeItem(at: p); try fm.moveItem(at: held, to: p)
        let composed = root.appendingPathComponent("CityComposedVisualAssetsV1")
        try fm.moveItem(at: composed, to: held)
        try fm.createSymbolicLink(at: composed, withDestinationURL: held)
        try rejects("linked composed root", { ($0 as? CityComposedVisualResources.Failure) == .layout("root") }) { _ = try load() }
        try fm.removeItem(at: composed); try fm.moveItem(at: held, to: composed)
        try fm.moveItem(at: root, to: held)
        try fm.createSymbolicLink(at: root, withDestinationURL: held)
        try rejects("linked Generated", own(.layout("Generated"))) { _ = try load() }
        try fm.removeItem(at: root); try fm.moveItem(at: held, to: root)
        try fm.removeItem(at: root)
        try check(CityArchiveDigest.hex(loaded.perspective) == CityX31DeviceFixture.perspectiveSHA256 &&
                  loaded.visual.terrain.heightField.count == 2073600 &&
                  CityArchiveDigest.hex(loaded.legacy.stageAssets.world) == "4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0",
                  "retained original values")
        print("CITY_X31_FIXTURE_SWIFT_PASS negativeControls=\(refused) originalPerspectiveBytes=38654 noGPU=true")
    }
}
