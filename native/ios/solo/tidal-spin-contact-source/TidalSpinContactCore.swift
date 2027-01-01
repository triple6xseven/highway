import Foundation

/// New, explicitly spin-aware partial-contact candidate. The original
/// source has only equivalent axle wheel speeds. Symmetric physical
/// left/right initialization at a verified unloaded handoff is an
/// explicit new model assumption, NOT existing source truth. Thereafter
/// each physical wheel owns its own canonical angular momentum.
enum TidalSpinContactCore {
    typealias V=TidalAirborneBoxContact.V
    typealias C=TidalAirborneBoxContact
    typealias Axes=TidalPostImpactRigidCandidate.Axes
    enum Failure:Error,Equatable {case invalidState,inertia,invalidContact,nonconvergence,energy,momentum,unsupportedActuation}
    static let source=PassSuspensionData.profiles[31],radius=StockPassData.profiles[31].radius
    static let axialEquivalentWheelMassFraction=0.024
    static let rotorK=0.5*axialEquivalentWheelMassFraction*radius*radius
    static let pitchK=0.17*source.wheelbase*source.wheelbase+source.cgHeight*source.cgHeight
    static let yawK=PassSessionData.profiles[31].inertia/source.mass
    static let rollK=0.14*source.track*source.track+0.38*source.cgHeight*source.cgHeight
    struct State:Equatable {
        let t:Double,com,velocity,totalMomentum:V,axes:Axes,rack:Double
        let rotorMomentum:[Double] // canonical along actual wheel axes, /M
        var root:V{com-axes.up*source.cgHeight}
    }
    struct Kinematics {
        let omega:V,relativeSpin:[Double],wheelAxis:[V],rimSpeed:[Double],energy,angularEnergy:Double
    }
    struct Contact {
        let wheel:Int,point,normal:V,depth,restitution,friction:Double
    }
    struct Receipt {
        let state:State,impulse,tangent,pointBefore,pointAfter:V
        let normalImpulse,energyBefore,energyAfter,workResidual,momentumResidual,rotorResidual,normalResidual,frictionResidual,symmetryResidual,correction:Double
        let iterations:Int
        let before,after:Kinematics
    }
    struct Actuation {
        let state:State,work,sourceAlignedReaction:Double
        let before,after:Kinematics
    }
    private static func finite(_ v:V)->Bool{v.x.isFinite&&v.y.isFinite&&v.z.isFinite}
    private static func dot(_ a:V,_ b:V)->Double{C.dot(a,b)}
    private static func norm(_ a:V)->Double{C.norm(a)}
    private static func lockedMultiply(_ w:V,_ a:Axes)->V{a.right*(dot(w,a.right)*pitchK)+a.up*(dot(w,a.up)*yawK)+a.back*(dot(w,a.back)*rollK)}
    private static func lockedInverse(_ l:V,_ a:Axes)->V{a.right*(dot(l,a.right)/pitchK)+a.up*(dot(l,a.up)/yawK)+a.back*(dot(l,a.back)/rollK)}
    static func axleAxes(_ a:Axes,_ rack:Double)throws->[V] {
        guard a.valid,rack.isFinite,abs(rack)<=0.8552113334772214+1e-12 else{throw Failure.invalidState}
        return (0..<4).map{i in let x=i==0 ? -0.849:0.849,t=tan(rack),steer=i<2 ? -atan2(t,1-t*x/2.76):0
            return a.right*cos(steer)-a.back*sin(steer)}
    }
    static func wheelCenter(_ s:State,_ i:Int)throws->V{
        guard (0..<4).contains(i)else{throw Failure.invalidContact}
        let side=i&1 != 0 ? 1.0:-1.0,axle=source.wheelbase*((i<2 ? 1.0:0)-source.frontWeight)
        return s.root+s.axes.vector(.init(side*source.track*0.5,radius,-axle))
    }
    /// J = I_locked - sum k*a*a^T (normalized by source mass).
    /// Use a symmetric positive-definite Cholesky solve in chassis axes.
    /// The locked inertia is the earlier source-derived inertia; each rotor
    /// DOF is relative to that body, so subtract its axial locked component
    /// when canonical wheel momenta are given. No double-counting energy.
    private struct Factor {
        let a:Axes,x,y,z,b,c,e:Double
        init(_ a:Axes,wheel:[V])throws {
            var j00=pitchK,j11=yawK,j22=rollK,j01=0.0,j02=0.0,j12=0.0
            for w in wheel{let p=dot(w,a.right),q=dot(w,a.up),r=dot(w,a.back);j00-=rotorK*p*p;j11-=rotorK*q*q;j22-=rotorK*r*r;j01-=rotorK*p*q;j02-=rotorK*p*r;j12-=rotorK*q*r}
            guard j00>1e-8 else{throw Failure.inertia};let x=sqrt(j00),b=j01/x,c=j02/x,y2=j11-b*b
            guard y2>1e-8 else{throw Failure.inertia};let y=sqrt(y2),e=(j12-c*b)/y,z2=j22-c*c-e*e
            guard z2>1e-8 else{throw Failure.inertia}
            self.a=a;self.x=x;self.y=y;self.z=sqrt(z2);self.b=b;self.c=c;self.e=e
        }
        func solve(_ l:V)->V{
            let l0=dot(l,a.right),l1=dot(l,a.up),l2=dot(l,a.back)
            let u=l0/x,v=(l1-b*u)/y,w=(l2-c*u-e*v)/z
            let q=w/z,p=(v-e*q)/y,r=(u-b*p-c*q)/x
            return a.right*r+a.up*p+a.back*q
        }
        func multiply(_ w:V)->V{
            let p=dot(w,a.right),q=dot(w,a.up),r=dot(w,a.back),u=x*p+b*q+c*r,v=y*q+e*r,z0=z*r
            return a.right*(x*u)+a.up*(b*u+y*v)+a.back*(c*u+e*v+z*z0)
        }
    }
    private static func validate(_ s:State)throws {
        guard s.t.isFinite,s.t>=0,finite(s.com),finite(s.velocity),finite(s.totalMomentum),s.rotorMomentum.count==4,s.rotorMomentum.allSatisfy({$0.isFinite&&abs($0)<4}),
              norm(s.velocity)<=200,s.axes.valid else{throw Failure.invalidState}
    }
    static func kinematics(_ s:State)throws->Kinematics {
        try validate(s)
        let axis=try axleAxes(s.axes,s.rack),f=try Factor(s.axes,wheel:axis)
        var l=s.totalMomentum
        for i in 0..<4{l-=axis[i]*s.rotorMomentum[i]}
        let omega=f.solve(l),relative=(0..<4).map{s.rotorMomentum[$0]/rotorK-dot(axis[$0],omega)},rim=relative.map{-$0*radius}
        let spin=s.rotorMomentum.reduce(0.0){$0+$1*$1/rotorK},angular=0.5*(dot(omega,f.multiply(omega))+spin)
        let energy=0.5*dot(s.velocity,s.velocity)+angular
        guard finite(omega),norm(omega)<=35,rim.allSatisfy({$0.isFinite&&abs($0)<=500}),energy.isFinite,energy>=0 else{throw Failure.invalidState}
        return .init(omega:omega,relativeSpin:relative,wheelAxis:axis,rimSpeed:rim,energy:energy,angularEnergy:angular)
    }
    /// Actual physical model constructor only after independent caller
    /// proves unloaded first contact geometry. Symmetric source split is
    /// a chosen initial condition; test harness can explicitly provide
    /// asymmetric states to verify subsequent dynamics.
    static func make(time:Double,com:V,velocity:V,axes:Axes,rack:Double,omega:V,rimSpeed:[Double])throws->State{
        guard rimSpeed.count==4,rimSpeed.allSatisfy({$0.isFinite&&abs($0)<=500}),finite(omega)else{throw Failure.invalidState}
        let axis=try axleAxes(axes,rack),relative=rimSpeed.map{-$0/radius}
        var total=lockedMultiply(omega,axes)
        for i in 0..<4{total+=axis[i]*(rotorK*relative[i])}
        let p=(0..<4).map{rotorK*(relative[$0]+dot(axis[$0],omega))}
        let s=State(t:time,com:com,velocity:velocity,totalMomentum:total,axes:axes,rack:rack,rotorMomentum:p)
        let k=try kinematics(s)
        let exact=0.5*dot(velocity,velocity)+0.5*dot(omega,lockedMultiply(omega,axes))+(0..<4).reduce(0.0){sum,i in sum+0.5*rotorK*relative[i]*relative[i]+rotorK*relative[i]*dot(axis[i],omega)}
        guard norm(k.omega-omega)<1e-10,zip(k.rimSpeed,rimSpeed).allSatisfy({abs($0.0-$0.1)<1e-10}),abs(k.energy-exact)<1e-9 else{throw Failure.inertia}
        return s
    }
    /// Qualification-only prescribed relative-speed target. Proves the
    /// original aligned source reaction identity for a chosen relative
    /// increment; holding an undriven wheel's relative speed fixed can
    /// require bearing torque. Not used for live candidate next actuation.
    static func relativeTargetForQualification(_ s:State,frontDelta:Double,rearDelta:Double)throws->Actuation {
        guard [frontDelta,rearDelta].allSatisfy({$0.isFinite&&abs($0)<=10}) else{throw Failure.unsupportedActuation}
        let before=try kinematics(s),relative=(0..<4).map{before.relativeSpin[$0]-($0<2 ? frontDelta:rearDelta)/radius}
        var spin=V.zero
        for i in 0..<4{spin+=before.wheelAxis[i]*(rotorK*relative[i])}
        let omega=lockedInverse(s.totalMomentum-spin,s.axes),p=(0..<4).map{rotorK*(relative[$0]+dot(before.wheelAxis[$0],omega))}
        let state=State(t:s.t,com:s.com,velocity:s.velocity,totalMomentum:s.totalMomentum,axes:s.axes,rack:s.rack,rotorMomentum:p),after=try kinematics(state)
        guard norm(after.omega-omega)<1e-10,zip(after.relativeSpin,relative).allSatisfy({abs($0.0-$0.1)<1e-10})else{throw Failure.momentum}
        return .init(state:state,work:after.energy-before.energy,sourceAlignedReaction:axialEquivalentWheelMassFraction*radius*(frontDelta+rearDelta)/pitchK,before:before,after:after)
    }
    /// Physically coupled equal per-axle CANONICAL drive/brake impulse.
    /// Existing zero-load source equivalent speed delta determines rotor
    /// torque impulse in source effective mass units. In this new model
    /// ideal undriven bearings retain canonical p, rather than servo an
    /// unchanged relative spin speed against chassis rotation. Total
    /// world angular momentum retained; only exact modeled rotor impulses
    /// change, and actual relative rim changes follow the coupled solve.
    static func applyDriveImpulse(_ s:State,frontDelta:Double,rearDelta:Double)throws->Actuation {
        guard [frontDelta,rearDelta].allSatisfy({$0.isFinite&&abs($0)<=10}) else{throw Failure.unsupportedActuation}
        let before=try kinematics(s)
        let p=(0..<4).map{s.rotorMomentum[$0]-rotorK*($0<2 ? frontDelta:rearDelta)/radius}
        let state=State(t:s.t,com:s.com,velocity:s.velocity,totalMomentum:s.totalMomentum,axes:s.axes,rack:s.rack,rotorMomentum:p)
        let after=try kinematics(state)
        let frontActual=0.5*(after.rimSpeed[0]+after.rimSpeed[1]-before.rimSpeed[0]-before.rimSpeed[1])
        let rearActual=0.5*(after.rimSpeed[2]+after.rimSpeed[3]-before.rimSpeed[2]-before.rimSpeed[3])
        let beforeMeanP=(0..<4).map{s.rotorMomentum[$0]},work=after.energy-before.energy
        // At fixed pose canonical actuator impulse changes mechanical
        // energy by generalized average relative rotor angular rate. No
        // external chassis torque is added; work of internal actuator
        // on its relative spin coordinate equals the mechanical delta
        // at fixed total L (relative not absolute angular rates).
        var canonicalWork=0.0
        for i in 0..<4 {
            let dp=p[i]-beforeMeanP[i]
            let average=0.5*(before.relativeSpin[i]+after.relativeSpin[i])
            canonicalWork += dp*average
        }
        guard abs(work-canonicalWork)<1e-8 else{throw Failure.energy}
        return .init(state:state,work:work,sourceAlignedReaction:axialEquivalentWheelMassFraction*radius*(frontActual+rearActual)/pitchK,before:before,after:after)
    }
    static func pointVelocity(_ s:State,wheel:Int,point:V)throws->V {
        let k=try kinematics(s),center=try wheelCenter(s,wheel),t=C.cross(k.wheelAxis[wheel],point-center)
        return s.velocity+C.cross(k.omega,point-s.com)+t*k.relativeSpin[wheel]
    }
    static func solve(_ s:State,_ contact:Contact)throws->Receipt {
        // Rear rigid axle only; front steering joint contact kinematics
        // require the separately applied steer actuator velocity.
        guard (2..<4).contains(contact.wheel),finite(contact.point),finite(contact.normal),abs(dot(contact.normal,contact.normal)-1)<1e-8,
              contact.depth.isFinite,(0...0.0001).contains(contact.depth),(0...0.205).contains(contact.restitution),(0...0.5).contains(contact.friction) else{throw Failure.invalidContact}
        let old=try kinematics(s),axis=old.wheelAxis[contact.wheel],center=try wheelCenter(s,contact.wheel),lever=contact.point-s.com,radial=contact.point-center-axis*dot(contact.point-center,axis)
        // Actual source finite cylindrical tyre support (both outer edges).
        // Accept exact source physical radius and axial width only.
        guard abs(norm(radial)-radius)<1e-7,abs(dot(contact.point-center,axis))<=0.31*radius+1e-7,
              norm(lever)<4,abs(dot(C.cross(axis,radial),contact.normal))<1e-7 else{throw Failure.invalidContact}
        let tangentLever=C.cross(axis,contact.point-center),f=try Factor(s.axes,wheel:old.wheelAxis),n=contact.normal
        let v0=try pointVelocity(s,wheel:contact.wheel,point:contact.point)
        func delta(_ j:V)->V {
            let dp=dot(tangentLever,j),dL=C.cross(lever,j),dw=f.solve(dL-axis*dp),dq=dp/rotorK-dot(axis,dw)
            return j+C.cross(dw,lever)+tangentLever*dq
        }
        func response(_ j:V)->V{v0+delta(j)}
        let t0=C.cross(n,abs(n.y)<0.8 ? V(0,1,0):V(1,0,0)),u=t0/norm(t0),t=C.cross(n,u)
        let basis=[n,u,t];var symmetry=0.0
        for a in basis{for b in basis{symmetry=max(symmetry,abs(dot(a,delta(b))-dot(b,delta(a))))}}
        let nn=dot(n,delta(n)),k00=dot(u,delta(u)),k01=dot(u,delta(t)),k11=dot(t,delta(t)),det=k00*k11-k01*k01
        guard symmetry<1e-8,nn>1e-8,k00>0,k11>0,det>1e-10 else{throw Failure.inertia}
        let closing = -dot(v0,n),target=max(0,closing)*contact.restitution
        var normal=0.0,tangent=V.zero,normalResidual=Double.infinity,frictionResidual=Double.infinity,iterations=0
        for i in 0..<128 {
            normal=max(0,normal+(target-dot(response(n*normal+tangent),n))/nn)
            let p=response(n*normal+tangent),old0=dot(tangent,u),old1=dot(tangent,t),c0=dot(p,u)-k00*old0-k01*old1,c1=dot(p,t)-k01*old0-k11*old1,limit=contact.friction*normal
            func at(_ mu:Double)->V{let x=k00+mu,y=k11+mu,d=x*y-k01*k01;return u*((-y*c0+k01*c1)/d)+t*((k01*c0-x*c1)/d)}
            var wanted=limit==0 ? V.zero:at(0)
            if limit>0&&norm(wanted)>limit{
                var lo=0.0,hi=1.0
                while norm(at(hi))>limit&&hi<1e10{hi*=2}
                guard hi<1e10 else{throw Failure.nonconvergence}
                for _ in 0..<42{let m=(lo+hi)*0.5;if norm(at(m))>limit{lo=m}else{hi=m}}
                wanted=at(hi)
            }
            tangent=wanted;iterations=i+1
            let final=response(n*normal+tangent),vn=dot(final,n),slip=final-n*vn,ds=vn-target,j=norm(tangent)
            normalResidual=max(0,-ds,normal>1e-8 ? abs(ds):0)
            frictionResidual=max(0,j-limit)
            if j<limit-1e-6{frictionResidual=max(frictionResidual,norm(slip))}
            else if j>1e-8&&norm(slip)>1e-8{frictionResidual=max(frictionResidual,max(0,1+dot(tangent,slip)/(j*norm(slip))))}
            if normalResidual<=1e-6&&frictionResidual<=1e-5{break}
        }
        guard normalResidual<=1e-6,frictionResidual<=1e-5 else{throw Failure.nonconvergence}
        let impulse=n*normal+tangent,dL=C.cross(lever,impulse),dp=dot(tangentLever,impulse)
        var p=s.rotorMomentum;p[contact.wheel]+=dp
        let correction=max(0,contact.depth)+1e-5
        let updated=State(t:s.t,com:s.com+n*correction,velocity:s.velocity+impulse,totalMomentum:s.totalMomentum+dL,axes:s.axes,rack:s.rack,rotorMomentum:p)
        let new=try kinematics(updated),pointAfter=try pointVelocity(updated,wheel:contact.wheel,point:contact.point+n*correction)
        let energyWork=dot(impulse,(v0+pointAfter)*0.5),workResidual=abs((new.energy-old.energy)-energyWork)
        var rotorResidual=0.0
        for i in 0..<4{rotorResidual=max(rotorResidual,abs(updated.rotorMomentum[i]-s.rotorMomentum[i]-(i==contact.wheel ? dp:0)))}
        let momentumResidual=norm(updated.totalMomentum-s.totalMomentum-dL)
        guard workResidual<1e-8,new.energy<=old.energy+1e-8,momentumResidual<1e-10,rotorResidual<1e-10,norm(pointAfter-response(impulse))<1e-10 else{throw Failure.energy}
        return .init(state:updated,impulse:impulse,tangent:tangent,pointBefore:v0,pointAfter:pointAfter,normalImpulse:normal,energyBefore:old.energy,energyAfter:new.energy,workResidual:workResidual,momentumResidual:momentumResidual,rotorResidual:rotorResidual,normalResidual:normalResidual,frictionResidual:frictionResidual,symmetryResidual:symmetry,correction:correction,iterations:iterations,before:old,after:new)
    }
    /// Torque-free rigid + rotor evolution between contacts. Prescribed
    /// steering changes rotor axes, so compute separately the midpoint
    /// steering work at fixed canonical momenta. Neither world L nor p_i
    /// changes unless an explicit impulse or drive actuator changes them.
    struct FreeTrack {
        let before:State,duration:Double,acceleration:V,rackRate:Double,midOmega:V,midAxes:Axes
        func sample(_ t:Double)throws->State{
            let q=t-before.t
            guard q>=(-1e-12),q<=duration+1e-12 else{throw Failure.invalidState}
            return .init(t:t,com:before.com+before.velocity*q+acceleration*(0.5*q*q),velocity:before.velocity+acceleration*q,totalMomentum:before.totalMomentum,axes:before.axes.rotating(omega:midOmega,dt:q),rack:before.rack+rackRate*q,rotorMomentum:before.rotorMomentum)
        }
        func workResidual(to s:State)throws->(residual:Double,steeringWork:Double) {
            let endLength=s.t-before.t,mid=before.axes.rotating(omega:midOmega,dt:endLength*0.5)
            let a=State(t:before.t,com:before.com,velocity:before.velocity,totalMomentum:before.totalMomentum,axes:mid,rack:before.rack,rotorMomentum:before.rotorMomentum)
            let b=State(t:s.t,com:before.com,velocity:before.velocity,totalMomentum:before.totalMomentum,axes:mid,rack:s.rack,rotorMomentum:before.rotorMomentum)
            let steer=try kinematics(b).angularEnergy-kinematics(a).angularEnergy
            let err=try abs(kinematics(s).energy-kinematics(before).energy-dot(acceleration,s.com-before.com)-steer)
            guard s.totalMomentum==before.totalMomentum,s.rotorMomentum==before.rotorMomentum else{throw Failure.momentum}
            return(err,steer)
        }
    }
    static func free(_ s:State,duration:Double,acceleration:V,rackRate:Double)throws->FreeTrack{
        guard duration>0,duration<=1.0/960.0+1e-12,finite(acceleration),norm(acceleration)<100,rackRate.isFinite,abs(rackRate)<30 else{throw Failure.invalidState}
        let k=try kinematics(s),a=s.axes.rotating(omega:k.omega,dt:duration*0.5)
        let mid=State(t:s.t+duration*0.5,com:s.com,velocity:s.velocity,totalMomentum:s.totalMomentum,axes:a,rack:s.rack+rackRate*duration*0.5,rotorMomentum:s.rotorMomentum)
        let w=try kinematics(mid).omega
        guard norm(w)*duration<0.08 else{throw Failure.invalidState}
        return .init(before:s,duration:duration,acceleration:acceleration,rackRate:rackRate,midOmega:w,midAxes:a)
    }
}
