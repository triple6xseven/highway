import Foundation

/// A host-scoped entry transaction. The stage must actually execute its
/// source travel + reset and acknowledge a newer warp before a heat starts.
/// Neither the menu nor this reducer may move the physical driver.
struct LightEntryTicket:Equatable {
    let owner:UUID,sequence:UInt64,previousWarp:Int
    let bots:Bool,seed:UInt32
    let spawn=LightPoint(x:-3,z:-104)
}
struct LightEntryReceipt {
    let ticket:LightEntryTicket
    let tick:Int
    let driver:LightDriverObservation
    // Actual admitted original graph IDs; a bounded City preview isn't
    // eligible. The physical stage owns provenance and geometry queries.
    let coveredNodes:Set<Int>
}
struct LightRoundResult:Equatable,Codable {
    let place:Int,out:String,time:Double,wins:Int
    let until:Double
}
enum LightRoundFailure:Error,Equatable {case notEligible,staleReceipt,missingWorld,invalidTravel,tickOrder,wrongOwner}
struct LightRoundEffect:Equatable {
    var refill=0.0
    var release=false
    var retired=false
}
/// Local LastLight outer lifecycle. Called ONLY for actual committed
/// owner ticks at 120 Hz. Every fourth accepted tick yields exactly one
/// original 30 Hz heat step. No frame timer, skipped tick replay or
/// automatic resume; scene change drops the entire owned round.
final class NativeLightRound {
    private let owner:UUID,course:NativeLightCourse
    private var sequence:UInt64=0,ticket:LightEntryTicket?,heat:NativeLightHeat?
    private var startTick=0,lastTick=0,refills=0,closeAt=Double.infinity
    private var entered=false,miss=0.0
    private(set) var result:LightRoundResult?
    init(owner:UUID,course:NativeLightCourse){self.owner=owner;self.course=course}
    var isActive:Bool{entered}
    var phase:String{heat?.phaseName ?? (ticket == nil ? "":"pending")}
    var readout:LightHeatReadout?{entered ? heat?.readout:nil}
    var captain:LightCaptainContext?{entered ? heat?.captainContext:nil}
    var time:Double{Double(lastTick-startTick)/120}
    var missed:Bool{(heat?.elapsedTime ?? 0)<miss}
    func request(bots:Bool,seed:UInt32,current:LightDriverObservation,ordinaryCity:Bool,practice:Bool,streetDuel:Bool)throws->LightEntryTicket {
        guard ticket==nil,heat==nil,ordinaryCity,!practice,!streetDuel,!current.away,!current.ridge,!current.prototype,current.warp>=0,abs(current.point.x)<=1080,abs(current.point.z)<=1080,
              [current.point.x,current.point.z,current.altitude,current.groundHeight,current.azimuth].allSatisfy({$0.isFinite}),
              sequence<UInt64.max else{throw LightRoundFailure.notEligible}
        sequence+=1
        let t=LightEntryTicket(owner:owner,sequence:sequence,previousWarp:current.warp,bots:bots,seed:seed)
        ticket=t
        return t
    }
    func admit(_ receipt:LightEntryReceipt)throws{
        guard let t=ticket,t==receipt.ticket,receipt.ticket.owner==owner else{throw LightRoundFailure.staleReceipt}
        guard receipt.coveredNodes==Set(course.nodes.map(\.id))else{throw LightRoundFailure.missingWorld}
        let p=receipt.driver
        guard receipt.tick>=0,receipt.tick<Int.max,p.warp>t.previousWarp,p.point==t.spawn,p.azimuth==0,
              p.altitude.isFinite,p.groundHeight.isFinite,abs(p.altitude-p.groundHeight)<4,!p.away,!p.ridge,!p.prototype
        else{throw LightRoundFailure.invalidTravel}
        let next=try NativeLightHeat(course:course,bots:t.bots,seed:t.seed)
        startTick=receipt.tick;lastTick=receipt.tick;refills=0;miss=0;result=nil;closeAt = .infinity
        heat=next;entered=true;ticket=nil
    }
    /// Cancel before travel admission; no command is emitted to the car.
    func cancel(_ t:LightEntryTicket)->Bool {
        guard ticket==t else{return false};ticket=nil;return true
    }
    func honk(owner lease:UUID)->Bool{
        guard lease==owner,entered,result==nil,let h=heat,h.phaseName=="run" else{return false}
        let found=h.challenge()
        if !found{miss=h.elapsedTime+1.6}
        return found
    }
    /// Duplicate, stale or missing authoritative ticks refuse. On any
    /// thrown solver error the owner must discard the round, never retry
    /// an uncertain already-mutated event state.
    func committed(owner lease:UUID,tick:Int,driver:LightDriverObservation?,geometry:(Int,Double,Double)->LightArcSite?)throws->LightRoundEffect {
        guard lease==owner else{throw LightRoundFailure.wrongOwner}
        guard let h=heat,lastTick<Int.max,tick==lastTick+1 else{throw LightRoundFailure.tickOrder}
        lastTick=tick
        var effect=LightRoundEffect()
        if h.phaseName=="done" {
            if let r=result,entered,time>=r.until {entered=false;result=nil;effect.release=true}
            if time>=closeAt {heat=nil;ticket=nil;result=nil;entered=false;effect.retired=true}
            return effect
        }
        guard (tick-startTick)%4==0 else{return effect}
        do{try h.step(observation:driver,geometry:geometry)}catch{heat=nil;result=nil;entered=false;throw error}
        h.endIfCaptainOut()
        let p=h.captainProgress
        if h.phaseName=="done"{closeAt=time+6.9}
        if p.place != 0 {
            if result==nil{result = .init(place:p.place,out:p.out,time:h.elapsedTime,wins:p.wins,until:time+6.6)}
        }else if p.pickups>refills{
            refills=p.pickups;effect.refill=0.55
        }
        return effect
    }
    /// Explicit retire / return to free drive. Host consumes release once
    /// and resets its event/line state; never resets physical position here.
    func leave(owner lease:UUID)->LightRoundEffect{
        guard lease==owner else{return .init()}
        let effect=LightRoundEffect(refill:0,release:entered,retired:heat != nil || ticket != nil)
        ticket=nil;heat=nil;result=nil;entered=false
        return effect
    }
    func navigation(_ position:LightPoint)->LightNavigation? {
        guard entered,let h=heat,let r=readout,r.cars[0].place==0,position.x.isFinite,position.z.isFinite,abs(position.x)<=1080,abs(position.z)<=1080 else{return nil}
        let ring=LightPoint(x:r.ringX,z:r.ringZ)
        if r.finish==nil,Self.distance(position,ring)>r.radius-8{return .init(kind:"ring",point:ring,id:nil)}
        if let n=h.captainContext.goal{return .init(kind:"goal",point:course.nodes[n].point,id:n)}
        var best:LightNode?,gap=Double.infinity
        for id in r.cells {let n=course.nodes[id],distance=Self.distance(position,n.point);if distance<gap{gap=distance;best=n}}
        if let n=best{return .init(kind:"cell",point:n.point,id:n.id)}
        return .init(kind:"ring",point:ring,id:nil)
    }
    static func wrap(_ v:Double)->Double{v-2160*floor((v+1080)/2160)}
    static func distance(_ a:LightPoint,_ b:LightPoint)->Double{hypot(wrap(a.x-b.x),wrap(a.z-b.z))}
}
struct LightNavigation:Equatable,Codable {let kind:String,point:LightPoint,id:Int?}
