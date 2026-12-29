import Foundation

enum CityTerrainContextDrawError: Error { case shape, stale, unsupported, gpu }

/// CPU staging only. Keeps the source scan order and original IEEE-754 origins.
/// No stage authority, cache revivals, camera inference or GPU submission.
struct CityTerrainContextDrawPlan {
    struct Batch {
        let bin: Int
        let origins: [SIMD2<Float>]
        let vertexOffset, indexOffset, indexCount, vertexCount: Int
        var templateIndex: Int { bin % 4 }
        var outer: Bool { bin >= 4 }
    }
    let batches: [Batch]
    init(_ bins: [CityTerrainVisualBin], mesh: CityTerrainVisualResource) throws {
        guard bins.count == 8 else { throw CityTerrainContextDrawError.shape }
        var batches = [Batch]()
        for (i, bin) in bins.enumerated() {
            // At maximum source reach (464+42.6 m), each axis visits <=19
            // centres. The entire source search is <=361 origins; each bin
            // therefore fits setVertexBytes' 4 KiB limit without chunking.
            guard bin.index == i, bin.rows.count <= 361 else { throw CityTerrainContextDrawError.shape }
            if bin.rows.isEmpty { continue }
            let origins = bin.rows.map { SIMD2(Float(bitPattern: $0.worldXWord), Float(bitPattern: $0.worldZWord)) }
            let descriptor = mesh.templates[i % 4]
            batches.append(.init(bin: i, origins: origins, vertexOffset: descriptor.vertexOffsetBytes,
                                 indexOffset: descriptor.indexOffsetBytes, indexCount: descriptor.indexCount, vertexCount: descriptor.vertexCount))
        }
        guard batches.reduce(0, { $0 + $1.origins.count }) <= 361 else { throw CityTerrainContextDrawError.shape }
        self.batches = batches
    }
}

/// Three r187, WebGL frustum plane order (right,left,bottom,top,far,near).
/// Qualify the Double source matrix BEFORE packing Float32 GPU uniforms.
/// This prevents accidentally drawing camera B with current camera A's
/// selection just because the two have the same size, eye and clock.
enum CityTerrainContextClip {
    static func pack(_ columns: [SIMD4<Double>], planes: [[Double]]) throws -> [SIMD4<Float>] {
        guard columns.count == 4, planes.count == 6,
              columns.allSatisfy({ col in (0..<4).allSatisfy { col[$0].isFinite && abs(col[$0]) <= 1e8 } })
        else { throw CityTerrainContextDrawError.unsupported }
        let combinations: [(Int,Double)] = [(0,-1),(0,1),(1,1),(1,-1),(2,-1),(2,1)]
        for (i,pair) in combinations.enumerated() {
            let raw = columns.map { $0.w + pair.1 * $0[pair.0] }
            let magnitude = sqrt(raw[0]*raw[0] + raw[1]*raw[1] + raw[2]*raw[2])
            guard planes[i].count == 4, magnitude > 0, magnitude.isFinite else { throw CityTerrainContextDrawError.unsupported }
            let reciprocal = 1 / magnitude
            for j in 0..<4 {
                let v = raw[j]*reciprocal, expected = planes[i][j]
                guard v.isFinite && expected.isFinite && abs(v-expected) <= 32*Double.ulpOfOne*max(1,abs(expected))
                else { throw CityTerrainContextDrawError.unsupported }
            }
        }
        return columns.map { SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w)) }
    }
}

/// Shared immutable numeric staging for the old disposable pass and X30
/// composition. No GPU objects, pass creation or whole-scene draw authority.
/// The original material ABI is already checked by CityStockTerrainUniforms
/// at the GPU boundary. We additionally bind camera/reach to this receipt.
struct CityTerrainContextFramePlan {
    let receipt:CityTerrainVisualSelectionCache.Receipt
    let materialVectors, packedClip:[SIMD4<Float>]
    let staged:CityTerrainContextDrawPlan
    private init(receipt:CityTerrainVisualSelectionCache.Receipt,materialVectors:[SIMD4<Float>],
                 packedClip:[SIMD4<Float>],staged:CityTerrainContextDrawPlan) {
        self.receipt=receipt;self.materialVectors=materialVectors;self.packedClip=packedClip;self.staged=staged
    }

    @MainActor static func prepare(cache:CityTerrainVisualSelectionCache,receipt:CityTerrainVisualSelectionCache.Receipt,
                                  mesh:CityTerrainVisualResource,glClipColumns:[SIMD4<Double>],
                                  materialVectors:[SIMD4<Float>])throws->Self {
        guard cache.isCurrentSelection(receipt) else {throw CityTerrainContextDrawError.stale}
        let v=receipt.input,m=materialVectors
        guard m.count==16,m.allSatisfy({ row in (0..<4).allSatisfy { row[$0].isFinite } }),
              m[0].x==Float(v.eye[0]),m[0].y==Float(v.eye[1]),m[0].z==Float(v.eye[2]),
              m[13].x==Float(v.reach) else {throw CityTerrainContextDrawError.unsupported}
        let packed=try CityTerrainContextClip.pack(glClipColumns,planes:v.planes)
        return .init(receipt:receipt,materialVectors:m,packedClip:packed,staged:try CityTerrainContextDrawPlan(receipt.bins,mesh:mesh))
    }

    @MainActor func validate(cache:CityTerrainVisualSelectionCache)throws {
        guard cache.isCurrentSelection(receipt) else {throw CityTerrainContextDrawError.stale}
    }
}
