#if HIGHWAY_PRIVATE_COMPLEX_PRACTICE_FILM && HIGHWAY_NATIVE_ORBITAL_GROUNDED && HIGHWAY_NATIVE_ECLIPSE_GROUNDED
import Foundation

/// Private exact local first-lap stock-clear grounded film adapter. The
/// concrete physical ride is the only source of pose/tick/owner identity;
/// the existing PB judge remains the single timed-score owner. No Stage,
/// remote leaderboard, recovery, flight, rollover or second simulation.
enum NativeComplexFilmFault:Error,Equatable {case scope,owner,sequence,unsupported,wire,closed}
private enum NativeComplexFilmRoute:Int {
    case orbital=14,eclipse=15
    var layout:Int {self == .orbital ? 2:3}
    var board:NativePassBoardKey {get throws {try .init(mode:.standalone,direction:.downhill,index:rawValue,division:.standard)}}
    init(board:NativePassBoardKey)throws {
        guard let r=Self(rawValue:board.index),board.mode == .standalone,board.direction == .downhill,board.division == .standard,!board.previous,board.layout==r.layout else{throw NativeComplexFilmFault.scope};self=r
    }
}
struct NativeComplexPracticeFilmAudit:Equatable {
    struct Decimation:Equatable {let committedTick,elapsed,oldStep,newStep:Int}
    struct Stop:Equatable {let committedTick,elapsed,step,countBefore,requiredIndex:Int;let inserted,trimmed:Bool}
    let startTick:Int?,startStation:Double?,writtenRows:Int,step:Int,knots:Int,decimations:[Decimation],stop:Stop?
}
private struct NativeComplexGroundedFilmRecorder {
    static let maxKnots=4001
    let route:NativeComplexFilmRoute
    private(set) var period=50,startTick:Int?,startStation:Double?,writtenRows=0,decimations:[NativeComplexPracticeFilmAudit.Decimation]=[],stopAudit:NativeComplexPracticeFilmAudit.Stop?
    private var knots=[[UInt8]]()
    init(route:NativeComplexFilmRoute){self.route=route}
    var audit:NativeComplexPracticeFilmAudit {.init(startTick:startTick,startStation:startStation,writtenRows:writtenRows,step:period,knots:knots.count,decimations:decimations,stop:stopAudit)}
    private static func rounded(_ n:Double)throws->Int {
        guard n.isFinite,abs(n)<=100_000_000 else{throw NativeComplexFilmFault.wire};return Int(floor(n+0.5))
    }
    private static func clipped(_ n:Double,_ limit:Int)throws->Int {max(-limit,min(limit,try rounded(n)))}
    private static func angle(_ a:Double)->Double {atan2(sin(a),cos(a))}
    private static func store(_ b:inout [UInt8],_ n:Int,_ i:Int,_ count:Int){for j in 0..<count{b[i+j]=UInt8(truncatingIfNeeded:n >> ((count-j-1)*8))}}
    private static func row(_ s:GroundedRideSnapshot,bank:Double?,station:Double)throws->[UInt8] {
        let q=s.ground,p=q.motion,t=q.suspension,a=q.assists
        guard s.crest==nil,t.tumbleRoll==0,t.tumblePitch==0,t.airPitch==0,t.bankRate==0,t.endRate==0,
              s.history.reverseSpeed==0,[station,p.x,p.yaw,p.v,t.roll,a.wheelAngle,a.brake,a.nitro,bank ?? 0].allSatisfy({$0.isFinite}),station>=0,station<=2400,p.v>=0,(0...1).contains(a.brake),(0...1).contains(a.nitro) else{throw NativeComplexFilmFault.unsupported}
        var b=[UInt8](repeating:0,count:16)
        store(&b,try rounded(station*100),0,3);store(&b,try rounded(p.x*100),3,3)
        store(&b,0,6,2);store(&b,try rounded(angle(p.yaw)*32767/Double.pi),8,2)
        store(&b,try clipped(p.v*100,65535),10,2);store(&b,0,12,1)
        // Exact original storePose: film contains TOTAL roll+body-relative bank.
        store(&b,try clipped((t.roll+(bank ?? 0))*96,127),13,1)
        store(&b,try clipped(a.wheelAngle*128,127),14,1)
        let optical=(a.nitro>0.1 ? 64:0) | (try clipped(a.brake*63,63));store(&b,optical,15,1)
        return b
    }
    private mutating func write(_ s:GroundedRideSnapshot,bank:Double?,station:Double)throws {
        guard knots.count<Self.maxKnots else{throw NativeComplexFilmFault.wire};knots.append(try Self.row(s,bank:bank,station:station));writtenRows+=1
    }
    mutating func start(_ s:GroundedRideSnapshot,bank:Double?)throws {
        guard startTick==nil,knots.isEmpty else{throw NativeComplexFilmFault.sequence};startTick=s.ground.tick;startStation=s.ground.motion.s;period=50;knots.reserveCapacity(Self.maxKnots);try write(s,bank:bank,station:0)
    }
    mutating func tick(_ s:GroundedRideSnapshot,bank:Double?,elapsed:Int)throws {
        guard startTick != nil,stopAudit==nil,elapsed>=0,elapsed<=1_800_000 else{throw NativeComplexFilmFault.sequence}
        if elapsed+4<knots.count*period{return}
        if knots.count==Self.maxKnots-1 {
            let old=period;guard period<800 else{throw NativeComplexFilmFault.wire}
            // No accepted recovery/cuts/tumble in this grounded owner; preserve
            // the source's timing grid by retaining index 0 and every even knot.
            knots=stride(from:0,to:knots.count,by:2).map{knots[$0]};period*=2
            decimations.append(.init(committedTick:s.ground.tick,elapsed:elapsed,oldStep:old,newStep:period))
        }
        try write(s,bank:bank,station:s.ground.motion.s)
    }
    mutating func stop(_ s:GroundedRideSnapshot,bank:Double?,receipt:NativeSoloPassReceipt)throws->Data {
        guard startTick != nil,stopAudit==nil,receipt.valid,receipt.board==(try route.board),receipt.vehicleID==31,receipt.handling == .sport,receipt.weather == .clear,s.ground.motion.s>=2400 else{throw NativeComplexFilmFault.scope}
        let n=(receipt.time+period-1)/period,count=knots.count
        guard count>=n-1,n<Self.maxKnots else{throw NativeComplexFilmFault.wire}
        stopAudit = .init(committedTick:s.ground.tick,elapsed:receipt.time,step:period,countBefore:count,requiredIndex:n,inserted:count==n-1,trimmed:count>n)
        if count==n-1 {let station=2400-Double(receipt.time%period)*s.ground.motion.v*0.001;try write(s,bank:bank,station:station)}
        if knots.count>n {knots.removeLast(knots.count-n)}
        guard knots.count==n else{throw NativeComplexFilmFault.wire}
        try write(s,bank:bank,station:2400)
        var header=[UInt8](repeating:0,count:32)
        Self.store(&header,0x48574731,0,4);header[4]=9;header[5]=UInt8(route.rawValue);header[6]=31;header[7]=0
        Self.store(&header,receipt.time,8,4);Self.store(&header,receipt.drift,12,4);Self.store(&header,period,16,2)
        header[18]=0;header[19]=UInt8(NativeSoloRecordCatalog.tapeCourseVersion);header[20]=UInt8(NativeSoloRecordCatalog.physicsVersion);header[21]=UInt8(NativeSoloRecordCatalog.scoringVersion);header[22]=UInt8(NativeSoloRecordCatalog.profilesVersion);header[23]=UInt8(NativeSoloRecordCatalog.conditionsVersion)
        // Exact source world-layout raw HWG; store alone localizes to 0x4c.
        header[24]=0x47;header[25]=UInt8(route.layout)
        var raw=Data(header);raw.reserveCapacity(32+16*knots.count);for b in knots{raw.append(contentsOf:b)}
        let row=try receipt.finish(nickname:"Driver");_ = try NativeSoloPassFilm.localize(raw,board:receipt.board,row:row,weather:receipt.weather)
        return raw
    }
}
struct NativeComplexPracticeFilmFinish {
    let receipt:NativeSoloPassReceipt
    let rawFilm:Data?
    let audit:NativeComplexPracticeFilmAudit
}
struct NativeComplexPracticeFilmOwner {
    enum Phase:Equatable {case waiting,running,finished,invalid}
    private let route:NativeComplexFilmRoute,ownerID:UUID
    let board:NativePassBoardKey
    private var judge:NativeSoloPassJudge,recorder:NativeComplexGroundedFilmRecorder,lastTick=0,filmAvailable=true
    private(set) var phase:Phase = .waiting
    private(set) var finish:NativeComplexPracticeFilmFinish?
    var audit:NativeComplexPracticeFilmAudit {recorder.audit}
    var presentation:(time:Int,score:Int,slide:NativePassSlide,links:Int,multiplier:Double,valid:Bool) {(judge.elapsed,judge.score,judge.slide,judge.links,judge.multiplier,phase != .invalid && judge.valid)}
    init(ride:GroundedOrbitalRide)throws {guard ride.admitsPracticeFilm else{throw NativeComplexFilmFault.scope};try self.init(route:.orbital,id:ride.filmOwnerID,s:ride.snapshot.ride,bank:ride.snapshot.sourceBank)}
    init(ride:GroundedEclipseRide)throws {guard ride.admitsPracticeFilm else{throw NativeComplexFilmFault.scope};try self.init(route:.eclipse,id:ride.filmOwnerID,s:ride.snapshot,bank:nil)}
    private init(route:NativeComplexFilmRoute,id:UUID,s:GroundedRideSnapshot,bank:Double?)throws {
        let q=s.ground,h=s.history;guard q.tick==0,h.ticks==0,h.time==0,!h.started,h.hits==0,q.motion.s==0,q.motion.x==0,bank==nil else{throw NativeComplexFilmFault.sequence}
        self.route=route;ownerID=id;board=try route.board;judge=try .init(board:board,at:Self.sample(s,initial:true),eligibleOwner:true,armedByRealStart:true);recorder = .init(route:route)
    }
    private static func sample(_ s:GroundedRideSnapshot,initial:Bool=false)throws->NativeSoloPassTick {
        let q=s.ground,p=q.motion,h=s.history,t=q.suspension
        guard q.vehicleID==31,q.handling=="sport",q.tick==h.ticks,s.crest==nil,t.airPitch==0,t.tumbleRoll==0,t.tumblePitch==0,t.bankRate==0,t.endRate==0,h.reverseSpeed==0 else{throw NativeComplexFilmFault.unsupported}
        let gap:Double;if let observed=h.railGap,observed.isFinite,observed>=0{gap=observed}else if initial && h.ticks==0 && h.railGap==nil{gap=99}else{throw NativeComplexFilmFault.sequence}
        return .init(time:h.time,station:p.s,vehicleID:q.vehicleID,handling:.sport,weather:.clear,weatherRevision:0,hits:h.hits,slip:p.slip,railGap:gap,impact:h.impact,reverseSpeed:h.reverseSpeed,speed:p.v,reverse:false,airborne:false,dynamics:.init(recovering:p.recovering,yawRate:p.yawRate,longitudinal:p.longitudinal,rearLoad:t.rearLoad,rearSlip:q.force.rear.slip))
    }
    mutating func observe(ride:GroundedOrbitalRide,receipt:OrbitalGroundedReceipt)throws->NativeComplexPracticeFilmFinish? {
        try observe(route:.orbital,id:ride.filmOwnerID,receiptID:receipt.filmOwnerID,practice:ride.admitsPracticeFilm,s:ride.snapshot.ride,bank:ride.snapshot.sourceBank,disposition:receipt.disposition,attempted:receipt.attemptedTick,committed:receipt.committedTick,hasRail:receipt.rail != nil && receipt.preRail != nil)
    }
    mutating func observe(ride:GroundedEclipseRide,receipt:EclipseGroundedReceipt)throws->NativeComplexPracticeFilmFinish? {
        try observe(route:.eclipse,id:ride.filmOwnerID,receiptID:receipt.filmOwnerID,practice:ride.admitsPracticeFilm,s:ride.snapshot,bank:nil,disposition:receipt.disposition,attempted:receipt.attemptedTick,committed:receipt.committedTick,hasRail:receipt.rail != nil && receipt.preRail != nil)
    }
    private mutating func observe(route:NativeComplexFilmRoute,id:UUID,receiptID:UUID?,practice:Bool,s:GroundedRideSnapshot,bank:Double?,disposition:GroundedRideDisposition,attempted:Int,committed:Int,hasRail:Bool)throws->NativeComplexPracticeFilmFinish? {
        guard phase != .finished && phase != .invalid else{return nil}
        do {
            guard route==self.route,id==ownerID,receiptID==ownerID,practice else{throw NativeComplexFilmFault.owner}
            if disposition == .waiting {guard lastTick==0,s.ground.tick==0,committed==0,attempted==1,!s.history.started else{throw NativeComplexFilmFault.sequence};return nil}
            guard disposition == .advanced else{throw NativeComplexFilmFault.unsupported}
            guard attempted==lastTick+1,committed==attempted,s.ground.tick==attempted,s.history.started,hasRail else{throw NativeComplexFilmFault.sequence}
            guard (route == .orbital ? bank != nil : bank==nil) else{throw NativeComplexFilmFault.scope}
            let tick=try Self.sample(s);let wasWaiting=judge.waiting;let result=try judge.step(tick);lastTick=committed
            if wasWaiting && !judge.waiting && judge.valid {do{try recorder.start(s,bank:bank)}catch{filmAvailable=false}}
            if let result {
                guard result.valid else{invalidate();return nil}
                // A recorder unable to create a valid visual envelope may not
                // erase a genuine score. It may never create synthetic film.
                let raw:Data?;if filmAvailable{do{raw=try recorder.stop(s,bank:bank,receipt:result)}catch{raw=nil}}else{raw=nil}
                phase = .finished;let terminal=NativeComplexPracticeFilmFinish(receipt:result,rawFilm:raw,audit:recorder.audit);finish=terminal;return terminal
            }
            if !judge.waiting && judge.valid && filmAvailable {do{try recorder.tick(s,bank:bank,elapsed:judge.elapsed)}catch{filmAvailable=false}}
            if !judge.waiting && !judge.valid {invalidate();return nil}
            phase=judge.waiting ? .waiting:.running;return nil
        }catch{invalidate();throw error}
    }
    mutating func invalidate(){if phase != .finished{judge.invalidate();phase = .invalid;finish=nil}}
}

