import Foundation
import CoreGraphics
import Metal
import simd

// No app, real touch/simulator or physics authority in the test. The actual
// native restricted lab is fed source-oracle commands ONLY for independent
// parity; real binding tests below use the original host physical transport.
@main
@MainActor
enum GroundedFullSceneProjectionChecks {
    enum Failure: Error { case requirement(String), testRender }
    static func require(_ value: @autoclosure ()->Bool,_ message: String) throws { if !value() { throw Failure.requirement(message) } }
    static func reject(_ action: () throws->Void) throws { do {try action()}catch{return};throw Failure.requirement("accepted stale/incompatible projection") }
    static func close(_ a: Double,_ b: Double,_ label: String) throws {
        try require(a.isFinite&&b.isFinite&&abs(a-b)<=max(1e-7,abs(b)*2e-10),label+" strict source field: \(a) vs \(b)")
    }
    static func equal(_ a: simd_float4x4,_ b: simd_float4x4)->Bool {
        a.columns.0==b.columns.0&&a.columns.1==b.columns.1&&a.columns.2==b.columns.2&&a.columns.3==b.columns.3
    }
    static func compareMatrix(_ a: simd_float4x4,_ source: [Double],_ why: String) throws {
        guard source.count==16 else {throw Failure.requirement("source matrix lanes")}
        let c=a.columns,columns=[c.0,c.1,c.2,c.3]
        for i in 0..<4 {for j in 0..<4 {try require(abs(Double(columns[i][j])-source[i*4+j])<0.00005,why)}}
    }
    struct Source: Decodable {
        struct Pose: Decodable {
            let command: PassAssistCommand
            let tick,hits: Int
            let time,s,lateral,x,y,z,yaw,roadHeading,grade,speed,relativePitch,relativeRoll,travel,brake: Double
            let rail: Bool
            let chassis,sprung: [Double]
        }
        let sourceRevision,ruleset,handling: String
        let vehicleID,sourceProjections,sourceRecovered,previousLapBoundaryDraws,nextLapBoundaryDraws,transformLanes,railFrames: Int
        let missing: [String]
        let poses: [Pose]
    }
    // Test-only actual pinned analogue source commands. This is separate
    // from the actual physical arrow binding and never added to its API.
    static func sourceCoverage(asset: SliceAsset,source: Source,sceneryDir: URL) throws {
        try require(source.sourceRevision==GroundedPassConfiguration.sourceRevision&&source.ruleset==GroundedPassConfiguration.ruleset &&
            source.vehicleID==31&&source.handling=="sport"&&source.poses.count==960&&source.sourceRecovered==471&&source.sourceProjections==2880 &&
            source.missing==["15:-1","16:-1","17:-1","18:-1"]&&source.previousLapBoundaryDraws==5&&source.nextLapBoundaryDraws==6&&source.transformLanes==15_360,
            "exact original ZXC grounded rail evidence")
        let old=try CanyonSceneryData.decode(manifest:Data(contentsOf:sceneryDir.appendingPathComponent("CanyonScenery.json")),
            binary:Data(contentsOf:sceneryDir.appendingPathComponent("CanyonScenery.bin")),asset:asset)
        let fullDir=sceneryDir.appendingPathComponent("full",isDirectory:true)
        let full=try CanyonFullSceneryData.decode(manifest:Data(contentsOf:fullDir.appendingPathComponent("CanyonFullScenery.json")),
            binary:Data(contentsOf:fullDir.appendingPathComponent("CanyonFullScenery.bin")),asset:asset)
        let profile=try NativeRoadProfile(asset.route),fullRoad=try CanyonFullRibbonData.build(profile:profile)
        let route=try CanyonPassRoute(mode:GroundedZxcSportLab.configuration().drivetrainMode)
        var lab=try GroundedZxcSportLab(),recovered=0,projections=0,railFrames=0,missing=Set<Int>()
        for row in source.poses {
            let receipt=lab.step(row.command),snap=lab.snapshot,p=snap.ground.motion,q=snap.ground.suspension
            try require(receipt.disposition == .advanced && receipt.committedTick==row.tick && snap.history.ticks==row.tick && snap.history.hits==row.hits,
                        "actual restricted ride parity at \(row.tick): \(receipt.component ?? "")")
            try require(receipt.rail?.touched==row.rail && !receipt.scoringAvailable,"actual rail/no-score parity")
            if row.rail {railFrames+=1}
            let point=try route.point(at:p.s,lateral:p.x),head=try route.heading(at:p.s),grade=try route.grade(at:p.s)
            let yaw=atan2(sin(head+p.yaw),cos(head+p.yaw))
            try close(snap.history.time,row.time,"time");try close(p.s,row.s,"station");try close(p.x,row.lateral,"lateral")
            try close(point.x,row.x,"world x");try close(point.y,row.y,"world y");try close(point.z,row.z,"world z")
            try close(yaw,row.yaw,"world yaw");try close(head,row.roadHeading,"source heading");try close(grade,row.grade,"source grade")
            try close(hypot(p.v,p.vx),row.speed,"SI speed");try close(q.pitch,row.relativePitch,"source pitch");try close(q.roll,row.relativeRoll,"source roll")
            try close(q.deflection,row.travel,"source deflection");try close(snap.ground.assists.brake,row.brake,"source filtered brake")
            let pos=SIMD3<Float>(Float(point.x),Float(point.y),Float(point.z))
            let axes=NativeRendererMath.vehicleAxes(yaw:Float(yaw),road:.init(heading:Float(head),grade:Float(grade),bank:0))
            let chassis=NativeRendererMath.model(position:pos,axes:axes)
            let sprung=GroundedSceneProjection.sprung(chassis:chassis,pitch:Float(q.pitch),roll:Float(q.roll),travel:Float(q.deflection))
            try compareMatrix(chassis,row.chassis,"source ground root transform");try compareMatrix(sprung,row.sprung,"exact source sprung child hierarchy")
            for aspect in [Float(896)/414,Float(414)/896,2.4] {
                let c=NativeRendererMath.chase(position:pos,vehicle:axes,aspect:aspect),view=try full.prepare(camera:c,station:p.s,drawableHeight:414)
                let f=CanyonFrustum(camera:c);var newFaces=0,oldFaces=0
                for b in full.bodies {
                    let cycle=view.cycle(section:b.section),selected=full.selection(body:b,frustum:f,frame:view)
                    guard let chosen=selected else {continue}
                    newFaces+=chosen.range.count/3
                    if let legacy=old.bodies.first(where:{$0.section==b.section&&$0.cycle==cycle}),let range=legacy.window.visibleIndices(in:f,translation:legacy.translation) {
                        try require(range==chosen.range,"new candidate altered previously present original source windows");oldFaces+=range.count/3
                    } else {missing.insert(b.section)}
                }
                try require(newFaces>0&&fullRoad.sections.contains(where:{CanyonFullRibbonFrustum(camera:c).visible($0.bounds)}),"full source body/ribbon should cover actual committed rail camera")
                if newFaces>oldFaces {recovered+=1};projections+=1
            }
        }
        try require(railFrames==source.railFrames&&projections==2880&&recovered>0&&missing==Set([15,16,17,18]),"native coverage recovers original omitted sections")
        let rearAxes=NativeRendererMath.vehicleAxes(yaw:Float.pi,road:profile.attitude(at:0))
        let rear=NativeRendererMath.chase(position:.zero,vehicle:rearAxes,aspect:Float(896)/414),rearView=try full.prepare(camera:rear,station:0,drawableHeight:414)
        let last=profile.stations.last!,next=NativeRendererMath.chase(position:last.position,vehicle:NativeRendererMath.vehicleAxes(yaw:last.heading,road:profile.attitude(at:2400)),aspect:Float(896)/414)
        let nextView=try full.prepare(camera:next,station:2400,drawableHeight:414)
        let negative=full.bodies.filter{rearView.cycle(section:$0.section)==(-1)&&full.selection(body:$0,frustum:CanyonFrustum(camera:rear),frame:rearView) != nil}
        let positive=full.bodies.filter{nextView.cycle(section:$0.section)==1&&full.selection(body:$0,frustum:CanyonFrustum(camera:next),frame:nextView) != nil}
        try require(!negative.isEmpty && !positive.isEmpty,"both actual v2 translated scene lap boundaries")
        try require(fullRoad.sections.contains(where:{$0.firstStation < -120 && CanyonFullRibbonFrustum(camera:rear).visible($0.bounds)}) &&
            fullRoad.sections.contains(where:{$0.firstStation >= 2400 && CanyonFullRibbonFrustum(camera:next).visible($0.bounds)}),"both exact full ribbon translated lap boundaries")
        print("NATIVE_ZXC_V2_SOURCE_COVERAGE_PASS originalRecovered=\(source.sourceRecovered) nativeRecovered=\(recovered) projections=\(projections) rail=\(railFrames) previousLap=\(negative.count) nextLap=\(positive.count) original sections=\(missing.sorted())")
    }

