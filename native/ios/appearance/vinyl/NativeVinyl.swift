import Foundation

enum VinylFault: Error { case invalid, limit, conflict, inactive, scope, io }

/// Original src/vinyl.js array layout is the persistent/wire identity (not a localized motif name).
struct VinylLayer: Codable, Equatable {
    let motif, face, x, y, width, angle, rgb: Int
    let label: String?
    init(_ motif: Int, _ face: Int, _ x: Int, _ y: Int, _ width: Int, _ angle: Int, _ rgb: Int, _ label: String? = nil) throws {
        guard (0..<28).contains(motif), (0..<6).contains(face), (0...1000).contains(x), (0...1000).contains(y),
              (2...160).contains(width), (-180...180).contains(angle), (0...0xffffff).contains(rgb),
              (motif == 16) == (label != nil) else { throw VinylFault.invalid }
        if let label, !label.utf8.elementsEqual(Self.words(label).utf8) { throw VinylFault.invalid }
        self.motif = motif; self.face = face; self.x = x; self.y = y
        self.width = width; self.angle = angle; self.rgb = rgb; self.label = label
    }
    static func words(_ input: String) -> String {
        var result = String.UnicodeScalarView()
        for scalar in input.unicodeScalars {
            let v = scalar.value
            if v < 32 || (127...159).contains(v) || (0x202a...0x202e).contains(v) || (0x2066...0x2069).contains(v) { continue }
            result.append(scalar)
            if result.count == 20 { break }
        }
        return String(result)
    }
    static func == (l: Self, r: Self) -> Bool {
        guard l.motif == r.motif, l.face == r.face, l.x == r.x, l.y == r.y, l.width == r.width,
              l.angle == r.angle, l.rgb == r.rgb else { return false }
        switch (l.label, r.label) {
        case (let a?, let b?): return a.utf8.elementsEqual(b.utf8)
        case (nil,nil): return true
        default: return false
        }
    }
    init(from decoder: Decoder) throws {
        var c = try decoder.unkeyedContainer()
        guard c.count == 7 || c.count == 8 else { throw VinylFault.invalid }
        let m = try c.decode(Int.self), f = try c.decode(Int.self), x = try c.decode(Int.self), y = try c.decode(Int.self)
        let w = try c.decode(Int.self), a = try c.decode(Int.self), col = try c.decode(Int.self)
        let label = c.isAtEnd ? nil : try c.decode(String.self)
        try self.init(m,f,x,y,w,a,col,label)
    }
    func encode(to encoder: Encoder) throws {
        var c = encoder.unkeyedContainer()
        for i in [motif,face,x,y,width,angle,rgb] { try c.encode(i) }
        if let label { try c.encode(label) }
    }
    static func new(motif: Int, face: Int) throws -> Self {
        let wide = [2,4,5,6,9,11,15,21,22,25,27].contains(motif)
        return try Self(motif,face,face == 3 ? 164 : 500,face < 3 ? 610 : 500,
                        wide ? 52 : face >= 4 ? 19 : 14,face == 3 ? 90 : 0,0xfdf6ee,motif == 16 ? "AFTERGLOW" : nil)
    }
    func changed(face f: Int) throws -> Self {
        if f == face { return self }
        return try Self(motif,f,f == 3 ? 166 : face == 3 ? 500 : x,f == 3 ? 500 : face == 3 ? (f < 3 ? 610 : 500) : y,
                        width,f == 3 ? 90 : face == 3 ? 0 : angle,rgb,label)
    }
}

struct VinylPlacement: Equatable {
    let face, clipX, clipY, clipWidth, clipHeight: Int
    let tx, ty, rotation, sx, sy: Double
}

