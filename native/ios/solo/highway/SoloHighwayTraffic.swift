import Foundation

/// The course owner supplies its already integrated player observation.
/// This is not a viewer control, a physics driver or a multiplayer surface.
struct SoloHighwayPlayerObservation:Equatable,Codable {
    let s,x,v,vx,yaw,airY:Double
    func validate()throws{
        guard s.isFinite,(0...4_000_000).contains(s),x.isFinite,abs(x)<=24,
              v.isFinite,(0...140).contains(v),vx.isFinite,abs(vx)<=140,
              yaw.isFinite,abs(yaw)<=16,airY.isFinite,(0...100).contains(airY)
        else{throw SoloHighwayFailure.invalidPlayer}
    }
}
enum SoloHighwayTrafficArc:Int,Codable {
    /// Classic and older archived traffic arc, not the legacy player solver.
    case legacy
    /// The current crest-and-gravity world pose in arcade.js.
    case worldFlight
}
struct SoloHighwayRamp:Equatable,Codable{
    let id:Int
    let s,x,v:Double
    let truck:Bool
    let height,length:Double
}
struct SoloHighwayNPC:Equatable,Codable{
    let id,lane:Int
    var generation:Int=0
    var speed=0.0,v=0.0,s=0.0,x=0.0,brake=0.0,airY=0.0,airPitch=0.0
    var passed=false,closest=20.0,over=false
}
struct SoloHighwayPrism:Equatable{let index:Int;let station,lateral:Double}

final class SoloHighwayTraffic {
    static let stepSeconds=1.0/120.0
    private static let pace:[Double]=[17,24,29,34,32,28,21,15]
    let seed:UInt32
    let arc:SoloHighwayTrafficArc
    private(set) var traffic:[SoloHighwayNPC]=[]
    private(set) var ramps:[SoloHighwayRamp]=[]
    private(set) var nextRamp=115.0,rampID=0
    private(set) var ticks=0,previousStation=0.0
    private static func clamp(_ x:Double,_ lo:Double,_ hi:Double)->Double{max(lo,min(hi,x))}
    private func sample(_ salt:UInt32,_ key:Int)->Double{SoloHighwayRoute.sample(seed&+salt,key)}

    init(seed:UInt32,arc:SoloHighwayTrafficArc){
        self.seed=seed;self.arc=arc
        traffic.reserveCapacity(40);ramps.reserveCapacity(4)
        for lane in 0..<8{
            let first=lane==3 ? 125:31+sample(0,lane+94)*64
            for j in 0..<5{
                var c=SoloHighwayNPC(id:5*lane+j,lane:lane)
                recycle(&c,station:first+Double(j*65)+sample(0,c.id+787)*16)
                traffic.append(c)
            }
        }
        updateRamps(0)
    }
    private func recycle(_ c:inout SoloHighwayNPC,station:Double){
        let key=c.id+40*c.generation;c.generation+=1
        c.speed=Self.pace[c.lane]+sample(0,key)*4-2;c.v=c.speed;c.s=station
        c.x=SoloHighwayRoute.lanes[c.lane]+(sample(91,key)-0.5)*0.24
        c.brake=0;c.airY=0;c.airPitch=0;c.passed=false;c.closest=20;c.over=false
    }
    private func updateRamps(_ s:Double){
        let behind=s-42
        while let first=ramps.first,first.s<behind{ramps.removeFirst()}
        while nextRamp<s+358{
            let id=rampID;rampID+=1
            let lane=id==0 ? 3:Int(floor(sample(0,103+id)*8))
            if nextRamp>=behind{ramps.append(.init(id:id,s:nextRamp,x:SoloHighwayRoute.lanes[lane],v:0,truck:false,height:1.15,length:9))}
            nextRamp+=168+sample(0,id+182)*80
        }
    }

    /// The shared renderer can derive the same position/yaw frame for both
    /// road and roadside traffic; its car mesh remains independently owned.
    static func roadFrame(x:Double,y:Double,z:Double,fx:Double,fz:Double,gx:Double,gz:Double)throws->[Double]{
        guard [x,y,z,fx,fz,gx,gz].allSatisfy({$0.isFinite}),
              abs(fx)<=1e3,abs(fz)<=1e3,abs(gx)<=1e3,abs(gz)<=1e3,abs(fx)+abs(fz)>1e-8 else{throw SoloHighwayFailure.invalidSample}
        let fy=gx*fx+gz*fz,il=1/sqrt(fx*fx+fy*fy+fz*fz)
        let forwardX=fx*il,forwardZ=fz*il,forwardY=fy*il,ny=1/sqrt(1+gx*gx+gz*gz)
        let nx = -gx*ny,nz = -gz*ny
        return [forwardY*nz-forwardZ*ny,forwardZ*nx-forwardX*nz,forwardX*ny-forwardY*nx,0,
                nx,ny,nz,0,-forwardX,-forwardY,-forwardZ,0,x,y,z,1]
    }
    static func visiblePrisms(seed:UInt32,station s:Double)throws->[SoloHighwayPrism]{
        guard s.isFinite,(0...4_000_000).contains(s) else{throw SoloHighwayFailure.invalidStation}
        let first=3*max(0,Int(floor((s-212)/415)))
        var result=[SoloHighwayPrism]();result.reserveCapacity(3)
        for i in first..<first+6 {
            let at=try SoloHighwayRoute.prismStation(i),d=at-s
            if d>255{break}
            if d<=0{continue}
            result.append(.init(index:i,station:at,lateral:try SoloHighwayRoute.prismLane(seed:seed,index:i)))
        }
        return result
    }