/// The exact grounded untagged HWG1 playback subset, no renderer or physics
/// authority. NativeSoloPassFilm remains the wire/pinned-board validator.
/// Recovery, cuts, airborne and body-optical tags remain unsupported here.
struct NativeComplexPracticeFilmPlayback {
    struct Knot {let station,lateral,yaw,height,speed,airPitch,roll,rack:Double;let flags:UInt8}
    struct Pose:Equatable {
        let station,lateral,yaw,height,speed,airPitch,recordedTotalRoll,rack,brake:Double
        let nitro,variant:Int
        let world:SIMD3<Double>,altitude,azimuth,deckBank,bodyRollWithoutDeck:Double
        let corridor:Int,split:Bool
        var recoveryFX:Double {0}
    }
    let board:NativePassBoardKey,finish:NativePassFinish,duration,points,period:Int
    private let route:NativeComplexFilmRoute,knots:[Knot],orbital:OrbitalBankedRoute?,eclipse:EclipseDividedRoute?
    var count:Int {knots.count}
    init(snapshot:NativeSoloPassSnapshot,board:NativePassBoardKey,metric:NativePassMetric)throws {
        guard let winner=snapshot.board.rows(metric).first,let slot=snapshot.film(row:winner,metric:metric) else{throw NativeComplexFilmFault.scope};try self.init(slot:slot,board:board)
    }
    init(slot:NativeSoloFilmSlot,board:NativePassBoardKey)throws {
        let route=try NativeComplexFilmRoute(board:board);guard slot.weather == .clear,slot.finish.handling == .sport,slot.finish.car==NativeSoloRecordCatalog.cars[31] else{throw NativeComplexFilmFault.scope}
        try NativeSoloPassFilm.validate(slot.data,board:board,row:slot.finish,weather:slot.weather)
        let b=[UInt8](slot.data);guard b[6]==31,b[7]==0,b[18]==0,b[24]==0x4c,b[25]==route.layout,b[26..<32].allSatisfy({$0==0}) else{throw NativeComplexFilmFault.unsupported}
        func word(_ i:Int)->Int {Int(b[i])*256+Int(b[i+1])};func signed(_ i:Int)->Int{Int(Int16(bitPattern:UInt16(word(i))))};func dword(_ i:Int)->Int{word(i)*65536+word(i+2)};func cm(_ i:Int)->Double{Double(Int(Int8(bitPattern:b[i]))*65536+word(i+1))*0.01}
        let n=(b.count-32)/16;var k=[Knot]();k.reserveCapacity(n)
        for i in stride(from:32,to:b.count,by:16) {
            guard signed(i+6)==0,b[i+12]==0,b[i+15]&128==0,route != .orbital || abs(cm(i+3))<=OrbitalBankedRoute.halfWidth else{throw NativeComplexFilmFault.unsupported}
            k.append(.init(station:cm(i),lateral:cm(i+3),yaw:Double(signed(i+8))*Double.pi/32767,height:0,speed:Double(word(i+10))*0.01,airPitch:0,roll:Double(Int8(bitPattern:b[i+13]))/96,rack:Double(Int8(bitPattern:b[i+14]))/128,flags:b[i+15]))
        }
        let mode=try StockPassMode(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true)
        self.route=route;self.board=board;finish=slot.finish;duration=dword(8);points=dword(12);period=word(16);knots=k
        orbital=route == .orbital ? try .init(mode:mode):nil;eclipse=route == .eclipse ? try .init(mode:mode):nil
    }
    private static func angle(_ a:Double)->Double {atan2(sin(a),cos(a))}
    private static func join(_ left:Double,_ right:Double,_ hLeft:Double,_ hRight:Double)->Double {if left*right<=0{return 0};let w1=2*hRight+hLeft,w2=hRight+2*hLeft;return (w1+w2)/(w1/left+w2/right)}
    private func heading(_ frame:Int,_ f:Double)->Double {
        let a=knots[frame].yaw,b=knots[frame+1].yaw;if f==0{return a};if f==1{return b}
        let span=Double(min(period,duration-frame*period)),turn=Self.angle(b-a),rate=turn/span;var left=turn,right=turn
        if frame>0 {let prior=Self.angle(a-knots[frame-1].yaw)/Double(period);left=span*Self.join(prior,rate,Double(period),span)}
        if frame+2<knots.count {let h=Double(min(period,duration-(frame+1)*period)),after=Self.angle(knots[frame+2].yaw-b)/h;right=span*Self.join(rate,after,span,h)}
        let leftBend=left-turn,rightBend=turn-right
        return a+f*(turn+(1-f)*(leftBend*(1-f)+rightBend*f))
    }
    private func eclipseLateral(_ a:Knot,_ b:Knot,_ s:Double,_ u:Double,_ route:EclipseDividedRoute)throws->Double {
        let sa=a.station,sb=b.station,from=a.lateral,to=b.lateral;if u==1{return to};if u==0 && sa==s{return from}
        func split(_ q:Double)throws->Bool {try route.shape(at:q).spread>0}
        func centre(_ q:Double,_ lane:Int)throws->Double {let r=try route.shape(at:q);return Double(lane)*(2*r.half+r.spread)}
        func filmLane(_ q:Double,_ x:Double)throws->Int {if try split(q){return try route.corridor(at:q,lateral:x).lane};var lane=0,distance=Double.infinity;for i in -1...1{let d=abs(x-(try centre(q,i)));if d<distance{distance=d;lane=i}};return lane}
        let splitA=try split(sa),splitB=try split(sb),splitNow=try split(s);var lane=0,value=from+(to-from)*u
        if splitA || splitB || splitNow {lane=try splitA ? filmLane(sa,from):splitB ? filmLane(sb,to):filmLane(sa,from);let offsetA=from-(try centre(sa,lane)),offsetB=to-(try centre(sb,lane));value=try centre(s,lane)+offsetA+(offsetB-offsetA)*u}
        let bounds=try splitNow ? route.branch(at:s,lane:lane):route.corridor(at:s,lateral:value);return max(bounds.min,min(bounds.max,value))
    }
    func sample(ms:Double,reachFrom station:Double?=nil,reach:Double?=nil)throws->Pose? {
        guard ms.isFinite,(station==nil)==(reach==nil),station.map({$0.isFinite}) ?? true,reach.map({$0.isFinite && $0>=0}) ?? true else{throw NativeComplexFilmFault.scope}
        let t=max(0,min(Double(duration),ms)),frame=min(knots.count-2,Int(floor(t/Double(period)))),a=knots[frame],b=knots[frame+1],f=t==Double(duration) ? 1:(t-Double(frame*period))/Double(min(period,duration-frame*period)),s=a.station+(b.station-a.station)*f
        if let station,let reach,abs(s-station)>reach{return nil}
        let lateral:Double;if let eclipse{lateral=try eclipseLateral(a,b,s,f,eclipse)}else{lateral=a.lateral+(b.lateral-a.lateral)*f}
        let yaw=heading(frame,f),height=a.height*(1-f)+b.height*f,speed=a.speed*(1-f)+b.speed*f,airPitch=a.airPitch*(1-f)+b.airPitch*f,roll=a.roll*(1-f)+b.roll*f,rack=a.rack*(1-f)+b.rack*f,flags=(f<0.5 ? a:b).flags
        let p:SIMD3<Double>,azimuth:Double,bank:Double,lane:Int,split:Bool
        if let orbital {let w=try orbital.point(at:s,lateral:lateral),d=try orbital.surface(at:s,lateral:lateral);p = .init(w.x,w.y,w.z);azimuth=Self.angle((try orbital.context(at:s)).heading+yaw);bank=try orbital.attitude(d,yaw:Self.angle(yaw)).roll;lane=0;split=false}
        else if let eclipse {let w=try eclipse.point(at:s,lateral:lateral),c=try eclipse.corridor(at:s,lateral:lateral);p = .init(w.x,w.y,w.z);azimuth=Self.angle((try eclipse.context(at:s)).heading+yaw);bank=0;lane=c.lane;split=try eclipse.shape(at:s).spread>0}
        else{throw NativeComplexFilmFault.scope}
        return .init(station:s,lateral:lateral,yaw:yaw,height:height,speed:speed,airPitch:airPitch,recordedTotalRoll:roll,rack:rack,brake:Double(flags&63)/63,nitro:Int((flags>>6)&1),variant:31,world:p,altitude:p.y+height,azimuth:azimuth,deckBank:bank,bodyRollWithoutDeck:roll-bank,corridor:lane,split:split)
    }
}
#endif
