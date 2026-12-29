import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

@main enum ComposedVisualChecks {
    struct Bad: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }
    static func check(_ condition: Bool, _ why: String) throws { if !condition { throw Bad(why) } }
    static func main() {
        do { try run() }
        catch { fputs("CITY_COMPOSED_VISUAL_FAIL: \(error)\n", stderr); exit(1) }
    }
    static func run() throws {
        guard CommandLine.arguments.count == 2 else { throw Bad("exact staged composition required") }
        let fm = FileManager.default
        let temp = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try fm.createDirectory(at: temp, withIntermediateDirectories: false)
        defer { try? fm.removeItem(at: temp) }
        let root = temp.appendingPathComponent(CityComposedVisualResources.rootName)
        try fm.copyItem(at: URL(fileURLWithPath: CommandLine.arguments[1]), to: root)
        func load() throws -> CityComposedVisualResources { try .load(root: root) }
        let resources = try load()
        try check(resources.archive.tileIDs == [170,171,188,189] &&
                  resources.streetCatalogue.sites.count == 140, "original local owner bounds")
        try check(resources.traffic.asset(.sedan).vertices.count == 372 &&
                  resources.traffic.asset(.truck).vertices.count == 700, "original traffic geometry")
        try check(resources.street.manifest.models.count == 19 &&
                  resources.street.manifest.geometry.vertexCount == 8880 &&
                  resources.street.manifest.geometry.indexCount == 13320, "original street geometry")
        try check(resources.terrain.heightField.count == 2_073_600 && resources.terrain.templates.count == 4 &&
                  resources.terrain.textures.count == 5 && resources.adverts.levels.count == 11, "original textures and shared LOD")
        let kiosk = try resources.street.model(assetID: "city.street.kiosk")
        try check(kiosk.vertexCount == 1276, "source asset map")
        let atlas = try resources.adverts.withMip(0) { level, bytes in
            try check(level.width == 512 && level.height == 1024, "base advert dimensions"); return CityArchiveDigest.hex(Data(bytes))
        }
        let input = CityTerrainVisualInput(x:0,z:120,eye:[0,5,120],
                planes:[[1,0,0,500],[-1,0,0,500],[0,1,0,500],[0,-1,0,500],[0,0,1,500],[0,0,-1,500]],
                reach:305.76,width:896,height:414,tick:1)
        let bins = try resources.terrain.selection.select(input)
        let visible = bins.flatMap(\.rows)
        try check(visible.count == 112 && visible.contains { !CityTileGrid.scopeIDs.contains($0.owner) }, "visual context independently exceeds physical scope")

        var refused = 0
        func rejects(_ label: String, _ match: (Error) -> Bool, _ body: () throws -> Void) throws {
            do { try body() }
            catch { try check(match(error), label + " wrong error " + String(describing: error)); refused += 1; return }
            throw Bad("accepted " + label)
        }
        typealias Problem = CityComposedVisualResources.Failure
        func own(_ expected: Problem) -> (Error) -> Bool { { ($0 as? Problem) == expected } }
        func replace(_ url: URL, _ bytes: Data, _ body: () throws -> Void) throws {
            let original = try Data(contentsOf: url)
            try bytes.write(to: url); try body(); try original.write(to: url)
        }
        let receipt = root.appendingPathComponent(CityComposedVisualResources.receiptName)
        let originalReceipt = try String(contentsOf: receipt, encoding: .utf8)
        let wrong = originalReceipt.replacingOccurrences(of: "9c9b6057e748", with: "9c9b6057e749")
        try check(wrong != originalReceipt && wrong.utf8.count == originalReceipt.utf8.count, "receipt mutant setup")
        try replace(receipt, Data(wrong.utf8)) { try rejects("wrong source receipt", own(.source(receipt.lastPathComponent))) { _ = try load() } }
        let scenarios: [(String, (Error) -> Bool)] = [
            ("CityTerrainVisualContextV1/HeightField.r32f", { ($0 as? CityTerrainVisualResource.Failure) == .digest("HeightField.r32f") }),
            ("CityPracticeAssets/textures/rough.bin", { ($0 as? CityTerrainVisualResource.Failure) == .digest("rough.bin") }),
            ("CityPracticeAssets/world/HeliosOrbitalTiles.json", own(.source("CityPracticeAssets/world/HeliosOrbitalTiles.json"))),
            ("MovingTraffic/moving-mesh.bin", { ($0 as? CityTrafficMeshError) == .unsupportedSource }),
            ("StreetMeshes/street-mesh-catalog.v1.json", { ($0 as? CityStreetMeshError) == .unsupportedSource }),
            ("StreetMeshes/StreetMeshes.native.bin", { ($0 as? CityStreetMeshError) == .invalidPayload }),
            ("StreetMeshes/StreetMaterial.source.bin", { ($0 as? CityStreetMeshError) == .invalidPayload }),
            ("StreetAdvertAtlas/street-atlas.v1.json", { $0 is CityStreetAtlasError }),
            ("StreetAdvertAtlas/StreetAdverts.rgba8", { $0 is CityStreetAtlasError }),
            ("CityPracticeAssets/world/PalmPlacements.json", own(.source("CityPracticeAssets/world/PalmPlacements.json"))),
            ("CityPracticeAssets/terrain/TerrainVertices.bin", own(.source("CityPracticeAssets/terrain/TerrainVertices.bin"))),
            ("V8-LICENSE.txt", own(.source("V8-LICENSE.txt")))
        ]
        for (path, expected) in scenarios {
            let file = root.appendingPathComponent(path)
            var bytes = try Data(contentsOf: file); bytes[bytes.count / 2] ^= 0x80
            try replace(file, bytes) { try rejects("corrupt " + path, expected) { _ = try load() } }
        }
        let p = "MovingTraffic/moving-mesh.bin", mesh = root.appendingPathComponent(p)
        let content = try Data(contentsOf: mesh)
        for partial in [Data(content.dropLast()), content + Data([0])] {
            try replace(mesh, partial) { try rejects("wrong mesh length", own(.size(mesh.lastPathComponent))) { _ = try load() } }
        }
        var fake = content; fake[0] ^= 1
        let fakeReceipt = originalReceipt.replacingOccurrences(of: CityTrafficMeshArchive.sourceSHA256, with: CityArchiveDigest.hex(fake))
        try check(fakeReceipt != originalReceipt, "forged receipt setup")
        try replace(mesh, fake) { try replace(receipt, Data(fakeReceipt.utf8)) {
            try rejects("forged matching receipt and mesh", own(.source(receipt.lastPathComponent))) { _ = try load() }
        }}
        let extra = root.appendingPathComponent(".extra")
        try Data().write(to: extra); try rejects("extra package entry", own(.layout(".extra"))) { _ = try load() }; try fm.removeItem(at: extra)
        let hold = temp.appendingPathComponent("hold")
        try fm.moveItem(at: mesh, to: hold)
        try rejects("missing package entry", own(.layout("inventory"))) { _ = try load() }
        try fm.createSymbolicLink(at: mesh, withDestinationURL: hold)
        try rejects("symlinked mesh", own(.layout(mesh.lastPathComponent))) { _ = try load() }
        try fm.removeItem(at: mesh)
        try check(mkfifo(mesh.path, 0o600) == 0, "FIFO setup")
        try rejects("special mesh", own(.layout(mesh.lastPathComponent))) { _ = try load() }
        try fm.removeItem(at: mesh); try fm.moveItem(at: hold, to: mesh)
        for path in ["StreetAdvertAtlas","CityPracticeAssets","CityTerrainVisualContextV1"] {
            let folder = root.appendingPathComponent(path)
            try fm.moveItem(at: folder, to: hold)
            try fm.createSymbolicLink(at: folder, withDestinationURL: hold)
            try rejects("linked folder " + path, own(.layout(path))) { _ = try load() }
            try fm.removeItem(at: folder); try fm.moveItem(at: hold, to: folder)
        }
        try fm.moveItem(at: root, to: hold)
        try fm.createSymbolicLink(at: root, withDestinationURL: hold)
        try rejects("linked root", own(.layout("root"))) { _ = try load() }
        try fm.removeItem(at: root); try fm.moveItem(at: hold, to: root)
        try fm.removeItem(at: root)
        // No resource path is needed after admission, including exact
        // periodic heights, street keys or advert mip bytes.
        let again = try resources.terrain.selection.select(input)
        let atlasAgain = try resources.adverts.withMip(0) { _, bytes in CityArchiveDigest.hex(Data(bytes)) }
        try check(again.flatMap(\.rows) == visible && atlasAgain == atlas &&
                  resources.traffic.asset(.truck).vertices.count == 700 &&
                  resources.streetCatalogue.sites.count == 140, "immutable resource lifetime")
        print("CITY_COMPOSED_VISUAL_PASS physicsTiles=4 visualPatches=1296 selectedPatches=\(visible.count) streetSites=140 sharedStreetModels=19 trafficModels=2 negativeControls=\(refused) noDraw=true")
    }
}
