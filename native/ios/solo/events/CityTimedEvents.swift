import Foundation
struct SoloCityGate:Codable,Equatable {let x,z,width:Double;let order,index:Int}
struct DailyRouteDefinition:Codable,Equatable {let spot,title:String;let gates:[SoloCityGate]}
enum CityTimedKind:String,Codable {case pulse,slalom}
struct CityStreetDefinition:Codable,Equatable {let title:String;let limit:Double;let minimumScore,maximumScore:Int;let gates:[SoloCityGate]}
enum SoloRouteCatalog {
    static func daily(utcDay:Int)->DailyRouteDefinition{weekdays[(utcDay%7+7)%7]}
}
struct SoloCityFrame:Codable {
    let time,dt:Double
    let previous,current:StormPoint
    let v,airY,impact,invulnerable:Double
    let airborne,reverse:Bool
    let hits:Int
    let warp:UInt64
    func valid()->Bool {
        previous.valid && current.valid && [time,dt,v,airY,impact,invulnerable].allSatisfy{$0.isFinite} &&
            time>=0 && time<=1e8 && dt>0 && dt<=0.05 && (0...200).contains(v) && airY>=0 && impact>=0 && hits>=0
    }
}
enum DailyPhase:String,Codable {case ready,running,failed,done}
enum DailyFailure:String,Codable {case routeChanged="Route changed",contact="Contact",expired="Time expired",startMissed="Start missed",missedGate="Missed gate"}
struct DailyReadout:Codable,Equatable {
    var phase:DailyPhase = .ready
    var next:Int=0,elapsed:Double=0,reason:DailyFailure?,resultMS:Int?
}
struct NativeDailyAttempt {
    let utcDay:Int,route:DailyRouteDefinition
    private let hits:Int,warp:UInt64,armed:Double
    private var started:Double?,last:Double
    private(set) var readout=DailyReadout()
    init(utcDay:Int,time:Double,hits:Int,warp:UInt64)throws {
        guard time.isFinite,time>=0,time<=1e8,hits>=0 else{throw SoloEventFault.invalidObservation}
        self.utcDay=utcDay;route=SoloRouteCatalog.daily(utcDay:utcDay);self.hits=hits;self.warp=warp;armed=time;last=time
    }
    static func wrap(_ v:Double)->Double{v-2160*floor((v+1080)/2160)}
    private mutating func fail(_ reason:DailyFailure){readout.phase = .failed;readout.reason=reason}
    /// Return a local result only after the actual source-valid last gate; no board/file/network writes.
    mutating func tick(_ f:SoloCityFrame)throws {
        guard readout.phase != .done && readout.phase != .failed else{return}
        guard f.valid(),abs(f.time-last-f.dt)<1e-5 else{throw SoloEventFault.invalidObservation}
        last=f.time
        if f.warp != warp{fail(.routeChanged);return}
        if f.hits != hits{fail(.contact);return}
        if let began=started{
            readout.elapsed=f.time-began
            if readout.elapsed>55{fail(.expired);return}
        }else if f.time-armed>90{fail(.startMissed);return}
        let dz=Self.wrap(f.current.z-f.previous.z)
        if dz>=0{return}
        let target=route.gates[readout.next],offset=Self.wrap(target.z-f.previous.z)
        if offset>0 || offset<=dz{return}
        let fraction=offset/dz,crossing=f.time-f.dt*(1-fraction)
        let lateral=Self.wrap(f.previous.x-target.x+Self.wrap(f.current.x-f.previous.x)*fraction)
        if abs(lateral)>target.width*0.5 || f.airY>4.2 || f.v<2.5 || f.reverse{fail(.missedGate);return}
        if started==nil{started=crossing;readout.phase = .running}
        readout.next+=1;readout.elapsed=crossing-started!
        if readout.next==route.gates.count{
            let ms=Int(floor(readout.elapsed*1000+0.5));readout.phase = .done
            if ms>500 && ms<=55000{readout.resultMS=ms}
        }
    }
    var status:String {
        switch readout.phase {
        case .failed:return (readout.reason?.rawValue ?? "Failed")+" · Retry from Map"
        case .ready:return "Ready · Cross gate 1 northbound"
        case .running:return String(format:"Gate %d/%d · %.2f s",locale:Locale(identifier:"en_US_POSIX"),readout.next+1,route.gates.count,readout.elapsed)
        case .done:return String(format:"Finished · %.2f s",locale:Locale(identifier:"en_US_POSIX"),readout.elapsed)
        }
    }
}
struct TimedStreetReceipt:Codable,Equatable {let event:String,milliseconds:Int}
struct TimedStreetReadout:Codable,Equatable {
    var count=0,start=0.0,goalSelected=true,status="Ready · Cross gate 1 northbound",result:TimedStreetReceipt?
}
/// Original pulse/slalom event crossing reducer, route selection is navigation, never awards points.
/// Only the selected timed street is considered; other City discoveries belong to their own owners.
struct NativeTimedStreet {
    let kind:CityTimedKind,route:CityStreetDefinition
    private var hits:Int,warp:UInt64,lastTime:Double
    private var touched:[Double]
    private(set) var readout=TimedStreetReadout()
    init(kind:CityTimedKind,time:Double,hits:Int,warp:UInt64)throws{
        guard time.isFinite,time>=0,time<=1e8,hits>=0 else{throw SoloEventFault.invalidObservation}
        self.kind=kind;route=SoloRouteCatalog.streets[kind]!;self.hits=hits;self.warp=warp;lastTime=time
        touched=Array(repeating:-100,count:route.gates.count)
    }
    /// Per-step result is nitro credit intent, to be applied once by owning physical tick.
    /// No calls to simulation, audio, network or record stores.
    mutating func tick(_ f:SoloCityFrame)throws->Double {
        guard f.valid(),abs(f.time-lastTime-f.dt)<1e-5 else{throw SoloEventFault.invalidObservation}
        lastTime=f.time;readout.result=nil
        let dx=NativeDailyAttempt.wrap(f.current.x-f.previous.x),dz=NativeDailyAttempt.wrap(f.current.z-f.previous.z)
        if f.warp != warp || dx*dx+dz*dz>4{
            readout.count=0;readout.status="Ready · Cross gate 1 northbound";touched=Array(repeating:-100,count:route.gates.count)
            readout.goalSelected=true;warp=f.warp;hits=f.hits;return 0
        }
        if f.hits != hits{
            hits=f.hits;if readout.count>0{readout.status="Contact · Return to gate 1"};readout.count=0
        }
        if readout.count>0 && f.time-readout.start>route.limit{readout.count=0;readout.status="Time expired · Return to gate 1"}
        if abs(dx)+abs(dz)<1e-7{return 0}
        var credit=0.0
        for g in route.gates {
            let diff=NativeDailyAttempt.wrap(g.z-f.previous.z)
            if dz==0 || (dz<0 ? diff>0 || diff<=dz:diff<0 || diff>=dz){continue}
            let fraction=diff/dz,offset=NativeDailyAttempt.wrap(f.previous.x-g.x+dx*fraction),passed=abs(offset)<=g.width*0.5
            if readout.count==g.order && readout.count>0 && dz<0 && !passed{readout.count=0;readout.status="Missed gate · Return to gate 1"}
            let eligible=kind == .pulse ? f.airY<4.2 && !f.reverse && f.impact<0.1:!f.airborne && !f.reverse && f.impact<0.1 && f.invulnerable<=0
            if !passed || !eligible || f.time-touched[g.order]<1.1{continue}
            touched[g.order]=f.time
            if dz>=0 || f.v < (kind == .pulse ? 4:1) {
                if g.order==0 && readout.count==0 && readout.goalSelected{readout.status=dz>=0 ? "Wrong direction · Cross gate 1 northbound":"Too slow · Build speed before gate 1"}
                continue
            }
            if g.order != 0 && g.order != readout.count{continue}
            let t=f.time-f.dt*(1-fraction)
            if g.order==0{readout.start=t}
            readout.goalSelected=true;readout.count=g.order+1
            if kind == .pulse{
                let clean=abs(offset)<g.width*0.29
                credit+=clean ? 0.18:0.09
                if readout.count<route.gates.count{readout.status=clean ? "Clean gate · +18% nitro":"+9% nitro"}
            }
            if readout.count==route.gates.count{
                let value=Int(floor((t-readout.start)*1000+0.5))
                if (route.minimumScore...route.maximumScore).contains(value){readout.result = .init(event:kind.rawValue,milliseconds:value);readout.goalSelected=false}
                readout.count=0
                readout.status=route.title+" finished"
            }
        }
        return credit
    }
}
