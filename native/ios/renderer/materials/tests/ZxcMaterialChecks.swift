// Standalone macOS host acceptance (not part of the iOS app):
//
// xcrun -sdk macosx metal -c native/ios/renderer/materials/ZxcMaterialShaders.metal -o /tmp/zxc-material.air
// xcrun -sdk macosx metallib /tmp/zxc-material.air -o /tmp/zxc-material.metallib
// xcrun swiftc -swift-version 5 native/ios/renderer/materials/ZxcMaterialResource.swift \
//   native/ios/renderer/materials/ZxcMaterialMetal.swift \
//   native/ios/renderer/materials/tests/ZxcMaterialChecks.swift -o /tmp/zxc-material-checks
// /tmp/zxc-material-checks native/ios/renderer/assets/ZxcMobile.json \
//   native/ios/renderer/assets/materials/ZxcMobile.materials.json native/ios/renderer/assets/Kaido.json \
//   /tmp/zxc-material.metallib
//
// Passing host checks validates exact CPU resource pairing/layout. The
// optional metallib argument checks pipeline allocation on a host with a
// Metal device. This is not a GPU draw, device FPS or rendered-image proof.
import Foundation
import Metal
import simd

@main
struct ZxcMaterialChecks {
    static func require(_ value: @autoclosure () -> Bool, _ label: String) {
        precondition(value(), label)
    }

    static func expectReject(_ reason: String, _ operation: () throws -> ZxcMaterialMesh) {
        do {
            _ = try operation()
            preconditionFailure("Accepted incompatible ZXC material resource: \(reason)")
        } catch ZxcMaterialError.incompatible(let actual) {
            require(actual == reason, "Expected \(reason), got \(actual)")
        } catch {
            preconditionFailure("Unexpected rejection for \(reason): \(error)")
        }
    }

