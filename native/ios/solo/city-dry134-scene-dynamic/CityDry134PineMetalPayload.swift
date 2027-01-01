import Foundation

/// Authenticated immutable original pine Float32 GPU *input bytes* only.
/// No GPU pipeline, encoder, textures, buffer allocation or presentation.
/// Existing stock palmCityStockVertex/Fragment read `float3 position` and
/// `float4 color`: supply a distinct vertex descriptor float3@0,float4@12,
/// stride28, preserving original authored linear Float32 RGB exactly. Alpha
/// is the unused constant1, no quantization or sRGB double conversion.
struct CityDry134PineMetalPayload {
    enum Failure:Error {case source,layout}
    static let vertexCount=120,vertexStride=28,indexCount=180,indexStride=2
    static let vertexSHA="f7bd1998d3ee096846b7e240522ec590b64c076fe6242f68768f9369c68ca515"
    static let indexSHA="2cf1e1c611f174610d6b45b7fee5c2c21b60ecb067d2c45895f949403c2e9de7"
    static let payloadSHA="669d37462e26ecc36399a87aef776aa3eed013352635928ce8e2de01b28a126b"
    static let vertexEntry="palmCityStockVertex",fragmentEntry="palmCityStockFragment"
    static let pinnedOriginalMetalSourceSHA="f5d311352a00ca9bda1e8c653fd8ae2f7f8b12d6e51ce7901999f66b4a541e2a"
    let vertices,indices:Data
    private init(vertices:Data,indices:Data){self.vertices=vertices;self.indices=indices}
    static func pack(_ source:CityDry134PineSource)throws->Self {
        let d=source.originalGeometry
        guard d.count==3720,CityArchiveDigest.hex(d)==CityDry134PineSource.geometrySHA else{throw Failure.source}
        var vertices=Data();vertices.reserveCapacity(vertexCount*vertexStride)
        try d.withUnsafeBytes{raw in
            func value(_ offset:Int)->Float{Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:offset,as:UInt32.self)))}
            for i in 0..<vertexCount {
                let a=12*i,b=1920+12*i
                guard (0..<3).allSatisfy({value(a+4*$0).isFinite&&(0...1).contains(value(b+4*$0))})else{throw Failure.layout}
                vertices.append(contentsOf:UnsafeRawBufferPointer(rebasing:raw[a..<a+12]));vertices.append(contentsOf:UnsafeRawBufferPointer(rebasing:raw[b..<b+12]))
                // Little-endian Float32(1.0) is exact and shader ignores a.
                vertices.append(contentsOf:[0,0,128,63])
            }
            for i in 0..<indexCount{let ix=UInt16(littleEndian:raw.loadUnaligned(fromByteOffset:3360+2*i,as:UInt16.self));guard ix<vertexCount else{throw Failure.layout}}
        }
        let indices=d.subdata(in:3360..<3720)
        guard vertices.count==vertexCount*vertexStride,indices.count==indexCount*indexStride,
              CityArchiveDigest.hex(vertices)==vertexSHA,CityArchiveDigest.hex(indices)==indexSHA,CityArchiveDigest.hex(vertices+indices)==payloadSHA else{throw Failure.source}
        return .init(vertices:vertices,indices:indices)
    }
}
