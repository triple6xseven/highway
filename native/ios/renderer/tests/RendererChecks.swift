// macOS: swiftc -swift-version 5 native/ios/core/SliceAsset.swift
//   native/ios/renderer/NativeRendererMath.swift native/ios/renderer/MetalGeometry.swift
//   native/ios/renderer/tests/RendererChecks.swift -o /tmp/native-renderer-checks
// /tmp/native-renderer-checks native/ios/core/Fixtures/Slice.json native/ios/renderer/assets/Kaido.json
//   native/ios/core/Fixtures/ZxcSlice.json native/ios/renderer/assets/ZxcMobile.json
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

    static func check(_ slice: SliceAsset, carBytes: Data) throws {
        let resource = try NativeVehicleResource.reference(for: slice)
        let car = try decodeVehicleMesh(carBytes, revision: slice.sourceRevision, vehicleID: slice.vehicle.id)
        let p = try NativeVehiclePresentation(mesh: car, resource: resource)
        let expected: (Int, Int, SIMD3<Float>, SIMD3<Float>)
        switch resource {
        case .kaido:
            expected = (13_734, 34_428, SIMD3(-1.114,0.001,-2.303), SIMD3(1.114,1.393,2.29))
            // Same centre, cutoff, and extents as the original shader.
            require(p.shadow == SIMD4(0,0,1,1) && p.shadowReach == 3.2, "Exact Kaido contact cue")
        case .zxcMobile:
            expected = (24_051, 59_532, SIMD3(-1.154,0.001,-2.298), SIMD3(1.154,1.298,2.283))
            require(simd_length(p.shadow-SIMD4(0,0.0075,0.965338,1.0026195)) < 0.0001 &&
                    abs(p.shadowReach-3.3224014) < 0.0001, "ZXC contact cue reflects measured model bounds")
        }
        require(MemoryLayout<NativeVertex>.stride == 48, "Swift/Metal vertex stride")
        require(car.vertices.count == expected.0 && car.indices.count == expected.1, "Exact vehicle mesh receipt")
        require(simd_length(p.min-expected.2) < 0.0001 && simd_length(p.max-expected.3) < 0.0001,
                "Original chassis dimensions and tyre contact at root")
        expectReject { try decodeVehicleMesh(carBytes, revision: "wrong", vehicleID: slice.vehicle.id) }
        expectReject { try decodeVehicleMesh(carBytes, revision: slice.sourceRevision, vehicleID: 0) }
        let otherID = resource == .kaido ? 31 : 1
        expectReject { try decodeVehicleMesh(carBytes, revision: slice.sourceRevision, vehicleID: otherID) }
        let broken = """
        {"schemaVersion":1,"sourceRevision":"\(slice.sourceRevision)","vehicleId":\(slice.vehicle.id),
         "vertices":[[0,0,0,1,1,1]],"indices":[0,0,1]}
        """
        expectReject { try decodeVehicleMesh(Data(broken.utf8), revision: slice.sourceRevision, vehicleID: slice.vehicle.id) }
        // Matching structurally valid bytes with an unsupported ID still cannot
        // open a vehicle resource or be accepted by the CPU decoder.
        let unknown = """
        {"schemaVersion":1,"sourceRevision":"\(slice.sourceRevision)","vehicleId":99,
         "vertices":[[0,0,0,1,1,1],[1,0,0,1,1,1],[0,1,1,1,1,1]],"indices":[0,1,2]}
        """
        expectReject { try decodeVehicleMesh(Data(unknown.utf8), revision: slice.sourceRevision, vehicleID: 99) }

        let roadProfile = try NativeRoadProfile(slice.route)
        let road = roadProfile.buildMesh()
        require(road.vertices.count == 38_470 && road.indices.count == 112_200, "Unchanged Kaido comparison ribbon")
        let sourcedRoad = roadProfile.buildMesh(includePreviewRoadside: false)
        require(sourcedRoad.vertices.count == 9_358 && sourcedRoad.indices.count == 24_936,
                "No duplicated invented shoulders/cliffs/rails in authored ZXC scene")
        require(road.vertices[0..<2_426].map(\.xyz) == sourcedRoad.vertices[0..<2_426].map(\.xyz),
                "Identical driving ribbon edges in both scenes")
        let offset = roadProfile.stations.dropLast().filter {
            roadProfile.stations.last!.s - $0.s <= 24
        }.count
        for i in roadProfile.stations.indices {
            let at = (offset+i)*2
            let s = roadProfile.stations[i]
            require(road.vertices[at].xyz == s.point(offset: -roadProfile.halfWidth, lift: 0), "Left road edge")
            require(road.vertices[at+1].xyz == s.point(offset: roadProfile.halfWidth, lift: 0), "Right road edge")
        }
        for mesh in [road, car] {
            require(mesh.indices.count % 3 == 0 && mesh.indices.allSatisfy { Int($0) < mesh.vertices.count }, "Index bounds")
            require(mesh.vertices.allSatisfy { v in
                v.position.x.isFinite && v.position.y.isFinite && v.position.z.isFinite &&
                abs(simd_length(SIMD3(v.normal.x,v.normal.y,v.normal.z))-1) < 0.001
            }, "Finite vertices and unit normals")
        }

        let projection = NativeRendererMath.projection(halfTan: SIMD2(1.4,0.65), near: 0.1, far: 720)
        let near = projection * SIMD4<Float>(0,0,-0.1,1), far = projection * SIMD4<Float>(0,0,-720,1)
        require(abs(near.z / near.w) < 0.00001 && abs(far.z / far.w - 1) < 0.00001, "Metal depth convention")
        // A conservative full AABB, not just the root, must fit the unmodified
        // chase-camera projection at all actual frames for both orientations.
        let corners: [SIMD4<Float>] = (0..<8).map { i in
            SIMD4((i & 1) == 0 ? p.min.x : p.max.x, (i & 2) == 0 ? p.min.y : p.max.y,
                  (i & 4) == 0 ? p.min.z : p.max.z, 1)
        }
        for row in slice.frames {
            let position = SIMD3<Float>(Float(row.x),Float(row.y),Float(row.z))
            let axes = NativeRendererMath.vehicleAxes(yaw: Float(row.yaw), road: roadProfile.attitude(at: row.s))
            require(abs(simd_dot(axes.right,axes.forward)) < 0.0001, "Vehicle axes orthogonal")
            let model = NativeRendererMath.model(position: position, axes: axes)
            require(model * SIMD4<Float>(0,0,0,1) == NativeRendererMath.vector4(position,1), "No position rewrite")
            for aspect in [Float(896)/414, Float(414)/896] {
                let camera = NativeRendererMath.chase(position: position, vehicle: axes, aspect: aspect)
                let m = camera.viewProjection*model
                for corner in corners {
                    let clip = m*corner
                    require(clip.w > 0 && abs(clip.x/clip.w) < 1 && abs(clip.y/clip.w) < 1 && clip.z/clip.w > 0 && clip.z/clip.w < 1,
                            "Full reference vehicle in view")
                }
            }
        }
        print("Native renderer CPU checks PASS vehicle=\(slice.vehicle.id): \(road.vertices.count) road vertices, \(road.indices.count) road indices, \(slice.frames.count) poses, exact exterior and framing")
    }

    static func checkClock() {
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
    }

    static func main() throws {
        let arguments = CommandLine.arguments
        require(arguments.count == 3 || arguments.count == 5, "Supply one or both recorded slice/mesh pairs")
        require(NativeVehicleResource.allCases.map(\.rawValue) == [1,31], "Explicit registry IDs only")
        require(NativeVehicleResource.kaido.filename == "Kaido" && NativeVehicleResource.zxcMobile.filename == "ZxcMobile",
                "Resource mapping cannot derive an arbitrary filename")
        require(NativeVehicleResource(rawValue: 0) == nil && NativeVehicleResource(rawValue: 99) == nil,
                "No default/fallback model")
        var ids = Set<Int>()
        for i in stride(from: 1, to: arguments.count, by: 2) {
            let slice = try SliceAsset.load(from: URL(fileURLWithPath: arguments[i]))
            let model = try Data(contentsOf: URL(fileURLWithPath: arguments[i+1]))
            ids.insert(slice.vehicle.id)
            try check(slice, carBytes: model)
        }
        if arguments.count == 5 { require(ids == Set([1,31]), "Both references required") }
        checkClock()
        print("Native renderer replay clock checks PASS")
    }
}
