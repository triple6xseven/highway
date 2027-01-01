import Foundation

/// Isolated 3D stock ZXC collision proxy against the actual authored oriented
/// Tidal obstacle boxes. The former upright support body is NOT applied to
/// an airborne car; neither the source spring state nor the live world is
/// mutated here. No arbitrary rollover/roof support is enabled.
enum TidalAirborneBoxContact {
    typealias V=SIMD3<Double>
    typealias Obstacle=TidalDistrictMesh.Obstacle
    enum Failure:Error,Equatable {case invalidPose,invalidGeometry,unsupportedShape,unresolvedWitness,unsupportedMotion,energy,unsupportedAngularState}
    struct Pose:Equatable {
        let origin:V,azimuth,pitch,bank,rigidRoll:Double
        // Existing Tidal uses the pure-roll source contact/landing state.
        // Nonzero end flip is not qualified by this isolated component.
        let rigidPitch:Double
    }
    struct Box {
        let center,half,right,up,back:V
        func axis(_ i:Int)->V{switch i{case 0:return right;case 1:return up;default:return back}}
        func corner(_ n:Int)->V{center+right*(n&1==0 ? -half.x:half.x)+up*(n&2==0 ? -half.y:half.y)+back*(n&4==0 ? -half.z:half.z)}
        func span(_ a:V)->Double{abs(TidalAirborneBoxContact.dot(a,right))*half.x+abs(TidalAirborneBoxContact.dot(a,up))*half.y+abs(TidalAirborneBoxContact.dot(a,back))*half.z}
        func contains(_ p:V,tolerance:Double=2e-8)->Bool{let d=p-center;return abs(TidalAirborneBoxContact.dot(d,right))<=half.x+tolerance && abs(TidalAirborneBoxContact.dot(d,up))<=half.y+tolerance && abs(TidalAirborneBoxContact.dot(d,back))<=half.z+tolerance}
    }
    struct Geometry {
        let car:Box,com:V,pitchAxis:V,rollAxis:V
    }
    struct Separation:Equatable {let normal:V,gap:Double} // >0 clear, <0 penetration
    struct Hit {
        let obstacleID:String,normal:V,depth:Double,point:V
    }
    struct SweepBracket {let clearUntil,touchBy:Double,hit:Hit,pose:Pose}
    enum Sweep {case clear,contact(SweepBracket),uncertain,alreadyOverlapping}
    struct Velocity:Equatable {let mx,my,mz,yawRate,flightRate,bankRate:Double}
    struct Response {
        let velocity:Velocity,correctedOrigin:V,worldOmega:V,normalImpulse,tangentImpulse,closing,normalAfter,energyBefore,energyAfter:Double
        let withinSourceRateBounds:Bool
    }
    static let halfWidth=1.14,halfLength=2.38,height=1.35
    private static let profile=PassSuspensionData.profiles[31]
    private static let yawK=PassSessionData.profiles[31].inertia/profile.mass
    private static let pitchK=0.17*profile.wheelbase*profile.wheelbase+profile.cgHeight*profile.cgHeight
    private static let rollK=0.14*profile.track*profile.track+0.38*profile.cgHeight*profile.cgHeight
    private static let cg=profile.cgHeight
    static func dot(_ a:V,_ b:V)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
    static func cross(_ a:V,_ b:V)->V{.init(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
    static func norm(_ a:V)->Double{sqrt(dot(a,a))}
    private static func finite(_ v:V)->Bool{v.x.isFinite&&v.y.isFinite&&v.z.isFinite}
    private static func valid(_ p:Pose)->Bool{finite(p.origin)&&abs(p.origin.x)<=1e6&&abs(p.origin.z)<=1e6&&abs(p.origin.y)<=1000&&[p.azimuth,p.pitch,p.bank,p.rigidRoll,p.rigidPitch].allSatisfy(\.isFinite)&&abs(p.azimuth)<=Double.pi&&abs(p.pitch)<=0.70&&abs(p.bank)<=1.2&&abs(p.rigidRoll)<=Double.pi&&p.rigidPitch==0}
    static func geometry(_ p:Pose)throws->Geometry{
        guard valid(p)else{throw Failure.invalidPose}
        // Exact CityVehicleModel rotations Y(-azimuth) · X(pitch) ·
        // Z(bank+rigidRoll), using the stock rendered axes convention.
        // Retain COM under rigid roll (the ground origin is not the COM).
        let ca=cos(p.azimuth),sa=sin(p.azimuth),cp=cos(p.pitch),sp=sin(p.pitch)
        let yawRight=V(ca,0,sa),yawBack=V(-sa,0,ca),vertical=V(0,1,0)
        let pitchUp=vertical*cp+yawBack*sp,back=vertical*(-sp)+yawBack*cp
        let r=p.bank+p.rigidRoll,cr=cos(r),sr=sin(r),baseUp=yawRight*(-sin(p.bank))+pitchUp*cos(p.bank)
        let right=yawRight*cr+pitchUp*sr,up=yawRight*(-sr)+pitchUp*cr
        let com=p.origin+baseUp*cg,center=com+up*(height*0.5-cg)
        return .init(car:.init(center:center,half:.init(halfWidth,height*0.5,halfLength),right:right,up:up,back:back),com:com,pitchAxis:yawRight,rollAxis:back)
    }
    static func obstacleBox(_ o:Obstacle)throws->Box{
        guard finite(o.center),o.height.isFinite,(0.001...200).contains(o.height)else{throw Failure.invalidGeometry}
        guard case let .box(r,f,w,l)=o.shape else{throw Failure.unsupportedShape}
        guard finite(r),finite(f),abs(r.y)<1e-8,abs(f.y)<1e-8,abs(dot(r,r)-1)<1e-8,abs(dot(f,f)-1)<1e-8,abs(dot(r,f))<1e-8,w.isFinite,l.isFinite,(0.001...100).contains(w),(0.001...100).contains(l)else{throw Failure.invalidGeometry}
        return .init(center:o.center+V(0,o.height*0.5,0),half:.init(w*0.5,o.height*0.5,l*0.5),right:r,up:.init(0,1,0),back:-f)
    }
    /// All 15 separating axes, including the rotated cross-edge axes.
    /// No OBB-vs-AABB shortcut or vertical-upright approximation.
    static func separation(_ a:Box,_ b:Box)->Separation{
        let d=a.center-b.center;var best=Separation(normal:.init(1,0,0),gap: -Double.infinity)
        func axis(_ q:V){let n2=dot(q,q);if n2<1e-20{return};let n=q/sqrt(n2),proj=dot(d,n),gap=abs(proj)-a.span(n)-b.span(n)
            if gap>best.gap{best = .init(normal:proj>=0 ? n:-n,gap:gap)}}
        for i in 0..<3{axis(a.axis(i));axis(b.axis(i))}
        for i in 0..<3{for j in 0..<3{axis(cross(a.axis(i),b.axis(j)))}}
        return best
    }
    /// Actual overlapping polyhedron points: keep contained corners and
    /// clip all edges against other box planes. The convex intersection centroid
    /// lies in the shared contact volume, giving a real lever rather than an
    /// invented application at the bumper center.
    private static func contactPoint(_ a:Box,_ b:Box)throws->V{
        var points=[V]();points.reserveCapacity(32)
        func add(_ p:V){if !points.contains(where:{dot($0-p,$0-p)<1e-16}){points.append(p)}}
        func clip(_ q:Box,_ other:Box){
            for i in 0..<8{let p=q.corner(i);if other.contains(p){add(p)}}
            for i in 0..<8{for d in 0..<3 where (i&(1<<d))==0{
                let a=q.corner(i),v=q.corner(i|(1<<d))-a,local=a-other.center
                var lo=0.0,hi=1.0,ok=true
                for k in 0..<3{let n=other.axis(k),e=other.half[k],x=dot(local,n),u=dot(v,n)
                    if abs(u)<1e-12{if abs(x)>e+2e-8{ok=false;break};continue}
                    let t0=(-e-x)/u,t1=(e-x)/u
                    lo=max(lo,min(t0,t1));hi=min(hi,max(t0,t1))
                    if lo>hi+2e-9{ok=false;break}
                }
                if ok&&lo<=hi+2e-9{add(a+v*max(0,min(1,lo)));add(a+v*max(0,min(1,hi)))}
            }}
        }
        clip(a,b);clip(b,a)
        guard !points.isEmpty else{throw Failure.unresolvedWitness}
        let mean=points.reduce(V.zero,+)/Double(points.count)
        // Convex average really belongs to both boxes. A projection onto a
        // guessed mid-plane may leave the clipped contact patch at an edge.
        guard finite(mean),norm(mean-a.center)<4,a.contains(mean),b.contains(mean)else{throw Failure.unresolvedWitness}
        return mean
    }
    static func overlap(_ pose:Pose,obstacle o:Obstacle)throws->Hit?{
        let a=try geometry(pose).car,b=try obstacleBox(o),s=separation(a,b)
        guard s.gap < -1e-10 else{return nil}
        return .init(obstacleID:o.id,normal:s.normal,depth:-s.gap,point:try contactPoint(a,b))
    }
    private static func angularDelta(_ a:Double,_ b:Double)->Double{atan2(sin(b-a),cos(b-a))}
    static func interpolate(_ a:Pose,_ b:Pose,_ t:Double)->Pose{
        .init(origin:a.origin+(b.origin-a.origin)*t,azimuth:atan2(sin(a.azimuth+angularDelta(a.azimuth,b.azimuth)*t),cos(a.azimuth+angularDelta(a.azimuth,b.azimuth)*t)),pitch:a.pitch+(b.pitch-a.pitch)*t,bank:a.bank+(b.bank-a.bank)*t,rigidRoll:atan2(sin(a.rigidRoll+angularDelta(a.rigidRoll,b.rigidRoll)*t),cos(a.rigidRoll+angularDelta(a.rigidRoll,b.rigidRoll)*t)),rigidPitch:0)
    }
    /// A conservative continuous certificate for actual linearly interpolated
    /// fixed-tick pose/attitude. At a midpoint, every box point is within
    /// projected translation plus a 4m rotational Lipschitz bound (stock
    /// proxy maximum radius incl COM correction <3.7m). A separating axis
    /// with a larger gap clears the entire interval, not merely endpoints.
    /// Unresolvable grazing, excessive work or invalid attitude fail closed.
    static func sweep(from a:Pose,to b:Pose,obstacle o:Obstacle)throws->Sweep{
        guard valid(a),valid(b)else{throw Failure.invalidPose}
        let move=b.origin-a.origin,angles=abs(angularDelta(a.azimuth,b.azimuth))+abs(b.pitch-a.pitch)+abs(b.bank-a.bank)+abs(angularDelta(a.rigidRoll,b.rigidRoll))
        guard norm(move)<=2.0,angles<=0.20 else{throw Failure.unsupportedMotion}
        let box=try obstacleBox(o)
        if separation(try geometry(a).car,box).gap < -1e-10{return .alreadyOverlapping}
        var work=0,earliestPossible:Double?,actual:(Double,Pose,Hit)?
        func search(_ l:Double,_ h:Double)throws{
            if actual != nil{return};work+=1;if work>1024{throw Failure.unresolvedWitness}
            let mid=(l+h)*0.5,p=interpolate(a,b,mid),s=separation(try geometry(p).car,box)
            let radius=(abs(dot(move,s.normal))+4*angles)*(h-l)*0.5
            if s.gap>radius+1e-9{return}
            if h-l<=1e-6{
                if earliestPossible==nil{earliestPossible=l}
                if let hit=try overlap(p,obstacle:o){actual=(mid,p,hit);return}
                let q=interpolate(a,b,h)
                if let hit=try overlap(q,obstacle:o){actual=(h,q,hit)}
                return
            }
            try search(l,mid);try search(mid,h)
        }
        do{try search(0,1)}catch Failure.unresolvedWitness{return .uncertain}
        if let (u,p,hit)=actual,let l=earliestPossible,u-l<=1e-5{return .contact(.init(clearUntil:l,touchBy:u,hit:hit,pose:p))}
        return earliestPossible==nil ? .clear:.uncertain
    }
    static func response(pose p:Pose,velocity v:Velocity,hit h:Hit,obstacle o:Obstacle)throws->Response{
        guard h.obstacleID==o.id,let exact=try overlap(p,obstacle:o),exact.normal==h.normal,exact.depth==h.depth,exact.point==h.point,
              [v.mx,v.my,v.mz,v.yawRate,v.flightRate,v.bankRate].allSatisfy(\.isFinite),abs(v.mx)<=200,abs(v.my)<=100,abs(v.mz)<=200,abs(v.yawRate)<=4.8,abs(v.flightRate)<=3.3,abs(v.bankRate)<=9 else{throw Failure.unsupportedMotion}
        let g=try geometry(p),n=h.normal,r=h.point-g.com,globalY=V(0,-1,0)
        var linear=V(v.mx,v.my,v.mz),omega=globalY*v.yawRate+g.pitchAxis*v.flightRate+g.rollAxis*v.bankRate
        func invI(_ a:V)->V{g.car.right*(dot(a,g.car.right)/pitchK)+g.car.up*(dot(a,g.car.up)/yawK)+g.car.back*(dot(a,g.car.back)/rollK)}
        func effective(_ a:V)->Double{let q=cross(r,a);return 1+dot(q,invI(q))}
        func pointVelocity()->V{linear+cross(omega,r)}
        func energy()->Double{0.5*(dot(linear,linear)+pitchK*pow(dot(omega,g.car.right),2)+yawK*pow(dot(omega,g.car.up),2)+rollK*pow(dot(omega,g.car.back),2))}
        func apply(_ impulse:V){linear+=impulse;omega+=invI(cross(r,impulse))}
        let before=energy(),speed=max(0,-dot(pointVelocity(),n));var j=0.0,drag=0.0
        if speed>1e-10{
            let e=0.035+0.17*speed/(speed+8)
            j=(1+e)*speed/effective(n);apply(n*j)
            // Source tangent coefficient, but 3D point velocity/friction and
            // all rotational inertias. Friction must dissipate, never steer.
            let q=pointVelocity(),t=q-n*dot(q,n),s=norm(t)
            if s>1e-10{let u=t/s;drag=min(j*0.17,s/effective(u));apply(-u*drag)}
            let closing=dot(pointVelocity(),n)
            if closing < 0 {let correction = -closing/effective(n);apply(n*correction);j+=correction}
        }
        let after=energy(),vn=dot(pointVelocity(),n)
        guard [before,after,vn,j,drag].allSatisfy(\.isFinite),after<=before+1e-8*max(1,before),vn>=(-1e-8) || speed==0 else{throw Failure.energy}
        // Convert real world omega back to the original source Euler rates
        // (azimuth, airborne pitch, rigid bank). No uprighting, no synthetic
        // end flip or clipping excessive rates into accepted source states.
        let a=globalY,b=g.pitchAxis,c=g.rollAxis,det=dot(a,cross(b,c))
        guard abs(det)>0.7 else{throw Failure.unsupportedAngularState}
        let yaw=dot(omega,cross(b,c))/det,pitch=dot(a,cross(omega,c))/det,roll=dot(a,cross(b,omega))/det
        let output=Velocity(mx:linear.x,my:linear.y,mz:linear.z,yawRate:yaw,flightRate:pitch,bankRate:roll)
        let corrected=p.origin+n*(h.depth+1e-6)
        let correctedPose=Pose(origin:corrected,azimuth:p.azimuth,pitch:p.pitch,bank:p.bank,rigidRoll:p.rigidRoll,rigidPitch:p.rigidPitch)
        guard try overlap(correctedPose,obstacle:o)==nil,finite(corrected),finite(omega)else{throw Failure.unresolvedWitness}
        return .init(velocity:output,correctedOrigin:corrected,worldOmega:omega,normalImpulse:j,tangentImpulse:drag,closing:speed,normalAfter:vn,energyBefore:before,energyAfter:after,withinSourceRateBounds:abs(yaw)<=4.8&&abs(pitch)<=3.3&&abs(roll)<=9)
    }
}
