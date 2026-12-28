import Foundation
import CryptoKit
import simd

// Inactive candidate for ZXC only. The existing static ZxcMobile/Kaido
// resources remain unchanged. No "best-effort" pairing of material data to
// a different base mesh is allowed.
enum ZxcMaterialError: LocalizedError {
    case incompatible(String), allocation(String), pipeline(String)
    var errorDescription: String? {
        switch self {
        case .incompatible(let reason): return "ZXC material reference is incompatible: \(reason)"
        case .allocation(let label): return "Could not allocate ZXC material \(label)"
        case .pipeline(let label): return "Could not create ZXC material \(label)"
        }
    }
}

// Metal reads three naturally aligned float4 values per vertex. Opaque finish
// stores the original raw RGB multipliers and the signed shader finish tag,
// not the baked fallback RGB. Optical sample stores u, v, axisY, and kind.
struct ZxcOpaqueVertex {
    var position: SIMD4<Float>
    var normal: SIMD4<Float>
    var finish: SIMD4<Float>
}

struct ZxcOpticVertex {
    var position: SIMD4<Float>
    var normal: SIMD4<Float>
    var sample: SIMD4<Float>
}

struct ZxcOpticGroup: Decodable, Equatable {
    let kind: Int
    let firstVertex: Int
    let vertexCount: Int
    let firstIndex: Int
    let indexCount: Int
}

struct ZxcMaterialMesh {
    let opaqueVertices: [ZxcOpaqueVertex]
    let opaqueIndices: [UInt32]
    let opticalVertices: [ZxcOpticVertex]
    let opticalIndices: [UInt32]
    let opticalGroups: [ZxcOpticGroup]
    let paintLinear: SIMD3<Float>
    let rimLinear: SIMD3<Float>

    // Only the pinned decoder in this file can create the immutable input
    // consumed by the Metal buffer owner.
    fileprivate init(opaqueVertices: [ZxcOpaqueVertex], opaqueIndices: [UInt32],
                     opticalVertices: [ZxcOpticVertex], opticalIndices: [UInt32],
                     opticalGroups: [ZxcOpticGroup],
                     paintLinear: SIMD3<Float>, rimLinear: SIMD3<Float>) {
        self.opaqueVertices = opaqueVertices
        self.opaqueIndices = opaqueIndices
        self.opticalVertices = opticalVertices
        self.opticalIndices = opticalIndices
        self.opticalGroups = opticalGroups
        self.paintLinear = paintLinear
        self.rimLinear = rimLinear
    }
}

private struct ZxcBasePayload: Decodable {
    let schemaVersion: Int
    let sourceRevision: String
    let vehicleId: Int
    let vertices: [[Float]]
    let indices: [UInt32]
}

private struct ZxcSidecarPayload: Decodable {
    struct Base: Decodable {
        let sha256: String
        let vertexCount: Int
        let indexCount: Int
        let opaqueVertexCount: Int
        let opaqueIndexCount: Int
    }

    struct Stock: Decodable {
        let paintHex: String
        let rimHex: String
        let paintLinear: [Float]
        let rimLinear: [Float]
    }

    struct Part: Decodable, Equatable {
        let name: String
        let firstVertex: Int
        let vertexCount: Int
        let firstIndex: Int
        let indexCount: Int
    }

    struct MaterialGroup: Decodable {
        let kind: String
        let triangles: Int
        let indexRuns: [[Int]]
    }

    struct Opaque: Decodable {
        let attributes: [[Float]]
        let parts: [Part]
        let materialGroups: [MaterialGroup]
    }

    struct Optical: Decodable {
        let attributes: [[Float]]
        let indices: [UInt32]
        let groups: [ZxcOpticGroup]
    }

    let schemaVersion: Int
    let sourceRevision: String
    let vehicleId: Int
    let baseAsset: Base
    let stock: Stock
    let opaque: Opaque
    let optical: Optical
    // dryShader is pinned by the whole sidecar digest. The Metal source
    // compiles the corresponding known dry subset; no data-defined shader.
}

