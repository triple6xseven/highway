import Foundation

private struct SourceOracle: Decodable {
    struct Frame: Decodable {
        let color: UInt32?, effect: String, tech: Bool, firing: Bool, visible: Bool, eco: Bool
        let shape: Int, linear: [Float]?, count: Int
    }
    struct Car: Decodable { let id: Int; let effect: String; let color: UInt32? }
    struct Color: Decodable { let name: String; let color: UInt32? }
    struct Effect: Decodable { let id, label: String }
    let version: Int, fragmentSHA: String, rows: [Frame], variants: [Car], palette: [Color], effects: [Effect], ticks: [[Double]]
}
@main private struct NitroChecks {
    struct Unexpected: Error {}
    static func check(_ pass: Bool, _ info: String = #function) throws { if !pass { print("FAIL:",info); throw Unexpected() } }
    static func refuses(_ body: () throws -> Void, _ expected: NativeNitroError) throws {
        do { try body() } catch let e as NativeNitroError { try check(e == expected); return }
        throw Unexpected()
    }
    @MainActor static func main() throws {
        let oracle = try JSONDecoder().decode(SourceOracle.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
        try check(oracle.version == 1 && oracle.fragmentSHA == "94da7dfc8eab09bddc3a2e1e070e2d0f880e15876632071cca034282a6d4d981")
        try check(oracle.palette.count == 8 && oracle.effects.count == 5 && oracle.rows.count == 600 && oracle.variants.count == 33)
        for (c,s) in zip(oracle.palette, NativeNitroLook.palette) { try check(c.name == s.label && c.color == s.color) }
        for (e,s) in zip(oracle.effects, NativeNitroEffect.allCases) { try check(e.id == s.rawValue && e.label == s.label) }
        for f in oracle.rows {
            let style = try NativeNitroLook(color: f.color, effect: NativeNitroEffect(rawValue: f.effect)!)
            let p = try NativeNitroParameters.resolve(.init(style), tech: f.tech, firing: f.firing,
                                                      embersVisible: f.visible, eco: f.eco)
            try check(p.tint.map { [$0.x,$0.y,$0.z] } == f.linear && p.shape == f.shape && p.emberInstances == f.count)
        }
        try check(try NativeNitroLook.parseHex("#000000") == 0 && NativeNitroLook.parseHex("#Ff0430") == 0xff0430)
        try check(try NativeNitroLook(color: 0x7ef7ff, effect: .stars).summary == "Stars · Ice")
        try check(try NativeNitroLook(color: 0xff0002, effect: .hearts).summary == "Hearts · #FF0002")
        for bad in ["","000000","#abc","#12","##123456"," #123456","#１２３４５６","#𝐅𝐅𝐅𝐅𝐅𝐅","#fffffg","#ff00ffaa"] {
            try refuses({ _ = try NativeNitroLook.parseHex(bad) }, .invalidColor)
        }
        try refuses({ _ = try NativeNitroLook(color: 0x1ffffff, effect: .stock) }, .invalidColor)
        var burst = NativeNitroBurst()
        try check(burst.step(1/60) == 0); burst.play()
        for row in oracle.ticks { try check(abs(burst.step(row[0]) - row[1]) < 1e-12) }
        for dt in [-1, Double.nan, Double.infinity] { burst.play(); try check(burst.step(dt) == 0 && burst.remaining == 0) }
        burst.play(); burst.stop(); try check(burst.step(1/60) == 0)
        let tmp = FileManager.default.temporaryDirectory.appendingPathComponent("hwy-nitro-tests-" + UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: tmp) }
        let store = NativeNitroStore(directory: tmp), another = NativeNitroStore(directory: tmp)
        let folder = tmp.appendingPathComponent("Highway.NitroGarage.v1")
        for v in [-1,33,255] { try refuses({ _ = try store.load(v) }, .invalidVehicle) }
        for c in oracle.variants {
            let r = try store.load(c.id); try check(r.revision == 0 && r.look == .stock)
        }
        try check(!FileManager.default.fileExists(atPath: folder.path))
        for c in oracle.variants {
            let look = try NativeNitroLook(color: c.color, effect: NativeNitroEffect(rawValue: c.effect)!)
            let editor = try NativeNitroGarage(store: store, vehicleID: c.id)
            let first = editor.view!, changed = try editor.preview(look, using: first)
            try check(try store.load(c.id).revision == 0)
            let saved = try editor.confirm(using: changed)
            try check(saved.look == look && saved.revision == (look == .stock ? 0 : 1))
            try check(try another.load(c.id) == saved)
            try refuses({ _ = try editor.confirm(using: changed) }, .closed)
        }
        let a = try NativeNitroGarage(store: store, vehicleID: 0), b = try NativeNitroGarage(store: another, vehicleID: 0)
        let start = a.view!, black = try NativeNitroLook(color: 0, effect: .stock)
        let changed = try a.preview(black, using: start)
        try refuses({ _ = try a.confirm(using: start) }, .stale)
        try refuses({ _ = try b.preview(black, using: changed) }, .stale)
        let savedBlack = try a.confirm(using: changed)
        try check(savedBlack.look.color == 0 && savedBlack.revision == 1)
        let reset = try store.save(.stock, replacing: savedBlack)
        try check(reset.look == .stock && reset.revision == 2)
        try refuses({ _ = try b.confirm(using: b.view!) }, .conflict)
        try check(try b.cancel(using: b.view!) == .stock)
        let cancelled = try NativeNitroGarage(store: another, vehicleID: 0)
        let temp = try cancelled.preview(black, using: cancelled.view!)
        try check(try cancelled.cancel(using: temp) == .stock && store.load(0).revision == 2)
        let gone = try NativeNitroGarage(store: store, vehicleID: 0), g = gone.view!
        gone.abandon(); try refuses({ _ = try gone.confirm(using: g) }, .closed)
        let file = folder.appendingPathComponent("nitro-0.bin")
        let bytes = try Data(contentsOf: file); try check(bytes.count == 24)
        for i in bytes.indices { var bad = bytes; bad[i] ^= 0x80; try bad.write(to: file)
            try refuses({ _ = try store.load(0) }, .invalidRecord) }
        for n in [0,1,7,23,25,65536] { try Data(repeating: 0, count: n).write(to: file)
            try refuses({ _ = try store.load(0) }, .invalidRecord) }
        // Scope/length/revision/unknown-effect checks do not depend on a bad CRC.
        func repaired(_ b: Data) -> Data {
            var c = ~UInt32(0)
            for x in b.prefix(20) { c ^= UInt32(x); for _ in 0..<8 { c = (c >> 1) ^ ((c & 1 == 1) ? 0xedb88320 : 0) } }
            var b=b;c = ~c; for n in 0..<4 { b[20+n] = UInt8(truncatingIfNeeded: c >> ((3-n)*8)) }; return b
        }
        for (offset,value): (Int,UInt8) in [(0,1),(4,2),(5,32),(6,5),(7,2),(15,0),(16,1),(19,1)] {
            var bad=bytes;bad[offset]=value;try repaired(bad).write(to:file)
            try refuses({ _ = try store.load(0) },.invalidRecord)
        }
        var maxed=bytes; for i in 8...15 {maxed[i]=255}; try repaired(maxed).write(to:file)
        let limit=try store.load(0);try check(limit.revision == .max)
        try refuses({_ = try store.save(black,replacing:limit)},.exhausted)
        try bytes.write(to: file)
        try check(try store.load(0) == reset)
        print("NATIVE_NITRO_PASS frames=\(oracle.rows.count) cars=\(oracle.variants.count) ticks=\(oracle.ticks.count) corruptOrMalformedRecords=38 staleCAS=true previewWrites=0 cancelWrites=0 implicitBursts=0 runtimeInstalled=false")
    }
}