    static func main() throws {
        let arguments = CommandLine.arguments
        require(arguments.count == 4 || arguments.count == 5,
                "Arguments: ZxcMobile.json ZxcMobile.materials.json Kaido.json [macOS metallib]")
        let baseURL = URL(fileURLWithPath: arguments[1])
        let sideURL = URL(fileURLWithPath: arguments[2])
        let base = try Data(contentsOf: baseURL)
        let side = try Data(contentsOf: sideURL)
        let kaido = try Data(contentsOf: URL(fileURLWithPath: arguments[3]))
        let revision = ZxcMaterialResource.sourceRevision
        func decode(_ a: Data, _ b: Data, _ rev: String = ZxcMaterialResource.sourceRevision, _ id: Int = 31) throws -> ZxcMaterialMesh {
            try ZxcMaterialResource.decode(base: a, sidecar: b, revision: rev, vehicleID: id)
        }
        let mesh = try ZxcMaterialResource.load(baseURL: baseURL, sidecarURL: sideURL,
                                                revision: revision, vehicleID: 31)
        require(ZxcMaterialResource.sha256(base) == "3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca", "Pinned base SHA")
        require(ZxcMaterialResource.sha256(side) == "26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd", "Pinned sidecar SHA")
        require(mesh.opaqueVertices.count == 23_484 && mesh.opaqueIndices.count == 56_796,
                "Exact opaque prefix, no fallback window faces")
        require(mesh.opticalVertices.count == 903 && mesh.opticalIndices.count == 4_392,
                "Exact transparent windows AND headlight covers")
        require(mesh.opticalGroups == [
            .init(kind: 1, firstVertex: 0, vertexCount: 567, firstIndex: 0, indexCount: 2_736),
            .init(kind: 2, firstVertex: 567, vertexCount: 336, firstIndex: 2_736, indexCount: 1_656)
        ], "Separate original optic material groups")
        require(mesh.opaqueIndices.allSatisfy({ Int($0) < mesh.opaqueVertices.count }), "Opaque indices stay in prefix")
        require(mesh.opticalVertices.prefix(567).allSatisfy({ $0.sample.w == 1 }) &&
                mesh.opticalVertices.suffix(336).allSatisfy({ $0.sample.w == 2 }), "Original optical sample kinds")
        require(mesh.opaqueVertices.contains(where: { $0.finish.w == 6 }), "Original factory print material tag")
        require(mesh.opaqueVertices.contains(where: { $0.finish.w < 0 && $0.finish.x > 1 }), "Raw paint multipliers, not clamped fallback RGB")
        require(mesh.opaqueVertices.contains(where: { simd_length_squared(SIMD3($0.normal.x, $0.normal.y, $0.normal.z)) < 0.9 }),
                "Retain nonuniform source wheel normals")
        require(mesh.paintLinear == SIMD3<Float>(0.5394794890033748, 0.5972017883558645, 0.6866853124288864)
                && mesh.rimLinear == SIMD3<Float>(1, 1, 1), "Exact linear stock paint and rim")

        // Explicit Swift/Metal memory contracts (float4 fields, no implicit
        // float3 stride mismatches across languages).
        require(MemoryLayout<ZxcOpaqueVertex>.stride == 48 &&
                MemoryLayout<ZxcOpaqueVertex>.offset(of: \.position) == 0 &&
                MemoryLayout<ZxcOpaqueVertex>.offset(of: \.normal) == 16 &&
                MemoryLayout<ZxcOpaqueVertex>.offset(of: \.finish) == 32, "Opaque packed layout")
        require(MemoryLayout<ZxcOpticVertex>.stride == 48 &&
                MemoryLayout<ZxcOpticVertex>.offset(of: \.position) == 0 &&
                MemoryLayout<ZxcOpticVertex>.offset(of: \.normal) == 16 &&
                MemoryLayout<ZxcOpticVertex>.offset(of: \.sample) == 32, "Optical packed layout")
        require(MemoryLayout<ZxcMaterialUniforms>.stride == 176 &&
                MemoryLayout<ZxcMaterialUniforms>.offset(of: \.viewProjection) == 0 &&
                MemoryLayout<ZxcMaterialUniforms>.offset(of: \.model) == 64 &&
                MemoryLayout<ZxcMaterialUniforms>.offset(of: \.eyeBrake) == 128 &&
                MemoryLayout<ZxcMaterialUniforms>.offset(of: \.paint) == 144 &&
                MemoryLayout<ZxcMaterialUniforms>.offset(of: \.rim) == 160, "Uniform contract")

        // Unsupported vehicle IDs, stale source, cross-paired base,
        // truncated resources, same-length tampering, and wrong sidecar.
        expectReject("vehicle/source identity") { try decode(base, side, revision, 1) }
        expectReject("vehicle/source identity") { try decode(base, side, "wrong", 31) }
        expectReject("resource size") { try decode(kaido, side) }
        expectReject("resource size") { try decode(base, Data(side.dropLast())) }
        expectReject("resource size") { try decode(Data(base.dropFirst()), side) }
        expectReject("resource size") { try decode(base, base) }
        var alteredBase = base
        alteredBase[alteredBase.startIndex + 24] ^= 1
        expectReject("pinned resource digest") { try decode(alteredBase, side) }
        var alteredSide = side
        alteredSide[alteredSide.startIndex + 128] ^= 1
        expectReject("pinned resource digest") { try decode(base, alteredSide) }
        expectReject("local resource required") {
            try ZxcMaterialResource.load(baseURL: URL(string: "https://example.invalid/ZxcMobile.json")!,
                                         sidecarURL: sideURL, revision: revision, vehicleID: 31)
        }

        print("ZXC CPU material resource checks PASS; 23,484 opaque and 903 optical vertices; pinned hashes and negative pairings")
        if arguments.count == 5 {
            guard let device = MTLCreateSystemDefaultDevice() else {
                print("Metal pipeline allocation SKIPPED: no host Metal device; compiled metallib still required by command")
                return
            }
            let library = try device.makeLibrary(URL: URL(fileURLWithPath: arguments[4]))
            for samples in [1, 2, 4] where device.supportsTextureSampleCount(samples) {
                _ = try ZxcMaterialMetal(device: device, library: library,
                                         colorPixelFormat: .bgra8Unorm_srgb, depthPixelFormat: .depth32Float,
                                         sampleCount: samples, mesh: mesh)
                print("ZXC Metal pipeline allocation PASS at \(samples)x MSAA")
            }
            do {
                _ = try ZxcMaterialMetal(device: device, library: library, colorPixelFormat: .bgra8Unorm,
                                         depthPixelFormat: .depth32Float, sampleCount: 1, mesh: mesh)
                preconditionFailure("Accepted unqualified target color format")
            } catch ZxcMaterialError.incompatible(_) { }
            do {
                _ = try ZxcMaterialMetal(device: device, library: library, colorPixelFormat: .bgra8Unorm_srgb,
                                         depthPixelFormat: .depth32Float, sampleCount: 8, mesh: mesh)
                preconditionFailure("Accepted unqualified sample count")
            } catch ZxcMaterialError.incompatible(_) { }
        } else {
            print("Metal pipeline allocation not requested; supply metallib to test")
        }
    }
}