enum ZxcMaterialResource {
    static let sourceRevision = "2bb35b1ea71b80acae63d5effbf8e616adc08274"
    static let vehicleID = 31
    static let baseSHA256 = "3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca"
    static let sidecarSHA256 = "26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd"
    static let baseByteCount = 3_034_087
    static let sidecarByteCount = 2_891_837
    static let baseVertexCount = 24_051
    static let baseIndexCount = 59_532
    static let opaqueVertexCount = 23_484
    static let opaqueIndexCount = 56_796
    static let opticalVertexCount = 903
    static let opticalIndexCount = 4_392

    private static let exactParts: [ZxcSidecarPayload.Part] = [
        .init(name: "body", firstVertex: 0, vertexCount: 19_024, firstIndex: 0, indexCount: 45_948),
        .init(name: "wheel-0", firstVertex: 19_024, vertexCount: 1_115, firstIndex: 45_948, indexCount: 2_712),
        .init(name: "wheel-1", firstVertex: 20_139, vertexCount: 1_115, firstIndex: 48_660, indexCount: 2_712),
        .init(name: "wheel-2", firstVertex: 21_254, vertexCount: 1_115, firstIndex: 51_372, indexCount: 2_712),
        .init(name: "wheel-3", firstVertex: 22_369, vertexCount: 1_115, firstIndex: 54_084, indexCount: 2_712)
    ]

    static let exactOpticalGroups: [ZxcOpticGroup] = [
        .init(kind: 1, firstVertex: 0, vertexCount: 567, firstIndex: 0, indexCount: 2_736),
        .init(kind: 2, firstVertex: 567, vertexCount: 336, firstIndex: 2_736, indexCount: 1_656)
    ]
    private static let expectedMaterialCounts = ["factory": 4_364, "paint": 4_494, "trim": 8_406, "brake": 580, "rim": 1_088]

    static func sha256(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }

    static func load(baseURL: URL, sidecarURL: URL, revision: String, vehicleID: Int) throws -> ZxcMaterialMesh {
        guard revision == sourceRevision, vehicleID == Self.vehicleID else {
            throw ZxcMaterialError.incompatible("vehicle/source identity")
        }
        // Check the known sizes before mapping either local resource.
        func read(_ url: URL, count: Int) throws -> Data {
            guard url.isFileURL else { throw ZxcMaterialError.incompatible("local resource required") }
            let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize
            guard size == count else { throw ZxcMaterialError.incompatible("resource size") }
            return try Data(contentsOf: url, options: .mappedIfSafe)
        }
        return try decode(base: read(baseURL, count: baseByteCount),
                          sidecar: read(sidecarURL, count: sidecarByteCount),
                          revision: revision, vehicleID: vehicleID)
    }

