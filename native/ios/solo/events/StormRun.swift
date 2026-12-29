import Foundation
struct StormPoint:Codable,Equatable {
    let x,z:Double
    var valid:Bool{x.isFinite && z.isFinite && abs(x)<=1080 && abs(z)<=1080}
    func sq(_ p:Self)->Double{(x-p.x)*(x-p.x)+(z-p.z)*(z-p.z)}
    func distance(_ p:Self)->Double{sqrt(sq(p))}
}
struct StormDriver:Codable {
    let point:StormPoint
    let warp:UInt64
    let airY:Double // observed abs(altitude - actual terrain elevation)
    let ridge,prototype:Bool
}
enum StormPhase:String,Codable {case run,dash,done}
enum StormExit:String,Codable {case storm,timeout,left}
struct StormReadout:Codable,Equatable {
    var elapsed:Double,ring:StormPoint,radius:Double,charge:Double,rank:Int,pickups:Int,phase:StormPhase,finish:Int?,cells:[Int],place:Int,out:StormExit?,revision:Int,runner:StormPoint
}
/// Actual source LightHeat(mask=1,bots=false) local-only time trial.
/// Ownership: shared City owner creates the stage at source slot, supplies observed physical poses/warp,
/// applies the returned nitro refill and stops this heat on leave. This is not the 10-driver bots mode.
struct StormRun {
    static let grid=StormPoint(x:-3,z:-104)
    static let stableID="city.storm-run"
    private var rng:UInt32
    private var center:Int
    private var nextThink=0.0,until=0.0,hit=Double.infinity
    private var born=false,warp:UInt64=0,stamp=0.0,last:Double?=nil
    private(set) var readout=StormReadout(elapsed:0,ring:.init(x:0,z:0),radius:914,charge:9,rank:1,pickups:0,phase:.run,finish:nil,cells:[],place:0,out:nil,revision:1,runner:grid)
    /// Explicit deterministic caller seed, for two independent offline reducers, not a replacement for JS Math.random.
    init(seed:UInt32) {
        rng=seed;center=0
        center=Self.nearest(.init(x:(random()-0.5)*480,z:(random()-0.5)*480))
        readout.cells=[Self.nearest(.init(x:0,z:-240)),Self.nearest(.init(x:120,z:-360)),Self.nearest(.init(x:-120,z:-240))]
        for _ in 3..<7{drop()}
    }
    private mutating func random()->Double{rng=rng &* 1664525 &+ 1013904223;return Double(rng)/4294967296}
    private static func nearest(_ p:StormPoint)->Int {
        // BFS source order is tie order. All actual graph positions have exact grid coordinates.
        var best=Double.infinity,r=0
        for(i,q) in sourceNodes.enumerated(){let d=p.sq(q);if d<best{best=d;r=i}}
        return r
    }
    private mutating func drop(){
        var selected:Int?,best = -1.0
        for _ in 0..<35 {
            let i=Int(random()*Double(Self.sourceNodes.count)),q=Self.sourceNodes[i]
            if q.sq(readout.ring)>pow(readout.radius-28,2) || readout.cells.contains(i){continue}
            if readout.elapsed==0 && abs(q.x)<=120 && abs(q.z+180)<=210{continue}
            var spacing=Double.infinity
            for other in readout.cells{spacing=min(spacing,Self.sourceNodes[other].sq(q))}
            if readout.place==0{spacing=min(spacing,readout.runner.sq(q)*5)}
            if spacing>best{best=spacing;selected=i}
        }
        if let n=selected{readout.cells.append(n)}
    }
    private mutating func destination()->Int? {
        var best = -Double.infinity,goal:Int?
        for(i,n) in Self.sourceNodes.enumerated(){
            if n.sq(readout.ring)>pow(readout.radius-10,2){continue}
            let d=readout.runner.distance(n)
            let score = -abs(0.5*(d+d)-455)-1.4*(d-d)-4*max(0,180-d)+random()*82
            if score>best{best=score;goal=i}
        }
        return goal
    }
    private static func ease(_ n:Double)->Double{n<=0 ? 0:n>=1 ? 1:n*n*(3-2*n)}
    private mutating func collapse(){
        let t=readout.elapsed,first=Self.ease((t-11)/35),second=Self.ease((t-54)/37),last=Self.ease((t-98)/36)
        let progress=0.32*first+0.38*second+0.30*last
        readout.ring = .init(x:Self.sourceNodes[center].x*progress,z:Self.sourceNodes[center].z*progress)
        readout.radius=914-259*first-242*second-161*last
    }
    /// Exact city/sprint.js swept crossing, including periodic map seam.
    static func crossing(_ a:StormPoint,_ b:StormPoint,_ goal:StormPoint,radius:Double=11)->Double {
        func wrap(_ n:Double)->Double{n-2160*floor((n+1080)/2160)}
        let u=wrap(a.x-goal.x),v=wrap(a.z-goal.z),x=wrap(b.x-a.x),z=wrap(b.z-a.z)
        let d=x*x+z*z,c=u*u+v*v-radius*radius
        if c<=0{return 0}
        if d==0{return -1}
        let dot=u*x+v*z
        if dot>=0 || dot*dot<d*c{return -1}
        let t=(-dot-sqrt(max(0,dot*dot-d*c)))/d
        return t<=1 ? t:-1
    }
    private mutating func eliminate(_ reason:StormExit){
        if readout.place != 0{return};readout.place=1;readout.out=reason;readout.revision+=1
    }
    private mutating func final(){
        readout.phase = .dash;readout.finish=destination();until=readout.elapsed+53
        hit = .infinity;readout.charge=9;readout.cells.removeAll(keepingCapacity:true);readout.revision+=1
    }
    mutating func leave(){guard readout.phase != .done else{return};eliminate(.left);readout.phase = .done;readout.revision+=1}
    /// Returns original one-shot +55% refill intent only on a live phase and observed new pickup.
    /// No tank write is performed here. The owner applies it at most once to the accepted tick.
    mutating func tick(dt:Double,driver:StormDriver?)throws->Bool {
        guard readout.phase != .done else{return false}
        guard dt.isFinite,dt>0,dt<=0.05,driver.map({$0.point.valid && $0.airY.isFinite && $0.airY>=0 && $0.airY<=10000}) != false else{throw SoloEventFault.invalidObservation}
        readout.elapsed+=dt
        let time=readout.elapsed,inDash=readout.phase == .dash,from=readout.runner,old=readout.pickups
        if !inDash{collapse()}
        var observed=false
        if let car=driver {
            if !born{
                if car.point.distance(readout.runner)>35{
                    if time>2.5{eliminate(.left)}
                }else{warp=car.warp;born=true}
            }
            if born && readout.place==0 {
                let span=time-stamp
                if car.ridge || car.prototype || car.warp != warp || car.point.distance(readout.runner)>14+min(0.6,span)*155 {eliminate(.left)}
                else {stamp=time;readout.runner=car.point;observed=true}
            }
        }else if time>2.5 {eliminate(.left)}
        if observed {
            if !inDash{
                let outside=readout.runner.distance(readout.ring)-readout.radius
                readout.charge=soloClamp(readout.charge+dt*(outside>0 ? -1-min(0.72,outside/320):0.62),0,9)
                if readout.charge==0 {eliminate(.storm)}
                else if driver!.airY<4 {
                    if let i=readout.cells.indices.reversed().first(where:{Self.crossing(from,readout.runner,Self.sourceNodes[readout.cells[$0]],radius:10)>=0}){
                        readout.cells.remove(at:i);readout.rank=min(5,readout.rank+1);readout.pickups+=1;readout.charge=9;readout.revision+=1
                    }
                }
            }
            if readout.place==0 {
                if let goal=readout.finish {
                    let f=Self.crossing(from,readout.runner,Self.sourceNodes[goal])
                    if f>=0 && driver!.airY<4{let previous=last ?? (time-dt);hit=min(hit,previous+(time-previous)*f)}
                }
                last=time
            }
        }
        // Unfilled humans-only grid: never award a parked lone runner the victory.
        if readout.place != 0 || time >= (inDash ? until:90) {
            if readout.place==0{eliminate(.timeout)}
            readout.phase = .done;readout.revision+=1
        }else if inDash && hit < .infinity {
            readout.place=1;readout.phase = .done;readout.revision+=1
        }else if !inDash && readout.pickups>=3{final()}
        return readout.place==0 && readout.pickups>old
    }
}
