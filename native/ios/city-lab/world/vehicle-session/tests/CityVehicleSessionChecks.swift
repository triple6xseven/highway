import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw Fail(message)}}
private struct Floor:Decodable{
    let kind:String,id:Int?,y,gx,gz:Double
    var support:CityFloorSupport{
        let k:CitySupportKind
        switch kind{case "terrain":k = .terrain;case "pool":k = .pool(id!);case "solid":k = .solid(id!);case "mouthRail":k = .mouthRail(id!);default:preconditionFailure("bad source floor")}
        return .init(y:y,gx:gx,gz:gz,kind:k)
    }
}
private struct Patch:Decodable{let words:[UInt32],ready:Bool,quiet:Double,time:Double?}
private struct Source:Decodable{let airborne:Bool,airY,airV:Double,hits,streetHits,ridge,traffic:Int;let trafficDestroyed,trafficScored:Int?}
private struct StreetHit:Decodable{let id,seq:Int,at:Double,sound:String,vx,vz:Double;let negativeZeroX,negativeZeroZ:Bool}
private struct StreetHistory:Decodable{let active,queue:[StreetHit],total,revision:Int,audio:StreetHit?,until:Double,time:Double?}
private struct TrafficBurst:Decodable{let id:Int,x,y,z,at,speed:Double;let negativeZeroSpeed:Bool}
private struct TrafficMark:Decodable{let id:Int,value:Double}
private struct TrafficCache:Decodable{let time,x,z:Double?;let ids:[Int]}
private struct TrafficHistory:Decodable{let clock,until:Double,combo,reward,serial,destroyed:Int;let bursts:[TrafficBurst],last,hiddenUntil,parkedUntil:[TrafficMark];let cache:TrafficCache}
private struct TrafficStage:Decodable{let input:CityTrafficVehicleBody,previousX,previousZ,clock:Double,output:CityTrafficVehicleBody,history:TrafficHistory;let outerComboReset:Bool}
private struct GreenHistory:Decodable{
    let clock,until:Double,count:Int,stop,warp:Int?,armed:Bool,across:Bool?,at:Double?
    func matches(_ h:CityGreenStartHistory)->Bool{
        h.clock==clock&&h.count==count&&h.stop==stop&&h.armed==armed&&h.until==until&&h.warp==warp&&h.across==across&&h.at==at
    }
}
private struct GreenStage:Decodable{let input:CityGreenStartInput,clock:Double,warp:Int,history:GreenHistory,tank:Double,empty:Bool}
private struct GreenJunction:Decodable{let x,z:Int,delay:Double}
private struct GreenPhase:Decodable{let time,delay:Double,across:Bool,state:Int}
private struct GreenDirectRow:Decodable{let input:CityGreenStartInput,history:GreenHistory,tank:Double,empty:Bool}
private struct GreenDirectTrace:Decodable{let name:String,rows:[GreenDirectRow]}
private struct GreenWitnesses:Decodable{let junctions:[GreenJunction],phases:[GreenPhase],traces:[GreenDirectTrace]}
private struct RecoveryPointSource:Decodable{
    let x,z,azimuth:Double,s:Double?
    let negativeZeroX,negativeZeroZ,negativeZeroAzimuth,negativeZeroS:Bool
    private func signed(_ a:Double,_ b:Double,_ negative:Bool)->Bool{a==b && (a==0 && a.sign == .minus)==negative}
    func matches(_ p:CityRecoveryPoint)->Bool{
        signed(p.x,x,negativeZeroX)&&signed(p.z,z,negativeZeroZ)&&signed(p.azimuth,azimuth,negativeZeroAzimuth)&&p.s==s &&
        ((p.s == 0 && p.s?.sign == .minus)==negativeZeroS)
    }
}
private struct CheckpointHistorySource:Decodable{
    let clock:Double,point:RecoveryPointSource?
    func matches(_ actual:CityCheckpointHistory)->Bool{
        guard clock==actual.clock else{return false}
        if let want=point,let got=actual.point{return want.matches(got)}
        return point==nil&&actual.point==nil
    }
}
private struct CheckpointStageSource:Decodable{let history:CheckpointHistorySource,body:CitySupportVehicleBody,station,impact:Double,ground:Floor}
private struct RecoveryTileRef:Decodable{let x,z:Double,id:Int,kind:String}
private struct RecoveryQuerySource:Decodable{let x,z:Double,reason:String?,refs:[RecoveryTileRef],sourceY,sourceGX,sourceGZ:Double}
private struct RecoverySelectionSource:Decodable{let point:RecoveryPointSource?,queries:[RecoveryQuerySource],cached:Bool,skipped,ties:Int}
private struct RecoveryRampSource:Decodable{let name:String,x,z,w,d:Double,dir:Int}
private struct Expected:Decodable{
    let ticks:Int,pose:CityMotionPose,ground:Floor,controls:CityControlsState,tyres:CityTyreState,ax,ay:Double,forces:PassTireForces?,patch:Patch,source:Source,wallHistory:CityWallHistory
    let streetHistory:StreetHistory?
    let trafficHistory:TrafficHistory?
    let closePasses:Int?
    let greenStartHistory:GreenHistory?
    let checkpointHistory:CheckpointHistorySource?
    let recoveryWarp:Int?
}
private struct WallCenter:Decodable{let x,z,altitude:Double}
private struct Row:Decodable{let command:PassAssistCommand,expected:Expected;let wallIDs:[Int]?,resampled:Floor?,different:Bool?,preWall:WallCenter?;let streetIDs,streetAttempts:[Int]?,preStreet:CityStreetVehicleBody?;let trafficStage:TrafficStage?;let greenStage:GreenStage?;let checkpointStage:CheckpointStageSource?;let recoverySelection:RecoverySelectionSource?}
private struct Blocked:Decodable{let tick:Int,command:PassAssistCommand,reason:String,site:Int?,sourceAirborne:Bool,sourceRidge,sourceStreetHits,wallCandidates:Int,burn:Double;let wallIDs:[Int]?,sourceBankRate,sourceEndRate:Double?}
private struct RecoverAction:Decodable{let tick:Int,selection:RecoverySelectionSource,before,after:Expected}
private struct Trace:Decodable{let name:String,start:CitySessionStart,initial:Expected,rows:[Row],blocked:Blocked?;let initialRecovery:RecoverySelectionSource?;let recoveries:[RecoverAction]?}
private struct Probe:Decodable{let x,z,altitude,v,azimuth:Double,id:Int?}
private struct WestProbe:Decodable{let x,z,altitude,curb:Double;let floor:Floor}
private struct TrafficBoundary:Decodable{let tick,destroyed,reward,trafficArray,roadPulse:Int,roadSound:Bool,x,z,roadKick:Double}
private struct Oracle:Decodable{let sourceRevision,sourceTree:String,traces:[Trace],probes:[Probe],contactKinds:[String];let westProbes:[WestProbe]?;let trafficBoundary:TrafficBoundary?;let greenWitnesses:GreenWitnesses?;let checkpointRamps:[RecoveryRampSource]?}
private struct ErrorCounts{
    var pose=0.0,ground=0.0,controls=0.0,tyres=0.0,forces=0.0,wall=0.0,traffic=0.0,comparisons=0,exact=0,streetEvents=0,streetZeroWords=0,trafficEvents=0,trafficZeroWords=0,trafficStateWords=0,trafficNumbers=0,trafficExact=0
    mutating func numbers(_ got:[Double],_ want:[Double],_ label:String,stage:WritableKeyPath<ErrorCounts,Double>)throws{
        try require(got.count==want.count,label+" size")
        for (i,pair) in zip(got,want).enumerated(){let (a,b)=pair,e=abs(a-b)
            if !a.isFinite || !b.isFinite || e>max(2e-12,abs(b)*2e-13){throw Fail("\(label)[\(i)] \(a) != \(b), error \(e), max prior \(self[keyPath:stage])")}
            self[keyPath:stage]=max(self[keyPath:stage],e);comparisons+=1;if a==b{exact+=1}
        }
    }
    mutating func compare(_ got:CitySessionSnapshot,_ want:Expected,_ label:String,tower:Bool=false,localStreet:Bool=false,localTraffic:Bool=false,localGreen:Bool=false,localCheckpoint:Bool=false,localRecover:Bool=false)throws{
        let a=got.pose,b=want.pose,p=a.body,q=b.body
        try require(got.ticks==want.ticks,aLabel(label,"ticks"))
        try require(a.time==b.time && got.patch.time==want.patch.time,aLabel(label,"original cumulative clock"))
        try require(a.gear==b.gear && a.reverse==b.reverse && a.recovering==b.recovering && p.airborne==q.airborne && p.roadPulse==q.roadPulse && p.roadSound==q.roadSound,label+" discrete pose/road pulse got gear/reverse/recovering/air/pulse/sound \(a.gear)/\(a.reverse)/\(a.recovering)/\(p.airborne)/\(p.roadPulse)/\(p.roadSound), want \(b.gear)/\(b.reverse)/\(b.recovering)/\(q.airborne)/\(q.roadPulse)/\(q.roadSound), got patch \(got.patch.patchMemory.words)/\(got.patch.patchMemory.quiet), expected \(want.patch.words)/\(want.patch.quiet)")
        try require(!want.source.airborne && want.source.airY==0 && want.source.airV==0 && (tower || want.source.hits==0) && (localStreet || want.source.streetHits==0) && want.source.ridge==0 && want.source.traffic==0,label+" source outside admitted ground lane")
        try numbers([p.x,p.z,p.altitude,p.mx,p.mz,p.v,p.vx,p.azimuth,p.loose,p.kerbLift,p.heaveRate,p.deflection,p.strut,p.strutRate,p.pitchRate,p.rollRate,p.roadKick,p.roadSide,
                     a.s,a.heading,a.yaw,a.slip,a.grade,a.bank,a.airPitch,a.landAt,a.rearWheel,a.frontWheel,a.longitudinal,a.lateral,a.yawRate,a.backTimer,a.tumbleRoll,a.tumblePitch,a.bankRate,a.endRate],
                    [q.x,q.z,q.altitude,q.mx,q.mz,q.v,q.vx,q.azimuth,q.loose,q.kerbLift,q.heaveRate,q.deflection,q.strut,q.strutRate,q.pitchRate,q.rollRate,q.roadKick,q.roadSide,
                     b.s,b.heading,b.yaw,b.slip,b.grade,b.bank,b.airPitch,b.landAt,b.rearWheel,b.frontWheel,b.longitudinal,b.lateral,b.yawRate,b.backTimer,b.tumbleRoll,b.tumblePitch,b.bankRate,b.endRate],label+" pose",stage:\.pose)
        try require(got.ground.kind==want.ground.support.kind,label+" ground identity")
        try numbers([got.ground.y,got.ground.gx,got.ground.gz],[want.ground.y,want.ground.gx,want.ground.gz],label+" ground",stage:\.ground)
        let c=got.controls.assists,d=want.controls.assists,e=got.controls.drivetrain,f=want.controls.drivetrain
        try require(c.empty==d.empty && e.gear==f.gear,label+" source gear/nitro empty")
        try numbers([c.wheelAngle,c.steer,c.boost,c.brake,c.handbrake,c.nitro,c.tank,e.rpm,e.shift,e.turbo,e.torque,e.axleTorque,e.overrun],
                    [d.wheelAngle,d.steer,d.boost,d.brake,d.handbrake,d.nitro,d.tank,f.rpm,f.shift,f.turbo,f.torque,f.axleTorque,f.overrun],label+" controls",stage:\.controls)
        try require(got.patch.patchMemory.words==want.patch.words,label+" exact source Float32 patch words \(got.patch.patchMemory.words) != \(want.patch.words)")
        try require(got.patch.patchMemory.ready==want.patch.ready && got.patch.patchMemory.quiet==want.patch.quiet,label+" source patch memory/cooldown")
        func spring(_ p:PassSuspensionState)->[Double]{[p.roll,p.rollRate,p.pitch,p.pitchRate,p.tumbleRoll,p.tumblePitch,p.airPitch,p.deflection,p.heaveRate,p.touchSpeed,p.airTime,p.flightAngle,p.flightRate,p.bankRate,p.endRate,p.wheelImpulse,p.preLanding,p.landing,p.gradeForce,p.support,p.frontLoad,p.rearLoad,p.transfer]}
        func memory(_ t:PassTireState)->[Double]{[t.front.wheel,t.front.flex,t.front.slide,t.rear.wheel,t.rear.flex,t.rear.slide]}
        try numbers(spring(got.tyres.suspension)+memory(got.tyres.tyres),spring(want.tyres.suspension)+memory(want.tyres.tyres),label+" tyre/spring feedback",stage:\.tyres)
        try numbers([got.ax,got.ay],[want.ax,want.ay],label+" actual acceleration",stage:\.forces)
        func force(_ t:PassTireForces)->[Double]{[t.front.fx,t.front.fy,t.front.limit,t.front.slip,t.front.longSlip,t.rear.fx,t.rear.fy,t.rear.limit,t.rear.slip,t.rear.longSlip,t.ax,t.ay,t.yawMoment]}
        if let n=got.forces,let w=want.forces{try numbers(force(n),force(w),label+" actual tyre/moment",stage:\.forces)}
        else{try require(got.forces==nil&&want.forces==nil,label+" force witness presence")}
        if tower{
            let h=got.wallHistory,k=want.wallHistory
            try require(h.hits==k.hits && h.gameHits==k.gameHits && h.gameHits==want.source.hits,label+" source impact counts")
            try require((h.hitArm==nil)==(k.hitArm==nil) && h.hitSide==k.hitSide,label+" source impact arm/side presence")
            try numbers([h.invulnerable,h.impact,h.impactSpeed,h.scrape,h.bump,h.hitArm ?? 0],[k.invulnerable,k.impact,k.impactSpeed,k.scrape,k.bump,k.hitArm ?? 0],label+" wall history",stage:\.wall)
            try require(got.patch.selectedGround==(got.ticks>0 ? got.ground:nil),label+" authoritative pre-wall selected floor history")
        }else{
            try require(got.wallHistory == .fresh && got.wallStrike==nil && got.patch.selectedGround==nil,label+" legacy no-wall default changed")
        }
        if localStreet{
            guard let h=want.streetHistory else{throw Fail(label+" missing original local history")}
            let k=got.streetHistory
            try require(k.total==h.total&&k.total==want.source.streetHits&&k.revision==h.revision&&k.active.count==h.active.count&&k.queue.count==h.queue.count&&k.until==h.until&&k.time==h.time,label+" exact source local history/cleanup clock/count")
            for (i,event) in k.active.enumerated(){try streetHit(event,h.active[i],label+" active/"+String(i))}
            for (i,event) in k.queue.enumerated(){try streetHit(event,h.queue[i],label+" queue/"+String(i))}
            if let a=k.audio,let b=h.audio{try streetHit(a,b,label+" audio")}else{try require(k.audio==nil&&h.audio==nil,label+" sticky local audio")}
        }else{
            try require(got.streetHistory==CityStreetHistory() && got.streetEffects.isEmpty,label+" legacy no-street default changed")
        }
        if localTraffic{
            guard let h=got.trafficHistory,let k=want.trafficHistory,let passes=want.closePasses else{throw Fail(label+" missing actual traffic history")}
            try require(got.closePasses==passes&&(localRecover || got.closePasses==h.serial)&&h.destroyed==want.source.trafficDestroyed&&h.serial==want.source.trafficScored,label+" source traffic close-pass/NPC counters")
            try trafficHistory(h,k,label)
        }else{try require(got.trafficHistory==nil&&got.closePasses==0,label+" legacy omitted-traffic default changed")}
        if localGreen{
            guard let actual=got.greenStartHistory,let expected=want.greenStartHistory else{throw Fail(label+" missing GreenStart history")}
            try require(expected.matches(actual),label+" exact GreenStart history \(actual) != \(expected)")
            try require(c.tank==d.tank&&c.empty==d.empty,label+" exact post-GreenStart tank/empty \(c.tank) != \(d.tank)")
        }else{try require(got.greenStartHistory==nil,label+" legacy omitted-green default changed")}
        if localCheckpoint{
            guard let actual=got.checkpointHistory,let expected=want.checkpointHistory else{throw Fail(label+" missing checkpoint history")}
            try require(expected.matches(actual),label+" exact source recovery history \(actual) != \(expected)")
        }else{try require(got.checkpointHistory==nil,label+" legacy omitted-checkpoint default changed")}
        if localRecover{try require(got.recoveryWarp==want.recoveryWarp&&got.recoveryWarp != nil,label+" exact actual source warp identity")}
        else{try require(got.recoveryWarp==nil,label+" historical read-only recover policy changed")}
    }
    private mutating func trafficHistory(_ h:CityTrafficHistory,_ k:TrafficHistory,_ label:String)throws{
        try require(h.clock==k.clock&&h.until==k.until&&h.combo==k.combo&&h.reward==k.reward&&h.serial==k.serial&&h.destroyed==k.destroyed,label+" exact source traffic clock/reward/destruction counts \(h.destroyed)/\(h.serial) != \(k.destroyed)/\(k.serial)")
        try require(h.bursts.count==k.bursts.count,label+" exact source burst FIFO count")
        let countBefore=comparisons,exactBefore=exact
        for (i,pair) in zip(h.bursts,k.bursts).enumerated(){let (a,b)=pair
            try require(a.id==b.id&&a.at==b.at&&a.speed==b.speed,label+" exact original burst ID/clock/speed \(i)")
            try require((a.speed==0&&a.speed.sign == .minus)==b.negativeZeroSpeed,label+" exact original burst signed-zero speed")
            try numbers([a.x,a.y,a.z,a.at,a.speed],[b.x,b.y,b.z,b.at,b.speed],label+" source traffic burst \(i)",stage:\.traffic)
            trafficEvents+=1;if a.speed==0{trafficZeroWords+=1}
        }
        func full(_ entries:[TrafficMark],_ count:Int,_ base:Double)throws->[Double]{
            var a=[Double](repeating:base,count:count),seen=Set<Int>()
            for e in entries{try require((0..<count).contains(e.id)&&seen.insert(e.id).inserted,label+" original source traffic record index");a[e.id]=e.value};return a
        }
        try require(h.last==full(k.last,288,-100)&&h.hiddenUntil==full(k.hiddenUntil,288,0)&&h.parkedUntil==full(k.parkedUntil,63,0),label+" exact actual traffic cooldown/hide state words")
        trafficStateWords+=639
        try require(h.cache.time==k.cache.time&&h.cache.ids==k.cache.ids,label+" exact current analytic contact-cache receipt")
        if let x=k.cache.x,let z=k.cache.z{
            try numbers([h.cache.x,h.cache.z],[x,z],label+" contact cache committed anchor",stage:\.traffic)
        }else{try require(h.cache.time==nil&&h.cache.ids.isEmpty,label+" fresh native traffic cache")}
        trafficNumbers+=comparisons-countBefore;trafficExact+=exact-exactBefore
    }
    private mutating func streetHit(_ a:CityStreetHit,_ b:StreetHit,_ label:String)throws{
        try require(a.id==b.id&&a.at==b.at&&a.seq==b.seq&&a.sound==b.sound&&a.vx==b.vx&&a.vz==b.vz,label+" exact source event/ordering")
        try require((a.vx==0&&a.vx.sign == .minus)==b.negativeZeroX&&(a.vz==0&&a.vz.sign == .minus)==b.negativeZeroZ,label+" exact source signed-zero event word")
        streetEvents+=1;if a.vx==0{streetZeroWords+=1};if a.vz==0{streetZeroWords+=1}
    }
    private func aLabel(_ a:String,_ b:String)->String{a+" "+b}
}
@main struct CityVehicleSessionChecks{
    @MainActor static func main(){do{try checks()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func checks()throws{
        let a=CommandLine.arguments
        let west=a.count>3 && a[3]=="--west",green=a.count>3 && a[3]=="--green-start",checkpoint=a.count>3 && a[3]=="--checkpoint",recover=a.count>3 && a[3]=="--recover",traffic=a.count>3 && a[3]=="--traffic"
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1])),scope:(west||traffic||green||checkpoint||recover) ? .qualifiedWest:.legacyFour)
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        try require(oracle.sourceRevision==CityTileGrid.sourceRevision&&oracle.sourceTree==CityTileGrid.sourceTree,"original source identity")
        #if CITY_PROFILE_QUALIFICATION
        if a.count>3 && a[3]=="--profile-audit"{
            try require(a.count==6,"profile audit requires authenticated canonical terrain and traffic registry")
            try profileAudit(legacy:archive,oracle:oracle,west:CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[4])),scope:.qualifiedWest),registry:CityTrafficRegistry(data:Data(contentsOf:URL(fileURLWithPath:a[5]))));return
        }
        #endif
        if recover{try recoverChecks(archive:archive,oracle:oracle,registry:CityTrafficRegistry(data:Data(contentsOf:URL(fileURLWithPath:a[4]))),legacyData:Data(contentsOf:URL(fileURLWithPath:a[5])));return}
        if checkpoint{try checkpointChecks(archive:archive,oracle:oracle,registry:CityTrafficRegistry(data:Data(contentsOf:URL(fileURLWithPath:a[4]))),legacyData:Data(contentsOf:URL(fileURLWithPath:a[5])));return}
        if green{try greenChecks(archive:archive,oracle:oracle,registry:CityTrafficRegistry(data:Data(contentsOf:URL(fileURLWithPath:a[4]))),legacyData:Data(contentsOf:URL(fileURLWithPath:a[5])));return}
        if traffic{try trafficChecks(archive:archive,oracle:oracle,registry:CityTrafficRegistry(data:Data(contentsOf:URL(fileURLWithPath:a[4]))),legacyData:Data(contentsOf:URL(fileURLWithPath:a[5])));return}
        if west{try westChecks(archive:archive,oracle:oracle,data:Data(contentsOf:URL(fileURLWithPath:a[1])),legacyData:Data(contentsOf:URL(fileURLWithPath:a[4])));return}
        if a.count>3 && a[3]=="--tower"{try towerChecks(archive:archive,oracle:oracle);return}
        if a.count>3 && a[3]=="--street"{try streetChecks(archive:archive,oracle:oracle);return}
        var errors=ErrorCounts(),count=0,refused=0,seams=0,reverse=0,shifts=0,curb=0,pulses=0,graded=0,stationary=0,rearms=0
        for trace in oracle.traces{
            let session=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64)
            let lease=session.lease
            try errors.compare(session.snapshot,trace.initial,trace.name+"/initial")
            try require(session.residentHeightBytes==4*CityTileGrid.tileBytes,trace.name+" bounded initial decoded terrain")
            var tile=try CityTileGrid.owner(session.snapshot.pose.body.x,session.snapshot.pose.body.z)
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),old=session.snapshot
                // ONLY the recorded raw input goes into the actual native
                // step. Source expected state is read AFTER its completion.
                let result:CitySessionSnapshot
                do{result=try session.step(row.command,lease:lease)}catch{throw Fail(label+" rejected expected source ground: "+String(describing:error))}
                try errors.compare(result,row.expected,label);count+=1
                try require(try session.wheelHistory(lease:lease)==result.patch,label+" actual patch owner differs from committed snapshot")
                let next=try CityTileGrid.owner(result.pose.body.x,result.pose.body.z)
                if next != tile{seams+=1;tile=next}
                if result.pose.reverse{reverse+=1};if result.pose.gear != old.pose.gear{shifts+=1}
                if result.pose.body.kerbLift>0{curb+=1};if result.pose.body.roadPulse>old.pose.body.roadPulse{pulses+=1}
                if abs(result.ground.gx)+abs(result.ground.gz)>0.01{graded+=1};if result.pose.body.v==0{stationary+=1}
                if old.controls.assists.empty && !result.controls.assists.empty{rearms+=1}
                if i%100==50{
                    try session.pause(lease:lease)
                    let frozen=session.snapshot
                    do{_=try session.step(row.command,lease:lease);throw Fail(label+" advanced while paused")}
                    catch CitySessionError.paused{}
                    try require(session.snapshot==frozen,label+" pause changed source history")
                    try session.resume(lease:lease);try require(session.snapshot==frozen,label+" resume inserted catch-up")
                }
            }
            if let stop=trace.blocked{
                let frozen=session.snapshot
                try require(frozen.ticks+1==stop.tick,trace.name+" exact fatal tick")
                for _ in 0..<2{
                    do{_=try session.step(stop.command,lease:lease);throw Fail(trace.name+" advanced unsupported source branch")}
                    catch CitySessionError.unsupportedStreetContact(let id){try require(stop.reason=="street"&&stop.site==id&&stop.sourceStreetHits>0,trace.name+" source contact ID")}
                    catch CityMotionError.unsupportedWall {try require(stop.reason=="wall"&&stop.wallCandidates>0,trace.name+" source wall candidate")}
                    catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge"&&stop.sourceRidge>0,trace.name+" actual ridge")}
                    catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight"&&stop.sourceAirborne,trace.name+" actual flight")}
                    catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock"&&stop.burn>0,trace.name+" actual line lock")}
                    catch{throw Fail(trace.name+" expected "+stop.reason+" but got "+String(describing:error))}
                    try require(session.snapshot==frozen,trace.name+" partial state/time commit on refusal")
                    try require(try session.wheelHistory(lease:lease)==frozen.patch,trace.name+" partial actual patch owner commit on refusal")
                };refused+=1
            }
            _=try session.retire(lease:lease)
            try require(session.tileIDs.isEmpty&&session.residentHeightBytes==0,trace.name+" retire retained tile heights")
            do{_=try session.step(.init(steer:0,throttle:0,brake:0,handbrake:0,nitro:false),lease:lease);throw Fail(trace.name+" resurrected retired state")}
            catch CitySessionError.unavailableOwner{}
        }
        try require(count>2400&&refused==5&&seams>=5&&reverse>150&&shifts>=2&&curb>150&&pulses>=2&&graded>100&&stationary>100&&rearms>0,"missing uninterrupted source witnesses")
        // Exact actual source footprint/range/contact-order probes with the
        // same real sealed tile data. No site knock or mutable entities.
        let cache=try CityTileCache(archive:archive,capacity:4),probeLease=cache.begin()
        guard let probeWindow=try cache.admit(CityTileGrid.scopeIDs,lease:probeLease)else{throw Fail("probe window missing")}
        let streetGuard=CityStreetContactGuard(archive:archive,referenceTrig:.node24LinuxX64)
        var hits=0,misses=0,kinds=Set<String>()
        for (i,p) in oracle.probes.enumerated(){
            var body=oracle.traces[0].initial.pose.body;body.x=p.x;body.z=p.z;body.altitude=p.altitude;body.v=p.v;body.azimuth=p.azimuth
            let found=try streetGuard.firstTouch(body,window:probeWindow)
            try require(found==p.id,"actual source street footprint/\(i+1) expected \(String(describing:p.id)) got \(String(describing:found))")
            if let found{hits+=1;if let o=archive.streetCollider(found){kinds.insert(o.kind)}}else{misses+=1}
        }
        try require(hits>1000&&misses>1000&&kinds.sorted()==oracle.contactKinds&&kinds.count>=10,"actual street shape coverage")
        try require(cache.retire(probeLease),"street probe lease retired")
        // Missing actual departure/lookahead neighbor while moving. No
        // external state/clock supplied at retry: compare independent
        // continuously admitted native owner and the recorded JS raw tape.
        let park=oracle.traces[0],limited=try CityVehicleSession(archive:archive,tiles:[188,189],referenceTrig:.node24LinuxX64)
        let continuous=try CityVehicleSession(archive:archive,referenceTrig:.node24LinuxX64)
        var missing=0
        for row in park.rows{
            let before=limited.snapshot,want=try continuous.step(row.command,lease:continuous.lease)
            do{_=try limited.step(row.command,lease:limited.lease)}
            catch CityTileError.unavailableTile{
                try require(limited.snapshot==before && limited.wheelHistory(lease:limited.lease)==before.patch,"missing neighbor mutated entire state/actual patch owner")
                do{_=try limited.admit([169,170],lease:limited.lease);throw Fail("accepted invalid real tile admission")}
                catch CityTileError.invalidWindow{}
                try require(limited.snapshot==before && limited.wheelHistory(lease:limited.lease)==before.patch,"failed admission changed player/actual patch owner")
                _=try limited.admit(CityTileGrid.scopeIDs,lease:limited.lease)
                _=try limited.step(row.command,lease:limited.lease);missing+=1
            }
            try require(limited.snapshot==want && limited.wheelHistory(lease:limited.lease)==want.patch,"re-entered tile retry differs from uninterrupted native owner")
        }
        try require(missing==1,"missing real neighbor not exercised")
        let stable=limited.snapshot
        do{_=try limited.step(park.rows[0].command,lease:continuous.lease);throw Fail("foreign lease accepted")}
        catch CitySessionError.unavailableOwner{}
        do{_=try limited.step(park.rows[0].command,lease:limited.lease,dt:1.0/60);throw Fail("variable dt accepted")}
        catch CitySessionError.invalidTime{}
        do{_=try limited.step(.init(steer:.nan,throttle:0,brake:0,handbrake:0,nitro:false),lease:limited.lease);throw Fail("invalid input accepted")}
        catch CityMotionError.invalidCommand{}
        try require(limited.snapshot==stable,"failed foreign/invalid tick changed source history")
        // Direct one-time patch handoff: no commitment at preparation,
        // wrong floor, duplicate, stale revision, reset or foreign lease.
        let owner=try CityVehicleSupportOwner(archive:archive,capacity:4),token=owner.begin();_=try owner.admit(CityTileGrid.scopeIDs,lease:token)
        let previous=try owner.snapshot(lease:token),spawn=park.initial.pose.body,ground=park.initial.ground.support
        let plan=try owner.prepareWheelContact(spawn,time:1.0/120.0,lease:token,expectedGround:ground)
        try require(try owner.snapshot(lease:token)==previous,"patch prepare committed history")
        let falseFloor=CityFloorSupport(y:ground.y+0.001,gx:ground.gx,gz:ground.gz,kind:ground.kind)
        do{_=try owner.prepareWheelContact(spawn,time:1.0/120.0,lease:token,expectedGround:falseFloor);throw Fail("accepted false next floor")}
        catch CityVehicleSupportError.inconsistentGround{}
        _=try owner.commitWheelContact(plan,lease:token)
        let committed=try owner.snapshot(lease:token)
        do{_=try owner.commitWheelContact(plan,lease:token);throw Fail("patch committed twice")}
        catch CityVehicleSupportError.stalePatchPreparation{}
        try require(try owner.snapshot(lease:token)==committed,"duplicate patch changed history")
        let plan2=try owner.prepareWheelContact(spawn,time:2.0/120.0,lease:token,expectedGround:ground)
        _=try owner.admit([188,189],lease:token)
        do{_=try owner.commitWheelContact(plan2,lease:token);throw Fail("stale window committed patch")}
        catch CityVehicleSupportError.stalePatchPreparation{}
        let plan3=try owner.prepareWheelContact(spawn,time:2.0/120.0,lease:token,expectedGround:ground)
        try owner.clearWheelContact(lease:token)
        do{_=try owner.commitWheelContact(plan3,lease:token);throw Fail("reset patch plan committed")}
        catch CityVehicleSupportError.stalePatchPreparation{}
        for scope in [CityVehicleSupportScope.otherVehicle,.otherPreset,.adrenaline,.looseTrail,.prototype,.ridge,.online]{
            do{_=try CityVehicleSession(archive:archive,scope:scope);throw Fail("unsupported session scope accepted")}
            catch CityMotionError.unsupportedScope{}
        }
        // Host CPU-only steady candidate timing; includes full independent
        // tick and all support/lease/collision negative checks. No GUI/GPU.
        let nitro=oracle.traces[1];var times=[Double]();times.reserveCapacity(nitro.rows.count*5)
        for trial in 0..<6{
            let session=try CityVehicleSession(archive:archive,referenceTrig:.node24LinuxX64)
            for row in nitro.rows{
                let begin=DispatchTime.now().uptimeNanoseconds;_=try session.step(row.command,lease:session.lease)
                if trial>0{times.append(Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6)}
            }
        }
        times.sort();let p50=times[times.count/2],p95=times[Int(Double(times.count-1)*0.95)]
        print("\(count) independent native feedback ticks; \(refused) authentic source boundaries refused twice without body/clock/patch mutation; \(errors.comparisons) original source comparisons, \(errors.exact) exact")
        print("max pose \(errors.pose), floor \(errors.ground), controls \(errors.controls), tyres/suspension \(errors.tyres), forces \(errors.forces); exact source patch Float32 words/cooldown/time")
        print("actual seams \(seams), reverse \(reverse), shifts \(shifts), curb \(curb), pulses \(pulses), graded \(graded), stationary \(stationary), nitro rearm \(rearms); missing tile retry \(missing), pause, retired/foreign lease, one-time patch plan passed")
        print("Exact actual street-footprint probes \(oracle.probes.count): \(hits) contacts, \(misses) clear, \(kinds.count) first-contact kinds")
        print("Host steady 120 Hz full native tick CPU p50 \(p50) ms, p95 \(p95) ms, n=\(times.count); bounded decoded height payload \(4*CityTileGrid.tileBytes) bytes, no phone FPS claim")
    }
    #if CITY_PROFILE_QUALIFICATION
    // Test-only two-profile feedback on the same legacy source tapes. The
    // original strict comparator above is reused unchanged. A platform
    // mismatch is evidence, NOT permission to enable advanced policies.
    @MainActor private static func profileAudit(legacy:CityTileArchive,oracle:Oracle,west:CityTileArchive,registry:CityTrafficRegistry)throws{
        let reference=PassReferenceTrig.node24LinuxX64,platform=PassReferenceTrig.platform
        let traffic=CitySessionTrafficPolicy.qualifiedLocal(registry)
        let wall=CitySessionWallPolicy.qualifiedTowerFaces,street=CitySessionStreetPolicy.qualifiedLocalProps
        let green=CitySessionGreenStartPolicy.qualifiedLocalStock,checkpoint=CitySessionCheckpointPolicy.qualifiedLocalStock,recover=CitySessionRecoverPolicy.qualifiedLocalStock
        try require(legacy.scope == .legacyFour && west.scope == .qualifiedWest,"profile audit authenticated archive lane")
        var denied=0
        func rejects<E:Error & Equatable>(_ name:String,_ expected:E,_ action:()throws->Void)throws{
            do{try action()}catch let e as E{try require(e==expected,name+" wrong refusal \(e) != \(expected)");denied+=1;return}
            catch{throw Fail(name+" wrong refusal \(error)")}
            throw Fail(name+" unqualified authority admitted")
        }
        let old=try CityVehicleSession(archive:legacy),explicit=try CityVehicleSession(archive:legacy,referenceTrig:platform)
        try require(old.snapshot==explicit.snapshot&&old.snapshot.recoveryWarp==nil&&old.snapshot.trafficHistory==nil&&old.snapshot.greenStartHistory==nil&&old.snapshot.checkpointHistory==nil,"default legacy profile/policy drift")
        try rejects("platform legacy wall",CityWallError.unsupportedScope){_=try CityVehicleSession(archive:legacy,referenceTrig:platform,wallPolicy:wall)}
        try rejects("platform legacy street",CityStreetResponseError.unsupportedScope){_=try CityVehicleSession(archive:legacy,referenceTrig:platform,streetPolicy:street)}
        try rejects("platform legacy traffic",CityTrafficError.unsupportedScope){_=try CityVehicleSession(archive:legacy,referenceTrig:platform,trafficPolicy:traffic)}
        try rejects("platform legacy GreenStart",CityGreenStartError.unsupportedScope){_=try CityVehicleSession(archive:legacy,referenceTrig:platform,greenStartPolicy:green)}
        try rejects("platform legacy checkpoint",CityCheckpointError.unsupportedScope){_=try CityVehicleSession(archive:legacy,referenceTrig:platform,checkpointPolicy:checkpoint)}
        try rejects("platform legacy Recover",CityRecoverError.disabled){_=try CityVehicleSession(archive:legacy,referenceTrig:platform,recoverPolicy:recover)}
        try rejects("platform six-tile archive",CityTileError.unsupportedSource){_=try CityVehicleSession(archive:west,referenceTrig:platform)}
        try rejects("platform west source start",CityTileError.unsupportedSource){_=try CityVehicleSession(archive:west,start:.westNorthCross,referenceTrig:platform)}
        try rejects("platform traffic source start",CityTrafficError.unsupportedScope){_=try CityVehicleSession(archive:west,start:.trafficWestTruck,referenceTrig:platform,trafficPolicy:traffic)}
        try rejects("platform six-tile complete policy",CityTileError.unsupportedSource){_=try CityVehicleSession(archive:west,referenceTrig:platform,wallPolicy:wall,streetPolicy:street,trafficPolicy:traffic,greenStartPolicy:green,checkpointPolicy:checkpoint,recoverPolicy:recover)}
        try rejects("platform street kernel",CityStreetResponseError.unsupportedScope){_=try CityStreetResponseKernel(archive:west,referenceTrig:platform)}
        try rejects("platform traffic kernel",CityTrafficError.unsupportedScope){_=try CityTrafficResponseKernel(registry:registry,referenceTrig:platform)}
        try rejects("platform green kernel",CityGreenStartError.unsupportedScope){_=try CityGreenStartKernel(referenceTrig:platform,warp:1)}
        try rejects("platform checkpoint kernel",CityCheckpointError.unsupportedScope){_=try CityCheckpointKernel(archive:west,referenceTrig:platform)}
        // The standalone mathematical wall kernel may be constructed with
        // platform trig. It is not a committed session authority: the
        // session gate above and motion bridge check its named profile.
        let rawWall=try CityGroundedWallResponseKernel(archive:legacy,referenceTrig:platform)
        try require(rawWall.referenceProfile==platform,"standalone wall profile retagged")
        let full=try CityVehicleSession(archive:west,referenceTrig:reference,wallPolicy:wall,streetPolicy:street,trafficPolicy:traffic,greenStartPolicy:green,checkpointPolicy:checkpoint,recoverPolicy:recover)
        try require(full.snapshot.recoveryWarp==0&&full.snapshot.trafficHistory != nil&&full.snapshot.greenStartHistory != nil&&full.snapshot.checkpointHistory != nil&&full.tileIDs==CityTileGrid.scopeIDs,"explicit canonical full source lane absent")
        _=try old.retire(lease:old.lease);_=try explicit.retire(lease:explicit.lease);_=try full.retire(lease:full.lease)
        var canonical=ErrorCounts(),native=ErrorCounts(),ticks=0,platformTicks=0,platformStrictRows=0,platformStrictFailures=0,bitRows=0,branchFailures=0,canonicalBoundaries=0,platformBoundaries=0
        var firstWord:String?,firstStrict:String?,firstBranch:String?
        // Source expected words below are read AFTER both independent raw
        // steps. The projected state is never a native simulation input.
        func words(_ p:CityMotionPose,_ c:CityControlsState,_ f:PassTireForces?)->[(String,Double)]{
            let b=p.body
            return [("x",b.x),("z",b.z),("altitude",b.altitude),("mx",b.mx),("mz",b.mz),("v",b.v),("vx",b.vx),("azimuth",b.azimuth),("longitudinal",p.longitudinal),("lateral",p.lateral),("yawRate",p.yawRate),("heading",p.heading),("yaw",p.yaw),("slip",p.slip),("grade",p.grade),("bank",p.bank),("s",p.s),("wheelAngle",c.assists.wheelAngle),("rpm",c.drivetrain.rpm),("rearFx",f?.rear.fx ?? 0),("rearFy",f?.rear.fy ?? 0),("frontFx",f?.front.fx ?? 0),("frontFy",f?.front.fy ?? 0)]
        }
        func row(_ ref:CitySessionSnapshot,_ alternate:CitySessionSnapshot,_ expected:Expected,_ label:String){
            let r=words(ref.pose,ref.controls,ref.forces),p=words(alternate.pose,alternate.controls,alternate.forces),w=words(expected.pose,expected.controls,expected.forces)
            if let i=r.indices.first(where:{r[$0].1.bitPattern != p[$0].1.bitPattern}){
                bitRows+=1
                if firstWord==nil{firstWord="\(label)/\(r[i].0) platform=\(String(p[i].1.bitPattern,radix:16)) pinned=\(String(r[i].1.bitPattern,radix:16)) source=\(String(w[i].1.bitPattern,radix:16))"}
            }
            do{try native.compare(alternate,expected,label+" platform");platformStrictRows+=1}
            catch{platformStrictFailures+=1;if firstStrict==nil{firstStrict=String(describing:error)}}
        }
        func boundary(_ s:CityVehicleSession,_ stop:Blocked)throws->String?{
            let frozen=s.snapshot
            try require(frozen.ticks+1==stop.tick,"profile terminal tick drift")
            var wrong:String?
            do{_=try s.step(stop.command,lease:s.lease);return "committed unsupported source \(stop.reason)"}
            catch CitySessionError.unsupportedStreetContact(let id){if stop.reason != "street" || stop.site != id{wrong="street id \(id)"}}
            catch CityMotionError.unsupportedWall {if stop.reason != "wall"{wrong="wall"}}
            catch CityMotionError.unsupportedRidge{if stop.reason != "ridge"{wrong="ridge"}}
            catch CityMotionError.unsupportedFlight{if stop.reason != "flight"{wrong="flight"}}
            catch CityControlsError.unsupportedLineLock{if stop.reason != "lineLock"{wrong="lineLock"}}
            catch{wrong="unexpected refusal \(error)"}
            try require(s.snapshot==frozen&&s.wheelHistory(lease:s.lease)==frozen.patch,"profile refusal partially committed")
            return wrong
        }
        func branch(_ label:String){branchFailures+=1;if firstBranch==nil{firstBranch=label}}
        for trace in oracle.traces{
            let r=try CityVehicleSession(archive:legacy,start:trace.start,referenceTrig:reference)
            // Exactly the existing default constructor, not a surrogate
            // platform profile with advanced guards bypassed.
            let p=try CityVehicleSession(archive:legacy,start:trace.start)
            try canonical.compare(r.snapshot,trace.initial,trace.name+"/initial canonical")
            row(r.snapshot,p.snapshot,trace.initial,trace.name+"/initial")
            var active=true
            for (i,sample) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1)
                let got=try r.step(sample.command,lease:r.lease)
                try canonical.compare(got,sample.expected,label+" canonical");ticks+=1
                if active{
                    let frozen=p.snapshot
                    do{
                        let actual=try p.step(sample.command,lease:p.lease);platformTicks+=1
                        row(got,actual,sample.expected,label)
                        try require(p.wheelHistory(lease:p.lease)==actual.patch,label+" platform owner snapshot drift")
                    }catch{
                        try require(p.snapshot==frozen&&p.wheelHistory(lease:p.lease)==frozen.patch,label+" unexpected partial platform commit")
                        branch(label+" unexpectedly refused \(error)");active=false
                    }
                }
            }
            if let stop=trace.blocked{
                for _ in 0..<2{try require(try boundary(r,stop)==nil,trace.name+" canonical source boundary")};canonicalBoundaries+=1
                if active{
                    if let different=try boundary(p,stop){branch(trace.name+"/\(stop.tick) \(different)")}
                    else if let different=try boundary(p,stop){branch(trace.name+"/\(stop.tick) repeated \(different)")}
                    else{platformBoundaries+=1}
                }
            }
            _=try r.retire(lease:r.lease);_=try p.retire(lease:p.lease)
        }
        try require(denied==14&&ticks==2437&&canonicalBoundaries==5&&oracle.traces.count==13,"incomplete platform audit source/authority coverage")
        try require(platformStrictRows+platformStrictFailures==platformTicks+oracle.traces.count,"incomplete platform comparisons")
        print("CITY_PROFILE_CANONICAL_LEGACY ticks=\(ticks) boundaries=\(canonicalBoundaries) comparisons=\(canonical.comparisons) exact=\(canonical.exact)")
        print("CITY_PROFILE_PLATFORM_DIAGNOSTIC ticks=\(platformTicks) strictRows=\(platformStrictRows) strictFailures=\(platformStrictFailures) selectedBitDivergentRows=\(bitRows) matchingBoundaries=\(platformBoundaries) branchFailures=\(branchFailures)")
        print("CITY_PROFILE_FIRST_WORD \(firstWord ?? "none in selected fields")")
        print("CITY_PROFILE_FIRST_STRICT \(firstStrict ?? "none")")
        print("CITY_PROFILE_FIRST_BRANCH \(firstBranch ?? "none")")
        print("CITY_PROFILE_AUTHORITY_PASS \(denied) exact refusals; diagnostic does not authorize platform math or app activation")
    }
    #endif

    @MainActor private static func towerChecks(archive:CityTileArchive,oracle:Oracle)throws{
        var errors=ErrorCounts(),count=0,refused=0,projections=0,impacts=0,selected=0,decays=0,curb=0,wallCurb=0,divergence=0.0
        var wallIDs=Set<Int>(),times=[Double](),wallTimes=[Double]()
        let reference=PassReferenceTrig.node24LinuxX64
        do{_=try CityVehicleSession(archive:archive,wallPolicy:.qualifiedTowerFaces);throw Fail("unqualified platform tower policy accepted")}
        catch CityWallError.unsupportedScope{}
        // Read-only independent contact owner is a TEST oracle only. The
        // actual session owns exactly one tile/support/patch owner.
        let external=try CityContactOwner(archive:archive,capacity:4),externalLease=external.begin()
        _=try external.admit(CityTileGrid.scopeIDs,lease:externalLease)
        for trace in oracle.traces{
            let session=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces),token=session.lease
            try errors.compare(session.snapshot,trace.initial,trace.name+"/initial",tower:true)
            try require(session.residentHeightBytes==4*CityTileGrid.tileBytes,trace.name+" one bounded height payload")
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),old=session.snapshot,now=DispatchTime.now().uptimeNanoseconds
                let next:CitySessionSnapshot
                do{next=try session.step(row.command,lease:token)}catch{throw Fail(label+" unexpected refusal: "+String(describing:error))}
                let elapsed=Double(DispatchTime.now().uptimeNanoseconds-now)/1e6
                try errors.compare(next,row.expected,label,tower:true);count+=1
                try require(try session.wheelHistory(lease:token)==next.patch,label+" actual committed selected floor/patch identity")
                try require(row.wallIDs==(next.wallStrike.map{[$0.serial]} ?? []),label+" actual source projection identity expected \(row.wallIDs ?? []) got \(String(describing:next.wallStrike?.serial))")
                if let hit=next.wallStrike{projections+=1;wallIDs.insert(hit.serial);wallTimes.append(elapsed);if next.pose.body.kerbLift>0{wallCurb+=1}}
                if next.wallHistory.gameHits>old.wallHistory.gameHits{impacts+=1;try require(next.wallStrike?.countedHit==true,label+" counted source impact")}
                if next.wallHistory.impact<old.wallHistory.impact{decays+=1}
                if next.pose.body.kerbLift>0{curb+=1}
                if let want=row.resampled{
                    let b=next.pose.body,actual=try external.floor(x:b.x,z:b.z,altitude:b.altitude-b.kerbLift,lease:externalLease)
                    try require(actual.kind==want.support.kind,label+" actual corrected-floor identity")
                    try errors.numbers([actual.y,actual.gx,actual.gz],[want.y,want.gx,want.gz],label+" source corrected-floor diagnostic",stage:\.ground)
                    if row.different==true{
                        try require(actual != next.ground,label+" correction replaced selected source floor")
                        selected+=1;divergence=max(divergence,abs(actual.y-next.ground.y))
                    }
                }
                times.append(elapsed)
                if i%100==50{
                    try session.pause(lease:token);let frozen=session.snapshot
                    do{_=try session.step(row.command,lease:token);throw Fail(label+" advanced while paused")}
                    catch CitySessionError.paused{}
                    try require(session.snapshot==frozen && session.wheelHistory(lease:token)==frozen.patch,label+" pause altered wall/floor history")
                    try session.resume(lease:token)
                }
            }
            if let stop=trace.blocked{
                let frozen=session.snapshot
                try require(frozen.ticks+1==stop.tick,trace.name+" actual blocked clock")
                for _ in 0..<2{
                    do{_=try session.step(stop.command,lease:token);throw Fail(trace.name+" accepted unsupported wall scope")}
                    catch CityWallError.unsupportedRounded(let serial){try require(stop.reason=="rounded"&&stop.wallIDs==[serial],trace.name+" actual rounded ID")}
                    catch CityWallError.unsupportedMultiple(let a,let b){try require(stop.reason=="multiple"&&stop.wallIDs==[a,b],trace.name+" actual ordered wall IDs")}
                    catch CityWallError.unsupportedTip(let serial){try require(stop.reason=="tip"&&stop.wallIDs==[serial]&&((stop.sourceBankRate ?? 0) != 0 || (stop.sourceEndRate ?? 0) != 0),trace.name+" actual rigid momentum")}
                    catch CityWallError.unsupportedCollider(let serial){try require(stop.reason=="collider"&&stop.wallIDs?.first==serial,trace.name+" actual non-tower ID")}
                    catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge"&&stop.sourceRidge>0,trace.name+" actual ridge")}
                    catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight"&&stop.sourceAirborne,trace.name+" actual flight")}
                    catch CitySessionError.unsupportedStreetContact(let id){try require(stop.reason=="street"&&stop.site==id&&stop.sourceStreetHits>0,trace.name+" actual street")}
                    catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock"&&stop.burn>0,trace.name+" actual line lock")}
                    catch{throw Fail(trace.name+" expected \(stop.reason), got \(error)")}
                    try require(session.snapshot==frozen && session.wheelHistory(lease:token)==frozen.patch,trace.name+" partial state, hit, floor or patch commit")
                };refused+=1
            }
            _=try session.retire(lease:token)
            try require(session.tileIDs.isEmpty&&session.residentHeightBytes==0,trace.name+" retained active heights")
        }
        try require(count==3484&&projections==848&&selected==125&&impacts>=7&&decays>100&&refused==8&&wallIDs==Set([428,477])&&curb>50&&wallCurb>0&&divergence>0.006,"missing actual wall/session source witnesses: \(count) \(projections) \(selected) \(impacts) \(decays) \(refused) \(wallIDs) curb \(curb)/\(wallCurb) divergence \(divergence)")
        // The specific real source correction makes re-sampling incorrect.
        let graded=oracle.traces[4],row=graded.rows[103],expected=row.expected,pre=row.preWall!
        let owner=try CityVehicleSupportOwner(archive:archive,capacity:4),lease=owner.begin(),foreign=try CityVehicleSupportOwner(archive:archive,capacity:4),other=foreign.begin()
        _=try owner.admit(CityTileGrid.scopeIDs,lease:lease);_=try foreign.admit(CityTileGrid.scopeIDs,lease:other)
        var body=try expected.pose.body.strippingPriorKerbLift()
        let corrected=body
        body.x=pre.x;body.z=pre.z;body.altitude=pre.altitude
        let (_,witness)=try owner.selectGroundLoad(body,lease:lease),empty=try owner.snapshot(lease:lease)
        try require(witness.floor==expected.ground.support && witness.floor != row.resampled!.support,"authentic selected/corrected ground discrepancy")
        do{_=try owner.prepareWheelContact(corrected,time:expected.pose.time,lease:lease,expectedGround:witness.floor);throw Fail("legacy resample accepted false corrected floor")}
        catch CityVehicleSupportError.inconsistentGround{}
        do{_=try foreign.prepareWheelContact(corrected,time:expected.pose.time,lease:other,selected:witness);throw Fail("foreign selected floor accepted")}
        catch CityVehicleSupportError.stalePatchPreparation{}
        let plan=try owner.prepareWheelContact(corrected,time:expected.pose.time,lease:lease,selected:witness)
        try require(try owner.snapshot(lease:lease)==empty,"selected floor preparation committed authority")
        _=try owner.admit([170,171],lease:lease)
        do{_=try owner.commitWheelContact(plan,lease:lease);throw Fail("stale selected floor committed")}
        catch CityVehicleSupportError.stalePatchPreparation{}
        do{_=try owner.prepareWheelContact(corrected,time:expected.pose.time,lease:lease,selected:witness);throw Fail("stale selected floor minted new patch")}
        catch CityVehicleSupportError.stalePatchPreparation{}
        let (_,live)=try owner.selectGroundLoad(body,lease:lease),proposal=try owner.prepareWheelContact(corrected,time:expected.pose.time,lease:lease,selected:live)
        _=try owner.commitWheelContact(proposal,lease:lease)
        try require(try owner.snapshot(lease:lease).selectedGround==live.floor,"selected source floor not committed")
        let load=try owner.committedGroundLoad(corrected,prior:live.floor,time:expected.pose.time,lease:lease)
        try require(load.ground==live.floor,"next motion replaced source prior floor")
        do{_=try owner.committedGroundLoad(corrected,prior:row.resampled!.support,time:expected.pose.time,lease:lease);throw Fail("forged corrected floor became prior")}
        catch CityVehicleSupportError.inconsistentGround{}
        do{_=try owner.commitWheelContact(proposal,lease:lease);throw Fail("selected patch committed twice")}
        catch CityVehicleSupportError.stalePatchPreparation{}
        let stale=try owner.snapshot(lease:lease)
        try require(stale.selectedGround==live.floor,"failed commit altered selected history")
        // A live corrected pose whose original floor differs survives an
        // actual missing tile/refusal/re-admit and resumes exactly once.
        let limited=try CityVehicleSession(archive:archive,start:.towerGraded,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces)
        let continuous=try CityVehicleSession(archive:archive,start:.towerGraded,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces)
        for (i,r) in graded.rows.enumerated(){
            let want=try continuous.step(r.command,lease:continuous.lease)
            if i==104{
                let before=limited.snapshot;try require(before.patch.selectedGround==before.ground&&before.wallHistory.gameHits==1,"real persisted corrected floor/hit before missing tile")
                _=try limited.admit([171,188,189],lease:limited.lease)
                do{_=try limited.step(r.command,lease:limited.lease);throw Fail("missing corrected tile advanced native owner")}
                catch CityTileError.unavailableTile{}
                try require(limited.snapshot==before && limited.wheelHistory(lease:limited.lease)==before.patch,"missing tile changed wall history or selected floor")
                _=try limited.admit(CityTileGrid.scopeIDs,lease:limited.lease)
            }
            let got=try limited.step(r.command,lease:limited.lease)
            try require(got==want,"re-admitted corrected source floor did not resume exact same tick")
        }
        // Unqualified default still refuses its original broad phase.
        let old=try CityVehicleSession(archive:archive,start:.wallBoundary,referenceTrig:reference),frozen=old.snapshot
        do{_=try old.step(.init(steer:0,throttle:0.4,brake:0,handbrake:0,nitro:false),lease:old.lease);throw Fail("tower policy activated by default")}
        catch CityMotionError.unsupportedWall{}
        try require(old.snapshot==frozen&&old.wheelHistory(lease:old.lease)==frozen.patch,"legacy refusal changed state")
        try require(external.retire(externalLease),"read-only diagnostic contact lease")
        times.sort();wallTimes.sort();func percentile(_ a:[Double],_ f:Double)->Double{a[Int(Double(a.count-1)*f)]}
        print("\(count) independent native source wall-session feedback ticks; \(projections) projections, \(impacts) counted hits, \(decays) impact decay ticks, \(curb) curb (\(wallCurb) same-tick wall), \(selected) actual selected floor vs corrected-floor differences (max \(divergence)m); \(refused) unsupported branches refused twice atomically")
        print("\(errors.comparisons) original source comparisons, \(errors.exact) exact; max pose \(errors.pose), floor \(errors.ground), controls \(errors.controls), tyres/suspension \(errors.tyres), forces \(errors.forces), wall history \(errors.wall); source Float32 patch words/cooldown/time exact")
        print("Auth selected floor/one-time patch commit, foreign/stale witness, real corrected tile eviction/retry and no-wall default passed")
        print("Host full tick CPU p50 \(percentile(times,0.5)) ms, p95 \(percentile(times,0.95)) ms n=\(times.count); contact tick p50 \(percentile(wallTimes,0.5)) ms p95 \(percentile(wallTimes,0.95)) ms n=\(wallTimes.count); one bounded height payload \(4*CityTileGrid.tileBytes) bytes, no phone FPS")
    }

    @MainActor private static func westChecks(archive:CityTileArchive,oracle:Oracle,data:Data,legacyData:Data)throws{
        let east=CityTileGrid.scopeIDs,west=[169,170,187,188],reference=PassReferenceTrig.node24LinuxX64
        let legacy=try CityTileArchive(data:legacyData)
        try require(archive.scope == .qualifiedWest&&archive.tileIDs==[169,170,171,187,188,189]&&archive.staticCount==45&&archive.streetCount==236&&archive.archiveHeightBytes==40344,"exact expanded physical archive")
        do{_=try CityTileArchive(data:data);throw Fail("schema2 auto activated") }catch CityTileError.unsupportedSource{}
        do{_=try CityTileArchive(data:legacyData,scope:.qualifiedWest);throw Fail("legacy authenticated as west") }catch CityTileError.unsupportedSource{}
        var altered=data
        // Same size, structurally valid but different source coordinate:
        // never allow an edited physical collider to mint authority.
        guard let r=altered.range(of:Data("-154.4972200295888".utf8))else{throw Fail("real west tower source record missing")}
        altered[r.lowerBound+1]=UInt8(ascii:"2")
        do{_=try CityTileArchive(data:altered,scope:.qualifiedWest);throw Fail("altered west payload admitted") }catch CityTileError.unsupportedSource{}
        // Change just one interior Float32 low bit without changing the
        // geometry ranges, edge words, ownership or record order.
        let sourceWire=try JSONSerialization.jsonObject(with:data) as! [String:Any],originalHeight=((sourceWire["tiles"] as! [[String:Any]])[0]["heights"] as! String)
        var raw=Data(base64Encoded:originalHeight)!;raw[(20*41+20)*4] ^= 1
        var heightAltered=data;let location=heightAltered.range(of:Data(originalHeight.utf8))!;heightAltered.replaceSubrange(location,with:raw.base64EncodedString().utf8)
        try require(heightAltered.count==data.count,"source-lock mutation size")
        do{_=try CityTileArchive(data:heightAltered,scope:.qualifiedWest);throw Fail("finite interior height tamper accepted") }catch CityTileError.unsupportedSource{}
        var whitespace=data;whitespace[whitespace.count-1]=32
        do{_=try CityTileArchive(data:whitespace,scope:.qualifiedWest);throw Fail("unlocked same-size west bytes admitted") }catch CityTileError.unsupportedSource{}
        do{_=try CityVehicleSession(archive:legacy,start:.westNorthCross,referenceTrig:reference);throw Fail("legacy starts enabled west") }catch CityTileError.unsupportedSource{}
        do{_=try CityVehicleSession(archive:archive);throw Fail("unqualified platform reference activated west") }catch CityTileError.unsupportedSource{}
        // A separate cache integrity test, not a second runtime physics owner.
        let cache=try CityTileCache(archive:archive,capacity:4),token=cache.begin(),foreign=try CityTileCache(archive:archive,capacity:4),other=foreign.begin()
        let a=try cache.admit(east,lease:token)!,f=try foreign.admit(east,lease:other)!
        try require(cache.accepts(a) && !cache.accepts(f),"matched revision foreign owner")
        do{_=try a.streetDistance(x:-121,z:119);throw Fail("old window queried missing west") }catch CityTileError.unavailableTile{}
        let b=try cache.admit(west,lease:token)!
        try require(cache.accepts(b) && !cache.accepts(a)&&b.revision==a.revision+1,"old revision remained authoritative")
        try require(b.residentHeightBytes==26896&&cache.metrics.decoded==6&&cache.metrics.reused==2&&cache.metrics.retired==2&&cache.metrics.peakTransientHeightBytes==40344,"bounded real west replacement")
        // Legacy standalone street query remains four-only; a current
        // authenticated west window alone can invoke the same grid rule.
        do{_=try CityTileGrid.streetDistance(-121,119);throw Fail("standalone legacy scope widened") }catch CityTileError.unavailableTile{}
        try require(try b.streetDistance(x:-121,z:119)==1,"actual west street distance")
        for ids in [[169,169],[169,170,171,187,188],[151],[172],[153],[205],[7],[179],[-1],[]]{
            let metrics=cache.metrics
            do{_=try cache.admit(ids,lease:token);throw Fail("unsafe west admission \(ids)") }catch CityTileError.invalidWindow{}
            try require(cache.accepts(b)&&cache.metrics==metrics,"rejected west window mutated cache")
        }
        try require(try cache.admit([-1],lease:other)==nil&&cache.accepts(b),"foreign invalid request accessed live cache")
        let c=try cache.admit(east,lease:token)!,d=try cache.admit(west,lease:token)!
        try require(!cache.accepts(c)&&cache.accepts(d)&&cache.metrics.decoded==10&&cache.metrics.reused==6&&cache.metrics.retired==6,"evicted source heights re-entered incorrectly")
        try require(try d.baseHeight(x:-121,z:119)==b.baseHeight(x:-121,z:119),"re-entered terrain different")
        try require(cache.retire(token)&&cache.residentHeightBytes==0&&(!cache.accepts(d)),"retired lease active")
        try require(try cache.admit([-1],lease:token)==nil,"retired invalid request examined")
        // Direct actual source floor and curb probes on each new tile.
        let floorOwner=try CityContactOwner(archive:archive,capacity:4),floorLease=floorOwner.begin(),support=try CityVehicleSupportOwner(archive:archive,capacity:4),supportLease=support.begin()
        _=try floorOwner.admit(west,lease:floorLease);_=try support.admit(west,lease:supportLease)
        var roof=0,curbSamples=0
        guard let probes=oracle.westProbes else{throw Fail("actual physical floor/curb source witnesses missing")}
        for (i,p) in probes.enumerated(){
            let floor=try floorOwner.floor(x:p.x,z:p.z,altitude:p.altitude,lease:floorLease),h=try support.curbHeight(x:p.x,z:p.z,lease:supportLease)
            try require(floor==p.floor.support&&h==p.curb,"actual new tile floor/curb \(i): \(floor) != \(p.floor.support), curb \(h)/\(p.curb)")
            if floor.kind != .terrain{roof+=1};if h>0{curbSamples+=1}
        }
        try require(probes.count==6091&&roof>0&&curbSamples>0,"missing west roof/curb witnesses")
        _=floorOwner.retire(floorLease);_=support.retire(supportLease)
        // Genuine independent raw-tape replay. The admission decision uses
        // native current position ONLY, never a JS future or expected pose.
        guard let trafficBoundary=oracle.trafficBoundary else{throw Fail("missing excluded actual traffic boundary")}
        try require(trafficBoundary.tick==285&&trafficBoundary.destroyed==1&&trafficBoundary.trafficArray==0&&trafficBoundary.reward==0&&trafficBoundary.roadPulse==2 && !trafficBoundary.roadSound,"original unported traffic counterexample")
        var errors=ErrorCounts(),count=0,knocks=0,projections=0,impacts=0,reverses=0,curb=0,seams=0,changes=0,missing=0,blocked=0,corrected=0
        var visited=Set<Int>(),wallIDs=Set<Int>(),times=[Double](),admissionTimes=[Double]()
        for trace in oracle.traces{
            let startsWest=trace.start == .westNorthTower||trace.start == .westSouthTower
            let initial=startsWest ? west:east
            let session=try CityVehicleSession(archive:archive,start:trace.start,tiles:initial,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps)
            let retry=try CityVehicleSession(archive:archive,start:trace.start,tiles:initial,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps)
            let lease=session.lease,rl=retry.lease
            try errors.compare(session.snapshot,trace.initial,trace.name+"/initial",tower:true,localStreet:true)
            var tile=try CityTileGrid.owner(session.snapshot.pose.body.x,session.snapshot.pose.body.z),traceChanges=0
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),old=session.snapshot,priorRetry=retry.snapshot
                let x=old.pose.body.x,wanted=x < -105 ? west:x > -95 ? east:session.tileIDs
                if session.tileIDs != wanted{
                    let t=DispatchTime.now().uptimeNanoseconds
                    _=try session.admit(wanted,lease:lease)
                    admissionTimes.append(Double(DispatchTime.now().uptimeNanoseconds-t)/1e6);traceChanges+=1;changes+=1
                    try require(session.snapshot==old&&session.wheelHistory(lease:lease)==old.patch&&session.streetHistory(lease:lease)==old.streetHistory,label+" admission changed physics/patch/ledger")
                }
                // The retry owner deliberately delays west admission until
                // it hits a real missing lookahead/center/wheel sample.
                if wanted==east&&retry.tileIDs != east{
                    _=try retry.admit(east,lease:rl)
                    try require(retry.snapshot==priorRetry,label+" east eviction changed state")
                }
                let time=DispatchTime.now().uptimeNanoseconds
                let result:CitySessionSnapshot
                do{result=try session.step(row.command,lease:lease)}catch{throw Fail(label+" planned native admission rejected: \(error)")}
                times.append(Double(DispatchTime.now().uptimeNanoseconds-time)/1e6)
                let other:CitySessionSnapshot
                do{other=try retry.step(row.command,lease:rl)}catch CityTileError.unavailableTile{
                    try require(retry.snapshot==priorRetry&&retry.wheelHistory(lease:rl)==priorRetry.patch&&retry.streetHistory(lease:rl)==priorRetry.streetHistory,label+" missing admission partially advanced state")
                    for ids in [[169,170,171,187,188],[205],[153],[7]]{
                        do{_=try retry.admit(ids,lease:rl);throw Fail(label+" admitted unsupported/cap escape") }catch CityTileError.invalidWindow{}
                    }
                    do{_=try retry.admit(west,lease:lease);throw Fail(label+" foreign session admission") }catch CitySessionError.unavailableOwner{}
                    try require(retry.snapshot==priorRetry&&retry.wheelHistory(lease:rl)==priorRetry.patch&&retry.streetHistory(lease:rl)==priorRetry.streetHistory,label+" invalid admission altered physics/patch/ledger")
                    _=try retry.admit(wanted,lease:rl);other=try retry.step(row.command,lease:rl);missing+=1
                }
                try require(other==result&&retry.wheelHistory(lease:rl)==result.patch&&retry.streetHistory(lease:rl)==result.streetHistory,label+" planned vs missed/evicted retry differs")
                try require(row.expected.source.trafficDestroyed==0&&row.expected.source.trafficScored==0,label+" source traffic effects outside scope")
                try errors.compare(result,row.expected,label,tower:true,localStreet:true);count+=1
                try require(session.wheelHistory(lease:lease)==result.patch&&session.streetHistory(lease:lease)==result.streetHistory,label+" actual patch/ledger authority")
                try require(session.residentHeightBytes==26896&&retry.residentHeightBytes==26896,label+" one capped decoded payload")
                try require(result.streetEffects.map(\.id)==row.streetIDs&&row.wallIDs==(result.wallStrike.map{[$0.serial]} ?? []),label+" source ordered wall/street events")
                knocks+=result.streetEffects.count
                if let hit=result.wallStrike{projections+=1;wallIDs.insert(hit.serial)}
                if result.wallHistory.gameHits>old.wallHistory.gameHits{impacts+=1}
                if row.different==true{try require(result.ground != row.resampled!.support&&result.patch.selectedGround==result.ground,label+" selected pre-wall ground retained");corrected+=1}
                if result.pose.reverse{reverses+=1};if result.pose.body.kerbLift>0{curb+=1}
                let next=try CityTileGrid.owner(result.pose.body.x,result.pose.body.z);visited.insert(next)
                if next != tile{seams+=1;tile=next}
                if i%200==100{try session.pause(lease:lease);do{_=try session.step(row.command,lease:lease);throw Fail(label+" paused owner advanced") }catch CitySessionError.paused{};try require(session.snapshot==result,label+" pause altered state");try session.resume(lease:lease)}
            }
            if let stop=trace.blocked{
                let frozen=session.snapshot
                for _ in 0..<2{do{_=try session.step(stop.command,lease:lease);throw Fail("unsupported actual source branch advanced") }catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock"&&stop.burn>0,"actual line lock witness")};try require(session.snapshot==frozen&&session.wheelHistory(lease:lease)==frozen.patch&&session.streetHistory(lease:lease)==frozen.streetHistory,"unsupported branch partial commit")};blocked+=1
            }
            if trace.name.contains("cross") || trace.name.contains("curb-contacts"){try require(traceChanges==2&&session.tileIDs==east,"out and back evict/reenter exact source route \(trace.name) /\(traceChanges)")}
            let frozen=session.snapshot
            _=try session.retire(lease:lease);_=try retry.retire(lease:rl)
            try require(session.residentHeightBytes==0&&retry.residentHeightBytes==0&&session.snapshot==frozen,"retired pose/active cache")
            do{_=try session.admit(west,lease:lease);throw Fail("retired owner reactivated") }catch CitySessionError.unavailableOwner{}
        }
        try require(count==4840&&knocks==5&&projections==75&&impacts==2&&wallIDs==Set([427,473])&&Set([169,170,187,188]).isSubset(of:visited)&&seams>=6&&reverses>500&&curb>1000&&changes==6&&missing==3&&blocked==1&&corrected>0,"missing actual source west witnesses \(count) \(knocks) \(projections) \(impacts) \(wallIDs) \(visited) \(seams) \(reverses) \(curb) \(changes) \(missing) \(blocked) \(corrected)")
        times.sort();admissionTimes.sort();func percentile(_ a:[Double],_ f:Double)->Double{a[Int(Double(a.count-1)*f)]}
        print("\(count) original raw City west ticks; \(seams) physical seam crossings, \(changes) live window replacements, \(missing) actual missing-tile rollback/retry, \(knocks) local contacts, \(projections) wall projections, \(impacts) impacts, \(corrected) retained selected floor differences, \(reverses) reverse, \(curb) curb; \(probes.count) source floor/curb samples exactly matched (\(roof) solid, \(curbSamples) nonzero curb)")
        print("\(errors.comparisons) original source physical comparisons, \(errors.exact) exact; max pose \(errors.pose), floor \(errors.ground), controls \(errors.controls), tyres \(errors.tyres), force \(errors.forces), wall \(errors.wall); \(errors.streetEvents) exact ordered street events, \(errors.streetZeroWords) signed zero words, patch/clock exact")
        print("Host tick CPU p50/p95 \(percentile(times,0.5))/\(percentile(times,0.95)) ms n=\(times.count); admission p50/p95 \(percentile(admissionTimes,0.5))/\(percentile(admissionTimes,0.95)) ms n=\(admissionTimes.count), decoded height payload 26896 B, overlapping replacement peak 40344 B, no physical iPhone claim")
    }

    @MainActor private static func recoverChecks(archive:CityTileArchive,oracle:Oracle,registry:CityTrafficRegistry,legacyData:Data)throws{
        let reference=PassReferenceTrig.node24LinuxX64,east=CityTileGrid.scopeIDs,west=[169,170,187,188],traffic=CitySessionTrafficPolicy.qualifiedLocal(registry)
        let green=CitySessionGreenStartPolicy.qualifiedLocalStock,checkpoint=CitySessionCheckpointPolicy.qualifiedLocalStock,policy=CitySessionRecoverPolicy.qualifiedLocalStock
        let legacy=try CityTileArchive(data:legacyData),old=try CityVehicleSession(archive:legacy)
        try require(old.snapshot.recoveryWarp==nil,"legacy source recover authority")
        let prior=try CityVehicleSession(archive:archive,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:traffic,greenStartPolicy:green,checkpointPolicy:checkpoint)
        guard let readOnly=try prior.recoveryPoint(lease:prior.lease)else{throw Fail("X23 actual original read-only point")}
        let readOnlyBefore=prior.snapshot
        do{_=try prior.recover(readOnly,lease:prior.lease);throw Fail("X23 read-only point unexpectedly authorized travel")}catch CityRecoverError.disabled{}
        try require(prior.snapshot==readOnlyBefore&&prior.snapshot.recoveryWarp==nil&&prior.wheelHistory(lease:prior.lease)==readOnlyBefore.patch,"prior read-only policy mutated")
        do{_=try CityVehicleSession(archive:archive,start:.recoverTower,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:traffic,greenStartPolicy:green,checkpointPolicy:checkpoint);throw Fail("new source start without explicit Recover policy")}catch CityRecoverError.disabled{}
        do{_=try CityVehicleSession(archive:archive,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,trafficPolicy:traffic,greenStartPolicy:green,checkpointPolicy:checkpoint,recoverPolicy:policy);throw Fail("Recover without qualified street owner")}catch CityRecoverError.disabled{}
        do{_=try CityVehicleSession(archive:archive,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:traffic,greenStartPolicy:green,recoverPolicy:policy);throw Fail("Recover without authenticated checkpoint owner")}catch CityRecoverError.disabled{}
        var protectedHistory=CityWallHistory.fresh;protectedHistory.invulnerable=2
        let legacyWall=try CityGroundedWallResponseKernel(archive:archive,referenceTrig:reference)
        do{_=try legacyWall.decayHistory(protectedHistory);throw Fail("legacy wall .42 bound silently widened")}catch CityWallError.invalidState{}
        let protectedWall=try CityGroundedWallResponseKernel(archive:archive,referenceTrig:reference,allowsRecoverProtection:true)
        try require(try protectedWall.decayHistory(protectedHistory).invulnerable==2-1.0/120.0,"source explicit 2s decay")
        protectedHistory.invulnerable=Double(2).nextUp
        do{_=try protectedWall.decayHistory(protectedHistory);throw Fail("new Recover bound >2 accepted")}catch CityWallError.invalidState{}
        // Direct physical owner transaction negative test only, not a
        // second live session or native raw-feedback input.
        let physical=try CityVehicleSupportOwner(archive:archive,capacity:4),pLease=physical.begin()
        _=try physical.admit(east,lease:pLease)
        let body=oracle.traces[0].initial.pose.body,oldPatch=try physical.snapshot(lease:pLease)
        let pending=try physical.prepareWheelContact(body,time:1.0/120.0,lease:pLease)
        let proposed=try physical.prepareRecovery(x:body.x,z:body.z,clock:0,lease:pLease)
        try require(try physical.snapshot(lease:pLease)==oldPatch,"pure physical recovery preparation wrote early")
        let reset=try physical.commitRecovery(proposed,lease:pLease)
        do{_=try physical.commitRecovery(proposed,lease:pLease);throw Fail("same physical reset committed twice")}catch CityVehicleSupportError.stalePatchPreparation{}
        do{_=try physical.commitWheelContact(pending,lease:pLease);throw Fail("old wheel preparation survived recovery revision")}catch CityVehicleSupportError.stalePatchPreparation{}
        do{_=try physical.prepareRecovery(x:-52,z:7,clock:0,lease:pLease);throw Fail("unsafe actual stored source point prepared")}catch CityVehicleSupportError.unsupportedScope{}
        do{_=try physical.prepareRecovery(x:120,z:30,clock:0,lease:pLease);throw Fail("missing actual source terrain prepared")}catch CityTileError.unavailableTile{}
        try require(try physical.snapshot(lease:pLease)==reset,"refused physical reset changed patch")
        _=physical.retire(pLease)
        func owner(_ start:CitySessionStart,_ tiles:[Int])throws->CityVehicleSession{
            try CityVehicleSession(archive:archive,start:start,tiles:tiles,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:traffic,greenStartPolicy:green,checkpointPolicy:checkpoint,recoverPolicy:policy)
        }
        func frozen(_ s:CityVehicleSession,_ a:CitySessionSnapshot,_ label:String)throws{
            try require(s.snapshot==a&&s.wheelHistory(lease:s.lease)==a.patch&&s.trafficHistory(lease:s.lease)==a.trafficHistory&&s.streetHistory(lease:s.lease)==a.streetHistory&&s.greenStartHistory(lease:s.lease)==a.greenStartHistory&&s.checkpointHistory(lease:s.lease)==a.checkpointHistory,label+" partial actual Recover pose/epoch/patch/selected ground/history/fuel/clock mutation")
        }
        var errors=ErrorCounts(),count=0,actions=0,foreign=0,duplicate=0,stale=0,paused=0,missing=0,refused=0,protectedContacts=0,expiredHits=0,patchPositive=0,emptyPreserved=0,warpRearm=0,newNpcProtected=0,signedRecover=0,changes=0
        var times=[Double](),recoverTimes=[Double]()
        func checkPoint(_ session:CityVehicleSession,_ expected:RecoverySelectionSource,_ label:String)throws->CityRecoveryReceipt?{
            let before=session.snapshot
            if let excluded=expected.queries.flatMap(\.refs).first(where:{!session.tileIDs.contains($0.id)}){
                for _ in 0..<2{
                    do{_=try session.recoveryPoint(lease:session.lease);throw Fail(label+" accepted missing actual source \(excluded.kind) \(excluded.id)")}
                    catch CityCheckpointError.missingTerrain{}
                    try frozen(session,before,label+" missing source selection")
                };missing+=1;return nil
            }
            guard let want=expected.point else{
                try require(try session.recoveryPoint(lease:session.lease)==nil,label+" source absent point")
                return nil
            }
            guard let receipt=try session.recoveryPoint(lease:session.lease)else{throw Fail(label+" actual source selection missing")}
            try require(want.matches(receipt.selection.point)&&receipt.selection.checked==expected.queries.count,label+" exact own recovery point (not source pose input)")
            try require(session.acceptsRecovery(receipt,lease:session.lease),label+" actual receipt not current")
            try frozen(session,before,label+" source read-only")
            return receipt
        }
        let external=try owner(.orbital,east)
        let foreignReceipt=try external.recoveryPoint(lease:external.lease)!
        func apply(_ action:RecoverAction,_ session:CityVehicleSession,_ name:String)throws{
            let lease=session.lease,label=name+"/recover@"+String(action.tick),before=session.snapshot
            try errors.compare(before,action.before,label+"/before",tower:true,localStreet:true,localTraffic:true,localGreen:true,localCheckpoint:true,localRecover:true)
            try require(before.ticks==action.tick,label+" must not advance simulation clock")
            guard var receipt=try checkPoint(session,action.selection,label+" source point")else{throw Fail(label+" actual source target unavailable")}
            if name=="recover-orbital-stopped"{
                do{_=try session.recover(receipt,lease:external.lease);throw Fail(label+" foreign owner lease applied")}catch CitySessionError.unavailableOwner{}
                do{_=try session.recover(foreignReceipt,lease:lease);throw Fail(label+" foreign point receipt applied")}catch CityRecoverError.staleReceipt{}
                foreign+=2;try frozen(session,before,label+" foreign")
                try session.pause(lease:lease)
                do{_=try session.recover(receipt,lease:lease);throw Fail(label+" paused Recover applied")}catch CitySessionError.paused{}
                try session.resume(lease:lease)
                do{_=try session.recover(receipt,lease:lease);throw Fail(label+" paused receipt resurrected")}catch CityRecoverError.staleReceipt{}
                paused+=1;stale+=1;try frozen(session,before,label+" paused")
                receipt=try checkPoint(session,action.selection,label+" after resume")!
                _=try session.admit(west,lease:lease)
                do{_=try session.recover(receipt,lease:lease);throw Fail(label+" evicted receipt applied")}catch CityRecoverError.staleReceipt{}
                do{_=try session.recoveryPoint(lease:lease);throw Fail(label+" absent current center selected")}catch CityCheckpointError.missingTerrain{}
                try frozen(session,before,label+" evicted")
                _=try session.admit(east,lease:lease)
                do{_=try session.recover(receipt,lease:lease);throw Fail(label+" evicted receipt resurrected")}catch CityRecoverError.staleReceipt{}
                stale+=2;try frozen(session,before,label+" re-enter stale")
                receipt=try checkPoint(session,action.selection,label+" after re-admission")!
            }
            let begin=DispatchTime.now().uptimeNanoseconds
            // Crucially: apply the actual native selected point/receipt.
            // Neither action.selection.point nor action.after is the
            // input to the native transition.
            let got=try session.recover(receipt,lease:lease)
            recoverTimes.append(Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6)
            try errors.compare(got,action.after,label+"/after",tower:true,localStreet:true,localTraffic:true,localGreen:true,localCheckpoint:true,localRecover:true)
            try require(session.lease==lease&&got.ticks==before.ticks&&got.pose.time==before.pose.time&&got.pose.s==before.pose.s&&got.recoveryWarp==before.recoveryWarp!+1,label+" same actual owner/time/odometer/advanced warp")
            try require(got.controls.assists.tank==before.controls.assists.tank&&got.controls.assists.empty==before.controls.assists.empty&&got.closePasses==0,label+" exact preserved fuel/empty and separate close-pass counter")
            try require(got.trafficHistory==before.trafficHistory?.resettingComboAfterRecover()&&got.streetHistory==before.streetHistory&&got.greenStartHistory==before.greenStartHistory,label+" persistent source traffic/street/green ledger")
            try require(got.wallHistory.gameHits==before.wallHistory.gameHits&&got.wallHistory.hits==before.wallHistory.gameHits&&got.wallHistory.hitArm==before.wallHistory.hitArm&&got.wallHistory.hitSide==before.wallHistory.hitSide&&got.wallHistory.invulnerable==2&&got.wallStrike==nil&&got.streetEffects.isEmpty,label+" source hit/readout/protection reset")
            try require(got.patch.patchMemory.words==before.patch.patchMemory.words && !got.patch.patchMemory.ready && got.patch.patchMemory.quiet==0&&got.patch.time==before.patch.time,label+" true WheelContact.clear preserves previous raw Float32 words")
            try require(got.checkpointHistory?.point?.s==before.pose.s&&got.checkpointHistory?.point?.x==got.pose.body.x&&got.checkpointHistory?.point?.z==got.pose.body.z,label+" source travel reseeds current odometer")
            try frozen(session,got,label+" actual rebound selected floor/patch owner")
            if action.selection.point?.negativeZeroX==true{
                try require(got.pose.body.x==0&&got.pose.body.x.sign == .minus&&got.checkpointHistory?.point?.x.sign == .minus,label+" exact signed-zero applied source target")
                signedRecover+=1
            }
            if before.patch.patchMemory.words.contains(where:{$0 != 0}){patchPositive+=1}
            if before.controls.assists.empty{emptyPreserved+=1;try require(before.controls.assists.tank==0&&got.controls.assists.empty,label+" true empty source preservation")}
            if name=="recover-truck-patch"{
                try require(before.patch.patchMemory.words==[0,0,1031621062,1039373085]&&before.pose.body.kerbLift>0&&got.pose.body.kerbLift==0&&got.trafficHistory?.destroyed==1&&got.streetHistory.total==1,label+" actual truck/curb/street retained source words")
            }
            if name=="recover-original-pass"{
                try require(before.closePasses==1&&got.closePasses==0&&got.trafficHistory?.serial==1&&got.trafficHistory?.reward==14&&got.trafficHistory?.combo==0&&got.trafficHistory?.until==0&&got.controls.assists.tank==0.9419191919191935,label+" actual source clean-pass separate serial/fuel")
            }
            if name=="recover-wall-street"{
                try require(before.wallHistory.gameHits==1&&before.wallHistory.hitArm==2.25&&before.wallHistory.hitSide==1&&before.wallHistory.impact>0&&got.wallHistory.impact==0&&got.streetHistory.total==3,label+" source counted hit/arm and three street events persist")
            }
            if name=="recover-armed-across"{
                try require(before.greenStartHistory?.armed==true&&before.greenStartHistory?.stop==120&&got.greenStartHistory?.warp==1&&got.recoveryWarp==2,label+" actual old source arm preserved across travel")
            }
            if name=="recover-green-cooldown"{
                try require(got.greenStartHistory?.count==1&&got.greenStartHistory?.until==11.416666666666849&&got.controls.assists.tank==0.8867676767676669,label+" actual source standing-launch reward preserved")
            }
            try require(!session.acceptsRecovery(receipt,lease:lease),label+" consumed source selection still valid")
            do{_=try session.recover(receipt,lease:lease);throw Fail(label+" consumed receipt repeated")}catch CityRecoverError.staleReceipt{}
            try frozen(session,got,label+" duplicate consumed receipt");duplicate+=1;actions+=1
        }
        for trace in oracle.traces{
            let startWest=trace.start == .trafficOncomingPass||trace.start == .towerGraded
            let session=try owner(trace.start,startWest ? west:east),lease=session.lease
            guard let sourceActions=trace.recoveries,let initial=trace.initialRecovery else{throw Fail(trace.name+" actual original Recover actions/selection missing")}
            try errors.compare(session.snapshot,trace.initial,trace.name+"/initial",tower:true,localStreet:true,localTraffic:true,localGreen:true,localCheckpoint:true,localRecover:true)
            let initialPoint=try checkPoint(session,initial,trace.name+"/initial selection")
            if trace.name=="recover-missing-gradient"||trace.name=="recover-missing-center"{try require(initialPoint==nil,trace.name+" missing source target issued receipt")}
            var index=0
            while index<sourceActions.count&&sourceActions[index].tick==0{try apply(sourceActions[index],session,trace.name);index+=1}
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),before=session.snapshot,x=before.pose.body.x,wanted=x < -105 ? west:x > -95 ? east:session.tileIDs
                if session.tileIDs != wanted{_=try session.admit(wanted,lease:lease);changes+=1;try frozen(session,before,label+" actual required window")}
                let begin=DispatchTime.now().uptimeNanoseconds
                let result:CitySessionSnapshot
                do{result=try session.step(row.command,lease:lease)}catch{throw Fail(label+" native actual source step refused: \(error)")}
                times.append(Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6)
                try errors.compare(result,row.expected,label,tower:true,localStreet:true,localTraffic:true,localGreen:true,localCheckpoint:true,localRecover:true);count+=1
                try frozen(session,result,label+" committed")
                if i==0&&trace.name=="recover-orbital-stopped",let initialPoint{
                    do{_=try session.recover(initialPoint,lease:lease);throw Fail(label+" real old-tick receipt applied")}catch CityRecoverError.staleReceipt{}
                    try frozen(session,result,label+" old tick");stale+=1
                }
                try require(result.streetEffects.map(\.id)==row.streetIDs&&row.wallIDs==(result.wallStrike.map{[$0.serial]} ?? []),label+" exact original contacts")
                if trace.name=="recover-protected-tower"&&row.wallIDs?.contains(477)==true&&result.wallHistory.invulnerable>0{
                    try require(result.wallHistory.gameHits==0&&result.wallStrike?.countedHit==false,label+" actual source protected tower projection never counted")
                    protectedContacts+=1
                    if i==146{try require(result.wallHistory.invulnerable==0.7750000000000044,label+" actual source first protected tower147")}
                }
                if trace.name=="recover-expired-tower"&&i==240{try require(result.wallHistory.invulnerable==0,label+" source exact protection expiry tick241")}
                if trace.name=="recover-expired-tower"&&i==387{
                    try require(row.wallIDs==[477]&&result.wallStrike?.countedHit==true&&result.wallHistory.gameHits==1&&result.wallHistory.invulnerable==0.42,label+" actual source same tower after expiry counted at388")
                    expiredHits+=1
                }
                if trace.name=="recover-armed-across"&&i==2380{
                    try require(result.greenStartHistory?.warp==2&&result.greenStartHistory?.armed==false&&result.greenStartHistory?.at==19.841666666666182,label+" source changed-warp rearms old red-stop identity")
                    warpRearm+=1
                }
                if trace.name=="recover-armed-across"&&i==2407{try require(result.greenStartHistory?.count==0,label+" stale old armed stop must not reward after Recover")}
                if trace.name=="recover-west-reverse"&&i==1400{
                    try require(result.trafficHistory?.destroyed==4&&result.wallHistory.invulnerable>0,label+" actual new NPC contact still happens during source protection")
                    newNpcProtected+=1
                }
                if let expected=row.recoverySelection{_=try checkPoint(session,expected,label+"/select")}
                while index<sourceActions.count&&sourceActions[index].tick==i+1{try apply(sourceActions[index],session,trace.name);index+=1}
            }
            try require(index==sourceActions.count,trace.name+" not every actual source action reapplied")
            if let stop=trace.blocked{
                let before=session.snapshot
                try require(before.ticks+1==stop.tick,trace.name+" actual unsupported tick")
                for _ in 0..<2{
                    do{_=try session.step(stop.command,lease:lease);throw Fail(trace.name+" advanced unsupported original source")}
                    catch CityWallError.unsupportedRounded(let serial){try require(stop.reason=="rounded"&&stop.wallIDs==[serial],trace.name+" original rounded")}
                    catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge"&&stop.sourceRidge>0,trace.name+" original ridge")}
                    catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight"&&stop.sourceAirborne,trace.name+" original flight")}
                    catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock"&&stop.burn>0,trace.name+" original line lock")}
                    catch{throw Fail(trace.name+" wrong source refusal: \(error)")}
                    try frozen(session,before,trace.name+" unsupported")
                };refused+=1
            }
            let end=session.snapshot
            _=try session.retire(lease:lease)
            do{_=try session.recover(initialPoint ?? foreignReceipt,lease:lease);throw Fail(trace.name+" retired Recover owner resurrected")}catch CitySessionError.unavailableOwner{}
            try require(session.snapshot==end&&session.residentHeightBytes==0,trace.name+" historical snapshot or residency changed")
        }
        _=try external.retire(lease:external.lease)
        try require(count==9686&&actions==13&&duplicate==13&&foreign==2&&stale==4&&paused==1&&refused==4&&missing==16&&protectedContacts==48&&expiredHits==1&&patchPositive==1&&emptyPreserved==1&&warpRearm==1&&newNpcProtected==1&&signedRecover==1&&changes>=1,"missing actual Recover proof \(count)/\(actions)/\(duplicate)/\(foreign)/\(stale)/\(paused)/\(missing)/\(refused)/\(protectedContacts)/\(expiredHits)/\(patchPositive)/\(emptyPreserved)/\(warpRearm)/\(newNpcProtected)/\(signedRecover)/\(changes)")
        times.sort();recoverTimes.sort();func percentile(_ a:[Double],_ f:Double)->Double{a[Int(Double(a.count-1)*f)]}
        print("\(count) independent real-source native City ticks; \(actions) genuine source City.travel+recoverCity transitions, \(duplicate) duplicate receipt refusals, \(foreign) foreign/\(stale) stale/\(paused) paused, \(missing) source unavailable selection refusals twice, \(refused) unrelated source boundaries refused twice")
        print("\(errors.comparisons) original source physical comparisons/\(errors.exact) exact; max pose \(errors.pose), floor \(errors.ground), controls \(errors.controls), tyres \(errors.tyres), force \(errors.forces), wall \(errors.wall), traffic \(errors.traffic); \(errors.trafficStateWords) exact per-entity ledger words, \(errors.trafficNumbers)/\(errors.trafficExact) traffic numeric checks, exact patch/clock/history/warp including transitions")
        print("\(protectedContacts) actual protected tower477 projections, first147 hits0; source protection expires241 and same tower count388; \(patchPositive) source retained nonzero wheel-word resets, \(emptyPreserved) true empty fuel preservation, \(warpRearm) changed-warp armed GreenStart revalidation, \(newNpcProtected) actual protected-time NPC contact, \(signedRecover) exact signed-zero applied source target; exact source traffic serial vs player closePasses reset, source sticky street/hit histories; no fresh owner")
        print("Host p50/p95 step \(percentile(times,0.5))/\(percentile(times,0.95)) ms n=\(times.count); same-owner Recover commit \(percentile(recoverTimes,0.5))/\(percentile(recoverTimes,0.95)) ms n=\(recoverTimes.count); no Apple/app/mobile claim")
    }

    @MainActor private static func checkpointChecks(archive:CityTileArchive,oracle:Oracle,registry:CityTrafficRegistry,legacyData:Data)throws{
        let reference=PassReferenceTrig.node24LinuxX64,east=CityTileGrid.scopeIDs,west=[169,170,187,188],traffic=CitySessionTrafficPolicy.qualifiedLocal(registry)
        let green=CitySessionGreenStartPolicy.qualifiedLocalStock,policy=CitySessionCheckpointPolicy.qualifiedLocalStock
        guard let ramps=oracle.checkpointRamps else{throw Fail("actual original source ground ramp extent proof missing")}
        try require(CityCheckpointKernel.sourceRevision==oracle.sourceRevision&&CityCheckpointKernel.sourceTree==oracle.sourceTree&&ramps.count==5&&CityCheckpointKernel.ramps.count==5,"actual authenticated recovery source")
        for (a,b) in zip(CityCheckpointKernel.ramps,ramps){
            try require(a.name==b.name&&a.x.bitPattern==b.x.bitPattern&&a.z.bitPattern==b.z.bitPattern&&a.w==b.w&&a.d==b.d&&a.dir==b.dir,"exact actual source ground ramp extent \(a)")
        }
        let legacy=try CityTileArchive(data:legacyData),old=try CityVehicleSession(archive:legacy)
        try require(old.snapshot.checkpointHistory==nil,"legacy checkpoint default active")
        let prior=try CityVehicleSession(archive:archive,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:traffic,greenStartPolicy:green)
        try require(prior.snapshot.checkpointHistory==nil&&prior.snapshot.greenStartHistory != nil,"historical X22 green policy activated checkpoint")
        do{_=try prior.recoveryPoint(lease:prior.lease);throw Fail("legacy omitted checkpoint produced authority")}catch CityCheckpointError.disabled{}
        do{_=try CityVehicleSession(archive:archive,start:.checkpointTie,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:traffic,greenStartPolicy:green);throw Fail("new source query start without explicit checkpoint policy")}catch CityCheckpointError.unsupportedScope{}
        do{_=try CityVehicleSession(archive:archive,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,trafficPolicy:traffic,checkpointPolicy:policy);throw Fail("checkpoint without qualified prior source owner")}catch CityCheckpointError.unsupportedScope{}
        for scope in [CityVehicleSupportScope.otherVehicle,.otherPreset,.prototype,.ridge,.online,.adrenaline,.looseTrail]{
            do{_=try CityCheckpointKernel(archive:archive,scope:scope,referenceTrig:reference);throw Fail("foreign checkpoint scope \(scope)")}catch CityCheckpointError.unsupportedScope{}
        }
        do{_=try CityCheckpointKernel(archive:legacy,referenceTrig:reference);throw Fail("legacy physical domain activated recovery")}catch CityCheckpointError.unsupportedScope{}
        do{_=try CityCheckpointKernel(archive:archive,referenceTrig:.platform);throw Fail("unqualified platform math")}catch CityCheckpointError.unsupportedScope{}
        func owner(_ start:CitySessionStart,_ tiles:[Int],street:CitySessionStreetPolicy = .qualifiedLocalProps)throws->CityVehicleSession{
            try CityVehicleSession(archive:archive,start:start,tiles:tiles,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:street,trafficPolicy:traffic,greenStartPolicy:green,checkpointPolicy:policy)
        }
        func frozen(_ s:CityVehicleSession,_ a:CitySessionSnapshot,_ label:String)throws{
            try require(s.snapshot==a&&s.wheelHistory(lease:s.lease)==a.patch&&s.trafficHistory(lease:s.lease)==a.trafficHistory&&s.streetHistory(lease:s.lease)==a.streetHistory&&s.greenStartHistory(lease:s.lease)==a.greenStartHistory&&s.checkpointHistory(lease:s.lease)==a.checkpointHistory,label+" partial patch/terrain/traffic/street/green/recovery/fuel/clock mutation")
        }
        var queryCases=0,success=0,missing=0,missingCenter=0,missingGradient=0,queryCount=0,cached=0,fallback=0,signed=0,ties=0,solidRejections=0,unsafeMissing=0,selectTimes=[Double]()
        func checkSelection(_ s:CityVehicleSession,_ expected:RecoverySelectionSource,_ label:String)throws->CityRecoveryReceipt?{
            let before=s.snapshot,tiles=s.tileIDs
            let excluded=expected.queries.flatMap(\.refs).first(where:{!tiles.contains($0.id)})
            queryCases+=1
            if let excluded{
                for _ in 0..<2{
                    do{_=try s.recoveryPoint(lease:s.lease);throw Fail(label+" silently accepted missing competitive source \(excluded.kind) \(excluded.id) at \(excluded.x),\(excluded.z)")}
                    catch CityCheckpointError.missingTerrain{}
                    try frozen(s,before,label+" missing selection")
                }
                missing+=1;if excluded.kind=="center"{missingCenter+=1}else{missingGradient+=1}
                if label.hasPrefix("checkpoint-unsafe-stored-stop"){
                    try require(expected.queries.first?.reason=="solid"&&expected.point?.z==0&&excluded.kind=="gradient"&&excluded.z<0&&excluded.id==152,label+" actual source unsafe stored point and missing z−1 gradient")
                    unsafeMissing+=1
                }
                return nil
            }
            let begin=DispatchTime.now().uptimeNanoseconds
            let got:CityRecoveryReceipt?
            do{got=try s.recoveryPoint(lease:s.lease)}catch{throw Fail(label+" actual source candidate with all physical samples admitted refused: \(error), source queries \(expected.queries)")}
            selectTimes.append(Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6)
            if let want=expected.point,let got{
                try require(want.matches(got.selection.point),label+" actual source recovery point \(got.selection.point) != \(want)")
                try require(got.selection.checked==expected.queries.count,label+" source lazy ordered safety queries \(got.selection.checked)/\(expected.queries.count)")
                try require(s.acceptsRecovery(got,lease:s.lease),label+" committed selection authority")
                try require(try s.recoveryPoint(lease:s.lease)==got,label+" identical read-only source selection not stable")
                success+=1;queryCount+=got.selection.checked;ties+=expected.ties
                if expected.cached{cached+=1}else{fallback+=1}
                if want.negativeZeroX||want.negativeZeroZ||want.negativeZeroAzimuth||want.negativeZeroS{signed+=1}
                solidRejections+=expected.queries.filter{$0.reason=="solid"}.count
            }else{try require(expected.point==nil&&got==nil,label+" source absent/present point")}
            try frozen(s,before,label+" read-only selection")
            return got
        }
        var errors=ErrorCounts(),count=0,updates=0,seeded=0,rewards=0,passes=0,npc=0,knocks=0,refused=0,rollback=0,changes=0
        var times=[Double](),expectedUpdates=[String:[Int]](),stale=0
        for trace in oracle.traces{
            let startWest=trace.start == .trafficOncomingPass||trace.start == .towerGraded
            let initial=startWest ? west:east
            let session=try owner(trace.start,initial),lease=session.lease
            let continuous=trace.start == .orbital && trace.name=="checkpoint-orbital-default" ? try owner(trace.start,initial):nil
            try errors.compare(session.snapshot,trace.initial,trace.name+"/initial",tower:true,localStreet:true,localTraffic:true,localGreen:true,localCheckpoint:true)
            if session.snapshot.checkpointHistory?.point != nil{seeded+=1}
            guard let initialSelection=trace.initialRecovery else{throw Fail(trace.name+" actual original initial recovery query missing")}
            var receipt=try checkSelection(session,initialSelection,trace.name+"/initial")
            if trace.name=="checkpoint-orbital-default",let first=receipt,let continuous{
                // Read-only receipt revoked by actual pause transition,
                // replacement residency, new owner, and next physics tick.
                let a=session.snapshot
                do{_=try session.recoveryPoint(lease:continuous.lease);throw Fail("foreign recovery query")}catch CitySessionError.unavailableOwner{}
                try require(!session.acceptsRecovery(first,lease:continuous.lease) && !continuous.acceptsRecovery(first,lease:continuous.lease),"foreign selection accepted")
                try session.pause(lease:lease)
                try require(!session.acceptsRecovery(first,lease:lease),"paused authority")
                do{_=try session.recoveryPoint(lease:lease);throw Fail("paused recovery query")}catch CitySessionError.paused{}
                try frozen(session,a,"pause query")
                try session.resume(lease:lease)
                try require(!session.acceptsRecovery(first,lease:lease),"paused receipt resurrected")
                guard let renewed=try session.recoveryPoint(lease:lease)else{throw Fail("resumed source selection missing")}
                try require(renewed.selection==first.selection&&session.acceptsRecovery(renewed,lease:lease),"resume changed source selection")
                _=try session.admit(Array(east.reversed()),lease:lease)
                try require(session.acceptsRecovery(renewed,lease:lease),"identical canonical admission revoked current receipt")
                _=try session.admit(west,lease:lease)
                try require(!session.acceptsRecovery(renewed,lease:lease),"evicted receipt retained authority")
                do{_=try session.recoveryPoint(lease:lease);throw Fail("missing actual current pose tile selection accepted")}catch CityCheckpointError.missingTerrain{}
                try frozen(session,a,"evicted current pose")
                do{_=try session.admit([169,170,171,187,188],lease:lease);throw Fail("over-cap recovery admission")}catch CityTileError.invalidWindow{}
                _=try session.admit(east,lease:lease)
                try require(!session.acceptsRecovery(renewed,lease:lease),"old residency receipt resurrected")
                let restored=try session.recoveryPoint(lease:lease)
                try require(restored?.selection==renewed.selection,"re-admitted recovery changed original source selection")
                receipt=restored;stale+=3
            }
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),before=session.snapshot
                guard let checkpoint=before.checkpointHistory,let stage=row.checkpointStage,let npcStage=row.trafficStage else{throw Fail(label+" source checkpoint stage absent")}
                let x=before.pose.body.x,wanted=x < -105 ? west:x > -95 ? east:session.tileIDs
                if session.tileIDs != wanted{
                    _=try session.admit(wanted,lease:lease);changes+=1
                    if let receipt{try require(!session.acceptsRecovery(receipt,lease:lease),label+" old window receipt live");stale+=1}
                    try frozen(session,before,label+" admission")
                }
                if let continuous,continuous.tileIDs != wanted{_=try continuous.admit(wanted,lease:continuous.lease)}
                if trace.name=="checkpoint-orbital-default"&&i==51{
                    try require(checkpoint.point==nil&&i==51&&stage.history.point != nil,label+" original first source acquisition boundary")
                    _=try session.admit(west,lease:lease)
                    for _ in 0..<2{
                        do{_=try session.step(row.command,lease:lease);throw Fail(label+" missing actual wheel terrain acquired checkpoint")}catch CityTileError.unavailableTile{}
                        try frozen(session,before,label+" missing acquire")
                    }
                    _=try session.admit(wanted,lease:lease);rollback+=1
                    do{_=try session.step(row.command,lease:lease,dt:1.0/60);throw Fail(label+" variable checkpoint clock accepted")}catch CitySessionError.invalidTime{}
                    do{_=try session.step(.init(steer:.nan,throttle:1,brake:0,handbrake:0,nitro:false),lease:lease);throw Fail(label+" invalid raw input accepted")}catch CityMotionError.invalidCommand{}
                    try frozen(session,before,label+" invalid acquire")
                }
                if trace.name=="checkpoint-west-traffic-loop"&&i==1324{
                    try require(before.trafficHistory?.destroyed==3&&wanted==west,label+" actual source prior NPC hits")
                    _=try session.admit(east,lease:lease)
                    for _ in 0..<2{
                        do{_=try session.step(row.command,lease:lease);throw Fail(label+" downstream missing NPC terrain advanced checkpoint")}catch CitySessionError.missingTrafficTerrain{}
                        try frozen(session,before,label+" downstream missing NPC")
                    }
                    _=try session.admit(wanted,lease:lease);rollback+=1
                }
                let begin=DispatchTime.now().uptimeNanoseconds
                let result:CitySessionSnapshot
                do{result=try session.step(row.command,lease:lease)}catch{throw Fail(label+" unexpected source step refusal: \(error)")}
                times.append(Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6)
                try errors.compare(result,row.expected,label,tower:true,localStreet:true,localTraffic:true,localGreen:true,localCheckpoint:true);count+=1
                try frozen(session,result,label+" committed owner")
                guard let h=result.checkpointHistory else{throw Fail(label+" missing committed checkpoint")}
                try require(stage.history.matches(h)&&h.clock==result.pose.time&&stage.station==row.expected.pose.s&&stage.body==npcStage.input.support&&stage.ground.support==row.expected.ground.support&&stage.impact==row.expected.wallHistory.impact,label+" original post-wheel/pre-traffic source stage seam")
                if h.point != checkpoint.point{
                    guard let next=h.point else{throw Fail(label+" source checkpoint unexpectedly cleared")}
                    try require(stage.body.v>6&&stage.impact==0&&stage.ground.support.kind == .terrain&&next.x==result.pose.body.x&&next.z==result.pose.body.z&&next.s==result.pose.s,label+" exact source post-WheelContact acquisition")
                    if let s=checkpoint.point?.s{try require(result.pose.s-s>24,label+" source checkpoint minimum travelled distance")}
                    updates+=1;expectedUpdates[trace.name,default:[]].append(i+1)
                }
                if let oldReceipt=receipt{try require(!session.acceptsRecovery(oldReceipt,lease:lease),label+" previous tick receipt still authoritative");stale+=1;receipt=nil}
                if let expected=row.recoverySelection{receipt=try checkSelection(session,expected,label+"/select")}
                if let continuous{
                    let other=try continuous.step(row.command,lease:continuous.lease)
                    try require(other==result,label+" retry owner differs from uninterrupted native acquisition")
                    try frozen(continuous,result,label+" continuous")
                }
                try require(session.residentHeightBytes==26896,label+" one bounded active terrain")
                rewards+=(result.greenStartHistory?.count ?? 0)-(before.greenStartHistory?.count ?? 0)
                passes+=result.closePasses-before.closePasses;npc+=(result.trafficHistory?.destroyed ?? 0)-(before.trafficHistory?.destroyed ?? 0);knocks+=result.streetEffects.count
            }
            if let stop=trace.blocked{
                let before=session.snapshot
                try require(before.ticks+1==stop.tick,trace.name+" original unsupported tick")
                for _ in 0..<2{
                    do{_=try session.step(stop.command,lease:lease);throw Fail(trace.name+" unsupported source branch accepted")}
                    catch CityWallError.unsupportedRounded(let serial){try require(stop.reason=="rounded"&&stop.wallIDs==[serial],trace.name+" actual rounded source")}
                    catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge"&&stop.sourceRidge>0,trace.name+" actual ridge")}
                    catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight"&&stop.sourceAirborne,trace.name+" actual flight")}
                    catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock"&&stop.burn>0,trace.name+" actual line lock")}
                    catch{throw Fail(trace.name+" expected \(stop.reason), got \(error)")}
                    try frozen(session,before,trace.name+" unsupported")
                };refused+=1
            }
            let end=session.snapshot
            _=try session.retire(lease:lease)
            try require(session.snapshot==end&&session.residentHeightBytes==0,trace.name+" retired immutable history")
            if let receipt{try require(!session.acceptsRecovery(receipt,lease:lease),trace.name+" retired receipt live");stale+=1}
            do{_=try session.recoveryPoint(lease:lease);throw Fail(trace.name+" retired recovery query")}catch CitySessionError.unavailableOwner{}
            do{_=try session.checkpointHistory(lease:lease);throw Fail(trace.name+" retired live checkpoint history")}catch CitySessionError.unavailableOwner{}
            if let continuous{_=try continuous.retire(lease:continuous.lease)}
        }
        // Real source third parked impact plus first street knock, but
        // street refusal policy. Checkpoint candidate already ran before
        // traffic/street; nothing from it may be published on this failure.
        let combined=oracle.traces[4],rejecting=try owner(combined.start,east,street:.refuseContacts)
        for row in combined.rows.prefix(202){_=try rejecting.step(row.command,lease:rejecting.lease)}
        let before=rejecting.snapshot
        try require(before.ticks==202&&before.trafficHistory?.destroyed==2&&before.checkpointHistory?.clock==before.pose.time,"actual prior traffic/checkpoint receipt")
        for _ in 0..<2{
            do{_=try rejecting.step(combined.rows[202].command,lease:rejecting.lease);throw Fail("downstream street refusal advanced checkpoint")}
            catch CitySessionError.unsupportedStreetContact(let id){try require(id==11294,"actual first source prop")}
            try frozen(rejecting,before,"actual tick203 downstream checkpoint refusal")
        }
        _=try rejecting.retire(lease:rejecting.lease)
        try require(expectedUpdates["checkpoint-orbital-default"]==[52,231]&&expectedUpdates["checkpoint-north-green"]==[220,327,1000,1174],"actual requested source checkpoint updates")
        try require(count==6979&&updates==15&&seeded==3&&rewards==2&&passes==2&&npc==6&&knocks==4&&refused==4&&rollback==2&&changes==2&&queryCases==145&&success==129&&missing==16&&missingCenter==2&&missingGradient==14&&queryCount==130&&fallback==21&&cached==108&&ties==2&&signed==1&&solidRejections==0&&unsafeMissing==1&&stale==132&&errors.trafficNumbers==17678&&errors.trafficExact==errors.trafficNumbers&&errors.traffic==0&&errors.trafficStateWords==4470444,"missing source witness \(count)/\(updates)/\(seeded)/\(rewards)/\(passes)/\(npc)/\(knocks)/\(refused)/\(rollback)/\(changes)/\(queryCases)/\(success)/\(missing)/\(missingCenter)/\(missingGradient)/\(cached)/\(fallback)/\(ties)/\(signed)/\(stale)")
        times.sort();selectTimes.sort();func percentile(_ a:[Double],_ f:Double)->Double{a[Int(Double(a.count-1)*f)]}
        print("\(count) independent real-source native City ticks; \(updates) original checkpoint acquisitions, \(seeded) original travel seeds, \(rewards) GreenStart, \(passes) actual close passes, \(npc) NPC impacts, \(knocks) street knocks, \(changes) active window changes; original checkpoint ticks52/231/220/327/1000/1174 exact")
        print("\(errors.comparisons) original source physical comparisons/\(errors.exact) exact; max pose \(errors.pose), floor \(errors.ground), controls \(errors.controls), tyres \(errors.tyres), force \(errors.forces), wall \(errors.wall), traffic \(errors.traffic); \(errors.trafficStateWords) exact traffic ledger words, \(errors.trafficNumbers)/\(errors.trafficExact) traffic numeric checks, \(count+oracle.traces.count) exact source checkpoint/green clocks and histories")
        print("\(queryCases) actual City.recoveryPoint selection witnesses, \(success) matched source points (\(cached) cached, \(fallback) fallback), \(queryCount) exact lazy source safety query counts, \(ties) strict equal-cost tie omissions, \(signed) signed-zero points, \(solidRejections) successful-search unsafe candidate rejections, \(unsafeMissing) actual unsafe cached stop rejected before unavailable fallback; \(missing) exact missing physical queries refused twice (\(missingCenter) center/\(missingGradient) gradient), \(stale) stale receipt rejections; no actual warp")
        print("Five source ground-ramp expanded extents disjoint; actual missing acquisition52, downstream NPC1325 and street203 atomic, \(refused) unrelated actual source branches refused twice; initial unsafe stored stop is revalidated and missing z−1 floor sample refused; native point receipt is read-only")
        print("Host p50/p95 step \(percentile(times,0.5))/\(percentile(times,0.95)) ms n=\(times.count); successful recovery search \(percentile(selectTimes,0.5))/\(percentile(selectTimes,0.95)) ms n=\(selectTimes.count); one 26896 B active physical height payload and \(MemoryLayout<CityCheckpointHistory>.stride) B checkpoint history stride, no mobile measurement")
    }

    @MainActor private static func greenChecks(archive:CityTileArchive,oracle:Oracle,registry:CityTrafficRegistry,legacyData:Data)throws{
        let reference=PassReferenceTrig.node24LinuxX64,east=CityTileGrid.scopeIDs,west=[169,170,187,188],traffic=CitySessionTrafficPolicy.qualifiedLocal(registry)
        let policy=CitySessionGreenStartPolicy.qualifiedLocalStock
        guard let witnesses=oracle.greenWitnesses else{throw Fail("missing actual source GreenStart direct witnesses")}
        let kernel=try CityGreenStartKernel(referenceTrig:reference,warp:1)
        try require(CityGreenStartKernel.sourceRevision==oracle.sourceRevision&&CityGreenStartKernel.sourceTree==oracle.sourceTree,"exact fixed source identity")
        try require(CityGreenStartKernel.junctions.count==22&&witnesses.junctions.count==22,"entire original immutable junction table")
        for (a,b) in zip(CityGreenStartKernel.junctions,witnesses.junctions){
            try require(a.x==b.x&&a.z==b.z&&a.delay.bitPattern==b.delay.bitPattern,"exact source junction delay/identity \(a) vs \(b)")
        }
        for (i,p) in witnesses.phases.enumerated(){
            try require(CityGreenStartKernel.signalAt(p.time,delay:p.delay,across:p.across).rawValue==p.state,"original signal phase boundary \(i)/\(p.time)/\(p.delay)/\(p.across)")
        }
        var directCount=0,directRewards=0,directTimes=[Double]()
        for trace in witnesses.traces{
            var history=CityGreenStartHistory()
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),now=history.clock+CityGreenStartKernel.dt,begin=DispatchTime.now().uptimeNanoseconds
                // Pure input-component trials: deliberately chosen inputs,
                // real source state follows from those inputs alone. These
                // are not advertised as driven trajectories.
                let next=try kernel.candidate(row.input,history:history,clock:now)
                directTimes.append(Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6)
                try require(row.history.matches(next.history),label+" exact original direct history \(next.history) vs \(row.history)")
                try require(next.tank.bitPattern==row.tank.bitPattern&&next.empty==row.empty,label+" exact direct source reward/tank/empty")
                directCount+=1;directRewards+=next.history.count-history.count;history=next.history
            }
        }
        try require(directCount==8255&&directRewards==4&&witnesses.phases.count==2376,"missing exact original direct sequence/phase branches")
        for scope in [CityVehicleSupportScope.otherVehicle,.otherPreset,.prototype,.ridge,.online,.adrenaline,.looseTrail]{
            do{_=try CityGreenStartKernel(scope:scope,referenceTrig:reference,warp:1);throw Fail("foreign GreenStart scope admitted \(scope)")}
            catch CityGreenStartError.unsupportedScope{}
        }
        do{_=try CityGreenStartKernel(referenceTrig:.platform,warp:1);throw Fail("platform math silently enabled") }catch CityGreenStartError.unsupportedScope{}
        do{_=try CityGreenStartKernel(referenceTrig:reference,warp:2);throw Fail("unqualified warp enabled") }catch CityGreenStartError.unsupportedScope{}
        let fresh=CityGreenStartHistory(),input=witnesses.traces[0].rows[0].input,dt=CityGreenStartKernel.dt
        let first=try kernel.candidate(input,history:fresh,clock:dt)
        for t in [0,dt*2,Double.nan,Double.infinity]{
            do{_=try kernel.candidate(input,history:fresh,clock:t);throw Fail("invalid stage clock \(t)") }catch CityGreenStartError.invalidClock{}
        }
        do{_=try kernel.candidate(input,history:first.history,clock:dt);throw Fail("duplicate committed stage clock") }catch CityGreenStartError.invalidClock{}
        do{_=try kernel.candidate(input,history:fresh,clock:dt,dt:1.0/60);throw Fail("variable direct dt") }catch CityGreenStartError.invalidClock{}
        for (x,z,azimuth,v,tank) in [(200.0,138.0,0.0,0.0,0.5),(Double.nan,138,0,0,0.5),(0,138,4,0,0.5),(0,138,0,-0.01,0.5),(0,138,0,0,1.001)]{
            let bad=CityGreenStartInput(x:x,z:z,azimuth:azimuth,v:v,reverse:false,airborne:false,boost:0,brake:0,tank:tank,empty:false)
            do{_=try kernel.candidate(bad,history:fresh,clock:dt);throw Fail("invalid direct input admitted") }catch CityGreenStartError.invalidInput{}
        }
        try require(try kernel.candidate(input,history:fresh,clock:dt)==first,"failed pure source candidate changed initial history")
        // Historical policy is explicitly still absent by default; new
        // source travel starts need the separate stage authority.
        let legacy=try CityTileArchive(data:legacyData),old=try CityVehicleSession(archive:legacy)
        try require(old.snapshot.greenStartHistory==nil,"legacy default active")
        let prior=try CityVehicleSession(archive:archive,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:traffic)
        try require(prior.snapshot.greenStartHistory==nil,"X21 traffic policy implicitly enabled GreenStart")
        do{_=try CityVehicleSession(archive:archive,start:.signalNorth,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:traffic);throw Fail("new source start without GreenStart authority") }catch CityGreenStartError.unsupportedScope{}
        do{_=try CityVehicleSession(archive:archive,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,greenStartPolicy:policy);throw Fail("stage without authenticated traffic clock") }catch CityGreenStartError.unsupportedScope{}
        do{_=try CityVehicleSession(archive:archive,referenceTrig:reference,trafficPolicy:traffic,greenStartPolicy:policy);throw Fail("stage without qualified wall source owner") }catch CityGreenStartError.unsupportedScope{}
        do{_=try CityVehicleSession(archive:legacy,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,greenStartPolicy:policy);throw Fail("legacy world enabled reward scope") }catch CityGreenStartError.unsupportedScope{}
        func owner(_ start:CitySessionStart,_ tiles:[Int],street:CitySessionStreetPolicy = .qualifiedLocalProps)throws->CityVehicleSession{
            try CityVehicleSession(archive:archive,start:start,tiles:tiles,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:street,trafficPolicy:traffic,greenStartPolicy:policy)
        }
        func frozen(_ s:CityVehicleSession,_ a:CitySessionSnapshot,_ label:String)throws{
            try require(s.snapshot==a&&s.wheelHistory(lease:s.lease)==a.patch&&s.trafficHistory(lease:s.lease)==a.trafficHistory&&s.streetHistory(lease:s.lease)==a.streetHistory&&s.greenStartHistory(lease:s.lease)==a.greenStartHistory,label+" partial wheel/terrain/traffic/street/green/time/fuel commit")
        }
        var errors=ErrorCounts(),count=0,rewards=0,trafficPasses=0,npc=0,knocks=0,refused=0,acquired=0,armed=0,cooldown=0,missing=0,seams=0
        var times=[Double](),rewardTimes=[Double]()
        for trace in oracle.traces{
            let tiles=trace.start == .trafficOncomingPass ? west:east
            let session=try owner(trace.start,tiles),lease=session.lease
            let retry=trace.name=="green-north-reward" ? try owner(trace.start,tiles):nil
            try errors.compare(session.snapshot,trace.initial,trace.name+"/initial",tower:true,localStreet:true,localTraffic:true,localGreen:true)
            var tile=try CityTileGrid.owner(session.snapshot.pose.body.x,session.snapshot.pose.body.z)
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),old=session.snapshot
                guard let history=old.greenStartHistory,let stage=row.greenStage,let npcStage=row.trafficStage else{throw Fail(label+" actual source stage missing")}
                let x=old.pose.body.x,wanted=x < -105 ? west:x > -95 ? east:session.tileIDs
                if session.tileIDs != wanted{_=try session.admit(wanted,lease:lease);try frozen(session,old,label+" admission")}
                let begin=DispatchTime.now().uptimeNanoseconds
                let result:CitySessionSnapshot
                do{result=try session.step(row.command,lease:lease)}catch{throw Fail(label+" unexpected source refusal: \(error)")}
                let elapsed=Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6;times.append(elapsed)
                try errors.compare(result,row.expected,label,tower:true,localStreet:true,localTraffic:true,localGreen:true);count+=1
                try frozen(session,result,label+" committed authority")
                guard let g=result.greenStartHistory else{throw Fail(label+" missing committed green history")}
                let now=try CityTileGrid.owner(result.pose.body.x,result.pose.body.z);if now != tile{tile=now;seams+=1}
                try require(session.residentHeightBytes==26896,label+" one bounded decoded height payload")
                try require(stage.history.matches(g)&&stage.clock==result.pose.time&&g.clock==result.trafficHistory?.clock, label+" single authoritative traffic clock")
                try require(result.controls.assists.tank==stage.tank&&result.controls.assists.empty==stage.empty,label+" source post-green reward feeds next controls")
                // Source observation is checked after the native tick,
                // not an intermediate input to the native feedback run.
                try require(stage.input.tank==npcStage.output.tank&&stage.input.empty==npcStage.output.empty&&stage.input.v==row.expected.pose.body.v&&stage.input.reverse==row.expected.pose.reverse,label+" actual source post-traffic/street seam")
                try require(result.streetEffects.map(\.id)==row.streetIDs&&row.wallIDs==(result.wallStrike.map{[$0.serial]} ?? []),label+" preceding source contacts unchanged")
                if history.stop==nil&&g.stop != nil{acquired+=1}
                if !history.armed&&g.armed{armed+=1}
                if g.clock<history.until{cooldown+=1}
                if g.count>history.count{
                    try require(g.count==history.count+1&&history.stop==120&&history.armed&&g.stop==nil&&g.armed&&g.until==result.pose.time+3.5&&g.warp==1&&g.at==history.at,label+" exact completed red stop reward")
                    try require(stage.input.tank==0.7267676767676668&&result.controls.assists.tank==0.8867676767676669 && !result.controls.assists.empty,label+" actual source unsaturated .16 reward")
                    try require((trace.name=="green-north-reward"&&i==949&&g.across==false)||(trace.name=="green-across-reward"&&i==2407&&g.across==true),label+" genuine original launch tick and phase direction")
                    rewards+=1;rewardTimes.append(elapsed)
                }
                if trace.name=="green-north-reward"&&i==950{try require(result.controls.assists.tank==0.8873232323232224,label+" genuine next fixed-step recharge from committed .16")}
                trafficPasses+=result.closePasses-old.closePasses;npc+=(result.trafficHistory?.destroyed ?? 0)-(old.trafficHistory?.destroyed ?? 0);knocks+=result.streetEffects.count
                if let retry{
                    if retry.tileIDs != wanted{_=try retry.admit(wanted,lease:retry.lease)}
                    if i==949{
                        let before=retry.snapshot
                        try require(before.ticks==949&&before.greenStartHistory?.count==0&&before.greenStartHistory?.armed==true&&before.greenStartHistory?.stop==120,label+" actual armed source before reward transaction")
                        _=try retry.admit([169,170,171,187],lease:retry.lease)
                        for _ in 0..<2{
                            do{_=try retry.step(row.command,lease:retry.lease);throw Fail(label+" missing actual ground advanced reward") }catch CityTileError.unavailableTile{}
                            try frozen(retry,before,label+" missing ground")
                        }
                        do{_=try retry.admit([169,170,171,187,188],lease:retry.lease);throw Fail(label+" overcap admitted") }catch CityTileError.invalidWindow{}
                        _=try retry.admit(wanted,lease:retry.lease)
                        try retry.pause(lease:retry.lease)
                        do{_=try retry.step(row.command,lease:retry.lease);throw Fail(label+" paused reward") }catch CitySessionError.paused{}
                        try frozen(retry,before,label+" paused");try retry.resume(lease:retry.lease)
                        do{_=try retry.step(row.command,lease:lease);throw Fail(label+" foreign reward lease") }catch CitySessionError.unavailableOwner{}
                        do{_=try retry.step(row.command,lease:retry.lease,dt:1.0/60);throw Fail(label+" invalid reward clock") }catch CitySessionError.invalidTime{}
                        do{_=try retry.step(.init(steer:.nan,throttle:1,brake:0,handbrake:0,nitro:false),lease:retry.lease);throw Fail(label+" invalid reward input") }catch CityMotionError.invalidCommand{}
                        try frozen(retry,before,label+" rejected reward");missing+=1
                    }
                    let recovered=try retry.step(row.command,lease:retry.lease)
                    try require(recovered==result,label+" uninterrupted and paused/evicted/retried actual native owner differ")
                    try frozen(retry,result,label+" retried")
                }
            }
            if let stop=trace.blocked{
                let before=session.snapshot
                try require(before.ticks+1==stop.tick,trace.name+" original fatal tick")
                for _ in 0..<2{
                    do{_=try session.step(stop.command,lease:lease);throw Fail(trace.name+" accepted unsupported source")}
                    catch CityWallError.unsupportedRounded(let serial){try require(stop.reason=="rounded"&&stop.wallIDs==[serial],trace.name+" actual rounded source")}
                    catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge"&&stop.sourceRidge>0,trace.name+" actual ridge")}
                    catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight"&&stop.sourceAirborne,trace.name+" actual flight")}
                    catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock"&&stop.burn>0,trace.name+" actual line lock")}
                    catch{throw Fail(trace.name+" expected "+stop.reason+", got \(error)")}
                    try frozen(session,before,trace.name+" unsupported")
                };refused+=1
            }
            let end=session.snapshot
            _=try session.retire(lease:lease)
            try require(session.snapshot==end&&session.residentHeightBytes==0,trace.name+" retire changed historical snapshot or retained terrain")
            do{_=try session.greenStartHistory(lease:lease);throw Fail(trace.name+" retired green ledger authorized") }catch CitySessionError.unavailableOwner{}
            do{_=try session.step(.init(steer:0,throttle:0,brake:0,handbrake:0,nitro:false),lease:lease);throw Fail(trace.name+" retired stage advanced") }catch CitySessionError.unavailableOwner{}
            if let retry{_=try retry.retire(lease:retry.lease)}
        }
        // Genuine previous source combined sequence: two parked hits are
        // committed. The third parked hit and first street knock collide
        // at tick203. A no-street-policy owner must refuse them both and
        // must not advance GreenStart history or the current source clock.
        let combined=oracle.traces[5],rejecting=try owner(combined.start,east,street:.refuseContacts)
        for row in combined.rows.prefix(202){_=try rejecting.step(row.command,lease:rejecting.lease)}
        let before=rejecting.snapshot
        try require(before.ticks==202&&before.trafficHistory?.destroyed==2&&before.greenStartHistory?.clock==before.pose.time&&before.greenStartHistory?.count==0,"actual post-two-impact history before combined refusal")
        for _ in 0..<2{
            do{_=try rejecting.step(combined.rows[202].command,lease:rejecting.lease);throw Fail("downstream street refusal advanced GreenStart") }catch CitySessionError.unsupportedStreetContact(let id){try require(id==11294,"actual first local collider ID")}
            try frozen(rejecting,before,"actual tick203 downstream refusal")
        }
        _=try rejecting.retire(lease:rejecting.lease)
        try require(count==6484&&rewards==2&&trafficPasses==1&&npc==3&&knocks==1&&refused==4&&missing==1&&acquired>4&&armed>=4&&cooldown>300&&seams>0,"missing exact native/source GreenStart witnesses \(count)/\(rewards)/\(trafficPasses)/\(npc)/\(knocks)/\(refused)/\(missing)/\(acquired)/\(armed)/\(cooldown)/\(seams)")
        times.sort();directTimes.sort();rewardTimes.sort();func percentile(_ a:[Double],_ f:Double)->Double{a[Int(Double(a.count-1)*f)]}
        print("\(count) independent real-source native City ticks; \(rewards) actual .16 standing-launch rewards at950 and2408, \(acquired) acquired stops, \(armed) arm transitions, \(cooldown) cooldown ticks, early/late false starts, \(trafficPasses) actual traffic pass, \(npc) NPC impacts, \(knocks) street knock, \(seams) seams")
        print("\(errors.comparisons) original physical comparisons/\(errors.exact) exact; max pose \(errors.pose), floor \(errors.ground), controls \(errors.controls), tyres \(errors.tyres), force \(errors.forces), wall \(errors.wall), traffic \(errors.traffic); \(errors.trafficStateWords) exact traffic ledger words, \(errors.trafficNumbers)/\(errors.trafficExact) traffic numeric checks; \(count+oracle.traces.count) exact green histories/fuel/clock")
        print("22 exact original junctions, \(witnesses.phases.count) direct phase boundary samples, \(directCount) standalone actual GreenStart method input/state cases, \(directRewards) direct source rewards (not driving); actual armed reward missing terrain/invalid/foreign/paused exact native retry, downstream combined source tick203 atomic refusal, \(refused) other source branches refused twice; legacy default off")
        print("Host p50/p95 full tick \(percentile(times,0.5))/\(percentile(times,0.95)) ms n=\(times.count); pure direct stage \(percentile(directTimes,0.5))/\(percentile(directTimes,0.95)) ms n=\(directTimes.count); reward tick p50/p95 \(percentile(rewardTimes,0.5))/\(percentile(rewardTimes,0.95)) ms n=\(rewardTimes.count); single active 26896 terrain bytes, \(MemoryLayout<CityGreenStartHistory>.stride) B native history stride; no app or phone measurement")
    }

    @MainActor private static func trafficChecks(archive:CityTileArchive,oracle:Oracle,registry:CityTrafficRegistry,legacyData:Data)throws{
        let reference=PassReferenceTrig.node24LinuxX64,east=CityTileGrid.scopeIDs,west=[169,170,187,188]
        let policy=CitySessionTrafficPolicy.qualifiedLocal(registry)
        let legacy=try CityTileArchive(data:legacyData)
        let omitted=try CityVehicleSession(archive:legacy)
        try require(omitted.snapshot.trafficHistory==nil&&omitted.snapshot.closePasses==0,"historical default must not allocate/activate traffic")
        do{_=try CityVehicleSession(archive:legacy,trafficPolicy:policy);throw Fail("legacy archive activated traffic") }catch CityTrafficError.unsupportedScope{}
        do{_=try CityVehicleSession(archive:archive,start:.trafficWestTruck,referenceTrig:reference);throw Fail("new start without explicit traffic authority") }catch CityTrafficError.unsupportedScope{}
        do{_=try CityVehicleSession(archive:archive,referenceTrig:.platform,trafficPolicy:policy);throw Fail("unqualified traffic reference accepted") }catch CityTileError.unsupportedSource{}
        var errors=ErrorCounts(),count=0,hits=0,passes=0,knocks=0,curb=0,reverse=0,seams=0,changes=0,missing=0,refused=0,wall=0,wallHits=0,selected=0,combined=0,trafficCurb=0,postTrafficRates=0,passFeedback=0,comboResets=0
        var times=[Double](),contactTimes=[Double](),sourceIDs=Set<Int>()
        for trace in oracle.traces{
            let startWest=trace.start == .trafficOncomingPass||trace.start == .trafficSameDirectionPass||trace.start == .towerGraded
            let initial=startWest ? west:east
            let session=try CityVehicleSession(archive:archive,start:trace.start,tiles:initial,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:policy)
            let lease=session.lease
            // Independent real native fully admitted feedback owner for the
            // miss/re-admission run. No source states feed either owner.
            let continuous=trace.start == .trafficWestReverse ? try CityVehicleSession(archive:archive,start:trace.start,tiles:initial,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:policy):nil
            try errors.compare(session.snapshot,trace.initial,trace.name+"/initial",tower:true,localStreet:true,localTraffic:true)
            var tile=try CityTileGrid.owner(session.snapshot.pose.body.x,session.snapshot.pose.body.z)
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),old=session.snapshot
                guard let oldTraffic=old.trafficHistory,let stage=row.trafficStage else{throw Fail(label+" actual source traffic stage required")}
                let x=old.pose.body.x,wanted=x < -105 ? west:x > -95 ? east:session.tileIDs
                if session.tileIDs != wanted{
                    _=try session.admit(wanted,lease:lease);changes+=1
                    try require(session.snapshot==old&&session.wheelHistory(lease:lease)==old.patch&&session.streetHistory(lease:lease)==old.streetHistory&&session.trafficHistory(lease:lease)==oldTraffic,label+" admission mutated actual committed state")
                }
                if let continuous,continuous.tileIDs != wanted{_=try continuous.admit(wanted,lease:continuous.lease)}
                if trace.start == .trafficWestReverse && i==1324{
                    // Source actual NPC171 is in a missing western tile;
                    // the player's current center/previous/ground/wheel
                    // reads remain available. Proven by the typed stage
                    // refusal AFTER the actual wheel candidate exists.
                    try require(oldTraffic.destroyed==3&&wanted==west,label+" original three committed moving hits before eviction")
                    _=try session.admit(east,lease:lease)
                    for _ in 0..<2{
                        do{_=try session.step(row.command,lease:lease);throw Fail(label+" missing actual NPC terrain advanced session") }catch CitySessionError.missingTrafficTerrain{}
                        try require(session.snapshot==old&&session.wheelHistory(lease:lease)==old.patch&&session.streetHistory(lease:lease)==old.streetHistory&&session.trafficHistory(lease:lease)==oldTraffic,label+" missing NPC terrain partially committed wheel/traffic/clock/controls/props")
                    }
                    do{_=try session.admit([169,170,171,187,188],lease:lease);throw Fail(label+" active cap widened") }catch CityTileError.invalidWindow{}
                    if let continuous{do{_=try session.admit(west,lease:continuous.lease);throw Fail(label+" foreign traffic lease admission") }catch CitySessionError.unavailableOwner{}}
                    try require(session.snapshot==old&&session.wheelHistory(lease:lease)==old.patch&&session.trafficHistory(lease:lease)==oldTraffic,label+" failed admission changed traffic owner")
                    _=try session.admit(west,lease:lease);missing+=1
                }
                let begin=DispatchTime.now().uptimeNanoseconds
                let got:CitySessionSnapshot
                do{got=try session.step(row.command,lease:lease)}catch{throw Fail(label+" unexpected source traffic refusal: \(error)")}
                let elapsed=Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6;times.append(elapsed)
                if let continuous{
                    let same=try continuous.step(row.command,lease:continuous.lease)
                    try require(got==same&&session.wheelHistory(lease:lease)==continuous.wheelHistory(lease:continuous.lease)&&session.trafficHistory(lease:lease)==continuous.trafficHistory(lease:continuous.lease),label+" missing-NPC retry differs from uninterrupted native owner")
                }
                // Only raw actual command fed step; all source witnesses
                // are read below, after native complete tick publication.
                try errors.compare(got,row.expected,label,tower:true,localStreet:true,localTraffic:true);count+=1
                try require(session.wheelHistory(lease:lease)==got.patch&&session.streetHistory(lease:lease)==got.streetHistory&&session.trafficHistory(lease:lease)==got.trafficHistory,label+" one actual patch/street/traffic authority")
                try require(session.residentHeightBytes==26896,label+" bounded active height payload")
                guard let h=got.trafficHistory else{throw Fail(label+" missing committed traffic state")}
                try require(h.clock==got.pose.time&&stage.clock==got.pose.time,label+" local original traffic clock")
                try errors.numbers([old.pose.body.x,old.pose.body.z],[stage.previousX,stage.previousZ],label+" actual prior committed source center",stage:\.traffic)
                try require(row.wallIDs==(got.wallStrike.map{[$0.serial]} ?? [])&&row.streetIDs==got.streetEffects.map(\.id),label+" ordered wall/street events")
                if stage.outerComboReset{
                    try require(h.combo==0&&h.reward==stage.history.reward&&h.until==stage.history.until&&h.serial==stage.history.serial,label+" source outer wall reset clears only combo")
                    if stage.history.combo>0{
                        try require(trace.name=="traffic-pass-then-wall-reset"&&i==508&&oldTraffic.combo==1&&h.reward==14&&h.until==8.149999999999997&&h.serial==1&&h.destroyed==oldTraffic.destroyed&&got.wallStrike?.serial==474&&got.wallHistory.gameHits==old.wallHistory.gameHits+1,label+" genuine source counted wall then live pass-combo-only reset")
                        comboResets+=1
                    }
                }else{try require(h.combo==stage.history.combo,label+" unrequested source traffic combo reset")}
                let n=h.destroyed-oldTraffic.destroyed,r=h.serial-oldTraffic.serial
                hits+=n;passes+=r;knocks+=got.streetEffects.count
                if n>0||r>0{contactTimes.append(elapsed)}
                if n>0{
                    for burst in h.bursts.suffix(n){sourceIDs.insert(burst.id)}
                    try require(got.tyres.suspension.heaveRate==got.pose.body.heaveRate&&got.tyres.suspension.pitchRate==got.pose.body.pitchRate&&got.tyres.suspension.rollRate==got.pose.body.rollRate,label+" actual traffic/suspension history feeds next step")
                    try require(stage.input.support.strutRate==stage.output.support.strutRate,label+" actual source stale strutRate")
                    try errors.numbers([got.pose.body.strutRate],[stage.input.support.strutRate],label+" retained authoritative wheel strutRate",stage:\.traffic)
                    if got.pose.body.kerbLift>0{trafficCurb+=1}
                    if !got.streetEffects.isEmpty{combined+=1}
                    if got.pose.body.heaveRate != stage.input.support.heaveRate{postTrafficRates+=1}
                }
                if trace.start == .trafficWestTruck&&i==284{
                    try require(h.destroyed==1&&h.bursts.first?.id==209&&got.pose.body.roadPulse==2 && !got.pose.body.roadSound&&got.pose.body.kerbLift>0,label+" original source X19 moving truck plus actual curb")
                }
                if trace.start == .trafficOncomingPass&&i==197{
                    try require(r==1&&h.reward==14&&got.closePasses==1&&stage.input.tank==0.8019191919191935&&stage.output.tank==0.9419191919191935,label+" actual source nonsaturated clean-pass reward")
                    try errors.numbers([got.controls.assists.tank],[0.9419191919191935],label+" actual post-reward committed tank",stage:\.controls)
                    passFeedback+=1
                }
                if trace.start == .trafficOncomingPass&&i==198{
                    try require(got.controls.assists.tank>old.controls.assists.tank&&stage.input.tank==0.942474747474749&&stage.input.tank==stage.output.tank,label+" first actual next-tick reward feedback/recharge retained")
                    try errors.numbers([old.controls.assists.tank,got.controls.assists.tank],[0.9419191919191935,0.942474747474749],label+" actual source next-tick tank",stage:\.controls)
                    passFeedback+=1
                }
                if trace.start == .trafficCombined&&i==202{
                    try require(oldTraffic.destroyed==2&&h.destroyed==3&&h.bursts.last?.id==320&&got.streetEffects.map(\.id)==[11294]&&got.streetHistory.total==1,label+" genuine same-tick traffic then street")
                    try require(stage.input.support.v==stage.output.support.v&&got.pose.body.v<stage.output.support.v,label+" actual source jolt uses PRE-street velocity")
                    try errors.numbers([got.pose.body.roadKick,got.pose.body.roadSide],[stage.output.support.roadKick,stage.output.support.roadSide],label+" source post-traffic road pulse carried through street",stage:\.traffic)
                }
                if got.wallStrike != nil{wall+=1};if got.wallHistory.gameHits>old.wallHistory.gameHits{wallHits+=1}
                if row.different==true{try require(got.ground != row.resampled!.support&&got.patch.selectedGround==got.ground,label+" actual selected pre-wall ground retained through traffic");selected+=1}
                if got.pose.body.kerbLift>0{curb+=1};if got.pose.reverse{reverse+=1}
                let next=try CityTileGrid.owner(got.pose.body.x,got.pose.body.z);if next != tile{seams+=1;tile=next}
                if i%150==80{
                    let frozen=got;try session.pause(lease:lease)
                    do{_=try session.step(row.command,lease:lease);throw Fail(label+" paused traffic stage advanced") }catch CitySessionError.paused{}
                    try require(session.snapshot==frozen&&session.wheelHistory(lease:lease)==frozen.patch&&session.trafficHistory(lease:lease)==frozen.trafficHistory,label+" pause altered traffic clock/patch")
                    try session.resume(lease:lease)
                }
            }
            if let stop=trace.blocked{
                let frozen=session.snapshot;try require(frozen.ticks+1==stop.tick,trace.name+" source refusal exact tick")
                for _ in 0..<2{
                    do{_=try session.step(stop.command,lease:lease);throw Fail(trace.name+" opted-in traffic broadened unrelated unsupported branch")}
                    catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock"&&stop.burn>0,trace.name+" actual line lock")}
                    catch CityWallError.unsupportedRounded(let serial){try require(stop.reason=="rounded"&&stop.wallIDs==[serial],trace.name+" actual rounded wall")}
                    catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge"&&stop.sourceRidge>0,trace.name+" actual ridge")}
                    catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight"&&stop.sourceAirborne,trace.name+" actual flight")}
                    try require(session.snapshot==frozen&&session.wheelHistory(lease:lease)==frozen.patch&&session.streetHistory(lease:lease)==frozen.streetHistory&&session.trafficHistory(lease:lease)==frozen.trafficHistory,trace.name+" partial traffic/patch/pose state on unsupported branch")
                };refused+=1
            }
            let frozen=session.snapshot;_=try session.retire(lease:lease)
            try require(session.residentHeightBytes==0&&session.snapshot==frozen,trace.name+" retired authority retained active heights")
            do{_=try session.trafficHistory(lease:lease);throw Fail(trace.name+" retired traffic history authorized") }catch CitySessionError.unavailableOwner{}
            if let continuous{_=try continuous.retire(lease:continuous.lease)}
        }
        // Actual post-traffic candidate followed by actual first source
        // STREET refusal at combined tick203, after two committed parked
        // impacts and no prior street touches. Do not compare source
        // StreetState time against the intentionally omitted local ledger.
        guard let trace=oracle.traces.first(where:{$0.start == .trafficCombined})else{throw Fail("missing actual downstream source contact")}
        let refusing=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,trafficPolicy:policy)
        let token=refusing.lease;var refusalErrors=ErrorCounts()
        for row in trace.rows.prefix(202){
            let got=try refusing.step(row.command,lease:token)
            try refusalErrors.compare(got,row.expected,"actual traffic-only before combined refusal/\(got.ticks)",tower:true,localTraffic:true)
        }
        let frozen=refusing.snapshot,stop=trace.rows[202]
        try require(frozen.trafficHistory?.destroyed==2&&frozen.streetHistory.total==0&&stop.expected.trafficHistory?.destroyed==3&&stop.streetIDs==[11294],"actual two parked hits then candidate third plus bollard11294")
        for _ in 0..<2{
            do{_=try refusing.step(stop.command,lease:token);throw Fail("downstream street refusal committed candidate third traffic hit")}
            catch CitySessionError.unsupportedStreetContact(let id){try require(id==11294,"actual source first street contact ID")}
            try require(refusing.snapshot==frozen&&refusing.wheelHistory(lease:token)==frozen.patch&&refusing.trafficHistory(lease:token)==frozen.trafficHistory&&refusing.streetHistory(lease:token)==frozen.streetHistory,"downstream street refusal partially committed traffic/patch/clock/controls")
        }
        _=try refusing.retire(lease:token)
        try require(count==4761&&hits==8&&passes==3&&knocks==6&&wall==129&&wallHits==2&&selected==129&&missing==1&&refused==4&&combined==1&&trafficCurb>=1&&curb==1876&&reverse==1674&&postTrafficRates==8&&passFeedback==4&&comboResets==1&&errors.trafficNumbers==14352&&errors.trafficExact==errors.trafficNumbers&&errors.traffic==0&&errors.trafficStateWords==3049947&&errors.trafficEvents==966&&errors.trafficZeroWords==338&&sourceIDs==Set([209,198,201,321,316,318,320])&&seams>=4&&changes>=4,"missing actual closed-loop traffic source receipts \(count) \(hits) \(passes) \(knocks) \(wall) \(wallHits) \(selected) \(missing) \(refused) \(combined) \(trafficCurb) \(curb) \(reverse) \(postTrafficRates) \(passFeedback) \(comboResets) \(sourceIDs) \(seams) \(changes)")
        times.sort();contactTimes.sort();func percentile(_ a:[Double],_ f:Double)->Double{a[Int(Double(a.count-1)*f)]}
        print("\(count) independent native source full traffic-session feedback ticks; \(hits) actual NPC destructions, \(passes) actual clean passes, \(knocks) street knocks, \(combined) same-tick traffic+street, \(trafficCurb) traffic+curb, \(wall) wall projections/\(wallHits) counted hits, \(selected) selected-floor discrepancies, \(curb) curb, \(reverse) reverse, \(seams) seams, \(changes) live window changes")
        print("\(errors.comparisons) original source physical comparisons, \(errors.exact) exact; max pose \(errors.pose), floor \(errors.ground), controls \(errors.controls), tyres \(errors.tyres), force \(errors.forces), wall \(errors.wall), traffic \(errors.traffic); \(errors.trafficNumbers) traffic values/\(errors.trafficExact) exact, \(errors.trafficStateWords) exact per-entity cooldown/hide words, \(errors.trafficEvents) ordered burst entries, \(errors.trafficZeroWords) signed-zero burst words, \(errors.streetEvents) exact ordered street events, Float32 patch/clock exact")
        print("Actual source truck209@285, nonsaturated tank reward198 and next tick, counted tower474@509 clears only live pass combo, parked320+bollard11294@203 downstream atomic refusal after two committed impacts, original missing live NPC terrain1325 after three moving impacts and identical continuous-owner retry; \(refused) other source branches refused twice; \(refusalErrors.comparisons) traffic-only pre-refusal source comparisons; no app activation")
        print("Host full native tick CPU p50/p95 \(percentile(times,0.5))/\(percentile(times,0.95)) ms n=\(times.count); contact tick p50/p95 \(percentile(contactTimes,0.5))/\(percentile(contactTimes,0.95)) ms n=\(contactTimes.count); one bounded decoded height payload 26896 bytes, no phone FPS")
    }

    @MainActor private static func streetChecks(archive:CityTileArchive,oracle:Oracle)throws{
        var errors=ErrorCounts(),count=0,refused=0,projections=0,selected=0,knocks=0,suppressed=0,expiredRehits=0,heavy=0,
            curbStreet=0,combined=0,multi=0,reverse=0,seams=0,stationary=0,cleaned=0,wallHits=0
        var kinds=Set<String>(),times=[Double](),contactTimes=[Double]()
        let reference=PassReferenceTrig.node24LinuxX64
        do{_=try CityVehicleSession(archive:archive,streetPolicy:.qualifiedLocalProps);throw Fail("unqualified platform street lane accepted")}
        catch CityStreetResponseError.unsupportedScope{}
        let external=try CityContactOwner(archive:archive,capacity:4),externalLease=external.begin()
        _=try external.admit(CityTileGrid.scopeIDs,lease:externalLease)
        for trace in oracle.traces{
            let session=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps),lease=session.lease
            try errors.compare(session.snapshot,trace.initial,trace.name+"/initial",tower:true,localStreet:true)
            try require(session.residentHeightBytes==4*CityTileGrid.tileBytes,trace.name+" single bounded active heights")
            var lastKnock=[Int:Double](),tile=try CityTileGrid.owner(session.snapshot.pose.body.x,session.snapshot.pose.body.z)
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),old=session.snapshot,begin=DispatchTime.now().uptimeNanoseconds
                // Only raw source controls feed the actual native session.
                // Every source pose/force/event witness is read afterwards.
                let result:CitySessionSnapshot
                do{result=try session.step(row.command,lease:lease)}catch{throw Fail(label+" unexpected source refusal: "+String(describing:error))}
                let elapsed=Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6
                try errors.compare(result,row.expected,label,tower:true,localStreet:true);count+=1
                try require(try session.wheelHistory(lease:lease)==result.patch && session.streetHistory(lease:lease)==result.streetHistory,label+" actual committed floor/patch/street ledger")
                let ids=result.streetEffects.map(\.id)
                try require(row.streetIDs==ids && row.wallIDs==(result.wallStrike.map{[$0.serial]} ?? []),label+" exact original wall/street ordered contacts \(result.streetEffects.map(\.id))")
                if result.wallStrike != nil{projections+=1};if result.wallHistory.gameHits>old.wallHistory.gameHits{wallHits+=1}
                let now=try CityTileGrid.owner(result.pose.body.x,result.pose.body.z);if now != tile{seams+=1;tile=now}
                if result.pose.reverse{reverse+=1};if result.pose.body.v==0{stationary+=1}
                if result.streetHistory.active.count<old.streetHistory.active.count{cleaned+=1}
                guard let attempted=row.streetAttempts else{throw Fail(label+" missing actual source attempt witness")}
                for id in attempted where !ids.contains(id){
                    try require(old.streetHistory.active.contains(where:{$0.id==id && result.pose.time >= $0.at && result.pose.time-$0.at<CityStreetResponseKernel.restore}),label+" source suppressed a non-live site")
                    suppressed+=1
                }
                if !ids.isEmpty{
                    knocks+=ids.count;contactTimes.append(elapsed)
                    if ids.count>1{multi+=1}
                    if result.pose.body.kerbLift>0{curbStreet+=1}
                    let input=row.preStreet!,b=result.pose.body
                    try errors.numbers([b.x,b.z,b.altitude,b.kerbLift,b.strut,b.strutRate,b.deflection],[input.support.x,input.support.z,input.support.altitude,input.support.kerbLift,input.support.strut,input.support.strutRate,input.support.deflection],label+" unchanged original post-wheel positions/strut",stage:\.pose)
                    for hit in result.streetEffects{
                        if let previous=lastKnock[hit.id]{try require(result.pose.time-previous>=CityStreetResponseKernel.restore,label+" premature site re-hit");expiredRehits+=1}
                        lastKnock[hit.id]=result.pose.time
                        if let site=archive.streetCollider(hit.id){kinds.insert(site.kind)}
                        if hit.heavy{
                            heavy+=1
                            try require(b.heaveRate != input.support.heaveRate && b.roadSound==false && result.tyres.suspension.heaveRate==b.heaveRate,label+" source heavy post-wheel heave feedback and stale strut")
                        }
                    }
                    if result.wallStrike != nil{
                        combined+=1;try require(row.different==true && b.kerbLift>0 && result.patch.selectedGround==result.ground,label+" genuine same-tick wall, selected floor, curb and street")
                    }
                }
                // After a source heavy knock this next actual 120Hz tick
                // must match native suspension driven by the committed
                // post-street rate, not the preceding wheel or JS state.
                if old.streetEffects.contains(where:{$0.heavy}){
                    try require(old.tyres.suspension.heaveRate==old.pose.body.heaveRate,label+" lost previous native source heavy rate")
                }
                if row.different==true{
                    let b=result.pose.body,actual=try external.floor(x:b.x,z:b.z,altitude:b.altitude-b.kerbLift,lease:externalLease),want=row.resampled!
                    try require(actual != result.ground && actual.kind==want.support.kind,label+" replaced original floor after actual street/wall")
                    try errors.numbers([actual.y,actual.gx,actual.gz],[want.y,want.gx,want.gz],label+" corrected-floor diagnostic",stage:\.ground);selected+=1
                }
                times.append(elapsed)
                if i%100==50{
                    try session.pause(lease:lease);let frozen=session.snapshot
                    do{_=try session.step(row.command,lease:lease);throw Fail(label+" advanced source lifetime while paused")}
                    catch CitySessionError.paused{}
                    try require(session.snapshot==frozen&&session.wheelHistory(lease:lease)==frozen.patch&&session.streetHistory(lease:lease)==frozen.streetHistory,label+" paused local ledger or patch changed")
                    try session.resume(lease:lease)
                }
            }
            if let stop=trace.blocked{
                let frozen=session.snapshot
                try require(frozen.ticks+1==stop.tick,trace.name+" original unsupported tick")
                if trace.name=="local-after-combined-line-lock"{
                    try require(frozen.streetHistory.total==1&&frozen.streetHistory.active.first?.id==6100&&frozen.wallHistory.gameHits==1&&frozen.wallStrike?.serial==474&&frozen.patch.selectedGround==frozen.ground,trace.name+" actual committed wall/curb/street state before unsupported next tick")
                }
                for _ in 0..<2{
                    do{_=try session.step(stop.command,lease:lease);throw Fail(trace.name+" accepted unsupported stage")}
                    catch CityWallError.unsupportedRounded(let serial){try require(stop.reason=="rounded"&&stop.wallIDs==[serial],trace.name+" original rounded ID")}
                    catch CityWallError.unsupportedMultiple(let a,let b){try require(stop.reason=="multiple"&&stop.wallIDs==[a,b],trace.name+" original ordered wall IDs")}
                    catch CityWallError.unsupportedTip(let serial){try require(stop.reason=="tip"&&stop.wallIDs==[serial]&&((stop.sourceBankRate ?? 0) != 0 || (stop.sourceEndRate ?? 0) != 0),trace.name+" actual rigid momentum")}
                    catch CityWallError.unsupportedCollider(let serial){try require(stop.reason=="collider"&&stop.wallIDs?.first==serial,trace.name+" actual non-tower ID")}
                    catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge"&&stop.sourceRidge>0,trace.name+" actual ridge")}
                    catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight"&&stop.sourceAirborne,trace.name+" actual flight")}
                    catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock"&&stop.burn>0,trace.name+" actual line lock")}
                    catch{throw Fail(trace.name+" expected \(stop.reason), got \(error)")}
                    try require(session.snapshot==frozen&&session.wheelHistory(lease:lease)==frozen.patch&&session.streetHistory(lease:lease)==frozen.streetHistory,trace.name+" partial state/wall/patch/street commit")
                };refused+=1
            }
            let frozen=session.snapshot
            _=try session.retire(lease:lease)
            try require(session.tileIDs.isEmpty&&session.residentHeightBytes==0,trace.name+" active tile retirement")
            do{_=try session.streetHistory(lease:lease);throw Fail(trace.name+" retired local collision history authorized")}
            catch CitySessionError.unavailableOwner{}
            do{_=try session.step(.init(steer:0,throttle:0,brake:0,handbrake:0,nitro:false),lease:lease);throw Fail(trace.name+" retired street stage advanced")}
            catch CitySessionError.unavailableOwner{}
            try require(session.snapshot==frozen,trace.name+" retired immutable snapshot changed")
        }
        try require(count==8662&&knocks==16&&suppressed==1277&&expiredRehits==3&&heavy==4&&combined==3&&curbStreet==11&&multi==1&&projections==285&&selected==285&&refused==8&&reverse>500&&stationary>4000&&cleaned>=3&&seams>0,"missing actual source closed-loop receipts \(count) \(knocks) \(suppressed) \(expiredRehits) \(heavy) \(combined) \(curbStreet) \(multi) \(projections) \(selected) \(refused) \(reverse) \(stationary) \(cleaned) \(seams)")
        // Both actual same-tick wall/curb/street paths retain the selected
        // pre-wall ground and hit ledger through missing tile and retry.
        let trace=oracle.traces[6],first=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps)
        let continuous=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps)
        for (i,row) in trace.rows.enumerated(){
            let expected=try continuous.step(row.command,lease:continuous.lease)
            if i==26{
                let frozen=first.snapshot
                try require(frozen.streetHistory.total==1&&frozen.streetHistory.active.first?.id==3529&&frozen.wallStrike?.serial==474&&frozen.patch.selectedGround==frozen.ground,"actual wall/curb/street state before eviction")
                _=try first.admit([170,171,189],lease:first.lease)
                do{_=try first.step(row.command,lease:first.lease);throw Fail("missing corrected tile advanced actual street ledger")}
                catch CityTileError.unavailableTile{}
                try require(first.snapshot==frozen&&first.wheelHistory(lease:first.lease)==frozen.patch&&first.streetHistory(lease:first.lease)==frozen.streetHistory,"rejected missing tile changed original committed state")
                _=try first.admit(CityTileGrid.scopeIDs,lease:first.lease)
            }
            let result=try first.step(row.command,lease:first.lease)
            try require(result==expected,"selected corrected wall/curb/street retry differed from uninterrupted native owner")
        }
        let frozen=first.snapshot
        do{_=try first.step(trace.rows[0].command,lease:continuous.lease);throw Fail("foreign street-session lease accepted")}
        catch CitySessionError.unavailableOwner{}
        do{_=try first.step(trace.rows[0].command,lease:first.lease,dt:1.0/60);throw Fail("invalid variable clock accepted")}
        catch CitySessionError.invalidTime{}
        do{_=try first.step(.init(steer:.nan,throttle:0,brake:0,handbrake:0,nitro:false),lease:first.lease);throw Fail("invalid street session command accepted")}
        catch CityMotionError.invalidCommand{}
        try require(first.snapshot==frozen&&first.streetHistory(lease:first.lease)==frozen.streetHistory&&first.wheelHistory(lease:first.lease)==frozen.patch,"invalid/foreign step altered actual street ledger")
        // Street opt-in is independent of tower opt-in. The original lamp
        // is genuinely drivable in the street-only lane; default wall
        // refusal and default street refusal remain separate policies.
        let lamp=oracle.traces[0],streetOnly=try CityVehicleSession(archive:archive,start:lamp.start,referenceTrig:reference,streetPolicy:.qualifiedLocalProps)
        let wallsOnly=try CityVehicleSession(archive:archive,start:lamp.start,referenceTrig:reference,wallPolicy:.qualifiedTowerFaces)
        var streetOnlyErrors=ErrorCounts()
        for (i,row) in lamp.rows.prefix(25).enumerated(){
            let result=try streetOnly.step(row.command,lease:streetOnly.lease)
            try streetOnlyErrors.compare(result,row.expected,"street-only/"+String(i+1),localStreet:true)
            if i<23{_=try wallsOnly.step(row.command,lease:wallsOnly.lease)}
            if i==23{
                let old=wallsOnly.snapshot
                do{_=try wallsOnly.step(row.command,lease:wallsOnly.lease);throw Fail("street enabled implicitly by tower policy")}
                catch CitySessionError.unsupportedStreetContact(let id){try require(id==6033,"real prior lamp boundary")}
                try require(wallsOnly.snapshot==old&&wallsOnly.wheelHistory(lease:wallsOnly.lease)==old.patch&&wallsOnly.streetHistory(lease:wallsOnly.lease)==CityStreetHistory(),"legacy street refusal changed state")
            }
        }
        let noWall=try CityVehicleSession(archive:archive,start:.wallBoundary,referenceTrig:reference,streetPolicy:.qualifiedLocalProps),noWallState=noWall.snapshot
        do{_=try noWall.step(.init(steer:0,throttle:0.4,brake:0,handbrake:0,nitro:false),lease:noWall.lease);throw Fail("street policy enabled wall")}
        catch CityMotionError.unsupportedWall{}
        try require(noWall.snapshot==noWallState&&noWall.streetHistory(lease:noWall.lease)==CityStreetHistory(),"wall refusal advanced local street ledger")
        try require(external.retire(externalLease),"retire read-only test contact oracle")
        times.sort();contactTimes.sort();func percentile(_ a:[Double],_ f:Double)->Double{a[Int(Double(a.count-1)*f)]}
        print("\(count) independent native source street-session feedback ticks; \(knocks) real ordered knocks/\(heavy) heavy/\(multi) simultaneous multi, \(suppressed) actual live-site suppressions, \(expiredRehits) actual expiry re-hits, \(cleaned) cleanup ticks; \(projections) wall projections/\(wallHits) counted hits, \(combined) real same-tick wall/curb/street, \(curbStreet) curb+street, \(selected) actual selected floor discrepancies")
        print("\(errors.comparisons) original source physical comparisons, \(errors.exact) exact; max pose \(errors.pose), floor \(errors.ground), controls \(errors.controls), tyres/suspension \(errors.tyres), forces \(errors.forces), wall history \(errors.wall); \(errors.streetEvents) exact ordered street events, \(errors.streetZeroWords) exact signed-zero words; source patch Float32/cooldown/time exact")
        print("\(refused) unsupported branches refused twice atomically; actual corrected wall/street tile eviction/retry, pause/retirement/foreign and independent legacy wall/street policies exact; street-only 25 source ticks, \(streetOnlyErrors.comparisons) comparisons")
        print("Host full tick CPU p50 \(percentile(times,0.5)) ms, p95 \(percentile(times,0.95)) ms n=\(times.count); street contact tick p50 \(percentile(contactTimes,0.5)) ms p95 \(percentile(contactTimes,0.95)) ms n=\(contactTimes.count); single bounded height payload \(4*CityTileGrid.tileBytes) bytes, no phone FPS")
    }

}
