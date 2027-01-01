import Foundation

/// Authenticated static invariant of the original Build57 vertex source.
/// No terrain source selection, material modification, cache or drawable
/// authority. Unknown or noncanonical origins retain the original shader.
struct CityTerrainZeroCertificate {
    static let sourceManifestSHA="72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4"
    static let fullSourceTileProofSHA="17b7fed4604b338d8cb8dbdd627e1d88021d1556991ba07df4374860a966bc19"
    static let bitsetSHA="47cae1b230e4ca3e7b96d6e4a180a27a65f63dce6525c078189e457a1af6b4d3"
    private static let bits:[UInt64]=[
        0xf803cc3000000000,0x03c00fff803c00ff,0xc007ff803c00fff8,0x07ffc03c007ffc03,
        0xfffffc007ffe07c0,0xfffc007fffffc007,0xfcc3ffffffc80fff,0x80fffffffc3fffff,
        0xfffffff00fffffff,0xffffe00fffffff00,0xffe007fffffe007f,0xe007fffffe007fff,
        0x0fffffff007fffff,0x0000000000000000,0x0000000000000000,0x0000000000000000,
        0x0000000000000000,0x0000000000000000,0x0000000000000000,0x0000000000000000,
        0x0000000000000000
    ]
    /// A caller must own the already authenticated immutable resource. In
    /// current Build57 CityTerrainVisualResource has a private initializer
    /// and verifies exact source texture, region, template, manifest bytes.
    /// A future manifest change always disables this static proof.
    static func supportsManifest(_ actual:String)->Bool {actual==sourceManifestSHA}
    static func supports(origin q:SIMD2<Float>)->Bool {
        guard q.x.isFinite,q.y.isFinite,abs(q.x)<=4320,abs(q.y)<=4320,
              q.x.rounded(.towardZero)==q.x,q.y.rounded(.towardZero)==q.y else{return false}
        func axis(_ a:Float)->Int? {
            let x=Int(a),wrapped=((x+1080)%2160+2160)%2160-1080
            let p=wrapped+1050
            guard (0..<2160).contains(p),p%60==0 else{return nil}
            return p/60
        }
        guard let x=axis(q.x),let z=axis(q.y)else{return false}
        let tile=z*36+x
        return bits[tile/64]&(UInt64(1) << UInt64(tile%64)) != 0
    }
    static func supportsBatch(_ q:[SIMD2<Float>])->Bool {
        !q.isEmpty && q.count<=361 && q.allSatisfy{supports(origin:$0)}
    }
}
