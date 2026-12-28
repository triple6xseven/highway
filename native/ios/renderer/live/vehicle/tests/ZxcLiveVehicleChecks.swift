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
        try require(equal(plan.wheels.model, pose.chassisModel) && frame.wheelRack == nil && plan.steeredFront == nil,
                    "default unsprung four wheels remain at chassis")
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

    /// Test-only actual pure-roll binding and the actual authenticated GPU
    /// vehicle encoder. App/default construction is unchanged. Read every
    /// rendered position through the real matrices, not a surrogate hull,
    /// and verify the tangent plane plus distinct physical camera anchor.
    static func rolledContact(device:MTLDevice,library:MTLLibrary,asset:SliceAsset,
                              scenery:CanyonFullSceneryAsset,baseURL:URL,sideURL:URL,steered:Bool=false)throws {
        let binding=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true,allowsPracticePureRoll:true,
            foregroundGapPolicy:steered ? .discardForegroundInterval:.interrupt,
            referenceTrig:steered ? .node24LinuxX64:.platform)
        if steered {
            do {
                _=try GroundedFullSceneProjection(binding:binding,asset:scenery,requiresSteeredWheels:true)
                throw Failure.requirement("steered mode admitted without actual contact support")
            } catch GroundedFullSceneError.incompatibleWheelMode {}
        }
        let projection=try GroundedFullSceneProjection(binding:binding,asset:scenery,requiresContactSupport:true,requiresSteeredWheels:steered)
        do {
            _=try projection.withFrame(drawableWidth:width,drawableHeight:height){_ in true}
            throw Failure.requirement("rolled projection without authenticated equipped geometry admitted")
        } catch GroundedFullSceneError.missingContactSupport {}
        let live=try ZxcLiveVehicleMetal(projection:projection,asset:asset,baseURL:baseURL,sidecarURL:sideURL,
            device:device,library:library,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1)
        // Independent acceptance-only decode to exhaustively inspect the
        // actual GPU transform uniforms. The live owner decodes only once.
        let mesh=try ZxcMaterialResource.load(baseURL:baseURL,sidecarURL:sideURL,revision:asset.sourceRevision,vehicleID:asset.vehicle.id)
        guard let h=binding.attachForHostTest() else {throw Failure.requirement("rolled host surface")}
        binding.foregrounded();binding.focusGained()
        try require(binding.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"rolled host layout")
        try require(binding.resume(),"rolled explicit resume")
        guard let lease=binding.frameLease else {throw Failure.requirement("rolled frame lease")}
        var router=NativeArrowTouchDispatch<Int,GroundedFrameLease>(handlers:h)
        try require(router.begin(1,control:.nitro,point:pad),"rolled physical Nitro")
        _=binding.frame(at:0,lease:lease)
        var maxPenetration=0.0,observed=0,residual=0,turned=0
        var frozenFrame:GroundedFullSceneFrame?
        var timeOffset=0.0
        func inspect(_ frame:GroundedFullSceneFrame,_ witness:GroundedRideFrameState)throws {
            let p=witness.pose,pose=frame.pose,plan=try live.plan(frame)
            let anchor=SIMD3<Float>(Float(p.x),Float(p.y),Float(p.z))
            try require(pose.position==anchor&&pose.committedTick==witness.ride.ground.tick,
                        "visual support must not move authoritative pose")
            let groundAxes=NativeRendererMath.vehicleAxes(yaw:Float(p.yaw),road:.init(heading:Float(p.roadHeading),grade:Float(p.roadGrade),bank:0))
            let camera=NativeRendererMath.chase(position:anchor,vehicle:groundAxes,aspect:Float(width)/Float(height))
            try require(pose.camera.eye==camera.eye&&equal(pose.camera.viewProjection,camera.viewProjection),"visual contact altered chase anchor/axes")
            try require(equal(plan.wheels.model,pose.chassisModel)&&equal(plan.body.model,pose.sprungModel)&&equal(plan.optics.model,pose.sprungModel),
                        "same corrected chassis, wheel, spring and optical matrices")
            let a=Float(p.airPitch),c=cos(a),s=sin(a),preUp=groundAxes.up*c-groundAxes.forward*s
            let q=Float(p.rigidRoll),rc=cos(q),rs=sin(q),rolledUp=preUp*rc-groundAxes.right*rs
            let root=pose.chassisModel.columns.3,delta=(preUp-rolledUp)*Float(ZxcNativeContactSupport.cgHeight)
            try require(abs(root.x-anchor.x-delta.x)<0.0001&&abs(root.z-anchor.z-delta.z)<0.0001&&root.y>=anchor.y+delta.y-0.0001,
                        "actual CG pivot without double vertical shift")
            let n=SIMD3<Double>(-p.roadGrade*sin(p.roadHeading),1,p.roadGrade*cos(p.roadHeading)),ground=SIMD3<Double>(p.x,p.groundY,p.z)
            var minimum=Double.infinity
            func include(_ point:SIMD4<Float>,matrix:simd_float4x4){
                let v=matrix*point,d=SIMD3<Double>(Double(v.x),Double(v.y),Double(v.z))-ground
                minimum=min(minimum,n.x*d.x+n.y*d.y+n.z*d.z)
            }
            let angle=witness.ride.ground.assists.wheelAngle
            if steered {
                try require(frame.wheelRack?.angle==angle,"one committed actual wheel rack, no independent input/filter")
            } else {
                try require(frame.wheelRack==nil&&plan.steeredFront==nil,"default rolled path did not opt into rack")
            }
            if steered && angle != 0 {
                guard let front=plan.steeredFront else {throw Failure.requirement("actual nonneutral rack missing distinct front matrices")}
                // Independent explicit source formula and center invariant,
                // using actual committed angle, not the production rack helper.
                let turn=tan(angle)
                for (u,x) in [(front.left,-0.849),(front.right,0.849)] {
                    let yaw=Float(-atan2(turn,1-turn*x/2.76)),c=cos(yaw),s=sin(yaw)
                    let cx=Float(x),cz:Float = -1.38
                    let local=simd_float4x4(columns:(SIMD4(c,0,-s,0),SIMD4(0,1,0,0),SIMD4(s,0,c,0),
                        SIMD4(cx-c*cx-s*cz,0,cz+s*cx-c*cz,1)))
                    let expected=pose.chassisModel*local
                    for (actual,reference) in [(u.model.columns.0,expected.columns.0),(u.model.columns.1,expected.columns.1),
                                               (u.model.columns.2,expected.columns.2),(u.model.columns.3,expected.columns.3)] {
                        try require(simd_length(actual-reference)<0.0001,"source Ackermann wheel matrix")
                    }
                    let center=SIMD4<Float>(cx,0.339,cz,1)
                    try require(simd_length(u.model*center-pose.chassisModel*center)<0.0001,
                                "baked wheel pivot must remain fixed")
                    try require(equal(u.viewProjection,pose.camera.viewProjection)&&u.eyeBrake==plan.wheels.eyeBrake,
                                "steered draw retains exact camera and filtered brake")
                }
                try require(!equal(front.left.model,front.right.model),"inside/outside wheels have distinct Ackermann matrices")
                turned+=1
            } else {
                try require(plan.steeredFront==nil,"neutral rack must retain merged wheel path")
            }
            for i in mesh.opaqueVertices.indices {
                let matrix:simd_float4x4
                if i<ZxcNativeContactSupport.bodyCount {matrix=plan.body.model}
                else if let front=plan.steeredFront,i<ZxcNativeContactSupport.bodyCount+ZxcNativeWheelRack.verticesPerWheel {matrix=front.left.model}
                else if let front=plan.steeredFront,i<ZxcNativeContactSupport.bodyCount+2*ZxcNativeWheelRack.verticesPerWheel {matrix=front.right.model}
                else {matrix=plan.wheels.model}
                include(mesh.opaqueVertices[i].position,matrix:matrix)
            }
            for vertex in mesh.opticalVertices {include(vertex.position,matrix:plan.optics.model)}
            try require(minimum>=-0.0005,"actual material Float world transform under tangent plane: \(minimum)")
            maxPenetration=max(maxPenetration,max(0,-minimum));observed+=1
            if p.rigidRoll==0 && p.airPitch != 0 && root.y-anchor.y>0.02 {residual+=1}
        }
        for n in 1...400 {
            if n==311 {try require(router.begin(2,control:.right,point:pad),"physical steer before crest")}
            if n==361 {router.end(2,terminal:.ended,point:pad)}
            let f=binding.frame(at:Double(n)/120+timeOffset,lease:lease)
            try require(f.state.phase == .driving&&f.committedTicks==1,"real pure-roll owner tick \(n)")
            if [350,371,372,380,400].contains(n) {
                let witness=binding.snapshot
                let frame=try projection.withFrame(drawableWidth:width,drawableHeight:height){frame -> GroundedFullSceneFrame in
                    try inspect(frame,witness)
                    if n==350 {
                        if steered {
                            try require(witness.pose.airborne && witness.pose.rigidRoll != 0 &&
                                        witness.ride.ground.assists.wheelAngle != 0 &&
                                        frame.wheelRack?.angle==witness.ride.ground.assists.wheelAngle,
                                        "same actual Metal draw requires airborne roll AND steered rack")
                        }
                        guard let queue=device.makeCommandQueue(),let command=queue.makeCommandBuffer() else {throw Failure.requirement("rolled Metal command")}
                        let renderTarget=try target(device);try pass(command,renderTarget){try live.draw($0,frame:frame)}
                        let data=try pixels([renderTarget],command)
                        try require(colorCount(data[0])>8,"actual opt-in rolled materials rendered non-flat")
                    }
                    return frame
                }
                try require(frame != nil&&binding.snapshot==witness,"rolled draw changed actual owner")
                if steered && n==350 {
                    guard let prior=frame else {throw Failure.requirement("missing rolled pre-gap frame")}
                    let before=binding.snapshot
                    timeOffset+=0.75
                    let gap=binding.frame(at:Double(n)/120+timeOffset,lease:lease)
                    try require(gap.disposition == .schedulerGap && gap.scheduledTicks==0 &&
                                gap.attemptedTicks==0 && gap.committedTicks==0 && gap.command==nil &&
                                gap.state.ride==before.ride && gap.state.pose==before.pose &&
                                gap.state.input==before.input && binding.frameLease==lease,
                                "qualified gap must keep active real rolled pose, rack, touches and lease")
                    _=try projection.withFrame(drawableWidth:width,drawableHeight:height){after in
                        try require(equal(after.pose.chassisModel,prior.pose.chassisModel) &&
                                    equal(after.pose.sprungModel,prior.pose.sprungModel) &&
                                    after.wheelRack==prior.wheelRack && after.pose.position==prior.pose.position,
                                    "discarded scheduler interval changed actual visual matrices")
                    }
                }
                if n==400 {frozenFrame=frame}
            }
        }
        try require(observed==5&&residual>0&&(!steered||turned>0),"landed rolled and residual-pitch tangent support samples")
        guard let expired=frozenFrame else {throw Failure.requirement("missing rolled token")}
        try stale{_=try live.plan(expired)}
        let before=binding.snapshot;binding.pause();_=binding.frame(at:8,lease:lease)
        _=try projection.withFrame(drawableWidth:width,drawableHeight:height){f in
            try require(f.pose.frozen && equal(f.pose.chassisModel,expired.pose.chassisModel) && equal(f.pose.sprungModel,expired.pose.sprungModel) &&
                        f.pose.position==expired.pose.position && f.wheelRack==expired.wheelRack && binding.snapshot.ride==before.ride,"frozen support redraw changed mesh/physics")
        }
        try require(binding.resume(),"resume rolled owner")
        try binding.reset();try require(binding.snapshot.pose.rigidRoll==0&&binding.snapshot.pose.airPitch==0,"reset leaked visual contact")
        _=try projection.withFrame(drawableWidth:width,drawableHeight:height){f in
            try require(equal(f.pose.chassisModel,f.pose.sprungModel)&&f.pose.chassisModel.columns.3.y==f.pose.position.y,"neutral grid has no extra lift")
            let reset=try live.plan(f)
            try require(reset.steeredFront==nil&&(!steered||f.wheelRack?.angle==0),"reset restores exact neutral merged wheel draw")
        }
        binding.leave()
        print("NATIVE_ZXC_ROLLED_EQUIPPED_METAL_PASS actualFrames=\(observed) residualPitchFrames=\(residual) steeredFrames=\(turned) maxFloatTangentPenetrationMeters=\(maxPenetration); not curved-asphalt or device parity")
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
        try rolledContact(device:device,library:library,asset:asset,scenery:scenery,baseURL:baseURL,sideURL:sideURL)
        try rolledContact(device:device,library:library,asset:asset,scenery:scenery,baseURL:baseURL,sideURL:sideURL,steered:true)
        print("NATIVE_ZXC_LIVE_MATERIAL_SPLIT_METAL_PASS neutralDiff=\(neutral.0) sprungDiff=\(braked.0) brakeDiff=\(braked.1) committedTick=\(braking.ride.history.ticks) body=45948 wheels=10848 optics=4392 filteredBrake=\(braking.ride.ground.assists.brake)")
    }
}