    private func courtesy(_ x:Double,_ s:Double,_ v:Double,_ other:SoloHighwayPlayerObservation)->Double{
        if other.airY>1.3{return 0}
        let gap=s-other.s,closing=other.v-v
        if gap < -5||gap>44||closing<3{return 0}
        let dx=x-other.x
        if abs(dx)>3.25{return 0}
        let toward=other.vx*Self.clamp(gap/closing,0,0.44)
        let t=Self.clamp((44-gap)/31,0,1)*Self.clamp((gap+5)/9,0,1)
        func sign(_ x:Double)->Double{x==0 ? 0:x<0 ? -1:1}
        let side=abs(dx)<0.32 ? sign(x):sign(dx)
        return side*0.55*t*t*(3-2*t)*Self.clamp((closing-3)/12,0,1)*Self.clamp((3.25-abs(dx-toward))*0.91,0,1)
    }
    private func rampPose(_ c:inout SoloHighwayNPC,_ r:SoloHighwayRamp,past:Double){
        let slope=SoloHighwayRoute.roadSlope(r.s)+r.height/r.length
        if past<=0{
            c.airY=r.height*(1+past/r.length)
            let grade=SoloHighwayRoute.roadSlope(c.s)
            c.airPitch=atan(grade+r.height/r.length)-atan(grade)
            return
        }
        if c.v<=0{return}
        let t=past/c.v
        if t>1.3{return}
        let lip=SoloHighwayRoute.height(r.s)+r.height
        c.airY=max(0,lip+past*slope-0.5*SoloHighwayRoute.gravity*t*t-SoloHighwayRoute.height(c.s))
        if c.airY>0{
            let grade=SoloHighwayRoute.roadSlope(c.s)
            c.airPitch=(atan(slope)-atan(grade)-0.48*t)*Self.clamp(c.airY/0.25,0,1)
        }
    }
    private func pose(_ c:inout SoloHighwayNPC,start:Double){
        let raised=c.airY>0
        c.airY=0;c.airPitch=0
        for r in ramps{
            if abs(r.x-c.x)>1.65{continue}
            let past=c.s-r.s
            if past < -r.length||past > (arc == .worldFlight ? 47:35){continue}
            if arc == .worldFlight{
                if start<=r.s||raised{rampPose(&c,r,past:past)}
                return
            }
            if past<0 {
                c.airY=r.height*(1+past/r.length);c.airPitch=0.117
            }else{
                let t=past/max(c.v,8)
                c.airY=max(0,r.height+4.4*t-0.5*SoloHighwayRoute.gravity*t*t)
                if c.airY>0{c.airPitch=0.11-0.48*t}
            }
        }
    }

    /// Exactly one original 120-Hz *solo traffic* tick. The route advances
    /// monotonically at the actual game's <=140 m/s bound. Rejoin, rewind,
    /// network crew, arbitrary seeking and snapshot restore require their
    /// separate application owner; do not silently fabricate those states.
    func step(afterPlayer p:SoloHighwayPlayerObservation,dt:Double=SoloHighwayTraffic.stepSeconds)throws{
        try p.validate()
        guard dt==Self.stepSeconds,p.s>=previousStation,p.s-previousStation<=1.5,ticks<Int.max else{throw SoloHighwayFailure.invalidTick}
        updateRamps(p.s)
        let width=1.94+1.6*abs(sin(p.yaw))
        for i in traffic.indices{
            var c=traffic[i]
            let d=c.s-p.s,base=c.lane*5
            var gap=400.0,nearest=0.0
            if d<0&&abs(c.x-p.x)<width&&p.airY<1.38{gap = -d;nearest=p.v}
            var front = -1e9,back=1e9
            for j in base..<base+5 where i != j{
                let other=traffic[j]
                if other.s>front{front=other.s};if other.s<back{back=other.s}
                if other.s>c.s&&other.s-c.s<gap{gap=other.s-c.s;nearest=other.v}
            }
            if d < -36&&front<p.s+337{
                let gapAhead=43+sample(79,c.id+40*c.generation)*51
                recycle(&c,station:Self.clamp(front+gapAhead,p.s+301,p.s+364));traffic[i]=c;continue
            }
            if d>365{
                recycle(&c,station:min(back-8,p.s-25-sample(79,c.id+40*c.generation)*5));c.passed=true;traffic[i]=c;continue
            }
            if abs(d)<47 {
                let centre=SoloHighwayRoute.lanes[c.lane]
                let path=centre+courtesy(centre,c.s,c.v,p)
                c.x+=Self.clamp(path-c.x,-1.85*dt,1.85*dt)
                if d<0 && -d<35&&p.airY<1.38&&abs(c.x-p.x-p.vx*0.32)<width && -d<gap{gap = -d;nearest=p.v}
            }
            let target=Self.clamp(nearest+(gap-7)*0.64,0,c.speed)
            c.brake=target<c.v-0.9||gap<9&&nearest<2 ? 1:0
            c.v+=Self.clamp(target-c.v,-10*dt,4*dt)
            c.v=min(c.v,max(0,nearest+(gap-6)/dt))
            let start=c.s;c.s+=c.v*dt
            pose(&c,start:start);traffic[i]=c
        }
        previousStation=p.s;ticks+=1
    }
}
