// macOS: swiftc -swift-version 5 native/ios/core/SliceAsset.swift
//   native/ios/renderer/NativeRendererMath.swift native/ios/renderer/MetalGeometry.swift
//   native/ios/renderer/tests/RendererChecks.swift -o /tmp/native-renderer-checks
// /tmp/native-renderer-checks native/ios/core/Fixtures/Slice.json native/ios/renderer/assets/Kaido.json
// CPU-side acceptance only; the Metal shader pipeline and presented image
// still need the native app build and simulator/physical-device evidence.
import Foundation
import simd

@main
struct RendererChecks {
    static func require(_ pass: @autoclosure () -> Bool, _ label: String) {
        precondition(pass(), label)
    }

    static func expectReject(_ operation: () throws -> NativeMeshData) {
        do { _ = try operation(); preconditionFailure("accepted incompatible mesh") }
        catch { }
    }

    static func main() throws {
        let arguments = CommandLine.arguments
        require(arguments.count == 3, "Supply the recorded slice and the Kaido JSON")
        let slice = try SliceAsset.load(from: URL(fileURLWithPath: arguments[1]))
        let carBytes = try Data(contentsOf: URL(fileURLWithPath: arguments[2]))
        let kaido = try decodeKaidoMesh(carBytes, revision: slice.sourceRevision, vehicleID: slice.vehicle.id)
        require(MemoryLayout<NativeVertex>.stride == 48, "Swift/Metal vertex stride")
        require(kaido.vertices.count == 13_734 && kaido.indices.count == 34_428, "Exact Kaido mesh receipt")
        require(abs((kaido.vertices.map { $0.position.y }.min() ?? -1)-0.001) < 0.0001, "Original tyre contact at root")
        expectReject { try decodeKaidoMesh(carBytes, revision: "wrong", vehicleID: slice.vehicle.id) }
        expectReject { try decodeKaidoMesh(carBytes, revision: slice.sourceRevision, vehicleID: 0) }
        let broken = """
        {"schemaVersion":1,"sourceRevision":"\(slice.sourceRevision)","vehicleId":1,
         "vertices":[[0,0,0,1,1,1]],"indices":[0,0,1]}
        """
        expectReject { try decodeKaidoMesh(Data(broken.utf8), revision: slice.sourceRevision, vehicleID: 1) }

        let roadProfile = try NativeRoadProfile(slice.route)
        let road = roadProfile.buildMesh()
        require(road.vertices.count < 50_000 && road.indices.count < 150_000, "Bounded road buffers")
        let offset = roadProfile.stations.dropLast().filter {
            roadProfile.stations.last!.s - $0.s <= 24
        }.count
        for i in roadProfile.stations.indices {
            let at = (offset+i)*2
            let s = roadProfile.stations[i]
            require(road.vertices[at].xyz == s.point(offset: -roadProfile.halfWidth, lift: 0), "Left road edge")
            require(road.vertices[at+1].xyz == s.point(offset: roadProfile.halfWidth, lift: 0), "Right road edge")
        }
        for mesh in [road, kaido] {
            require(mesh.indices.count % 3 == 0 && mesh.indices.allSatisfy { Int($0) < mesh.vertices.count }, "Index bounds")
            require(mesh.vertices.allSatisfy { v in
                v.position.x.isFinite && v.position.y.isFinite && v.position.z.isFinite &&
                abs(simd_length(SIMD3(v.normal.x,v.normal.y,v.normal.z))-1) < 0.001
            }, "Finite vertices and unit normals")
        }

        let projection = NativeRendererMath.projection(halfTan: SIMD2(1.4,0.65), near: 0.1, far: 720)
        let near = projection * SIMD4<Float>(0,0,-0.1,1), far = projection * SIMD4<Float>(0,0,-720,1)
        require(abs(near.z / near.w) < 0.00001 && abs(far.z / far.w - 1) < 0.00001, "Metal depth convention")
        for row in slice.frames {
            let position = SIMD3<Float>(Float(row.x),Float(row.y),Float(row.z))
            let axes = NativeRendererMath.vehicleAxes(yaw: Float(row.yaw), road: roadProfile.attitude(at: row.s))
            require(abs(simd_dot(axes.right,axes.forward)) < 0.0001, "Vehicle axes orthogonal")
            let model = NativeRendererMath.model(position: position, axes: axes)
            require(model * SIMD4<Float>(0,0,0,1) == NativeRendererMath.vector4(position,1), "No position rewrite")
            for aspect in [Float(896)/414, Float(414)/896] {
                let camera = NativeRendererMath.chase(position: position, vehicle: axes, aspect: aspect)
                let clip = camera.viewProjection*NativeRendererMath.vector4(position,1)
                require(clip.w > 0 && abs(clip.x/clip.w) < 1 && abs(clip.y/clip.w) < 1 && clip.z/clip.w > 0 && clip.z/clip.w < 1, "Body root in view")
            }
        }

        var clock = NativeReplayClock()
        require(clock.setActive(true, now: 10, duration: 45), "Start")
        require(clock.seconds(at: 13, duration: 45) == 3, "Advance")
        require(clock.setActive(false, now: 13.5, duration: 45), "Pause")
        require(clock.seconds(at: 10_000, duration: 45) == 3.5 && !clock.shouldRender, "Freeze background time")
        require(clock.setActive(true, now: 10_001, duration: 45), "Resume")
        require(clock.seconds(at: 10_002, duration: 45) == 4.5, "No foreground jump")
        require(!clock.setActive(true, now: 10_003, duration: 45), "Duplicate activation")
        clock.finish(duration: 45)
        require(!clock.shouldRender && clock.seconds(at: 60_000, duration: 45) == 45, "Stop final frame")
        clock.setActive(false, now: 60_000, duration: 45)
        clock.setActive(true, now: 60_100, duration: 45)
        require(!clock.shouldRender, "Do not repeat finished replay on return")
        clock.reset(now: 60_101)
        require(clock.shouldRender && clock.seconds(at: 60_102, duration: 45) == 1, "Explicit active reset")
        clock.setActive(false, now: 60_103, duration: 45)
        clock.reset(now: 60_104)
        require(!clock.shouldRender && clock.seconds(at: 70_000, duration: 45) == 0, "Inactive reset stays frozen")
        print("Native renderer CPU checks PASS: \(road.vertices.count) road vertices, \(road.indices.count) road indices, \(slice.frames.count) poses, exact Kaido dimensions and clock")
    }
}