    static let pad=NativeInputPoint(x:120,y:120)
    static let viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377)
    static let title=CGRect(x:56,y:8,width:214,height:46)
    static let chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)]
    static func lease(_ b: ZxcSportTouchBinding) throws -> GroundedFrameLease {
        guard let l=b.frameLease else {throw Failure.requirement("missing restriction-owned frame lease")};return l
    }
    static func frame(_ p: GroundedFullSceneProjection,width: Int=896,height: Int=414) throws -> GroundedFullSceneFrame {
        guard let f=try p.withFrame(drawableWidth:width,drawableHeight:height,{ frame in
            try p.validateForEncoding(frame);return frame
        }) else {throw Failure.requirement("missing bound render value")};return f
    }
    static func same(_ a: GroundedFullSceneFrame,_ b: GroundedFullSceneFrame)->Bool {
        let x=a.pose,y=b.pose
        return x.committedTick==y.committedTick&&x.time==y.time&&x.station==y.station&&x.lateral==y.lateral&&x.position==y.position&&x.worldYaw==y.worldYaw&&x.speed==y.speed&&x.braking==y.braking &&
            equal(x.chassisModel,y.chassisModel)&&equal(x.sprungModel,y.sprungModel)&&equal(x.camera.viewProjection,y.camera.viewProjection)
    }
    static func check(_ f: GroundedFullSceneFrame,_ state: GroundedRideFrameState)throws {
        let p=state.pose,q=state.ride.ground,v=f.pose
        try require(v.phase==state.phase&&v.committedTick==q.tick&&v.time==p.t&&v.station==p.s&&v.lateral==p.lateral&&v.speed==p.speed,
                    "one actual binding commit, no replay/ticks")
        try require(v.position==SIMD3(Float(p.x),Float(p.y),Float(p.z))&&v.worldYaw==Float(p.yaw)&&v.braking==Float(q.assists.brake),"actual binding world/filtered pedal")
        try require(f.scenery.station==v.station&&f.scenery.camera.eye==v.camera.eye&&equal(f.scenery.camera.viewProjection,v.camera.viewProjection),"body/ribbon/sky use same immutable frame")
        let pivot=SIMD4<Float>(0,0.347,0,1),real=v.sprungModel*pivot,expected=v.chassisModel*SIMD4(0,0.347+Float(q.suspension.deflection),0,1)
        try require(simd_length(real-expected)<0.0001,"sprung body and real ground chassis distinct")
    }
    static func ready(_ b: ZxcSportTouchBinding) throws {
        b.foregrounded();b.focusGained()
        try require(b.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"real host surface geometry")
        try require(b.frameLease==nil&&b.resume(),"explicit eligible resume only")
    }

    // Optional real Metal smoke of the complete scoped wrapper. The scene
    // shader remains the existing road pipeline. Test-only offscreen wait,
    // no drawable/render scheduling in the projection or capability.
    struct RoadUniforms {
        var viewProjection,model: simd_float4x4
        var eye,sun,carCenter,carAxes,carShadow: SIMD4<Float>
    }
    static func render(device: MTLDevice,library: MTLLibrary,projection: GroundedFullSceneProjection) throws -> Int {
        let w=288,h=133
        guard let queue=device.makeCommandQueue(),let command=queue.makeCommandBuffer(),
              let vertex=library.makeFunction(name:"nativeSceneVertex"),let fragment=library.makeFunction(name:"nativeSceneFragment") else {throw Failure.requirement("GPU test command/shader")}
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=vertex;p.fragmentFunction=fragment;p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.depthAttachmentPixelFormat = .depth32Float
        let pipeline=try device.makeRenderPipelineState(descriptor:p),descriptor=MTLDepthStencilDescriptor();descriptor.depthCompareFunction = .less;descriptor.isDepthWriteEnabled=true
        func texture(_ format: MTLPixelFormat)->MTLTexture? {let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget;return device.makeTexture(descriptor:d)}
        guard let depthState=device.makeDepthStencilState(descriptor:descriptor),let col=texture(.bgra8Unorm_srgb),let depth=texture(.depth32Float) else {throw Failure.requirement("GPU full scene targets")}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=col;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].clearColor=MTLClearColor(red:0.03,green:0.02,blue:0.01,alpha:1);pass.colorAttachments[0].storeAction = .store
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.clearDepth=1;pass.depthAttachment.storeAction = .dontCare
        guard let enc=command.makeRenderCommandEncoder(descriptor:pass) else {throw Failure.requirement("GPU full scene encoder")}
        let result=try projection.withFrame(drawableWidth:w,drawableHeight:h){ frame -> Int in
            try projection.drawSkyline(enc,frame:frame)
            let cam=frame.pose.camera
            var u=RoadUniforms(viewProjection:cam.viewProjection,model:matrix_identity_float4x4,eye:NativeRendererMath.vector4(cam.eye,1),sun:SIMD4(0,0.2,-1,0),
                carCenter:NativeRendererMath.vector4(frame.pose.position,3.2),carAxes:frame.pose.shadowAxes,carShadow:SIMD4(0,0,1,1))
            try require(MemoryLayout<RoadUniforms>.stride==208,"actual native road shader uniforms")
            enc.setRenderPipelineState(pipeline);enc.setDepthStencilState(depthState);enc.setCullMode(.none)
            enc.setVertexBytes(&u,length:MemoryLayout<RoadUniforms>.stride,index:1);enc.setFragmentBytes(&u,length:MemoryLayout<RoadUniforms>.stride,index:1)
            try projection.drawRibbon(enc,frame:frame);try projection.drawBody(enc,frame:frame)
            return frame.pose.committedTick
        }
        enc.endEncoding();guard let tick=result else {throw Failure.requirement("GPU projection refused active owner")}
        let row=(w*4+255)/256*256
        guard let buffer=device.makeBuffer(length:row*h,options:.storageModeShared),let blit=command.makeBlitCommandEncoder() else {throw Failure.requirement("test-only readback")}
        blit.copy(from:col,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),to:buffer,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h)
        blit.endEncoding();command.commit();command.waitUntilCompleted()
        try require(command.status == .completed,"actual full ribbon/scenery GPU command failed \(String(describing:command.error))")
        let bytes=buffer.contents().bindMemory(to:UInt8.self,capacity:row*h);var colors=Set<UInt32>()
        for y in 0..<h {for x in 0..<w {let i=y*row+x*4;colors.insert(UInt32(bytes[i])|UInt32(bytes[i+1])<<8|UInt32(bytes[i+2])<<16|UInt32(bytes[i+3])<<24)}}
        try require(colors.count>8,"actual scoped GPU scene was flat")
        return tick
    }

    static func boundIntegration(asset: SliceAsset,rawAsset: Data,wrongVehicle: SliceAsset,metalURL: URL)throws {
        guard let device=MTLCreateSystemDefaultDevice() else {throw Failure.requirement("Metal test device unavailable")}
        let library=try device.makeLibrary(URL:metalURL)
        func altered(_ edit:(inout [String:Any])->Void)throws->SliceAsset {
            var j=try JSONSerialization.jsonObject(with:rawAsset) as! [String:Any];edit(&j)
            return try SliceAsset.decode(data:JSONSerialization.data(withJSONObject:j))
        }
        try reject{_=try CanyonFullSceneryAsset(device:device,library:library,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1,asset:wrongVehicle)}
        let wrongDimensions=try altered{j in var v=j["vehicle"] as! [String:Any];v["mass"]=1346;j["vehicle"]=v}
        try reject{_=try CanyonFullSceneryAsset(device:device,library:library,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1,asset:wrongDimensions)}
        let wrongRoute=try altered{j in var r=j["route"] as! [String:Any],rows=r["samples"] as! [[String:Any]];rows[15]["x"]=(rows[15]["x"] as! Double)+0.01;r["samples"]=rows;j["route"]=r}
        try reject{_=try CanyonFullSceneryAsset(device:device,library:library,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1,asset:wrongRoute)}
        // Both actual resources MUST already be valid/resident before first
        // frame; deliberately no v1 files in the temp app bundle.
        let resources=try CanyonFullSceneryAsset(device:device,library:library,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1,asset:asset)
        let binding=try ZxcSportTouchBinding(),projection=try GroundedFullSceneProjection(binding:binding,asset:resources)
        let grid=try frame(projection);try check(grid,binding.snapshot)
        try require(grid.pose.phase == .paused&&grid.pose.committedTick==0&&grid.pose.frozen,"initial binding has no live authority")
        try reject {try projection.validateForEncoding(grid)} // expired immediately after successful scope
        let before=binding.snapshot
        var escaped: GroundedFullSceneFrame?
        do {
            _=try projection.withFrame(drawableWidth:896,drawableHeight:414){ f -> Int in
                escaped=f;try projection.validateForEncoding(f)
                do {_=try projection.withFrame(drawableWidth:896,drawableHeight:414){_ in 0};throw Failure.requirement("nested render scope")}
                catch GroundedFullSceneError.nestedFrame {}
                try projection.validateForEncoding(f);throw Failure.testRender
            }
            throw Failure.requirement("render error swallowed")
        } catch Failure.testRender {}
        guard let expired=escaped else {throw Failure.requirement("missing escaped token")}
        try reject {try projection.validateForEncoding(expired)}
        try require(binding.snapshot==before,"read-only sample/nested/throw changed owner")
        try reject{_=try projection.withFrame(drawableWidth:0,drawableHeight:414){_ in 0}}
        try reject{_=try projection.withFrame(drawableWidth:3000,drawableHeight:700){_ in 0}}

        guard let handlers=binding.attachForHostTest() else {throw Failure.requirement("host surface")}
        try ready(binding);let active=try lease(binding)
        var router=NativeArrowTouchDispatch<Int,GroundedFrameLease>(handlers:handlers)
        try require(router.begin(1,control:.gas,point:pad),"physical gas touch")
        _=binding.frame(at:0,lease:active)
        // No GPU projection/sampling for two hundred actual fixed ticks.
        // CPU frame binding must progress independently of GPU availability.
        for n in 1...10 {_=binding.frame(at:Double(n*20)/120,lease:active)}
        try require(binding.snapshot.ride.history.ticks==200,"GPU absence blocked independent physical frame owner")
        let latest=try frame(projection);try check(latest,binding.snapshot)
        try require(latest.pose.committedTick==200 && !latest.pose.frozen,"render latest committed state not an old queued pose")
        let rendered=try render(device:device,library:library,projection:projection)
        try require(rendered==200&&binding.snapshot.ride.history.ticks==200,"actual GPU callback advanced physics")
        // Keep real touch receipt; source low-speed reverse gate after brake.
        router.move(1,point:pad,over:.brake)
        var n=200
        for _ in 0..<30 {n+=16;let f=binding.frame(at:Double(n)/120,lease:active);if f.state.phase == .terminal {break}}
        guard case .ride(let receipt)?=binding.snapshot.terminal else {throw Failure.requirement("actual source reverse terminal")}
        let terminal=try frame(projection);try check(terminal,binding.snapshot)
        try require(receipt.disposition == .unsupportedReverse&&receipt.attemptedTick==508&&terminal.pose.committedTick==507&&terminal.pose.frozen,
                    "terminal is actual last admitted tick without synthetic reset")
        _=binding.frame(at:100_000,lease:active);let again=try frame(projection)
        try require(same(terminal,again) && !binding.resume(),"terminal remains frozen after stale callback")
        let portrait=try frame(projection,width:414,height:896)
        try require(portrait.pose.position==terminal.pose.position&&equal(portrait.pose.chassisModel,terminal.pose.chassisModel) &&
                    !equal(portrait.pose.camera.viewProjection,terminal.pose.camera.viewProjection),"actual drawable rotation only camera projection")
        try binding.reset();let fresh=try frame(projection)
        try require(fresh.pose.phase == .driving&&same(fresh,grid),"explicit bound owner reset")
        binding.leave();let gone=try projection.withFrame(drawableWidth:896,drawableHeight:414){_ in 0}
        try require(gone==nil,"retired binding cannot present")
        try reject {try projection.validateForEncoding(fresh)}
        var other: ZxcSportTouchBinding?=try ZxcSportTouchBinding()
        let second=try GroundedFullSceneProjection(binding:other!,asset:resources)
        _=try second.withFrame(drawableWidth:896,drawableHeight:414){ f in
            try second.validateForEncoding(f);try reject{try projection.validateForEncoding(f)};try reject{try second.validateForEncoding(fresh)}
        }
        other=nil;let abandoned=try second.withFrame(drawableWidth:896,drawableHeight:414){_ in 0};try require(abandoned==nil,"render projection retained abandoned input owner")
        // A separately opt-in upright airborne ride uses actual physical
        // Nitro touch, never fake pose injection. This tests the real v2
        // projection through lift, pause, resumed landing and reset.
        let airBinding=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true)
        let airProjection=try GroundedFullSceneProjection(binding:airBinding,asset:resources)
        guard let airHandlers=airBinding.attachForHostTest() else {throw Failure.requirement("air host surface")}
        try ready(airBinding);let airLease=try lease(airBinding)
        var airRouter=NativeArrowTouchDispatch<Int,GroundedFrameLease>(handlers:airHandlers)
        try require(airRouter.begin(1,control:.nitro,point:pad),"physical Nitro touch")
        _=airBinding.frame(at:0,lease:airLease)
        for n in 1...350 {_=airBinding.frame(at:Double(n)/120,lease:airLease)}
        let midair=airBinding.snapshot, liftPose=try frame(airProjection)
        let ap=midair.pose, af=liftPose.pose
        try require(midair.phase == .driving && ap.airborne && ap.airY>0.1 && abs(ap.airPitch)>0.001 &&
                    af.committedTick==350 && af.position.y==Float(ap.groundY+ap.airY) &&
                    af.chassisModel.columns.3.y==af.position.y,"actual committed air height/root translation")
        let axes=NativeRendererMath.vehicleAxes(yaw:af.worldYaw,road:.init(heading:Float(ap.roadHeading),grade:Float(ap.roadGrade),bank:0))
        let back=af.chassisModel.columns.2, nose = -SIMD3<Float>(back.x,back.y,back.z)
        try require(abs(simd_dot(nose,axes.up)-sin(Float(ap.airPitch)))<0.00001 &&
                    abs(simd_dot(nose,axes.forward)-cos(Float(ap.airPitch)))<0.00001,
                    "full chassis air pitch (not just sprung body, no double grade)")
        try require(af.camera.eye==NativeRendererMath.chase(position:af.position,vehicle:axes,aspect:Float(896)/414).eye,
                    "air pitch must not tilt the chase axes")
        let airDraw=try render(device:device,library:library,projection:airProjection)
        try require(airDraw==350 && airBinding.snapshot==midair,"Metal draw mutated live flight")
        airBinding.pause();let frozenAir=try frame(airProjection)
        try require(frozenAir.pose.frozen && frozenAir.pose.position==af.position &&
                    equal(frozenAir.pose.chassisModel,af.chassisModel),"pause freezes actual raised pose")
        _=airBinding.frame(at:8,lease:airLease)
        try require(airBinding.resume(),"explicit air resume")
        let airFresh=try lease(airBinding);_=airBinding.frame(at:10,lease:airFresh)
        for n in 1...22 {_=airBinding.frame(at:10+Double(n)/120,lease:airFresh)}
        let landed=airBinding.snapshot, landedFrame=try frame(airProjection)
        try require(landed.phase == .driving && landed.ride.crest?.landings==1 && !landed.pose.airborne &&
                    landed.pose.airY==0 && landedFrame.pose.position.y==Float(landed.pose.groundY) &&
                    landed.ride.ground.suspension.landing>0 && abs(landed.pose.airPitch)>0.001,
                    "landed root retained real pitch and suspension compression tail")
        try airBinding.reset();let airGrid=try frame(airProjection)
        try require(airBinding.snapshot.ride.crest==CanyonCrestState() && same(airGrid,grid),"fresh grid clears prior flight")
        airBinding.leave()
        print("NATIVE_ZXC_V2_BOUND_SCENE_METAL_PASS independentTicks=200 terminal=507 expiredNestedCrossOwnerRejected noDuplicateInputs")
    }

    static func main() throws {
        let args=CommandLine.arguments
        try require(args.count==4||args.count==5,"ZXC fixture, scenery dir, source receipt [metal library]")
        let assetURL=URL(fileURLWithPath:args[1]),rawAsset=try Data(contentsOf:assetURL),asset=try SliceAsset.decode(data:rawAsset),dir=URL(fileURLWithPath:args[2],isDirectory:true)
        let source=try JSONDecoder().decode(Source.self,from:Data(contentsOf:URL(fileURLWithPath:args[3])))
        try sourceCoverage(asset:asset,source:source,sceneryDir:dir)
        if args.count==5 {
            let wrong=try SliceAsset.load(from:assetURL.deletingLastPathComponent().appendingPathComponent("Slice.json"))
            try boundIntegration(asset:asset,rawAsset:rawAsset,wrongVehicle:wrong,metalURL:URL(fileURLWithPath:args[4]))
        }
    }
}