    static func decode(base baseBytes: Data, sidecar sideBytes: Data,
                       revision: String, vehicleID: Int) throws -> ZxcMaterialMesh {
        guard revision == sourceRevision, vehicleID == Self.vehicleID else {
            throw ZxcMaterialError.incompatible("vehicle/source identity")
        }
        guard baseBytes.count == baseByteCount, sideBytes.count == sidecarByteCount else {
            throw ZxcMaterialError.incompatible("resource size")
        }
        guard sha256(baseBytes) == baseSHA256, sha256(sideBytes) == sidecarSHA256 else {
            throw ZxcMaterialError.incompatible("pinned resource digest")
        }
        let decoder = JSONDecoder()
        let base = try decoder.decode(ZxcBasePayload.self, from: baseBytes)
        let side = try decoder.decode(ZxcSidecarPayload.self, from: sideBytes)
        guard base.schemaVersion == 1, side.schemaVersion == 1,
              base.sourceRevision == sourceRevision, side.sourceRevision == sourceRevision,
              base.vehicleId == Self.vehicleID, side.vehicleId == Self.vehicleID,
              side.baseAsset.sha256 == baseSHA256,
              side.baseAsset.vertexCount == baseVertexCount,
              side.baseAsset.indexCount == baseIndexCount,
              side.baseAsset.opaqueVertexCount == opaqueVertexCount,
              side.baseAsset.opaqueIndexCount == opaqueIndexCount,
              base.vertices.count == baseVertexCount, base.indices.count == baseIndexCount,
              side.opaque.attributes.count == opaqueVertexCount,
              side.optical.attributes.count == opticalVertexCount,
              side.optical.indices.count == opticalIndexCount,
              side.opaque.parts == exactParts, side.optical.groups == exactOpticalGroups else {
            throw ZxcMaterialError.incompatible("schema/counts/part ranges")
        }
        let exactPaint: [Float] = [0.5394794890033748, 0.5972017883558645, 0.6866853124288864]
        guard side.stock.paintHex == "C2CBD8", side.stock.rimHex == "FFFFFF",
              side.stock.paintLinear == exactPaint, side.stock.rimLinear == [1, 1, 1] else {
            throw ZxcMaterialError.incompatible("factory finish")
        }

        for row in base.vertices {
            guard row.count == 6, row.allSatisfy({ $0.isFinite }),
                  row.prefix(3).allSatisfy({ abs($0) <= 20 }),
                  row.suffix(3).allSatisfy({ (0...1).contains($0) }) else {
                throw ZxcMaterialError.incompatible("base vertex")
            }
        }
        guard base.indices.allSatisfy({ Int($0) < baseVertexCount }) else {
            throw ZxcMaterialError.incompatible("base index")
        }
        let opaqueIndices = Array(base.indices.prefix(opaqueIndexCount))
        guard opaqueIndices.allSatisfy({ Int($0) < opaqueVertexCount }) else {
            throw ZxcMaterialError.incompatible("opaque prefix includes fallback window")
        }
        for part in exactParts {
            let vertexRange = part.firstVertex..<(part.firstVertex + part.vertexCount)
            let indexRange = part.firstIndex..<(part.firstIndex + part.indexCount)
            guard opaqueIndices[indexRange].allSatisfy({ vertexRange.contains(Int($0)) }) else {
                throw ZxcMaterialError.incompatible("opaque index crosses part")
            }
        }

        var opaque: [ZxcOpaqueVertex] = []
        opaque.reserveCapacity(opaqueVertexCount)
        for (i, attr) in side.opaque.attributes.enumerated() {
            guard attr.count == 7, attr.allSatisfy({ $0.isFinite }),
                  attr[3...5].allSatisfy({ (0...2).contains($0) }),
                  category(attr[6]) != nil else {
                throw ZxcMaterialError.incompatible("solid finish row")
            }
            let n = SIMD3<Float>(attr[0], attr[1], attr[2])
            guard (0.8...1.2).contains(simd_length_squared(n)) else {
                throw ZxcMaterialError.incompatible("solid normal")
            }
            let p = base.vertices[i]
            opaque.append(.init(position: SIMD4(p[0], p[1], p[2], 1),
                                normal: SIMD4(n.x, n.y, n.z, 0),
                                finish: SIMD4(attr[3], attr[4], attr[5], attr[6])))
        }
        try validatePartition(side.opaque.materialGroups, vertices: opaque, indices: opaqueIndices)

        var optical: [ZxcOpticVertex] = []
        optical.reserveCapacity(opticalVertexCount)
        for row in side.optical.attributes {
            guard row.count == 10, row.allSatisfy({ $0.isFinite }),
                  row.prefix(3).allSatisfy({ abs($0) <= 20 }),
                  (0...1).contains(row[6]), (0...1).contains(row[7]),
                  (-1...1).contains(row[8]),
                  row[9] == 1 || row[9] == 2 else {
                throw ZxcMaterialError.incompatible("optic position/sample")
            }
            let n = SIMD3<Float>(row[3], row[4], row[5])
            guard (0.9997...1.0003).contains(simd_length_squared(n)) else {
                throw ZxcMaterialError.incompatible("optic normal")
            }
            optical.append(.init(position: SIMD4(row[0], row[1], row[2], 1),
                                 normal: SIMD4(n.x, n.y, n.z, 0),
                                 sample: SIMD4(row[6], row[7], row[8], row[9])))
        }

        var opticalUsed = [Bool](repeating: false, count: opticalVertexCount)
        for group in side.optical.groups { // group ranges verified above
            let endVertex = group.firstVertex + group.vertexCount
            let endIndex = group.firstIndex + group.indexCount
            guard optical[group.firstVertex..<endVertex].allSatisfy({ $0.sample.w == Float(group.kind) }) else {
                throw ZxcMaterialError.incompatible("optic kind/range")
            }
            for raw in side.optical.indices[group.firstIndex..<endIndex] {
                let i = Int(raw)
                guard i >= group.firstVertex, i < endVertex else {
                    throw ZxcMaterialError.incompatible("optic index crosses material group")
                }
                opticalUsed[i] = true
            }
        }
        guard opticalUsed.allSatisfy({ $0 }) else {
            throw ZxcMaterialError.incompatible("unused optic vertex")
        }

        // Prove the authentic transparent window geometry replaces the
        // exact fallback suffix, instead of drawing over a dark opaque pane.
        let window = exactOpticalGroups[0]
        for i in 0..<window.vertexCount {
            let b = base.vertices[opaqueVertexCount + i]
            guard optical[i].position == SIMD4(b[0], b[1], b[2], 1) else {
                throw ZxcMaterialError.incompatible("window/base alignment")
            }
        }
        for i in 0..<window.indexCount {
            guard base.indices[opaqueIndexCount + i] == UInt32(opaqueVertexCount) + side.optical.indices[i] else {
                throw ZxcMaterialError.incompatible("window/base index order")
            }
        }

        return .init(opaqueVertices: opaque, opaqueIndices: opaqueIndices,
                     opticalVertices: optical, opticalIndices: side.optical.indices,
                     opticalGroups: side.optical.groups,
                     paintLinear: SIMD3(exactPaint[0], exactPaint[1], exactPaint[2]),
                     rimLinear: SIMD3(1, 1, 1))
    }

