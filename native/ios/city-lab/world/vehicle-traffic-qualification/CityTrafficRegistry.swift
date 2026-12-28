import Foundation

/// The exact original fictional City NPC timetable and parked group data.
/// No renderer cars, procedural replacement, second terrain owner or
/// mutable network entities. Immutable source bytes checked once on load.
enum CityTrafficError:Error,Equatable {case unsupportedScope,unsupportedSource,invalidRegistry,invalidBody,invalidClock,invalidHistory,unavailableOwner,stalePreparation}
struct CityTimetableCar:Decodable,Equatable {
    let id:Int,x:Double,truck:Bool,width,length,speed,dir,leg,launch,brake,phase,station,end:Double
    // Original signals.js analytic queue/launch/cruise/brake equation. The
    // raw station is intentionally unwrapped; visitTraffic chooses the
    // source's nearest periodic image relative to the actual query center.
    func position(_ time:Double)->Double{
        let t=time-phase,span=floor(t/leg),within=t-span*leg,d:Double
        if within<launch{d=0.5*speed*within*within/launch}
        else if within<=end-brake{d=speed*(within-0.5*launch)}
        else{let left=max(0,end-within);d=dir*720-0.5*speed*left*left/brake}
        return station+span*dir*720+d
    }
    func velocity(_ time:Double)->Double{
        if brake==0{return speed}
        let t=time-phase,within=t-leg*floor(t/leg)
        return speed*max(0,min(1,within/launch,(end-within)/brake))
    }
}
struct CityParkedCar:Decodable,Equatable {
    let id:Int,x,y,z,angle,side:Double
}
struct CityTrafficLane:Decodable,Equatable{let x:Double,ids:[Int]}
struct CityTrafficRoad:Decodable,Equatable{let x:Double,rows:[CityTrafficLane]}
struct CityTrafficParkedSlot:Decodable,Equatable{let x,z:Double,ids:[Int]}
struct CityTrafficSample:Equatable {
    let id:Int,at,gap,speed:Double
}
struct CityTrafficWindowState:Equatable {
    fileprivate(set) var time:Double?
    fileprivate(set) var x=0.0,z=0.0
    fileprivate(set) var ids:[Int]=[]
    init(){}
}
final class CityTrafficRegistry {
    private struct Wire:Decodable {
        let schema:Int,sourceRevision,sourceTree:String,world,period,parkedWidth,parkedLength:Double
        let fleet:[CityTimetableCar],roads:[CityTrafficRoad],parked:[CityParkedCar],slots:[CityTrafficParkedSlot]
    }
    static let sourceSHA256="913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5"
    static let payloadBytes=65081,range=16.0,windowTravel=12.0,windowSeconds=0.4
    let fleet:[CityTimetableCar],roads:[CityTrafficRoad],parked:[CityParkedCar],slots:[CityTrafficParkedSlot]
    let fastest,sweep:Double
    init(data:Data)throws{
        guard data.count==Self.payloadBytes,CityArchiveDigest.hex(data)==Self.sourceSHA256 else{throw CityTrafficError.unsupportedSource}
        let wire:Wire
        do{wire=try JSONDecoder().decode(Wire.self,from:data)}catch{throw CityTrafficError.invalidRegistry}
        guard wire.schema==1,wire.sourceRevision==CityTileGrid.sourceRevision,wire.sourceTree==CityTileGrid.sourceTree,wire.world==2160,wire.period==18.6,wire.parkedWidth==1.02,wire.parkedLength==2.16,
              wire.fleet.count==288,wire.parked.count==63,wire.slots.count==10,wire.roads.map(\.x)==[-360,-240,-120,240],wire.fleet.map(\.id)==Array(0..<288),wire.parked.map(\.id)==Array(0..<63),
              wire.roads.flatMap({$0.rows.flatMap(\.ids)})==Array(0..<288),wire.slots.flatMap(\.ids)==Array(0..<63)else{throw CityTrafficError.invalidRegistry}
        for r in wire.roads{
            guard r.rows.map(\.x)==[-7,-2.8,2.8,7].map({r.x+$0})else{throw CityTrafficError.invalidRegistry}
            for (i,lane) in r.rows.enumerated(){
                let outer=i==0 || i==3
                guard lane.ids.count==(outer ? 16:20)else{throw CityTrafficError.invalidRegistry}
                for id in lane.ids{
                    let c=wire.fleet[id]
                    guard c.x==lane.x,c.dir==(i<2 ? 1:-1),c.leg==(outer ? 3:2)*18.6,c.speed.isFinite,c.speed*c.dir>0,
                          c.width==(c.truck ? 1.26:0.96),c.length==(c.truck ? 5.3:2.08),!c.truck || outer,
                          [c.phase,c.station,c.end,c.launch,c.brake].allSatisfy(\.isFinite),c.launch>=0,c.brake>=0,c.end<=c.leg,c.end>=c.launch+c.brake,
                          (c.launch==0)==(c.brake==0)else{throw CityTrafficError.invalidRegistry}
                }
            }
        }
        for c in wire.parked{guard [c.x,c.y,c.z,c.angle].allSatisfy(\.isFinite),abs(c.x)<=1080,abs(c.z)<=1080,abs(c.angle)<=Double.pi,c.side==1 || c.side == -1 else{throw CityTrafficError.invalidRegistry}}
        for s in wire.slots{guard s.x.isFinite,s.z.isFinite,s.ids.count<=8 else{throw CityTrafficError.invalidRegistry}}
        fleet=wire.fleet;roads=wire.roads;parked=wire.parked;slots=wire.slots
        fastest=fleet.map{abs($0.speed)}.max()!;sweep=Self.windowTravel+Self.windowSeconds*fastest+0.001
    }
    private func validQuery(_ x:Double,_ z:Double,_ time:Double)throws{
        guard x.isFinite,z.isFinite,abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate,time.isFinite,abs(time)<=10_000_000 else{throw CityTrafficError.invalidBody}
    }
    /// Original visitTraffic order by source road/lane/car ID. The exact
    /// analytic query is independent of the current physical archive;
    /// actual collision terrain is requested only by the component kernel.
    func direct(x:Double,z:Double,time:Double,range:Double=CityTrafficRegistry.range)throws->[CityTrafficSample]{
        try validQuery(x,z,time)
        guard range.isFinite,(0...128).contains(range)else{throw CityTrafficError.invalidBody}
        var hits=[CityTrafficSample]()
        for road in roads where abs(CityTileGrid.wrap(road.x-x))<=range+7{
            for row in road.rows where abs(CityTileGrid.wrap(row.x-x))<=range{
                for id in row.ids{
                    let c=fleet[id],gap=CityTileGrid.wrap(c.position(time)-z)
                    if abs(gap)<=range{hits.append(.init(id:id,at:z+gap,gap:gap,speed:c.velocity(time)))}
                }
            }
        }
        return hits
    }
    /// Exact source TrafficContactWindow. A refreshed list is conservative
    /// for the motion/time envelope, but every returned sample still uses
    /// the *current* analytic position/speed. No stale NPC pose can escape.
    /// State is a copy in the caller's pure candidate until atomic commit.
    func contacts(x:Double,z:Double,time:Double,cache:inout CityTrafficWindowState)throws->[CityTrafficSample]{
        try validQuery(x,z,time)
        let range=Self.range
        if cache.time.map({abs(time-$0)>Self.windowSeconds || abs(CityTileGrid.wrap(x-cache.x))>Self.windowTravel || abs(CityTileGrid.wrap(z-cache.z))>Self.windowTravel}) ?? true{
            let broad=try direct(x:x,z:z,time:time,range:range+sweep)
            cache.time=time;cache.x=x;cache.z=z;cache.ids=broad.map(\.id)
        }
        var found=[CityTrafficSample]()
        for id in cache.ids{
            let c=fleet[id]
            if abs(CityTileGrid.wrap(c.x-x))>range{continue}
            let gap=CityTileGrid.wrap(c.position(time)-z)
            if abs(gap)<=range{found.append(.init(id:id,at:z+gap,gap:gap,speed:c.velocity(time)))}
        }
        return found
    }
}
