#if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
import Foundation

/// The sole Stage may retain one of these per *its* Academy generation.
/// No physics, input, view, GPU command, timer or continuation is owned here.
/// One scoped packet is derived only from the actual committed NativeAcademySession.
final class NativeAcademyRenderDomain {
    enum Failure:Error,Equatable {case wrongOwner,staleFrame,nestedFrame,invalidSnapshot,invalidPresentation,unsupportedPool}
    struct Presentation {
        let clock,dream,flow,detail,factor,aspect:Double
        let reverse,eco,reduced,paused:Bool
    }
    struct Vehicle:Equatable {
        let vehicleID,tick:Int
        let time,station,lateral,speed,yaw,roll,pitch,travel,brake,steer:Double
        let location:SIMD3<Double>
        let visible:Bool,coverage:Double
    }
    struct Packet {
        let lesson,tick:Int
        let time:Double
        let frozen:Bool
        let player:Vehicle
        let pace:Vehicle?
        let atmosphere:SoloHighwayAtmosphere
        let presentation:Presentation
        let road:[Float]
        let batches:[String:[SoloHighwaySceneryInstance]]
        let motes,wraithDust:Int
        let distanceM,run,lapPosition,dusk,dustStation,nitro:Double
        let roadRange,abbeyRange:Double
        fileprivate let owner:UUID,serial:UInt64
        fileprivate init(lesson:Int,tick:Int,time:Double,frozen:Bool,player:Vehicle,pace:Vehicle?,atmosphere:SoloHighwayAtmosphere,presentation:Presentation,road:[Float],batches:[String:[SoloHighwaySceneryInstance]],motes:Int,wraithDust:Int,distanceM:Double,run:Double,lapPosition:Double,dusk:Double,dustStation:Double,nitro:Double,roadRange:Double,abbeyRange:Double,owner:UUID,serial:UInt64){
            self.lesson=lesson;self.tick=tick;self.time=time;self.frozen=frozen;self.player=player;self.pace=pace;self.atmosphere=atmosphere;self.presentation=presentation;self.road=road;self.batches=batches;self.motes=motes;self.wraithDust=wraithDust;self.distanceM=distanceM;self.run=run;self.lapPosition=lapPosition;self.dusk=dusk;self.dustStation=dustStation;self.nitro=nitro;self.roadRange=roadRange;self.abbeyRange=abbeyRange;self.owner=owner;self.serial=serial
        }
    }
    static let activeInstances:Set<String>=["coast.palm","coast.lamp","coast.marker","coast.manta","coast.chevron","district.palm","district.portal","district.cliff","district.falls","district.wave","district.tower","district.billboard","district.bubble","abbey.nave","abbey.tower","abbey.arch","fauna.whale","fauna.shoal","wraith.near","wraith.far"]
    let generation:UUID
    let lesson:Int,seed:UInt32,start:SoloHighwayDistrict
    private let ribbon=SoloHighwayRibbon(),life=SoloHighwayLifePlanner()
    private var activeSerial:UInt64?,lastSerial:UInt64=0,lastClock:Double?,lastPlayer:GroundedRideSnapshot?,lastPace:GroundedRideSnapshot?
    private var retired=false
    init(generation:UUID,lesson:Int,seed:UInt32,start:SoloHighwayDistrict)throws {
        guard SoloAcademy.lessons.indices.contains(lesson) else{throw Failure.wrongOwner}
        self.generation=generation;self.lesson=lesson;self.seed=seed;self.start=start
    }
    func retire(){retired=true}
    func validateForEncoding(_ packet:Packet)throws {
        guard !retired,packet.owner==generation,activeSerial==packet.serial else{throw Failure.staleFrame}
    }
    private func checked(_ s:GroundedRideSnapshot,vehicle:Int)throws {
        let q=s.ground,h=s.history,p=q.motion,susp=q.suspension,a=q.assists
        guard q.vehicleID==vehicle,q.handling=="sport",q.tick==h.ticks,q.tick>=0,h.time.isFinite,h.time>=0,
              s.crest==nil,h.railGap==nil,p.s.isFinite,(0...4_000_000).contains(p.s),p.x.isFinite,abs(p.x)<=8.4,
              p.v.isFinite,p.v>=0,p.yaw.isFinite,[susp.roll,susp.pitch,susp.deflection,a.brake,a.wheelAngle,a.nitro].allSatisfy(\.isFinite),
              susp.airPitch==0,susp.tumbleRoll==0,susp.tumblePitch==0,(0...1).contains(a.brake),(0...1).contains(a.nitro) else{throw Failure.invalidSnapshot}
    }
    private func vehicle(_ s:GroundedRideSnapshot,location:SIMD3<Double>,yaw:Double,visible:Bool,coverage:Double)throws->Vehicle {
        let q=s.ground,h=s.history,p=q.motion,u=q.suspension
        guard [location.x,location.y,location.z,yaw,coverage].allSatisfy(\.isFinite),(0...1).contains(coverage)else{throw Failure.invalidSnapshot}
        return .init(vehicleID:q.vehicleID,tick:q.tick,time:h.time,station:p.s,lateral:p.x,speed:p.v,yaw:yaw,roll:u.roll,pitch:u.pitch,travel:u.deflection,brake:q.assists.brake,steer:q.assists.wheelAngle,location:location,visible:visible,coverage:coverage)
    }
    /// A Stage can issue repeated paused visual samples, but cannot reuse a
    /// prior serial or swap a different pose into the same committed tick.
    /// Renderer receives no reference to a step method from this packet.
    func withFrame<T>(generation:UUID,serial:UInt64,session:NativeAcademySession,presentation v:Presentation,_ consume:(Packet)throws->T)throws->T {
        guard generation==self.generation,!retired,session.lesson.index==lesson else{throw Failure.wrongOwner}
        guard activeSerial==nil else{throw Failure.nestedFrame}
        guard serial>lastSerial else{throw Failure.staleFrame}
        guard [v.clock,v.dream,v.flow,v.detail,v.factor,v.aspect].allSatisfy(\.isFinite),v.clock>=0,v.clock<=1e7,v.dream>=0,v.dream<=1e8,
              (0...1).contains(v.flow),(0...4).contains(v.detail),(0...1).contains(v.factor),(0.4...2.4).contains(v.aspect),
              lastClock.map({v.clock >= $0}) ?? true else{throw Failure.invalidPresentation}
        let s=session.player.snapshot,p=s.ground.motion,pacer=session.pace?.snapshot
        try checked(s,vehicle:31)
        guard (lesson==7)==(pacer != nil),session.lesson.started==s.history.started,
              !(session.completed && session.failed) else{throw Failure.invalidSnapshot}
        if let prior=lastPlayer {
            guard s.ground.tick>=prior.ground.tick,s.history.time>=prior.history.time,
                (s.ground.tick != prior.ground.tick || (s==prior && pacer==lastPace)) else{throw Failure.staleFrame}
        }
        if let pacer {
            try checked(pacer,vehicle:1)
            guard pacer.ground.tick<=s.ground.tick,pacer.history.time<=s.history.time,
                  lastPace.map({pacer.ground.tick >= $0.ground.tick}) ?? true else{throw Failure.invalidSnapshot}
        }
        let f=SoloHighwaySceneryFrame(station:p.s,seed:seed,wide:false,reverse:v.reverse,menu:false,eco:v.eco,reduced:v.reduced,clock:v.clock,flow:v.flow,detail:v.detail,factor:v.factor,start:start.rawValue)
        _=try ribbon.update(.init(station:p.s,seed:seed,width:.switchback,reverse:v.reverse))
        let scene=try SoloHighwaySceneryPlanner.plan(f,ribbon:ribbon,circuit:true)
        let living=try life.update(f,ribbon:ribbon,ramps:[],airY:0,nitro:s.ground.assists.nitro,aspect:v.aspect,circuit:true)
        let map=scene.batches.merging(living.batches){_,_ in fatalError("overlapping original source owners")}
        guard map.allSatisfy({Self.activeInstances.contains($0.key)||$0.value.isEmpty}) else{throw Failure.unsupportedPool}
        let range=284+144*v.factor,traffic=min(298,range*0.92),abbey=range*0.78
        let atmosphere=try SoloHighwayRoute.atmosphere(station:p.s,start:start)
        let road=ribbon.withVertices {Array($0)}
        let player=try vehicle(s,location:.init(p.x,0,0),yaw:p.yaw,visible:true,coverage:1)
        var pace:Vehicle?
        if let q=pacer {
            let m=q.ground.motion,d=m.s-p.s,depth=v.reverse ? -d:d
            // Original world.pose uses a one-metre forward chord at *that*
            // car's lateral, not the tangent at the player or heading delta.
            let at=try ribbon.sample(distance:d,lateral:m.x)
            let tangent=try ribbon.sample(distance:d+1,lateral:m.x)-at
            let angle=atan2(tangent.x,-tangent.z)+m.yaw
            let overlap=abs(d)<4.4 && abs(m.x-p.x)<1.9
            let cover:Double
            if depth>=traffic{cover=0}else if depth<=traffic*0.73{cover=1}else{let t=(traffic-depth)/(traffic*(1-0.73));cover=t*t*(3-2*t)}
            pace=try vehicle(q,location:at,yaw:angle,visible:!overlap && depth>=(-15) && cover>0.001,coverage:cover)
        }
        let packet=Packet(lesson:lesson,tick:s.ground.tick,time:s.history.time,frozen:v.paused||session.completed||session.failed,player:player,pace:pace,atmosphere:atmosphere,presentation:v,road:road,batches:map,motes:living.motesPointCount,wraithDust:living.wraithDustPointCount,distanceM:p.s.truncatingRemainder(dividingBy:960),run:p.s.truncatingRemainder(dividingBy:4096),lapPosition:p.s.truncatingRemainder(dividingBy:SoloAcademy.courseLength),dusk:0.5-0.5*cos(p.s*0.00264),dustStation:(p.s-(v.reverse ? (v.eco ? 127:157):0)).truncatingRemainder(dividingBy:92),nitro:s.ground.assists.nitro,roadRange:range,abbeyRange:abbey,owner:generation,serial:serial)
        // Source data has been produced; a failed encode must be terminal to
        // that Stage's draw admission, not silently repeat this serial.
        lastSerial=serial;lastClock=v.clock;lastPlayer=s;lastPace=pacer;activeSerial=serial
        defer{activeSerial=nil}
        return try consume(packet)
    }
}
#endif
