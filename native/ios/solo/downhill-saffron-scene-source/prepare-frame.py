"""Exact separate host input/frame owner from selected Build60 and frozen Saffron mechanical graph. No UI/Metal or product changes."""
from pathlib import Path
import hashlib,json,sys
repo,g,r,ride,out=map(lambda p:Path(p).resolve(),sys.argv[1:]); sha=lambda b:hashlib.sha256(b).hexdigest()
f={p.name:p.read_bytes() for p in g.iterdir()};assert len(f)==345 and sha((json.dumps({k:sha(v) for k,v in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())=='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
for p,h in [(r/'SaffronPassRoute.swift','a19aa7e877f8a4dd8cd9670b95e787012fbfe8b132ab78c635805ecfd7d18a6a'),(r/'SaffronRouteData.generated.swift','ae0816ecb39fc793e89591aa0b0e5273ac12f3ca1ffcc2c28a57fa00a2195927'),(ride/'SaffronRailContact.swift','ed50b507514b90dc96b03a8b262ca33cddcf835dd9f197ec1fe4ba52c8d48710'),(ride/'SaffronGroundedSession.swift','1dff94d06cc49c514ae7a81a3e4fe82f5cd9a68f1836806656aae7235f1a0420'),(ride/'GroundedSaffronRide.swift','0feb8758e02f86468e7c681d1afac590c1c288bb2f962a05936ec08896e7db06')]:assert sha(p.read_bytes())==h
b=f['GroundedRideFrameAdapter.swift'];assert sha(b)=='d5df53cad447493f6fe776a1489ce43771f93818490d4fd01f87c40c573986f2'
check=(repo/'native/ios/core/physics/frame/tests/FrameChecks.swift').read_bytes();assert sha(check)=='34ef1687c08f9fd53b94895d8edf4afcac1273f4cf90583276dc85f747d356fd'
def names(s):
 for old,new in [('GroundedRideFrameAdapter','SaffronRideFrameAdapter'),('GroundedRideFramePhase','SaffronFramePhase'),('GroundedRideFrameInput','SaffronFrameInput'),('GroundedRideFrameState','SaffronFrameState'),('GroundedRideFrame','SaffronRideFrame'),('GroundedRidePose','SaffronRidePose'),('GroundedFrameLease','SaffronFrameLease'),('GroundedFrameInterruption','SaffronFrameInterruption'),('GroundedFrameTerminal','SaffronFrameTerminal'),('GroundedFrameDisposition','SaffronFrameDisposition'),('GroundedForwardGapPolicy','SaffronForwardGapPolicy'),('GroundedFrameError','SaffronFrameError'),('GroundedCanyonRide','GroundedSaffronRide'),('CanyonPassRoute','SaffronPassRoute')]:s=s.replace(old,new)
 return s
s=names(b.decode());c=names(check.decode())
def edit(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
s=edit(s,'    let t, s, lateral, x, y, z, yaw, speed: Double','    let routeID: String\n    let routeIndex,layout,direction:Int\n    let t, s, lateral, x, y, z, yaw, speed: Double')
s=edit(s,'        t = snapshot.history.time;','        routeID=route.id;routeIndex=route.index;layout=route.layout;direction=route.direction\n        t = snapshot.history.time;')
s=edit(s,'    init(vehicleID: Int, configuration: GroundedPassConfiguration, allowsPracticeBacking: Bool = false,','    init(vehicleID: Int, configuration: GroundedPassConfiguration, routeIndex:Int=1, layout:Int=1, direction:Int=1, allowsPracticeBacking: Bool = false,')
s=edit(s,'let route = try SaffronPassRoute(mode: configuration.drivetrainMode, referenceTrig: referenceTrig)','let route = try SaffronPassRoute(mode: configuration.drivetrainMode,index:routeIndex,layout:layout,direction:direction, referenceTrig: referenceTrig)')
s=edit(s,'let ride = try GroundedSaffronRide(vehicleID: vehicleID, configuration: configuration, allowsPracticeBacking:','let ride = try GroundedSaffronRide(vehicleID: vehicleID, configuration: configuration, routeIndex:routeIndex,layout:layout,direction:direction, allowsPracticeBacking:')
s=edit(s,'let next = try GroundedSaffronRide(vehicleID: ride.vehicleID, configuration: configuration, allowsPracticeBacking:','let next = try GroundedSaffronRide(vehicleID: ride.vehicleID, configuration: configuration, routeIndex:route.index,layout:route.layout,direction:route.direction, allowsPracticeBacking:')
s=edit(s,'standalone Canyon','standalone Saffron')
c=edit(c,'actual.lateral == p.x && actual.x == point.x','actual.routeID == "ridge1" && actual.routeIndex == 1 && actual.layout == 1 && actual.direction == 1 && actual.lateral == p.x && actual.x == point.x')
start=c.index('    static func main() throws {');c=c[:start]+'''    static func main() throws {
        let c=try config(),base=try constantRide(31,"sport",120)
        for hz in [30,60,90,144] {try require(base == constantRide(31,"sport",hz),"Saffron same actual held input across render schedules")}
        try variedRide(31,"sport");try tapAndBounds();try lifecycle();try timestampRefusals()
        let reverse=try terminalReverse(31);try terminalTakeoffAndLineLock()
        // Negative identity/input boundaries: no Canyon substitution or foreign route.
        for (index,layout,direction) in [(0,1,1),(2,1,1),(1,2,1),(1,1,-1)] {
            do { _=try SaffronRideFrameAdapter(vehicleID:31,configuration:c,routeIndex:index,layout:layout,direction:direction);throw Failure("foreign route accepted") } catch SaffronRouteError.unsupportedRoute {}
        }
        do { _=try SaffronRideFrameAdapter(vehicleID:1,configuration:c);throw Failure("foreign car accepted") } catch GroundedRideError.unsupportedMode {}
        do { _=try SaffronRideFrameAdapter(vehicleID:31,configuration:config("pro"));throw Failure("unsupported pro accepted") } catch GroundedRideError.unsupportedMode {}
        let adapter=try SaffronRideFrameAdapter(vehicleID:31,configuration:c),l=try lease(adapter)
        let gasTouch=try touch(adapter,.gas,l,primary:true),brakeTouch=try touch(adapter,.brake,l)
        adapter.move(brakeTouch,to:.init(x:120,y:60),lease:l);_ = adapter.frame(at:0,lease:l)
        var frames=0,poses=0
        // Ordinary feathered touch pedals hold a modest grounded speed; full
        // gas would encounter the already verified physical crest at ~51m,
        // before Saffron's genuine centerline first diverges from Canyon.
        for i in 1...1600 {
            let speed=adapter.snapshot.ride.ground.motion.v,target=14.0
            let throttle=max(0,min(1,0.12+0.4*(target-speed))),brake=max(0,min(0.5,0.3*(speed-target-0.2)))
            adapter.move(gasTouch,to:.init(x:120,y:60+60*throttle),lease:l)
            adapter.move(brakeTouch,to:.init(x:120,y:60+60*brake),lease:l)
            let f=adapter.frame(at:Double(i)/120,lease:l){ _,p in
                precondition(p.routeID=="ridge1" && p.routeIndex==1 && p.layout==1 && p.direction==1)
                poses+=1
            };frames+=1
            if f.disposition == .terminal || f.state.pose.s>=100 {break}
        }
        let p=adapter.snapshot.pose,other=try CanyonPassRoute(mode:c.drivetrainMode),old=try other.point(at:p.s,lateral:p.lateral)
        print("SAFFRON_FRAME_DIAGNOSTIC station=\\(p.s) callbacks=\\(frames) poses=\\(poses) world=\\(p.x),\\(p.z) Canyon=\\(old.x),\\(old.z)")
        try require(p.s>=100 && p.x != old.x && p.z != old.z && poses>300 && adapter.snapshot.phase == .driving,"actual rendered owner projected Saffron not Canyon")
        print("SAFFRON_NATIVE_FRAME_ADAPTER_PASS 4 exact cross-rate trajectories, varied touch/clock/lifecycle, reverse \\(reverse), takeoff321, unsupported two-pedal2, route identity negatives, actual frame callbacks \\(frames) committed poses \\(poses) finalStation \\(p.s) owner=ridge1 nativeGPU=false")
    }
}
'''
# exact actual error enum case may differ; enforce known type.
c=c.replace('catch SaffronRouteError.unsupportedRoute {}','catch SaffronRouteError.unsupportedCourse {}')
c=c.replace('for hz in [30,60,90,144] {try require(base == constantRide(31,"sport",hz),','for hz in [30,60,90,144] {let drive=try constantRide(31,"sport",hz);try require(base == drive,')
assert not out.exists();out.mkdir();(out/'SaffronRideFrameAdapter.swift').write_text(s);(out/'SaffronFrameChecks.swift').write_text(c);print('SAFFRON_FRAME_SOURCE_PIN '+sha(s.encode()))
