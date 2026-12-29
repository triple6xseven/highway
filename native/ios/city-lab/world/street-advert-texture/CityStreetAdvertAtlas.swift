import Foundation

/// Authenticated texture resource, not authority to draw a street site or a full material.
enum CityStreetAtlasError: Error { case foreignResource, invalidMip, unsupportedMaterial, invalidUV, missingDeviceResource }
struct CityStreetAtlasLevel: Decodable { let level, width, height, offset, bytes: Int }
private struct CityStreetAtlasLayout: Decodable { let levels: [CityStreetAtlasLevel] }
final class CityStreetAdvertAtlas {
    static let sourceRevision = "9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceFragment = "34f639426f775100e55212fb479c255af5b176ac06dc0291f6efd568885c7ffc"
    static let descriptorSHA256 = "7886183fe27219ce4de1853745abd608f6b57d5d57c5aacba9edf629d3595453"
    static let atlasSHA256 = "693f2fc9a76a24571bcd6dc91a64e9260a694bffbddf911b26aa16e358b6bbe9"
    let levels: [CityStreetAtlasLevel]
    private let texels: Data
    init(descriptor: Data, payload: Data) throws {
        guard descriptor.count == 2860, payload.count == 2796204 else { throw CityStreetAtlasError.foreignResource }
        // Force private, zero-based snapshots before validating. No per-frame copies or hashing.
        let d = descriptor.withUnsafeBytes { Data($0) }, p = payload.withUnsafeBytes { Data($0) }
        guard CityArchiveDigest.hex(d) == Self.descriptorSHA256, CityArchiveDigest.hex(p) == Self.atlasSHA256 else { throw CityStreetAtlasError.foreignResource }
        let levels = try JSONDecoder().decode(CityStreetAtlasLayout.self, from: d).levels
        var offset = 0
        guard levels.count == 11 else { throw CityStreetAtlasError.invalidMip }
        for (i,l) in levels.enumerated() {
            let w = max(1,512 >> i), h = max(1,1024 >> i)
            guard l.level == i, l.width == w, l.height == h, l.offset == offset, l.bytes == w*h*4 else { throw CityStreetAtlasError.invalidMip }
            offset += l.bytes
        }
        guard offset == p.count else { throw CityStreetAtlasError.invalidMip }
        self.levels = levels; self.texels = p
    }
    func withMip<Result>(_ i: Int, _ body: (CityStreetAtlasLevel, UnsafeRawBufferPointer) throws -> Result) throws -> Result {
        guard levels.indices.contains(i) else { throw CityStreetAtlasError.invalidMip }
        let l = levels[i]
        return try texels.withUnsafeBytes { buffer in try body(l,UnsafeRawBufferPointer(rebasing:buffer[l.offset..<(l.offset+l.bytes)])) }
    }
    // Only the source street fragment's advert path. No false permission for other texture consumers.
    static func uv(assetID: String, materialKind: UInt8, tile: SIMD2<Float>) throws -> SIMD2<Float> {
        guard assetID == "city.street.kiosk", materialKind == 3 else { throw CityStreetAtlasError.unsupportedMaterial }
        guard tile.x.isFinite && tile.y.isFinite else { throw CityStreetAtlasError.invalidUV }
        return SIMD2<Float>(tile.x, 1 - (5 + 1 - tile.y) * 0.125)
    }
}
