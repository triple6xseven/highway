import Foundation

enum SoloEventFault: Error { case invalidObservation, scopeChanged, unsupported, alreadyFinished }

@inline(__always) func soloClamp(_ x:Double,_ minValue:Double,_ maxValue:Double)->Double {max(minValue,min(maxValue,x))}
@inline(__always) func soloSign(_ x:Double)->Int {x>0 ? 1:x<0 ? -1:0}

/// Observation from one *accepted* original-rule fixed physical tick. No force or pose writes.
/// Landing and angular-proof values must come from the already-qualified owner, never UI/network.
struct SoloDriftPose: Codable, Equatable {
    let s,x,slip,v,vx,heading,yaw,yawRate,rearSlip,rearLoad,longitudinal:Double
    let alive,airborne,recovering:Bool
    func valid()->Bool {
        [s,x,slip,v,vx,heading,yaw,yawRate,rearSlip,rearLoad,longitudinal].allSatisfy{$0.isFinite && abs($0)<=1e9} && v>=0 && rearLoad>=0
    }
}
struct SoloDriftLanding:Codable {let s,x,v,vx:Double}
struct SoloDriftObservation:Codable {
    let p:SoloDriftPose
    let time,dt,curvature,cooldown,width:Double
    // Optional source corridorBounds.min/max, sampled by the physical owner from the actual route.
    let corridor:[Double]?
    let rail,angularProof,catchRules:Bool
    let landing:SoloDriftLanding?
    let resetByContact:Bool
    func validate()throws {
        guard p.valid(),[time,dt,curvature,cooldown,width].allSatisfy({$0.isFinite}),
              time>=0,time<=1e8,dt>0,dt<=0.05,abs(curvature)<1,width>0,width<=100,cooldown>=0 else{throw SoloEventFault.invalidObservation}
        if let c=corridor {guard c.count==2,c.allSatisfy({$0.isFinite && abs($0)<=1000}),c[0]<c[1] else{throw SoloEventFault.invalidObservation}}
        if let l=landing {guard [l.s,l.x,l.v,l.vx].allSatisfy({$0.isFinite && abs($0)<=1e9}),l.v>=0 else{throw SoloEventFault.invalidObservation}}
    }
}
struct SoloDriftJudge: Encodable, Equatable {
    private(set) var s,x,slip:Double
    private(set) var side=0,rejoin=false,neutral=false,held=0.0,lockout=0.0,reason=0,until=0.0,smooth=0.0,clean=0.0,cleanSectors=0,sectorDrift=0.0,sideDistance=0.0,arc=0,arcs=0,clipped=false,clips=0,transitionAt = -1.0
    private(set) var chain=0,comboTime=0.0,grace=0.0,entry=0.0,links=0,direction=0,multiplier=1,drifting=false,points=0.0,score=0,bestChain=0,switches=0
    private var lastTime:Double?=nil
    init(start:SoloDriftPose) throws {
        guard start.valid() else{throw SoloEventFault.invalidObservation}
        s=start.s;x=start.x;slip=start.slip
    }
    static let reasons=["","Hold angle","Smooth slide","Apex line","Clip zone","Rail proximity","Clean sector","Transition","Chain lost","Straighten up","Hold the line","Rejoin cleanly"]
    func feedback(at t:Double)->String{t<=until ? Self.reasons[reason]:""}
    mutating private func explain(_ r:Int,_ duration:Double,_ time:Double) {
        if reason>r && time<until{return};reason=r;until=time+duration
    }
    mutating private func resetChain(){chain=0;comboTime=0;grace=0;entry=0;links=0;direction=0;multiplier=1;drifting=false}
    mutating private func breakChain(_ r:Int,_ t:Double) {
        if direction != 0 || entry != 0 || drifting{resetChain()}
        held=0;side=0;sideDistance=0;sectorDrift=0;clean=0;arcs=0;clipped=false;neutral=false;transitionAt = -1
        if r != 0{explain(r,0.6,t)}
    }
    /// Exact source scoreDrift ordering. Use value copies to avoid partial changes on invalid input.
    mutating func tick(_ o:SoloDriftObservation)throws {
        try o.validate()
        if let t=lastTime {guard abs(o.time-t-o.dt)<1e-6 else{throw SoloEventFault.scopeChanged}}
        lastTime=o.time
        if o.resetByContact{resetChain()}
        let p=o.p,t=o.time,dt=o.dt,k=o.curvature
        let ds=p.s-s,dx=p.x-x,angle=abs(p.slip),raw=p.slip-slip
        let circular=o.catchRules && abs(p.slip)<=Double.pi && abs(slip)<=Double.pi
        let delta=circular ? (raw>Double.pi ? raw-2*Double.pi : raw < -Double.pi ? raw+2*Double.pi : raw):raw
        s=p.s;x=p.x;slip=p.slip
        let advance=ds*(1-k*p.x), touched=o.catchRules && o.landing != nil
        let contactProof=touched && !o.rail && o.landing?.s==p.s && o.landing?.x==p.x
        let ev=contactProof ? o.landing!.v:p.v,evx=contactProof ? o.landing!.vx:p.vx
        let angular=o.catchRules && o.angularProof
        let plausible=advance>=0 && abs(advance-ev*dt)<0.018+dt*dt*60 && abs(dx-evx*dt)<0.018+dt*dt*60 &&
            (abs(delta)<0.03+dt*6 || angular) && abs(atan2(p.vx,p.v)-p.heading)<0.012 && cos(p.yaw-p.heading-p.slip)>0.99992
        if !plausible || o.cooldown>0 || !p.alive || p.airborne || touched || (angular && abs(delta)>=0.03+dt*6) || p.recovering ||
           angle>1.08 || abs(p.yawRate)>3.6 || p.v<5 || abs(p.heading)>0.65 {
            let impact=o.rail && ds>=0 && ds<=dt*155 && abs(dx)<dt*155+0.2
            if !plausible && !impact{lockout=0.8;rejoin=true}
            breakChain(o.cooldown>0 ? 8:!plausible ? 11:angle>1.08 || p.recovering ? 9:0,t);return
        }
        lockout=max(0,lockout-dt)
        if angle<0.07{rejoin=false}
        if lockout != 0 || rejoin{return}
        let sign=soloSign(p.slip),sf=Double(sign)
        let natural=angle>0.145 && angle<1 && -p.rearSlip*sf>0.082 && p.rearLoad>0 &&
            p.longitudinal>6 && abs(p.heading)<0.51 && p.v>10 && advance>dt*8
        if angle<0.07{neutral=true}
        if side != sign || !natural{side=sign;entry=0}
        entry=natural ? entry+dt : 0
        drifting=entry>=0.125
        if !drifting {
            if natural{explain(1,0.25,t)}
            if direction != 0 {grace-=dt;if grace<=0{breakChain(0,t)}};return
        }
        var bonus=0.0
        if direction != 0 && sign != direction {
            if neutral && held>=0.16 && sideDistance>=2.4 && grace>0.15 {
                links+=1;switches+=1;transitionAt=t
                bonus+=floor(45+45*soloClamp(grace/1.6,0,1)+0.5);explain(7,0.82,t)
            } else {breakChain(0,t);return}
            held=0;sideDistance=0;clipped=false
        }
        direction=sign;neutral=false;grace=1.6;held+=dt;sideDistance+=advance;comboTime+=dt
        multiplier=min(5,1+links+Int(floor(comboTime/2.5)))
        let extent=abs(cos(p.yaw))+2.16*abs(sin(p.yaw))
        var width=o.width,across=p.x
        if let c=o.corridor{width=(c[1]-c[0])*0.5;across=p.x-(c[0]+c[1])*0.5}
        let margin=width-abs(across)-extent,aligned=k*sf>0.004,onLine=aligned && across*sf>0.23*width
        if aligned && arc != sign{arc=sign;arcs+=1;clipped=false}
        let clip=onLine && k*sf>0.011 && margin>0.28 && margin<1.6
        if clip && !clipped{clipped=true;clips+=1;bonus+=75;explain(4,0.78,t)}
        let rail=margin>0.20 && margin<0.84 && abs(p.vx)<2.1
        clean+=advance;sectorDrift+=dt
        if clean>=36 && sectorDrift>=1{clean=0;sectorDrift=0;cleanSectors+=1;bonus+=110;explain(6,0.86,t)}
        let stable=1-soloClamp(abs(delta)/dt/1.7,0,1)
        smooth+=(stable-smooth)*min(1,dt*11)
        let control=soloClamp(1-max(0,angle-0.68)*2.8,0.12,1)
        let quality=1+(aligned ? 0.14:0)+(onLine ? 0.16:0)+(rail ? 0.20:0)+0.20*smooth
        let credit=advance*(3+15*min(angle,0.68))*quality*control
        points+=(credit+bonus)*Double(multiplier)
        let total=Int(floor(points))
        chain+=total-score;score=total;bestChain=max(bestChain,chain)
        if rail{explain(5,0.36,t)}else if onLine{explain(3,0.32,t)}else if smooth>0.65{explain(2,0.25,t)}else{explain(1,0.20,t)}
    }
}
