#!/usr/bin/env python3
"""Materialize only the next independent ghost-source candidate over exact Build67 r6."""
import hashlib,json,sys
from pathlib import Path
here=Path(__file__).resolve().parent;base,out=map(Path,sys.argv[1:])
h=lambda x:hashlib.sha256(x).hexdigest()
original={p.name:p.read_bytes() for p in base.glob('*.swift')};f=dict(original)
def digest(d):return h((json.dumps({n:h(v) for n,v in d.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
assert len(f)==452 and digest(f)=='f8bd60cfd278e01bafab290b86bb1de2aacf0fbffa8a87dbfd783aa884d87df9' and not out.exists()
def edit(n,a,b):
 p=n+'.swift';s=f[p].decode();assert s.count(a)==1,(n,a[:100],s.count(a));f[p]=s.replace(a,b,1).encode()
n='NativeDownhillTrialRun'
edit(n,'struct NativeDownhillTrialReplay {','''#if HIGHWAY_NATIVE_ATTACK_GHOST
/// Immutable presentation data from the actual physical verifier, not
/// a stored path or separately mutable player.
struct NativeDownhillGhostPose:Equatable {
    let position:SIMD3<Double>
    let station,lateral,roadHeading,roadGrade,yaw,roll,pitch,travel,wheelRack,brake,speed:Double
    fileprivate init(_ snapshot:GroundedRideSnapshot,route:NativeGroundedRoad)throws {
        let q=snapshot.ground,m=q.motion,s=q.suspension
        guard snapshot.crest==nil,q.vehicleID==31,q.handling=="sport",q.tick==snapshot.history.ticks,
              snapshot.history.reverseSpeed==0,s.tumbleRoll==0,s.tumblePitch==0,s.airPitch==0 else{throw NativeDownhillTrialRun.Fault.scope}
        let p=try route.point(at:m.s,lateral:m.x),heading=try route.heading(at:m.s),grade=try route.grade(at:m.s)
        let rotation=atan2(sin(heading+m.yaw),cos(heading+m.yaw))
        let velocity=hypot(m.v,m.vx)
        guard [p.x,p.y,p.z,m.s,m.x,heading,grade,rotation,s.roll,s.pitch,s.deflection,q.assists.wheelAngle,q.assists.brake,velocity].allSatisfy({$0.isFinite}),
              m.s>=0,(-0.131...0.081).contains(s.deflection),(0...1).contains(q.assists.brake) else{throw NativeDownhillTrialRun.Fault.sequence}
        position=SIMD3(p.x,p.y,p.z);station=m.s;lateral=m.x;roadHeading=heading;roadGrade=grade;yaw=rotation
        roll=s.roll;pitch=s.pitch;travel=s.deflection;wheelRack=q.assists.wheelAngle;brake=q.assists.brake;speed=velocity
    }
}
struct NativeDownhillGhostTrace {
    let scope:NativeSoloTougeScope,rawTicks:Int,hits:Int,penalizedTicks:Int,profile:NativeSoloAttackTape.Profile
    private let sourceJSON:Data,ruleset:String
    private let knots:[NativeDownhillGhostPose]
    fileprivate init(qualified:NativeSoloAttackReplayAudit.Qualified,knots:[NativeDownhillGhostPose])throws {
        let tape=qualified.tape
        guard knots.count==tape.ticks+1,knots.count<=NativeSoloAttackTape.maxTicks+1,knots.first?.station==0,
              let finish=knots.last,finish.station>=Double(NativeSoloRecordCatalog.courseLength),
              tape.profile==NativeSoloAttackTape.Profile(variant:31,paint:0,rim:0,stripe:false) else{throw NativeDownhillTrialRun.Fault.scope}
        scope=tape.scope;rawTicks=tape.ticks;hits=tape.hits;penalizedTicks=qualified.penalizedTicks;profile=tape.profile
        sourceJSON=tape.originalJSON;ruleset=tape.ruleset;self.knots=knots
    }
    func matches(_ tape:NativeSoloAttackTape)->Bool {
        tape.scope==scope && tape.originalJSON==sourceJSON && tape.ruleset==ruleset && tape.profile==profile
    }
    func sample(committedTick:Int,scope:NativeSoloTougeScope)->NativeDownhillGhostPose? {
        guard scope==self.scope,committedTick>=0 else{return nil}
        return knots[min(committedTick,rawTicks)]
    }
}
#endif

struct NativeDownhillTrialReplay {''')
edit(n,'    private let width:Double\n    private(set) var qualified:NativeSoloAttackReplayAudit.Qualified?\n    init(tape:NativeSoloAttackTape)throws {','''    private let width:Double
    private(set) var qualified:NativeSoloAttackReplayAudit.Qualified?
    #if HIGHWAY_NATIVE_ATTACK_GHOST
    private var ghostRoute:NativeGroundedRoad?,ghostKnots:[NativeDownhillGhostPose]?
    private var ghostReplayFailed=false
    private(set) var ghost:NativeDownhillGhostTrace?
    #endif
    init(tape:NativeSoloAttackTape,captureGhost:Bool=false)throws {''')
edit(n,'        width=try NativeGroundedRoad(route,configuration:config,referenceTrig:.platform).trialHalfWidth','''        let road=try NativeGroundedRoad(route,configuration:config,referenceTrig:.platform)
        width=road.trialHalfWidth
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if captureGhost {
            guard tape.profile==NativeSoloAttackTape.Profile(variant:31,paint:0,rim:0,stripe:false) else{throw NativeDownhillTrialRun.Fault.scope}
            ghostRoute=road
            var poses:[NativeDownhillGhostPose]=[]
            poses.reserveCapacity(tape.ticks+1)
            poses.append(try NativeDownhillGhostPose(ride.snapshot,route:road))
            ghostKnots=poses
        }
        #else
        guard !captureGhost else{throw NativeDownhillTrialRun.Fault.scope}
        #endif''')
edit(n,'            if let q=try audit.observe(step,actualConsumed:c,.init(station:ride.snapshot.ground.motion.s,hits:ride.snapshot.history.hits,rejoin:trial.rejoin,lockout:trial.lockout>0 || !trial.valid)){','''            let proof=try audit.observe(step,actualConsumed:c,.init(station:ride.snapshot.ground.motion.s,hits:ride.snapshot.history.hits,rejoin:trial.rejoin,lockout:trial.lockout>0 || !trial.valid))
            #if HIGHWAY_NATIVE_ATTACK_GHOST
            if let road=ghostRoute {
                guard ghostKnots?.count==step.tick+1 else{throw NativeDownhillTrialRun.Fault.sequence}
                ghostKnots?.append(try NativeDownhillGhostPose(ride.snapshot,route:road))
            }
            #endif
            if let q=proof{''')
edit(n,'                qualified=q;return true','''                #if HIGHWAY_NATIVE_ATTACK_GHOST
                if let knots=ghostKnots {ghost=try .init(qualified:q,knots:knots);ghostKnots=nil;ghostRoute=nil}
                #endif
                qualified=q;return true''')
# Keep unfinished, rejected and canceled traces inaccessible; poison failed
# verifier so a caller cannot try advancing partially accepted ghost state again.
edit(n,'        for _ in 0..<maximum {\n            guard let step=audit.nextStep()', '''        #if HIGHWAY_NATIVE_ATTACK_GHOST
        guard !ghostReplayFailed else{throw NativeDownhillTrialRun.Fault.sequence}
        #endif
        do{
        for _ in 0..<maximum {
            guard let step=audit.nextStep()''')
edit(n,'        return false\n    }\n}\n#endif','''        return false
        }catch{
            #if HIGHWAY_NATIVE_ATTACK_GHOST
            ghostKnots=nil;ghostRoute=nil;ghost=nil;ghostReplayFailed=true
            #endif
            throw error
        }
    }
}
#endif''')
f['GhostVisibility.swift']=(here/'GhostVisibility.swift').read_bytes()
for addon in ('stage.py','renderer.py'):
 p=here/addon
 if p.exists():exec(compile(p.read_text(),str(p),'exec'))
out.mkdir();[(out/n).write_bytes(v) for n,v in f.items()]
print(json.dumps({'base':digest(original),'candidate':digest(f),'leaves':len(f),'changed':sorted(n for n,v in f.items() if original.get(n)!=v)},sort_keys=True))
