import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

@main enum ResourceChecks {
    struct Bad: Error, CustomStringConvertible { let description: String; init(_ s: String) { description = s } }
    static func check(_ ok: Bool, _ why: String) throws { if !ok { throw Bad(why) } }
    static func run() throws {
        guard CommandLine.arguments.count == 3 else { throw Bad("expected exact context and City asset roots") }
        let fm = FileManager.default, dir = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try fm.createDirectory(at: dir, withIntermediateDirectories: false)
        defer { try? fm.removeItem(at: dir) }
        let ctx = dir.appendingPathComponent("CityTerrainVisualContextV1")
        let city = dir.appendingPathComponent("CityPracticeAssets")
        try fm.copyItem(at: URL(fileURLWithPath: CommandLine.arguments[1]), to: ctx)
        try fm.copyItem(at: URL(fileURLWithPath: CommandLine.arguments[2]), to: city)
        func load() throws -> CityTerrainVisualResource { try .load(contextRoot: ctx, cityAssetsRoot: city) }
        let first = try load()
        try check(first.templates.map(\.vertexCount) == [4,441,197,112] &&
                  first.templates.map(\.indexCount) == [6,2400,936,426] &&
                  first.templates.map(\.vertexOffsetBytes) == [0,48,5340,7704] &&
                  first.templates.map(\.indexOffsetBytes) == [0,12,4812,6684], "typed template ranges")
        try check(first.vertices.count == 9048 && first.indices.count == 7536 &&
                  first.heightField.count == 720 * 720 * 4, "shared typed payload size")
        try check(first.textures.map(\.id) == ["bendField", "gardens", "rough", "cityInk", "tideMap"] &&
                  first.textures.map(\.width) == [720,96,512,1024,192] &&
                  first.textures.map(\.height) == [1,96,512,1024,192] &&
                  first.textures.map(\.mipmaps) == [false,false,true,true,true] &&
                  first.textures.map(\.min) == ["nearest","linear","linear-mipmap-linear","linear-mipmap-linear","linear-mipmap-linear"] &&
                  first.textures.reduce(0, { $0 + $1.bytes.count }) == 5_430_080, "original material identity/shape")
        let repr = String(decoding: first.vertexGLSL, as: UTF8.self)
        try check(repr.contains("heightField") && first.fragmentGLSL.count == 28_162, "original shader source")
        var rejected = 0
        func refuses(_ label: String, _ match: (Error) -> Bool, _ test: () throws -> Void) throws {
            do { try test() }
            catch { try check(match(error), "unexpected failure for " + label + ": " + String(describing:error)); rejected += 1; return }
            throw Bad("accepted " + label)
        }
        typealias Problem = CityTerrainVisualResource.Failure
        func fails(_ p: Problem) -> (Error) -> Bool { { ($0 as? Problem) == p } }
        func replace(_ url: URL, _ bytes: Data, _ body: () throws -> Void) throws {
            let original = try Data(contentsOf: url)
            try bytes.write(to: url)
            try body()
            try original.write(to: url)
        }
        let manifest = ctx.appendingPathComponent("TerrainVisualContextManifest.json")
        let text = try String(contentsOf: manifest, encoding: .utf8)
        for (old,new) in [("9c9b6057e748", "9c9b6057e749"), ("\"patchCount\":1296","\"patchCount\":1297"),
                          ("HeightField.r32f","HeightField.r33f")] {
            let changed = text.replacingOccurrences(of: old, with: new)
            try check(text != changed && text.utf8.count == changed.utf8.count, "manifest mutant setup")
            try replace(manifest, Data(changed.utf8)) {
                try refuses("same-size manifest " + old, fails(.digest(manifest.lastPathComponent))) { _ = try load() }
            }
        }
        let names = ["TerrainLODVertices.bin","TerrainLODIndices.bin","HeightField.r32f","TerrainRegions.bin"]
        let materials = ["textures/bendField.bin","textures/gardens.bin","textures/rough.bin","textures/cityInk.bin",
                         "textures/tideMap.bin","terrain/TerrainVertex.glsl","terrain/TerrainFragment.glsl"]
        for file in names + materials {
            let url = (names.contains(file) ? ctx : city).appendingPathComponent(file)
            var bytes = try Data(contentsOf: url)
            bytes[bytes.count / 2] ^= 0x80
            let expected: (Error) -> Bool = file == "TerrainRegions.bin"
                ? { ($0 as? CityTerrainVisualSelectionError) == .unsupportedMetadata } : fails(.digest(url.lastPathComponent))
            try replace(url, bytes) { try refuses(file + " byte", expected) { _ = try load() } }
        }
        let small = ctx.appendingPathComponent("TerrainLODIndices.bin")
        let original = try Data(contentsOf: small)
        for b in [Data(original.dropLast()), original + Data([0])] {
            try replace(small, b) { try refuses("incorrect file length", fails(.size(small.lastPathComponent))) { _ = try load() } }
        }
        // A self-consistent caller cannot issue its own digest or manifest.
        var forged = try Data(contentsOf: small)
        forged[0] ^= 8
        let sha = CityArchiveDigest.hex(forged)
        let forgedReceipt = text.replacingOccurrences(of: CityArchiveDigest.hex(original), with: sha)
        try check(text != forgedReceipt, "forged source receipt setup")
        try replace(small, forged) { try replace(manifest, Data(forgedReceipt.utf8)) {
            try refuses("self-issued receipt", fails(.digest(manifest.lastPathComponent))) { _ = try load() }
        }}
        let extra = ctx.appendingPathComponent(".extra")
        try Data().write(to: extra)
        try refuses("unexpected hidden file", fails(.layout("context inventory"))) { _ = try load() }
        try fm.removeItem(at: extra)
        let hold = dir.appendingPathComponent("hold")
        try fm.moveItem(at: small, to: hold)
        try refuses("missing context file", fails(.layout("context inventory"))) { _ = try load() }
        try fm.createSymbolicLink(at: small, withDestinationURL: hold)
        try refuses("symlinked context leaf", fails(.layout(small.lastPathComponent))) { _ = try load() }
        try fm.removeItem(at: small)
        let p = mkfifo(small.path, 0o600)
        try check(p == 0, "test FIFO creation")
        try refuses("special file", fails(.layout(small.lastPathComponent))) { _ = try load() }
        try fm.removeItem(at: small); try fm.moveItem(at: hold, to: small)
        for url in [city.appendingPathComponent("terrain"),city.appendingPathComponent("textures"),ctx,city] {
            try fm.moveItem(at: url, to: hold)
            try fm.createSymbolicLink(at: url, withDestinationURL: hold)
            try refuses("symlinked directory " + url.lastPathComponent, fails(.layout(url.lastPathComponent))) { _ = try load() }
            try fm.removeItem(at: url); try fm.moveItem(at: hold, to: url)
        }
        let view = CityTerrainVisualInput(x: 0,z: 120,eye: [0,5,120],
                planes: [[1,0,0,500],[-1,0,0,500],[0,1,0,500],[0,-1,0,500],[0,0,1,500],[0,0,-1,500]],
                reach:305.76,width:896,height:414,tick:1)
        let rows = try first.selection.select(view)
        try check(rows.count == 8 && rows.reduce(0, { $0 + $1.rows.count }) > 0, "admitted region selector")
        let loadedHeight = CityArchiveDigest.hex(first.heightField)
        try fm.removeItem(at: ctx); try fm.removeItem(at: city)
        let after = try first.selection.select(view)
        try check(after.map(\.rows) == rows.map(\.rows) && first.templates.count == 4 &&
                  CityArchiveDigest.hex(first.heightField) == loadedHeight &&
                  loadedHeight == "d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090" &&
                  CityArchiveDigest.hex(first.textures[3].bytes) == "9ca358007a06222b6d6d1a3042f94d54b0891b2420ce0ab94cf8b3cebc8dd227",
                  "retained admitted bytes and selector")
        print("CITY_VISUAL_RESOURCE_PASS templates=4 sourceTextures=5 contextPayload=2131656 sourceTextureBytes=5430080 exactNegativeControls=\(rejected) selectedRows=\(rows.reduce(0, { $0 + $1.rows.count })) noDraw=true")
    }
    static func main() { do { try run() } catch { fputs("CITY_VISUAL_RESOURCE_FAIL: \(error)\n", stderr); exit(1) } }
}
