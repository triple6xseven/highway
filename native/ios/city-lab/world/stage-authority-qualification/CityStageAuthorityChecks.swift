import Foundation

// This is an independent test executable, never a renderer/stage owner.
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ text:String)throws{if !yes{throw Failure(text)}}
private struct Point:Decodable{
    let x,z,azimuth:Double,s:Double?,negativeZeroX,negativeZeroZ,negativeZeroAzimuth,negativeZeroS:Bool
    func matches(_ p:CityRecoveryPoint)->Bool{
        func same(_ a:Double,_ b:Double,_ negative:Bool)->Bool{a==b && (a==0&&a.sign == .minus)==negative}
        return same(p.x,x,negativeZeroX)&&same(p.z,z,negativeZeroZ)&&same(p.azimuth,azimuth,negativeZeroAzimuth)&&p.s==s&&((p.s==0&&p.s?.sign == .minus)==negativeZeroS)
    }
}
private struct Ref:Decodable{let x,z:Double,id:Int,kind:String}
private struct Query:Decodable{let refs:[Ref]}
private struct Selection:Decodable{let point:Point?,queries:[Query],cached:Bool}
private struct Patch:Decodable{let words:[UInt32],ready:Bool,quiet:Double,time:Double?}
private struct Floor:Decodable{let y,gx,gz:Double}
private struct Body:Decodable{
    let x,z,altitude,mx,mz,v,vx,azimuth,heading,yaw,slip,grade,bank,airPitch,kerbLift,longitudinal,lateral,yawRate,frontWheel,rearWheel:Double
    let roadPulse,gear:Int,roadSound,reverse:Bool
}
private struct Mark:Decodable{let id:Int,value:Double}
private struct Burst:Decodable{let id:Int,x,y,z,at,speed:Double,negativeZeroSpeed:Bool}
private struct Cache:Decodable{let time,x,z:Double?,ids:[Int]}
private struct Traffic:Decodable{let clock,until:Double,combo,reward,serial,destroyed:Int,last,hiddenUntil,parkedUntil:[Mark],bursts:[Burst],cache:Cache}
private struct StreetHit:Decodable{let id,seq:Int,at:Double,sound:String,vx,vz:Double,negativeZeroX,negativeZeroZ:Bool}
private struct Street:Decodable{let total,revision:Int,until:Double,time:Double?,active,queue:[StreetHit],audio:StreetHit?}
private struct Green:Decodable{let clock,until:Double,count:Int,stop,warp:Int?,armed:Bool,across:Bool?,at:Double?}
private struct Snapshot:Decodable{
    let ticks,owner,warp:Int,time,s:Double,body:Body,floor:Floor,patch:Patch,tank:Double,empty:Bool,closePasses:Int,checkpoint:Point?,wall:CityWallHistory,traffic:Traffic,street:Street,green:Green
}
private struct Row:Decodable{let command:PassAssistCommand,expected:Snapshot,active:[Int]}
private struct Transition:Decodable,Equatable{let beforeTick:Int,ids:[Int]}
private struct Action:Decodable{let tick:Int,selection:Selection,before,after:Snapshot,active:[Int]}
private struct Trace:Decodable{let name:String,start:CitySessionStart,initial:Snapshot,rows:[Row],action:Action,transitions:[Transition]}
private struct Missing:Decodable{let start:CitySessionStart,initial:Snapshot,selection:Selection,outside:[Ref]}
private struct Oracle:Decodable{let sourceRevision,sourceTree:String,visualTileIDs,physicalTileIDs:[Int],traces:[Trace],missing:[Missing]}
private struct Counts{
    var numbers=0,exact=0,maximum=0.0,ledgerWords=0,streetEvents=0
    mutating func numeric(_ a:[Double],_ b:[Double],_ label:String)throws{
        try require(a.count==b.count,label+" source size")
        for (i,pair) in zip(a,b).enumerated(){let (x,y)=pair,e=abs(x-y)
            try require(x.isFinite&&y.isFinite&&e<=max(2e-12,abs(y)*2e-13),"\(label)/\(i) \(x) != \(y), error \(e)")
            maximum=max(maximum,e);numbers+=1;if x==y{exact+=1}
        }
    }
    private func full(_ entries:[Mark],count:Int,base:Double)throws->[Double]{
        var a=[Double](repeating:base,count:count),seen=Set<Int>()
        for e in entries{try require((0..<count).contains(e.id)&&seen.insert(e.id).inserted,"source ledger identity");a[e.id]=e.value};return a
    }
    mutating func event(_ a:CityStreetHit,_ b:StreetHit,_ label:String)throws{
        try require(a.id==b.id&&a.seq==b.seq&&a.at==b.at&&a.sound==b.sound&&a.vx==b.vx&&a.vz==b.vz&&(a.vx==0&&a.vx.sign == .minus)==b.negativeZeroX&&(a.vz==0&&a.vz.sign == .minus)==b.negativeZeroZ,label+" exact source street event")
        streetEvents+=1
    }
    @MainActor mutating func compare(_ session:CityVehicleSession,_ w:Snapshot,_ label:String)throws{
        let n=session.snapshot,p=n.pose,b=p.body,a=w.body
        try require(n.ticks==w.ticks&&p.time==w.time&&n.recoveryWarp==w.warp,label+" exact source tick/clock/warp")
        try require(try CityTileGrid.owner(b.x,b.z)==w.owner,label+" actual source terrain identity")
        try require(!b.airborne&&p.gear==a.gear&&p.reverse==a.reverse&&b.roadPulse==a.roadPulse&&b.roadSound==a.roadSound,label+" source discrete pose")
        try numeric([p.s,b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.vx,b.azimuth,p.heading,p.yaw,p.slip,p.grade,p.bank,p.airPitch,b.kerbLift,p.longitudinal,p.lateral,p.yawRate,p.frontWheel,p.rearWheel],
                    [w.s,a.x,a.z,a.altitude,a.mx,a.mz,a.v,a.vx,a.azimuth,a.heading,a.yaw,a.slip,a.grade,a.bank,a.airPitch,a.kerbLift,a.longitudinal,a.lateral,a.yawRate,a.frontWheel,a.rearWheel],label+" source body")
        try require(n.ground.kind == .terrain&&n.ground.y==w.floor.y&&n.ground.gx==w.floor.gx&&n.ground.gz==w.floor.gz,label+" exact selected source floor")
        try require(n.patch.patchMemory.words==w.patch.words&&n.patch.patchMemory.ready==w.patch.ready&&n.patch.patchMemory.quiet==w.patch.quiet&&n.patch.time==w.patch.time,label+" exact source Float32 patch words/clock")
        try require(n.patch.selectedGround==(n.ticks==0 ? nil:n.ground)&&session.wheelHistory(lease:session.lease)==n.patch,label+" actual same support owner selected-floor binding")
        try require(n.controls.assists.tank==w.tank&&n.controls.assists.empty==w.empty&&n.closePasses==w.closePasses&&n.wallHistory==w.wall,label+" exact fuel/wall/close-pass history")
        guard let cp=n.checkpointHistory,let g=n.greenStartHistory,let t=n.trafficHistory else{throw Failure(label+" missing current source owners")}
        try require(cp.clock==w.time,label+" exact source checkpoint clock")
        if let source=w.checkpoint,let actual=cp.point{try require(source.matches(actual),label+" exact source checkpoint point")}
        else{try require(w.checkpoint==nil&&cp.point==nil,label+" source checkpoint presence")}
        let green=w.green
        try require(g.clock==green.clock&&g.until==green.until&&g.count==green.count&&g.stop==green.stop&&g.warp==green.warp&&g.armed==green.armed&&g.across==green.across&&g.at==green.at,label+" exact source GreenStart ledger")
        let h=w.traffic
        try require(t.clock==h.clock&&t.until==h.until&&t.combo==h.combo&&t.reward==h.reward&&t.serial==h.serial&&t.destroyed==h.destroyed&&t.started==(w.ticks>0),label+" exact source traffic clocks/counters")
        try require(t.last==full(h.last,count:288,base:-100)&&t.hiddenUntil==full(h.hiddenUntil,count:288,base:0)&&t.parkedUntil==full(h.parkedUntil,count:63,base:0),label+" exact per-entity source histories")
        ledgerWords+=639
        try require(t.cache.time==h.cache.time&&t.cache.ids==h.cache.ids&&t.bursts.count==h.bursts.count,label+" original cache/ordered bursts")
        if let x=h.cache.x,let z=h.cache.z{try numeric([t.cache.x,t.cache.z],[x,z],label+" source cache anchor")}
        for (a,b) in zip(t.bursts,h.bursts){
            try require(a.id==b.id&&a.at==b.at&&a.speed==b.speed&&(a.speed==0&&a.speed.sign == .minus)==b.negativeZeroSpeed,label+" exact source burst identity")
            try numeric([a.x,a.y,a.z],[b.x,b.y,b.z],label+" source burst")
        }
        let s=n.streetHistory,k=w.street
        try require(s.total==k.total&&s.revision==k.revision&&s.until==k.until&&s.time==k.time&&s.active.count==k.active.count&&s.queue.count==k.queue.count,label+" exact source street ledger")
        for (a,b) in zip(s.active,k.active){try event(a,b,label)};for (a,b) in zip(s.queue,k.queue){try event(a,b,label)}
        if let a=s.audio,let b=k.audio{try event(a,b,label)}else{try require(s.audio==nil&&k.audio==nil,label+" source street audio presence")}
    }
}
@main struct CityStageAuthorityChecks{
    @MainActor static func main(){do{try check()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor private static func check()throws{
        let args=CommandLine.arguments
        try require(args.count==4,"usage: checks west-archive traffic-registry oracle")
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:args[1])),scope:.qualifiedWest)
        let registry=try CityTrafficRegistry(data:Data(contentsOf:URL(fileURLWithPath:args[2])))
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[3])))
        let east=CityTileGrid.scopeIDs,west=[169,170,187,188]
        try require(oracle.sourceRevision==CityTileGrid.sourceRevision&&oracle.sourceTree==CityTileGrid.sourceTree&&oracle.visualTileIDs==east&&oracle.physicalTileIDs==CityTileGrid.qualifiedWestIDs,"actual source domains")
        func run(_ start:CitySessionStart,_ recover:CitySessionRecoverPolicy = .qualifiedLocalStock)throws->CityVehicleSession{
            try .init(archive:archive,start:start,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
                      trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:recover)
        }
        var count=Counts(),denials=0,admissionChanges=0,ticks=0,visualMissing=0,warps=0
        func reject<E:Error & Equatable>(_ name:String,_ expected:E,_ body:()throws->Void)throws{
            do{try body()}catch let e as E{try require(e==expected,name+" wrong refusal \(e) != \(expected)");denials+=1;return}
            catch{throw Failure(name+" wrong refusal \(error)")}
            throw Failure(name+" unexpectedly admitted")
        }
        func frozen(_ s:CityVehicleSession,_ before:CitySessionSnapshot,_ name:String)throws{
            try require(s.snapshot==before&&s.wheelHistory(lease:s.lease)==before.patch,name+" changed physical state/patch owner")
        }
        func current(_ s:CityVehicleSession,_ name:String)throws->CityRecoveryReceipt{
            guard let r=try s.recoveryPoint(lease:s.lease)else{throw Failure(name+" no source selection")}
            try require(s.acceptsRecovery(r,lease:s.lease),name+" fresh source receipt rejected");return r
        }
        func admission(_ s:CityVehicleSession,_ ids:[Int],_ prior:CityTileWindow,_ name:String)throws->CityTileWindow{
            let before=s.snapshot,token=s.lease
            guard let w=try s.admit(ids,lease:token)else{throw Failure(name+" no admitted window")}
            try require(s.lease==token&&w.tileIDs==ids.sorted()&&w.residentHeightBytes==ids.count*CityTileGrid.tileBytes,name+" same bounded owner")
            let changed=prior.tileIDs != w.tileIDs
            try require(w.revision==prior.revision+(changed ? 1:0),name+" exact immutable revision")
            if changed{admissionChanges+=1}
            try frozen(s,before,name);return w
        }
        // Freshness is not capability. X23 read-only owner can mint a
        // current receipt, but must never become Recover authority by it.
        let readOnly=try run(.orbital,.readOnly),readReceipt=try current(readOnly,"read-only")
        let readBefore=readOnly.snapshot
        try reject("read-only current receipt",CityRecoverError.disabled){_=try readOnly.recover(readReceipt,lease:readOnly.lease)}
        try frozen(readOnly,readBefore,"read-only");_=try readOnly.retire(lease:readOnly.lease)
        for trace in oracle.traces{
            let s=try run(trace.start),lease=s.lease
            guard var w=try s.admit(east,lease:lease)else{throw Failure("initial window")}
            try require(w.revision==1&&s.lease==lease&&w.tileIDs==east,"original fresh owner window")
            try count.compare(s,trace.initial,trace.name+"/initial")
            var changes:[Transition]=[],didRecover=false
            for row in trace.rows{
                let a=trace.action,tag=trace.name+"/"+String(s.snapshot.ticks)
                if s.snapshot.ticks==a.tick && !didRecover{
                    try count.compare(s,a.before,tag+"/before")
                    try require(w.tileIDs==a.active&&s.tileIDs==a.active&&s.snapshot.recoveryWarp==a.before.warp,tag+" real pre-Recover authority")
                    let before=s.snapshot,old=try current(s,tag),actualPoint=old.selection.point
                    guard let point=a.selection.point else{throw Failure(tag+" no original recovery selection")}
                    try require(point.matches(actualPoint)&&old.selection.checked==a.selection.queries.count,tag+" exact original selection/order")
                    try frozen(s,before,tag+" read-only selection")
                    // No-op admission leaves both lease and receipt fresh.
                    w=try admission(s,Array(w.tileIDs.reversed()),w,tag+" no-op admission")
                    try require(s.acceptsRecovery(old,lease:lease),tag+" same revision invalidated receipt")
                    for ids in [[169,170,171,187,188],[169,169,170,188],[169,170,187,172],[]]{
                        try reject(tag+" invalid admission",CityTileError.invalidWindow){_=try s.admit(ids,lease:lease)}
                        try require(s.tileIDs==w.tileIDs&&s.acceptsRecovery(old,lease:lease),tag+" failed admission changed active authority");try frozen(s,before,tag)
                    }
                    let foreign=try run(.orbital),foreignReceipt=try current(foreign,tag+" foreign")
                    try reject(tag+" foreign lease",CitySessionError.unavailableOwner){_=try s.recover(old,lease:foreign.lease)}
                    try reject(tag+" foreign receipt",CityRecoverError.staleReceipt){_=try s.recover(foreignReceipt,lease:lease)}
                    try reject(tag+" foreign admission",CitySessionError.unavailableOwner){_=try s.admit(east,lease:foreign.lease)}
                    _=try foreign.retire(lease:foreign.lease);try frozen(s,before,tag)
                    // Pause revokes old receipt EVEN ON RESUME at same tick,
                    // time, physical window and lease. No catch-up is implied.
                    try s.pause(lease:lease);try reject(tag+" paused selection",CitySessionError.paused){_=try s.recoveryPoint(lease:lease)}
                    try reject(tag+" paused commit",CitySessionError.paused){_=try s.recover(old,lease:lease)}
                    try reject(tag+" paused motion",CitySessionError.paused){_=try s.step(row.command,lease:lease)}
                    try s.resume(lease:lease);try frozen(s,before,tag+" resume")
                    try require(!s.acceptsRecovery(old,lease:lease),tag+" pause epoch not revoked")
                    try reject(tag+" resumed stale receipt",CityRecoverError.staleReceipt){_=try s.recover(old,lease:lease)}
                    let preRebind=try current(s,tag+" fresh before rebind")
                    // A renderer's four original tile IDs are NOT physical
                    // window authority. Their admission is legal, but now
                    // either current center (169) OR required source floor
                    // gradient of the selected point (169) is absent.
                    let windowBefore=w
                    w=try admission(s,east,w,tag+" real wrong physical rebind")
                    try require(w.revision==windowBefore.revision+1 && !s.acceptsRecovery(preRebind,lease:lease),tag+" stale rebind receipt")
                    try reject(tag+" old window receipt",CityRecoverError.staleReceipt){_=try s.recover(preRebind,lease:lease)}
                    for _ in 0..<2{
                        try reject(tag+" actual missing physical recovery terrain",CityCheckpointError.missingTerrain){_=try s.recoveryPoint(lease:lease)}
                        try frozen(s,before,tag)
                    }
                    if a.before.owner==169{
                        try require(!east.contains(a.before.owner)&&east.contains(a.after.owner)&&east.contains(try CityTileGrid.owner(actualPoint.x,actualPoint.z)),tag+" actual west body/east cached source")
                        for _ in 0..<2{try reject(tag+" missing current physical center",CityTileError.unavailableTile){_=try s.step(row.command,lease:lease)};try frozen(s,before,tag)}
                    }else{
                        try require(east.contains(a.before.owner)&&east.contains(a.after.owner)&&a.selection.queries.flatMap(\.refs).contains(where:{$0.id==169&&$0.kind=="gradient"}),tag+" center covered but actual west gradient missing")
                        try require(before.patch.patchMemory.words==[0,0,1031621062,1039373085],tag+" actual nonzero wheel words")
                    }
                    w=try admission(s,west,w,tag+" restore actual physical window")
                    try require(w.revision==windowBefore.revision+2 && !s.acceptsRecovery(preRebind,lease:lease),tag+" restore revived stale revision")
                    try reject(tag+" restored old receipt",CityRecoverError.staleReceipt){_=try s.recover(preRebind,lease:lease)}
                    let approved=try current(s,tag+" actual fresh point")
                    try require(point.matches(approved.selection.point),tag+" rebind changed actual source selection")
                    // The single actual owner commits source Recover: no
                    // new clock/tick, no replacement of the physical lease.
                    let applied=try s.recover(approved,lease:lease);didRecover=true;warps+=1
                    try require(applied.ticks==before.ticks&&applied.pose.time==before.pose.time&&applied.pose.s==before.pose.s&&applied.recoveryWarp==before.recoveryWarp!+1&&applied != before&&s.lease==lease&&s.tileIDs==west,tag+" equal-tick, changed-warp physical commit")
                    try require(applied.patch.patchMemory.words==before.patch.patchMemory.words && !applied.patch.patchMemory.ready&&applied.patch.patchMemory.quiet==0&&applied.patch.time==before.patch.time&&applied.patch.selectedGround==applied.ground,tag+" exact preserved source support receipt")
                    try count.compare(s,a.after,tag+"/after")
                    try require(!s.acceptsRecovery(approved,lease:lease),tag+" consumed receipt still active at same tick")
                    try reject(tag+" duplicate same-tick Recover",CityRecoverError.staleReceipt){_=try s.recover(approved,lease:lease)}
                    // Stage must revoke old frame/run generation even when
                    // tick/time are equal. We prove physical distinction;
                    // a visual material/cache/frame owner is NOT simulated.
                    try s.pause(lease:lease);try frozen(s,applied,tag+" post-Recover pause")
                    try reject(tag+" post-Recover paused clock",CitySessionError.paused){_=try s.step(row.command,lease:lease)}
                    try s.resume(lease:lease);try frozen(s,applied,tag+" explicit resume")
                    print("CITY_STAGE_AUTHORITY_RECOVER \(trace.name) tick=\(applied.ticks) time=\(applied.pose.time) warp=\(before.recoveryWarp!)->\(applied.recoveryWarp!) same lease; source tile \(a.before.owner)->\(a.after.owner), resident \(w.tileIDs), visual centers only; no material proof")
                }
                // Actual current native pose chooses the proposed physical
                // window. The tape's source expected ids are compared AFTER
                // deciding; they are never fed to the owner.
                let x=s.snapshot.pose.body.x,next=x < -105 ? west:x > -95 ? east:w.tileIDs
                if next != w.tileIDs{w=try admission(s,next,w,trace.name+" hysteresis");changes.append(.init(beforeTick:s.snapshot.ticks+1,ids:next))}
                try require(w.tileIDs==row.active,trace.name+" actual source window transition")
                let got=try s.step(row.command,lease:lease);ticks+=1
                try require(s.lease==lease&&s.tileIDs==w.tileIDs&&s.residentHeightBytes==26896,trace.name+" single bounded physical owner")
                try count.compare(s,row.expected,trace.name+"/"+String(got.ticks))
                let id=try CityTileGrid.owner(got.pose.body.x,got.pose.body.z)
                try require(w.tileIDs.contains(id),trace.name+" native physical owner center")
                if !east.contains(id){visualMissing+=1;try require(row.expected.owner==169,trace.name+" real visual center unavailable")}
            }
            try require(didRecover&&changes==trace.transitions,trace.name+" actual source hysteresis and Recover")
            let final=s.snapshot
            _=try s.retire(lease:lease)
            try require(s.tileIDs.isEmpty&&s.residentHeightBytes==0&&s.snapshot==final,trace.name+" retired physical owner")
            try reject(trace.name+" retired wheel",CitySessionError.unavailableOwner){_=try s.wheelHistory(lease:lease)}
            try reject(trace.name+" retired selection",CitySessionError.unavailableOwner){_=try s.recoveryPoint(lease:lease)}
            try reject(trace.name+" retired motion",CitySessionError.unavailableOwner){_=try s.step(trace.rows[0].command,lease:lease)}
            try reject(trace.name+" retired admission",CitySessionError.unavailableOwner){_=try s.admit(east,lease:lease)}
            try reject(trace.name+" retired resume",CitySessionError.unavailableOwner){try s.resume(lease:lease)}
            print("CITY_STAGE_AUTHORITY_WINDOWS \(trace.name) \(changes.map{$0.beforeTick}) source hysteresis replacements, retired")
        }
        // Actual original out-of-domain safety samples: visual center
        // presence does not make the recovery selection safe or complete.
        for m in oracle.missing{
            let s=try run(m.start),before=s.snapshot
            try count.compare(s,m.initial,"missing/\(m.start)")
            try require(east.contains(m.initial.owner)&&m.outside.contains(where:{!oracle.physicalTileIDs.contains($0.id)}),"actual original source safety sample outside complete six-tile domain")
            for _ in 0..<2{try reject("actual outside source selection",CityCheckpointError.missingTerrain){_=try s.recoveryPoint(lease:s.lease)};try frozen(s,before,"outside source")}
            _=try s.retire(lease:s.lease)
        }
        try require(ticks==1485&&warps==2&&visualMissing==1&&admissionChanges==7&&denials==51,"incomplete actual source/lease witnesses \(ticks),\(warps),\(visualMissing),\(admissionChanges),\(denials)")
        print("CITY_STAGE_AUTHORITY_PASS \(ticks) raw source ticks; \(warps) same-clock Recover actions; \(visualMissing) actual uncovered visual-center ticks; \(admissionChanges) physical revisions; \(denials) exact refusals; \(count.numbers) numbers/\(count.exact) exact (max \(count.maximum)); \(count.ledgerWords) exact traffic ledger words, \(count.streetEvents) exact street events; no renderer, material, Apple ARM64 runtime or app claim")
    }
}
