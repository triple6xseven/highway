import Foundation
import CoreGraphics
import Metal
import simd

/// Actual v2 projection scope and real Metal offscreen A/B. The replay
/// material owner is allocated ONLY in the acceptance witness, not in the
/// live vehicle helper. Test-only readback/wait is outside the frame scope.
@main
@MainActor
enum ZxcLiveVehicleChecks {
    enum Failure: Error { case requirement(String) }
    static func require(_ value: @autoclosure () -> Bool, _ why: String) throws {
        if !value() { throw Failure.requirement(why) }
    }

    static func stale(_ operation: () throws -> Void) throws {
        do { try operation() }
        catch GroundedFullSceneError.staleFrame { return }
        throw Failure.requirement("accepted stale/foreign vehicle render token")
    }

    static func equal(_ a: simd_float4x4, _ b: simd_float4x4) -> Bool {
        a.columns.0 == b.columns.0 && a.columns.1 == b.columns.1 &&
        a.columns.2 == b.columns.2 && a.columns.3 == b.columns.3
    }

    static let pad = NativeInputPoint(x: 120, y: 120)
    static let viewport = CGRect(x: 0, y: 0, width: 896, height: 414)
    static let safe = CGRect(x: 56, y: 8, width: 784, height: 377)
    static let title = CGRect(x: 56, y: 8, width: 214, height: 46)
    static let chrome = [title, CGRect(x: 656, y: 8, width: 184, height: 28),
                         CGRect(x: 56, y: 353, width: 180, height: 32),
                         CGRect(x: 656, y: 341, width: 184, height: 44)]

    static func check(_ plan: ZxcLiveVehiclePlan, frame: GroundedFullSceneFrame,
                      witness: GroundedRideFrameState, neutral: Bool) throws {
        let pose = frame.pose
        try require(pose.committedTick == witness.ride.history.ticks && pose.station == witness.pose.s,
                    "same immutable owner commit")
        try require(equal(plan.body.model, pose.sprungModel) && equal(plan.optics.model, pose.sprungModel),
                    "authored shell plus optical hierarchy")
        try require(equal(plan.wheels.model, pose.chassisModel), "unsprung four wheels remain at chassis")
        for u in [plan.body, plan.wheels, plan.optics] {
            try require(equal(u.viewProjection, pose.camera.viewProjection) &&
                        equal(u.viewProjection, frame.scenery.camera.viewProjection),
                        "one exact admitted camera for body, wheels, optics and scenery")
            try require(u.eyeBrake == SIMD4(pose.camera.eye.x, pose.camera.eye.y, pose.camera.eye.z,
                                           Float(witness.ride.ground.assists.brake)),
                        "filtered committed brake, no new input sample")
        }
        let pivot = SIMD4<Float>(0, 0.347, 0, 1)
        let actual = plan.body.model * pivot
        let expected = plan.wheels.model * SIMD4(0, 0.347 + Float(witness.ride.ground.suspension.deflection), 0, 1)
        try require(simd_length(actual - expected) < 0.0001, "original 0.347m body pivot")
        try require(plan.wheels.model * SIMD4<Float>(0, 0, 0, 1) == SIMD4(pose.position.x, pose.position.y, pose.position.z, 1),
                    "ground contact origin not displaced with shell")
        if neutral {
            try require(equal(plan.body.model, plan.wheels.model) && pose.braking == 0,
                        "neutral initial source shell equals chassis without brake")
        } else {
            try require(!equal(plan.body.model, plan.wheels.model), "actual spring displacement/attitude visible")
            try require(pose.braking > 0 && pose.braking < 1,
                        "filtered brake is neither zero nor raw fully held control")
        }
    }

    struct Target {
        let color: MTLTexture
        let depth: MTLTexture
        let readback: MTLBuffer
    }

    static let width = 896, height = 414
    static let rowBytes = (width * 4 + 255) / 256 * 256

