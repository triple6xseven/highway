"""Exact Build57 overlay: bounded diagnostic cause/context only; no physics change."""
from pathlib import Path
import hashlib,json,sys
G,O=map(Path,sys.argv[1:])
sha=lambda b:hashlib.sha256(b).hexdigest()
files={p.name:p.read_bytes() for p in G.iterdir()}
assert len(files)==344 and sha((json.dumps({n:sha(b)for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
pins={'TidalLiveDiagnostics.swift':'f250b6b1fa8c4c7ea12dedca8a60578d2cf986264860b98f2d552a7753508da4','TidalLiveController.swift':'c251828f00d073d424fb068200db26e7f6adeda9240fbbec2c405e20bc4ae564','TidalSportSession.swift':'57d9990f891b91168ee8d51e8d862d395bf520321629f37656a0c4284091c831'}
for n,h in pins.items():assert sha(files[n])==h
def one(s,a,b):
 assert s.count(a)==1,a[:180]
 return s.replace(a,b)
p='TidalLiveDiagnostics.swift';s=files[p].decode()
s=one(s,'    private var previous:Double?','''    private var previous:Double?
    // Rare fault receipts only; nothing allocates per accepted frame.
    private static let refusalCapacity=12
    private var refusals=[[String:Any]]()
    private var evictedRefusals:UInt64=0
    private static func text(_ s:String)->String {
        String(s.unicodeScalars.filter{!CharacterSet.controlCharacters.contains($0)}.prefix(120))
    }
    private static func finite(_ fields:[String:Double])->[String:Double] {
        fields.filter{$0.value.isFinite}
    }
    mutating func recordPhysicsRefusal(cause:String,site:String,tick:Int,revision:UInt64,section:String,
        airborne:Bool,dueSteps:Int,committedInCallback:Int,prior:[String:Double],command:[String:Double],
        candidate:[String:Double],obstacles:[String]) {
        record(.physicsRefused)
        if refusals.count==Self.refusalCapacity {
            refusals.removeFirst();evictedRefusals=Self.plus(evictedRefusals)
        }
        let receipt:[String:Any]=[
            "cause":Self.text(cause),"site":Self.text(site),"committedTick":max(0,tick),"revision":revision,
            "section":Self.text(section),"airborne":airborne,"dueSteps":max(0,dueSteps),
            "committedInCallback":max(0,committedInCallback),"prior":Self.finite(prior),
            "command":Self.finite(command),"candidate":Self.finite(candidate),
            "obstacles":obstacles.prefix(8).map{Self.text($0)}
        ]
        refusals.append(receipt)
    }''')
s=one(s,'         "presentedIntervalSamples":intervalSamples,"maxPresentedIntervalMs":maxIntervalMs,"actualTicks":actualTicks,"discardedSeconds":discardedSeconds]','''         "presentedIntervalSamples":intervalSamples,"maxPresentedIntervalMs":maxIntervalMs,"actualTicks":actualTicks,"discardedSeconds":discardedSeconds,
         "physicsRefusals":refusals,"evictedPhysicsRefusals":evictedRefusals]''')
files[p]=s.encode()
p='TidalSportSession.swift';s=files[p].decode()
s=one(s,'    private var hitBuffer=[TidalObstacleField.Hit]()','''    private var hitBuffer=[TidalObstacleField.Hit]()
    // Diagnostic-only data, populated solely on a rejected candidate.
    // Does not participate in the committed pose/physics/authority.
    struct RefusalDetail {
        let site:String
        let x,z,y,supportY,azimuth,speed:Double
        let obstacles:[String]
    }
    private(set) var lastRefusalDetail:RefusalDetail?
    private func noteRefusal(_ site:String,x:Double,z:Double,y:Double,supportY:Double,azimuth:Double,speed:Double,obstacles:[String]=[]) {
        lastRefusalDetail = .init(site:site,x:x,z:z,y:y,supportY:supportY,azimuth:azimuth,speed:speed,obstacles:Array(obstacles.prefix(8)))
    }''')
s=one(s,'        try live(token);guard !paused else{throw Failure.paused}','        try live(token);lastRefusalDetail=nil;guard !paused else{throw Failure.paused}')
s=one(s,'            guard y>=selected.y-0.1 else{throw Failure.unsupportedFlight}','''            guard y>=selected.y-0.1 else{
                noteRefusal("flightBelowSupport",x:x,z:z,y:y,supportY:selected.y,azimuth:moved.azimuth,speed:hypot(mx,mz))
                throw Failure.unsupportedFlight
            }''')
s=one(s,'            guard hitBuffer.isEmpty else{throw Failure.unsupportedFlight}','''            guard hitBuffer.isEmpty else{
                noteRefusal("airborneObstacleOverlap",x:x,z:z,y:y,supportY:selected.y,azimuth:moved.azimuth,speed:hypot(mx,mz),obstacles:hitBuffer.prefix(8).map{$0.id})
                throw Failure.unsupportedFlight
            }''')
s=one(s,'            guard let object=obstacleRecords[h.id] else{throw Failure.unresolvedWall}','''            guard let object=obstacleRecords[h.id] else{
                noteRefusal("unknownObstacle",x:x,z:z,y:selected.y,supportY:selected.y,azimuth:moved.azimuth,speed:hypot(mx,mz),obstacles:[h.id])
                throw Failure.unresolvedWall
            }''')
s=one(s,'        guard hitBuffer.isEmpty else{throw Failure.unresolvedWall}','''        guard hitBuffer.isEmpty else{
            noteRefusal("groundedWallIterationLimit",x:x,z:z,y:selected.y,supportY:selected.y,azimuth:moved.azimuth,speed:hypot(mx,mz),obstacles:hitBuffer.prefix(8).map{$0.id})
            throw Failure.unresolvedWall
        }''')
files[p]=s.encode()
p='TidalLiveController.swift';s=files[p].decode()
s=one(s,'''            do{
                for _ in 0..<advance.steps{_ = try session.advance(hud.command,lease:session.lease);diagnostics.committed(1,discarded:0)}
            }catch{''','''            var attempted:PassAssistCommand?
            var committedInCallback=0
            do{
                for _ in 0..<advance.steps{
                    let command=hud.command;attempted=command
                    _ = try session.advance(command,lease:session.lease);diagnostics.committed(1,discarded:0);committedInCallback+=1
                }
            }catch{''')
s=one(s,'''                blocked=true;try? session.pause(session.lease);hud.cancelInput();hud.setDrivingEnabled(false)
                diagnostics.record(.physicsRefused);canRecover=true;hud.setRecoveryEnabled(true);status="Preview contact requires Recover · \\(error)"''','''                let prior=session.snapshot,detail=session.lastRefusalDetail
                let candidate=detail.map{["x":$0.x,"z":$0.z,"y":$0.y,"supportY":$0.supportY,"azimuth":$0.azimuth,"speed":$0.speed]} ?? [:]
                let input=attempted.map{["steer":$0.steer,"throttle":$0.throttle,"brake":$0.brake,"handbrake":$0.handbrake,"nitro":$0.nitro ? 1:0]} ?? [:]
                diagnostics.recordPhysicsRefusal(cause:String(describing:error),site:detail?.site ?? "advance",
                    tick:prior.ticks,revision:session.revision,section:prior.section,airborne:prior.flight.airborne,
                    dueSteps:advance.steps,committedInCallback:committedInCallback,
                    prior:["x":prior.x,"z":prior.z,"y":prior.y,"azimuth":prior.azimuth,"speed":prior.speed,"verticalVelocity":prior.flight.velocity],
                    command:input,candidate:candidate,obstacles:detail?.obstacles ?? [])
                blocked=true;try? session.pause(session.lease);hud.cancelInput();hud.setDrivingEnabled(false)
                canRecover=true;hud.setRecoveryEnabled(true);status="Preview contact requires Recover · \\(error)"''')
files[p]=s.encode()
O.mkdir();[(O/n).write_bytes(b)for n,b in files.items()]
print('TIDAL_REFUSAL_DIAGNOSTIC_GRAPH',sha((json.dumps({n:sha(b)for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()),'diagnosticOnly=true physicsGuardRetained=true noIPA=true')
