import Foundation
import simd

// Real native component + owner composition test. No UIKit, Metal, GPU,
// replay clock, mock physics or injected snapshot. Separate original JS
// probes certify the actual source geometry and source-ride controls.
@main
enum GroundedSceneChecks {
    enum Failure: Error { case requirement(String) }
    static func require(_ yes: @autoclosure ()->Bool,_ message: String) throws { if !yes() { throw Failure.requirement(message) } }
    static func reject(_ action: () throws -> Void) throws {
        do { try action() } catch { return }
        throw Failure.requirement("accepted incompatible projection")
    }
    static func config(_ handling: String = "sport") throws -> GroundedPassConfiguration {
        try .init(handling:handling,ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
    }
    static func lease(_ a: GroundedRideFrameAdapter) throws -> GroundedFrameLease {
        guard let result=a.frameLease else { throw Failure.requirement("missing lease") };return result
    }
    static let pad=NativeInputPoint(x:120,y:120)
    static func frame(_ p: GroundedSceneProjection, width: Int=896, height: Int=414) throws -> GroundedSceneFrame {
        guard let f=try p.sample(drawableWidth:width,drawableHeight:height) else { throw Failure.requirement("missing frame") };return f
    }
    static func equal(_ a: simd_float4x4,_ b: simd_float4x4) -> Bool {
        a.columns.0==b.columns.0 && a.columns.1==b.columns.1 && a.columns.2==b.columns.2 && a.columns.3==b.columns.3
    }
    static func samePose(_ a: GroundedSceneFrame,_ b: GroundedSceneFrame) -> Bool {
        a.committedTick==b.committedTick && a.time==b.time && a.position==b.position && a.station==b.station && a.lateral==b.lateral &&
        a.worldYaw==b.worldYaw && a.speed==b.speed && a.braking==b.braking && a.camera.eye==b.camera.eye &&
        equal(a.camera.viewProjection,b.camera.viewProjection) && equal(a.chassisModel,b.chassisModel) && equal(a.sprungModel,b.sprungModel)
    }
    static func verify(_ f: GroundedSceneFrame,_ s: GroundedRideFrameState,_ route: CanyonPassRoute,
                       aspect: Float) throws {
        let p=s.pose,g=s.ride.ground, point=try route.point(at:p.s,lateral:p.lateral)
        try require(f.time==p.t && f.station==p.s && f.lateral==p.lateral && f.speed==p.speed && f.committedTick==g.tick,
                    "exact committed SI units and tick")
        try require(f.position==SIMD3(Float(point.x),Float(point.y),Float(point.z)) &&
                    f.position==SIMD3(Float(p.x),Float(p.y),Float(p.z)) && f.worldYaw==Float(p.yaw),"actual analytical world pose")
        try require(f.chassisModel.columns.3==SIMD4(f.position.x,f.position.y,f.position.z,1),"root remains actual ground origin")
        try require(f.braking==Float(g.assists.brake),"committed filtered lamp brake not raw touch")
        let ground=NativeRendererMath.vehicleAxes(yaw:Float(p.yaw),road:.init(heading:Float(p.roadHeading),grade:Float(p.roadGrade),bank:0))
        let expected=NativeRendererMath.chase(position:f.position,vehicle:ground,aspect:aspect)
        try require(f.camera.eye==expected.eye && equal(f.camera.viewProjection,expected.viewProjection),"existing chase camera unchanged by spring tilt")
        let p0=SIMD4<Float>(0,0.347,0,1),pivot=f.sprungModel*p0,staticPivot=f.chassisModel*SIMD4(0,0.347+Float(g.suspension.deflection),0,1)
        try require(simd_length(pivot-staticPivot)<0.0001,"source suspension pivot/deflection")
        try require(f.shadowAxes==SIMD4(cos(f.worldYaw),sin(f.worldYaw),sin(f.worldYaw),-cos(f.worldYaw)),"world-yaw ground contact footprint")
    }
    static func main() throws {
        try require(CommandLine.arguments.count==3,"ZXC and Kaido fixture paths")
        let zxc=try SliceAsset.load(from:URL(fileURLWithPath:CommandLine.arguments[1]))
        let kaido=try SliceAsset.load(from:URL(fileURLWithPath:CommandLine.arguments[2]))
        let configuration=try config(), route=try CanyonPassRoute(mode:configuration.drivetrainMode)
        let a=try GroundedRideFrameAdapter(vehicleID:31,configuration:configuration)
        let projection=try GroundedSceneProjection(owner:a,sceneAsset:zxc)
        let grid=try frame(projection)
        try verify(grid,a.snapshot,route,aspect:Float(896)/414)
        try require(grid.committedTick==0 && grid.station==0 && !grid.frozen,"real waiting grid")
        let l=try lease(a)
        _=a.frame(at:0,lease:l)
        _=a.frame(at:0.001,lease:l)
        let still=try frame(projection)
        try require(samePose(grid,still),"no fractional tick extrapolation")
        guard let touch=a.begin(.gas,at:pad,startsNewSequence:true,lease:l) else {throw Failure.requirement("gas receipt")}
        var ticks=0,poses=0
        for _ in 0..<10 {
            ticks+=20;_=a.frame(at:Double(ticks)/120,lease:l)
            let f=try frame(projection);try verify(f,a.snapshot,route,aspect:Float(896)/414);poses+=1
        }
        try require(a.snapshot.ride.history.ticks==200,"actual live launch")
        a.pause()
        let paused=try frame(projection)
        _=a.frame(at:100_000,lease:l)
        let stale=try frame(projection)
        try require(paused.frozen && paused.phase == .paused && samePose(paused,stale),"stale callback not sampled or interpolated")
        let portrait=try frame(projection,width:414,height:896)
        try require(portrait.position==paused.position && equal(portrait.chassisModel,paused.chassisModel) &&
                    !equal(portrait.camera.viewProjection,paused.camera.viewProjection),"rotation changes only camera projection")
        try require(a.resume(),"explicit resume")
        let next=try lease(a)
        _=a.frame(at:20,lease:next)
        let resumed=try frame(projection)
        try require(samePose(resumed,paused),"resume baseline no hidden time")
        // Restart then reproduce original ZXC unsupported reverse at attempted
        // tick508. The failed tick may not alter the final submitted pose.
        try a.reset();let drive=try lease(a)
        guard let gas=a.begin(.gas,at:pad,startsNewSequence:true,lease:drive) else {throw Failure.requirement("reset gas receipt")}
        _=a.frame(at:0,lease:drive);ticks=0
        for _ in 0..<10 {ticks+=20;_=a.frame(at:Double(ticks)/120,lease:drive)}
        a.move(gas,to:pad,over:.brake,lease:drive)
        for _ in 0..<30 {
            ticks+=16;let result=a.frame(at:Double(ticks)/120,lease:drive)
            let f=try frame(projection);try verify(f,result.state,route,aspect:Float(896)/414);poses+=1
            if result.state.phase == .terminal { break }
        }
        guard case .ride(let receipt)?=a.snapshot.terminal else {throw Failure.requirement("missing actual terminal")}
        let terminal=try frame(projection)
        try require(receipt.disposition == .unsupportedReverse && receipt.attemptedTick==508 && terminal.committedTick==507 && terminal.frozen,
                    "terminal last committed state, no replay")
        _=a.frame(at:100_000,lease:drive);let stopped=try frame(projection)
        try require(samePose(terminal,stopped) && !a.resume(),"terminal remains frozen")
        try a.reset();let fresh=try frame(projection)
        try require(samePose(fresh,grid) && fresh.phase == .driving,"owner explicit reset only")
        a.leave();let gone=try projection.sample(drawableWidth:896,drawableHeight:414)
        try require(gone==nil,"retired owner cannot present")
        _=touch // original touch receipt never crosses presentation boundary

        let b=try GroundedRideFrameAdapter(vehicleID:31,configuration:configuration)
        try reject { _=try GroundedSceneProjection(owner:b,sceneAsset:kaido) }
        let wrongOwner=try GroundedRideFrameAdapter(vehicleID:1,configuration:configuration)
        try reject { _=try GroundedSceneProjection(owner:wrongOwner,sceneAsset:zxc) }
        let wrongMode=try GroundedRideFrameAdapter(vehicleID:31,configuration:config("pro"))
        try reject { _=try GroundedSceneProjection(owner:wrongMode,sceneAsset:zxc) }
        let ready=try GroundedSceneProjection(owner:b,sceneAsset:zxc)
        try reject { _=try ready.sample(drawableWidth:0,drawableHeight:414) }
        try reject { _=try ready.sample(drawableWidth:3000,drawableHeight:800) }
        var transient: GroundedRideFrameAdapter?=try GroundedRideFrameAdapter(vehicleID:31,configuration:configuration)
        let released=try GroundedSceneProjection(owner:transient!,sceneAsset:zxc);transient=nil
        let abandoned=try released.sample(drawableWidth:896,drawableHeight:414)
        try require(abandoned==nil,"projection must not keep abandoned owner alive")

        let coverage=try CanyonLiveCoverage(route:zxc.route)
        try coverage.validate(station:0,camera:grid.camera)
        try reject { try CanyonLiveCoverage.validateStation(1100.000001) }
        try reject { try CanyonLiveCoverage.validateStation(-0.000001) }
        let back=NativeRendererMath.vehicleAxes(yaw:Float.pi,road:.init(heading:0,grade:Float(try route.grade(at:0)),bank:0))
        let rearCamera=NativeRendererMath.chase(position:.zero,vehicle:back,aspect:Float(896)/414)
        do { try coverage.validate(station:0,camera:rearCamera);throw Failure.requirement("unexported previous-lap geometry accepted") }
        catch CanyonLiveCoverageError.omittedScenery(let id,let cycle) { try require((15...18).contains(id)&&cycle == -1,"rear missing original section") }
        // Spring transform counterexample: wheels/ground origin must not use
        // this shell-only matrix. Exactly reproduces source child Euler order.
        let tilted=GroundedSceneProjection.sprung(chassis:matrix_identity_float4x4,pitch:0.10,roll:0.08,travel:-0.03)
        let wheel=SIMD4<Float>(0.87,0.339,1.38,1)
        try require(simd_length(tilted*wheel-wheel)>0.05,"whole-car spring tilt would move real wheel")
        try require(GroundedSceneProjection.bodyIndices == (0..<45_948) && GroundedSceneProjection.wheelIndices == (45_948..<56_796),"exact source body versus wheel index ranges")
        print("NATIVE_GROUNDED_SCENE_HOST_CHECKS_PASS committedSamples=\(poses), reverseStop=508, sourceScopeRefused, freeze/reset/ownership/rotation/pivot")
    }
}