    static func target(_ device: MTLDevice) throws -> Target {
        func texture(_ format: MTLPixelFormat) -> MTLTexture? {
            let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: format, width: width,
                                                              height: height, mipmapped: false)
            d.storageMode = .private; d.usage = .renderTarget
            return device.makeTexture(descriptor: d)
        }
        guard let color = texture(.bgra8Unorm_srgb), let depth = texture(.depth32Float),
              let readback = device.makeBuffer(length: rowBytes * height, options: .storageModeShared) else {
            throw Failure.requirement("GPU test offscreen targets")
        }
        return .init(color: color, depth: depth, readback: readback)
    }

    static func pass(_ command: MTLCommandBuffer, _ t: Target,
                     _ render: (MTLRenderCommandEncoder) throws -> Void) throws {
        let p = MTLRenderPassDescriptor()
        p.colorAttachments[0].texture = t.color
        p.colorAttachments[0].loadAction = .clear
        p.colorAttachments[0].storeAction = .store
        p.colorAttachments[0].clearColor = MTLClearColor(red: 0.025, green: 0.055, blue: 0.09, alpha: 1)
        p.depthAttachment.texture = t.depth
        p.depthAttachment.loadAction = .clear
        p.depthAttachment.clearDepth = 1
        p.depthAttachment.storeAction = .dontCare
        guard let e = command.makeRenderCommandEncoder(descriptor: p) else { throw Failure.requirement("GPU test encoder") }
        defer { e.endEncoding() }
        try render(e)
    }

    static func pixels(_ targets: [Target], _ command: MTLCommandBuffer) throws -> [Data] {
        guard let blit = command.makeBlitCommandEncoder() else { throw Failure.requirement("test readback blit") }
        for t in targets {
            blit.copy(from: t.color, sourceSlice: 0, sourceLevel: 0,
                      sourceOrigin: MTLOrigin(x: 0, y: 0, z: 0),
                      sourceSize: MTLSize(width: width, height: height, depth: 1),
                      to: t.readback, destinationOffset: 0, destinationBytesPerRow: rowBytes,
                      destinationBytesPerImage: rowBytes * height)
        }
        blit.endEncoding()
        command.commit()
        command.waitUntilCompleted() // acceptance-only, after scoped encoding; never in live helper
        try require(command.status == .completed, "GPU command \(String(describing: command.error))")
        return targets.map { t in
            var data = Data()
            data.reserveCapacity(width * height * 4)
            let p = t.readback.contents().assumingMemoryBound(to: UInt8.self)
            for y in 0..<height { data.append(p.advanced(by: y * rowBytes), count: width * 4) }
            return data
        }
    }

    static func colorCount(_ data: Data) -> Int {
        var colors = Set<UInt32>()
        for i in stride(from: 0, to: data.count, by: 4) {
            colors.insert(UInt32(data[i]) | UInt32(data[i+1]) << 8 | UInt32(data[i+2]) << 16 | UInt32(data[i+3]) << 24)
        }
        return colors.count
    }

    static func differences(_ a: Data, _ b: Data) throws -> Int {
        try require(a.count == b.count && a.count == width * height * 4, "readback dimensions")
        var count = 0
        for i in stride(from: 0, to: a.count, by: 4) {
            if a[i] != b[i] || a[i+1] != b[i+1] || a[i+2] != b[i+2] || a[i+3] != b[i+3] { count += 1 }
        }
        return count
    }

    /// The reference's one-model opaque path is intentional here: it is
    /// the actual existing replay material owner. Neutral split must match
    /// byte-for-byte; on genuine nonneutral state moving everything with the
    /// chassis is wrong. The additional reference pass isolates the actual
    /// shared shader's filtered brake-lamp response at the SAME geometry.
    static func compare(device: MTLDevice, projection: GroundedFullSceneProjection,
                        live: ZxcLiveVehicleMetal, reference: ZxcMaterialMetal,
                        witness: GroundedRideFrameState, neutral: Bool,
                        expired: GroundedFullSceneFrame? = nil) throws -> (Int, Int) {
        guard let queue = device.makeCommandQueue(), let command = queue.makeCommandBuffer() else {
            throw Failure.requirement("GPU A/B command")
        }
        let a = try target(device), b = try target(device), c = try target(device)
        let result = try projection.withFrame(drawableWidth: width, drawableHeight: height) { frame -> Int in
            try check(live.plan(frame), frame: frame, witness: witness, neutral: neutral)
            try pass(command, a) { e in
                if let expired {
                    try stale { try live.drawOpaque(e, frame: expired) }
                    try stale { try live.drawOptical(e, frame: expired) }
                }
                // The new helper consumes one exact scope; the two public
                // phases can also be separated by other opaque scene draws.
                if neutral { try live.draw(e, frame: frame) }
                else {
                    try live.drawOpaque(e, frame: frame)
                    try live.drawOptical(e, frame: frame)
                }
            }
            let pose = frame.pose
            try pass(command, b) { e in
                try require(reference.encode(e, frame: .init(viewProjection: pose.camera.viewProjection,
                    model: pose.chassisModel, eye: pose.camera.eye, braking: pose.braking)),
                    "existing replay material shader at chassis transform")
            }
            try pass(command, c) { e in
                try require(reference.encode(e, frame: .init(viewProjection: pose.camera.viewProjection,
                    model: pose.chassisModel, eye: pose.camera.eye, braking: 0)),
                    "same geometry zero-brake shader witness")
            }
            return pose.committedTick
        }
        try require(result == witness.ride.history.ticks, "GPU comparison did not advance or synthesize tick")
        let p = try pixels([a, b, c], command)
        try require(p.allSatisfy({ colorCount($0) > 8 }), "real authored car pixels were non-flat")
        let poseDelta = try differences(p[0], p[1]), lampDelta = try differences(p[1], p[2])
        return (poseDelta, lampDelta)
    }

    static func main() throws {
        let args = CommandLine.arguments
        try require(args.count == 6, "ZxcSlice.json Kaido Slice.json ZxcMobile.json sidecar.json compiled metallib")
        let asset = try SliceAsset.load(from: URL(fileURLWithPath: args[1]))
        let wrong = try SliceAsset.load(from: URL(fileURLWithPath: args[2]))
        let baseURL = URL(fileURLWithPath: args[3]), sideURL = URL(fileURLWithPath: args[4])
        guard let device = MTLCreateSystemDefaultDevice() else { throw Failure.requirement("host Metal unavailable") }
        let library = try device.makeLibrary(URL: URL(fileURLWithPath: args[5]))
        let scenery = try CanyonFullSceneryAsset(device: device, library: library,
            colorPixelFormat: .bgra8Unorm_srgb, depthPixelFormat: .depth32Float, sampleCount: 1, asset: asset)
        let binding = try ZxcSportTouchBinding()
        let projection = try GroundedFullSceneProjection(binding: binding, asset: scenery)
        let live = try ZxcLiveVehicleMetal(projection: projection, asset: asset, baseURL: baseURL, sidecarURL: sideURL,
            device: device, library: library, colorPixelFormat: .bgra8Unorm_srgb, depthPixelFormat: .depth32Float, sampleCount: 1)
        do {
            _ = try ZxcLiveVehicleMetal(projection: projection, asset: wrong, baseURL: baseURL, sidecarURL: sideURL,
                device: device, library: library, colorPixelFormat: .bgra8Unorm_srgb, depthPixelFormat: .depth32Float, sampleCount: 1)
            throw Failure.requirement("live vehicle accepted Kaido source")
        } catch ZxcMaterialError.incompatible(_) { }
        try require(ZxcLiveVehicleMetal.bodyIndices == 0..<45_948 && ZxcLiveVehicleMetal.wheelIndices == 45_948..<56_796 &&
                    ZxcLiveVehicleMetal.opticalIndices == 0..<4_392 && ZxcLiveVehicleMetal.wheelOffset == 183_792 &&
                    ZxcLiveVehicleMetal.bufferPayloadBytes == 1_415_328,
                    "source range/offset and one static material-buffer payload")

        // Test-only replay reference. The live helper never creates this
        // owner; runtime integration must choose exactly one resource mode.
        let reference = try ZxcMaterialMetal(device: device, library: library,
            colorPixelFormat: .bgra8Unorm_srgb, depthPixelFormat: .depth32Float, sampleCount: 1,
            mesh: ZxcMaterialResource.load(baseURL: baseURL, sidecarURL: sideURL,
                                         revision: asset.sourceRevision, vehicleID: asset.vehicle.id))
        let initial = binding.snapshot
        guard let expired = try projection.withFrame(drawableWidth: width, drawableHeight: height, { $0 }) else {
            throw Failure.requirement("missing initial projection token")
        }
        try stale { _ = try live.plan(expired) }
        let neutral = try compare(device: device, projection: projection, live: live, reference: reference,
                                  witness: initial, neutral: true, expired: expired)
        try require(neutral.0 == 0 && neutral.1 == 0, "neutral split must equal existing material owner BYTE FOR BYTE")
        try require(binding.snapshot == initial, "neutral draw changed owner")

        let otherBinding = try ZxcSportTouchBinding()
        let otherProjection = try GroundedFullSceneProjection(binding: otherBinding, asset: scenery)
        let foreign = try otherProjection.withFrame(drawableWidth: width, drawableHeight: height) { f in
            try stale { _ = try live.plan(f) }
            return true
        }
        try require(foreign == true, "foreign compositor token rejected during its actual live scope")
        otherBinding.leave()

        guard let handlers = binding.attachForHostTest() else { throw Failure.requirement("actual host surface") }
        binding.foregrounded(); binding.focusGained()
        try require(binding.certifyLayoutForHostTest(viewport: viewport, safe: safe, occupied: chrome, heading: title),
                    "valid host surface")
        try require(binding.resume(), "explicit resume")
        guard let lease = binding.frameLease else { throw Failure.requirement("binding lease") }
        var router = NativeArrowTouchDispatch<Int, GroundedFrameLease>(handlers: handlers)
        try require(router.begin(1, control: .gas, point: pad), "physical gas")
        _ = binding.frame(at: 0, lease: lease)
        // Actual binding clock continues without any render admission.
        for n in 1...10 { _ = binding.frame(at: Double(n * 20) / 120, lease: lease) }
        try require(binding.snapshot.ride.history.ticks == 200, "independent actual physical ticks")
        router.move(1, point: pad, over: .brake)
        _ = binding.frame(at: 204.0 / 120, lease: lease)
        let braking = binding.snapshot
        let braked = try compare(device: device, projection: projection, live: live, reference: reference,
                                 witness: braking, neutral: false)
        try require(braked.0 > 0 && braked.1 > 0,
                    "real sprung-shell split and filtered brake shader response must change actual pixels")
        try require(binding.snapshot == braking, "live draw changed the actual frame owner")
        binding.leave()
        let gone = try projection.withFrame(drawableWidth: width, drawableHeight: height) { _ in 1 }
        try require(gone == nil, "retired binding cannot render")
        try stale { _ = try live.plan(expired) }
        print("NATIVE_ZXC_LIVE_MATERIAL_SPLIT_METAL_PASS neutralDiff=\(neutral.0) sprungDiff=\(braked.0) brakeDiff=\(braked.1) committedTick=\(braking.ride.history.ticks) body=45948 wheels=10848 optics=4392 filteredBrake=\(braking.ride.ground.assists.brake)")
    }
}