    private static func category(_ tag: Float) -> String? {
        if tag < 0 && tag >= -2 { return "paint" }
        if (0...1).contains(tag) { return "trim" }
        if tag > 1 && tag <= 2 { return "brake" }
        if tag > 2 && tag <= 3 { return "rim" }
        if tag == 6 { return "factory" }
        return nil
    }

    private static func validatePartition(_ groups: [ZxcSidecarPayload.MaterialGroup],
                                          vertices: [ZxcOpaqueVertex], indices: [UInt32]) throws {
        guard groups.count == expectedMaterialCounts.count else {
            throw ZxcMaterialError.incompatible("finish group count")
        }
        var seen = Set<String>()
        var touched = [Bool](repeating: false, count: opaqueIndexCount / 3)
        var used = [Bool](repeating: false, count: opaqueVertexCount)
        for group in groups {
            guard expectedMaterialCounts[group.kind] == group.triangles,
                  seen.insert(group.kind).inserted, !group.indexRuns.isEmpty,
                  group.indexRuns.count <= group.triangles else {
                throw ZxcMaterialError.incompatible("finish group")
            }
            var triangles = 0
            for run in group.indexRuns {
                guard run.count == 2 else { throw ZxcMaterialError.incompatible("finish run") }
                let start = run[0], count = run[1]
                guard start >= 0, count > 0, start < opaqueIndexCount,
                      count <= opaqueIndexCount - start, start % 3 == 0, count % 3 == 0 else {
                    throw ZxcMaterialError.incompatible("finish run bounds")
                }
                for j in stride(from: start, to: start + count, by: 3) {
                    guard !touched[j / 3] else { throw ZxcMaterialError.incompatible("duplicate triangle") }
                    touched[j / 3] = true
                    triangles += 1
                    for k in j..<(j + 3) {
                        let i = Int(indices[k])
                        guard category(vertices[i].finish.w) == group.kind else {
                            throw ZxcMaterialError.incompatible("finish run/tag mismatch")
                        }
                        used[i] = true
                    }
                }
            }
            guard triangles == group.triangles else { throw ZxcMaterialError.incompatible("finish run count") }
        }
        guard touched.allSatisfy({ $0 }), used.allSatisfy({ $0 }) else {
            throw ZxcMaterialError.incompatible("incomplete opaque partition")
        }
    }
}