enum NativeVinyl {
    static let maxLayers = 1024 // Native authoring budget, never silently truncate larger web masters.
    static let maxWireBytes = 65537, maxVectorLayers = 96
    static let panes = [[0,0,512,128],[0,0,512,128],[0,128,512,128],[0,256,512,192],[0,448,256,64],[256,448,256,64]]
    static func placements(_ l: VinylLayer) -> [VinylPlacement] {
        (l.face == 0 ? [1,2] : [l.face]).map { f in
            let p = panes[f], mirror = l.face == 0 && f == 2, k = Double(p[2]*l.width)/10000
            return .init(face:f,clipX:p[0]+1,clipY:p[1]+1,clipWidth:p[2]-2,clipHeight:p[3]-2,
                         tx:Double(p[0])+Double((mirror ? 1000-l.x : l.x)*p[2])*0.001,
                         ty:Double(p[1])+Double(l.y*p[3])*0.001,rotation:Double(mirror ? -l.angle : l.angle) * .pi / 180,
                         sx:mirror && l.motif != 16 && l.motif != 27 ? -k : k,sy:k)
        }
    }
    static func json<T: Encodable>(_ value:T) throws -> Data {
        let enc = JSONEncoder(); enc.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]; return try enc.encode(value)
    }
    static func printID(_ id: String) -> Bool {
        id.utf8.count == 16 && id.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) }
    }
    enum Wire: Equatable { case vectors([VinylLayer]), runs(side: Int, triples: Data) }
    /// Mirror the source's UTF-16 vector limit. Bound native UTF-8 before parsing.
    static func decodeWire(_ text: String) throws -> Wire {
        guard !text.isEmpty, text.utf8.count <= 3*maxWireBytes, text.utf16.count <= maxWireBytes else { throw VinylFault.limit }
        if text.utf8.first == 91 {
            guard text.utf16.count <= 12288 else { throw VinylFault.limit }
            let layers = try JSONDecoder().decode([VinylLayer].self, from:Data(text.utf8))
            guard (1...96).contains(layers.count) else { throw VinylFault.invalid }
            return .vectors(layers)
        }
        let c = Array(text.utf8)
        guard (49...maxWireBytes).contains(c.count), (48...50).contains(c[0]), c.count % 4 == 1,
              c.dropFirst().allSatisfy({ (65...90).contains($0) || (97...122).contains($0) || (48...57).contains($0) || $0 == 43 || $0 == 47 }),
              let packed = Data(base64Encoded:Data(c.dropFirst())), packed.count % 3 == 0 else { throw VinylFault.invalid }
        let side = [512,256,128][Int(c[0]-48)]
        var pixels = 0
        for i in stride(from:0,to:packed.count,by:3) { pixels += Int(packed[i])+1; guard pixels <= side*side else { throw VinylFault.invalid } }
        guard pixels == side*side else { throw VinylFault.invalid }
        return .runs(side:side,triples:packed)
    }
    static func vectorWire(_ layers:[VinylLayer]) throws -> String {
        guard (1...maxVectorLayers).contains(layers.count) else { throw VinylFault.limit }
        let text = String(decoding:try json(layers),as:UTF8.self)
        guard text.utf16.count <= 12288 else { throw VinylFault.limit }
        return text
    }
    /// Native caller provides an exact unpremultiplied RGBA8 side from its own rasterizer.
    /// No implicit downsample, lossy master replacement, network messages or unbounded allocation.
    static func rasterWire(rgba: Data, side:Int) throws -> String {
        guard let level = [512,256,128].firstIndex(of:side), rgba.count == side*side*4 else { throw VinylFault.invalid }
        var bytes = Data(), last = -1, n = 0
        func flush() throws {
            if n == 0 { return }
            guard bytes.count <= 49152-3 else { throw VinylFault.limit }
            bytes.append(UInt8(n-1)); bytes.append(UInt8(last >> 8)); bytes.append(UInt8(last & 255))
        }
        for i in stride(from:0,to:rgba.count,by:4) {
            let j = rgba.startIndex + i
            let a = Int(rgba[j+3]), hi = (Int(rgba[j]) & 240) << 8, mid = (Int(rgba[j+1]) & 240) << 4
            let w = a < 8 ? 0 : hi | mid | (Int(rgba[j+2]) & 240) | max(1,a >> 4)
            if last != w || n == 256 { try flush(); n = 0; last = w }
            n += 1
        }
        try flush()
        return String(level) + bytes.base64EncodedString()
    }
}
