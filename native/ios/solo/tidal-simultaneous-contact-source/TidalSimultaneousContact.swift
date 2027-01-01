import Foundation

/// Offline multi-contact rigid impulse candidate, mass-normalized stock ZXC
/// inertia. World momentum retained; no Euler rate cap, fabricated ground
/// support, stock landing token, or product authority is produced.
enum TidalSimultaneousContact {
    typealias V=TidalAirborneBoxContact.V
    typealias C=TidalAirborneBoxContact
    enum Failure:Error,Equatable {case invalidInput,nonconvergence(Double,Double,Int),incompatibleGeometry,energy,unresolvedFriction}
    enum Kind:Equatable {case obstacle,wheelProxy,actualTyre,actualBody,conservativeBodyProxy}
    struct Constraint:Equatable {
        let id:String,kind:Kind,point,normal:V,depth,restitution,friction:Double
    }
    struct Body {let com:V,axes:C.Box,velocity,omega:V}
    struct Impulse {let id:String,normal:Double,tangent:V,initialClosing,finalNormalVelocity,target:Double}
    struct Result {let velocity,omega,worldMomentum,translation:V,energyBefore,energyAfter,maxNormalResidual,maxFrictionResidual,maxTranslationResidual:Double
        let impulseIterations,translationIterations:Int,impulses:[Impulse],withinOldRateEnvelope:Bool}
    private static let setup=PassSuspensionData.profiles[31],yawK=PassSessionData.profiles[31].inertia/setup.mass
    private static let pitchK=0.17*setup.wheelbase*setup.wheelbase+setup.cgHeight*setup.cgHeight,rollK=0.14*setup.track*setup.track+0.38*setup.cgHeight*setup.cgHeight
    private static func finite(_ v:V)->Bool{v.x.isFinite&&v.y.isFinite&&v.z.isFinite}
    private static func norm(_ v:V)->Double{C.norm(v)}
    private static func dot(_ a:V,_ b:V)->Double{C.dot(a,b)}
    static func makeBody(pose p:C.Pose,velocity v:C.Velocity)throws->Body{
        let g=try C.geometry(p),w=V(0,-v.yawRate,0)+g.pitchAxis*v.flightRate+g.rollAxis*v.bankRate
        return .init(com:g.com,axes:g.car,velocity:.init(v.mx,v.my,v.mz),omega:w)
    }
    static func solve(body b:Body,contacts input:[Constraint])throws->Result {
        let a=b.axes
        guard (1...16).contains(input.count),Set(input.map(\.id)).count==input.count,input.allSatisfy({c in !c.id.isEmpty&&finite(c.point)&&finite(c.normal)&&abs(dot(c.normal,c.normal)-1)<1e-7&&(0...0.5).contains(c.depth)&&(0...0.205).contains(c.restitution)&&(0...0.5).contains(c.friction)&&norm(c.point-b.com)<=4}),finite(b.com),finite(b.velocity),finite(b.omega),norm(b.velocity)<=200,norm(b.omega)<=35,[a.right,a.up,a.back].allSatisfy({abs(dot($0,$0)-1)<1e-8}),abs(dot(a.right,a.up))<1e-8,abs(dot(a.right,a.back))<1e-8,abs(dot(a.up,a.back))<1e-8 else{throw Failure.invalidInput}
        let constraints=input.sorted{$0.id<$1.id},N=constraints.count
        var v=b.velocity,w=b.omega,lambda=Array(repeating:0.0,count:N),tangents=Array(repeating:V.zero,count:N)
        func invI(_ q:V)->V{a.right*(dot(q,a.right)/pitchK)+a.up*(dot(q,a.up)/yawK)+a.back*(dot(q,a.back)/rollK)}
        func momentum(_ q:V)->V{a.right*(dot(q,a.right)*pitchK)+a.up*(dot(q,a.up)*yawK)+a.back*(dot(q,a.back)*rollK)}
        func pointVelocity(_ c:Constraint)->V{v+C.cross(w,c.point-b.com)}
        func effective(_ c:Constraint,_ u:V,_ q:V)->Double{let r=c.point-b.com;return dot(u,q)+dot(C.cross(r,u),invI(C.cross(r,q)))}
        func apply(_ c:Constraint,_ impulse:V){v+=impulse;w+=invI(C.cross(c.point-b.com,impulse))}
        let initial=constraints.map{-dot(pointVelocity($0),$0.normal)},targets=zip(initial,constraints).map{max(0,$0.0)*$0.1.restitution}
        let before=0.5*(dot(v,v)+dot(w,momentum(w)))
        var reverseNormalResidual=Double.infinity,frictionResidual=Double.infinity,steps=0
        for k in 0..<128 {
            for i in 0..<N {
                let c=constraints[i],n=c.normal
                let q=dot(pointVelocity(c),n),eff=effective(c,n,n)
                guard eff>1e-8 else{throw Failure.invalidInput}
                let next=max(0,lambda[i]+(targets[i]-q)/eff),change=next-lambda[i];lambda[i]=next;apply(c,n*change)
                // Full 2D tangent basis with spin coupling, bounded Coulomb
                // cone. Projection of the accumulated impulse, not a series
                // of unconstrained drag nudges that could add energy.
                let seed=abs(n.y)<0.8 ? V(0,1,0):V(1,0,0),u0=C.cross(n,seed),u=u0/norm(u0),t=C.cross(n,u)
                let pv=pointVelocity(c),k00=effective(c,u,u),k01=effective(c,u,t),k11=effective(c,t,t),det=k00*k11-k01*k01
                guard det>1e-10 else{throw Failure.unresolvedFriction}
                let old0=dot(tangents[i],u),old1=dot(tangents[i],t),c0=dot(pv,u)-k00*old0-k01*old1,c1=dot(pv,t)-k01*old0-k11*old1
                let radius=c.friction*lambda[i]
                func solveAt(_ m:Double)->V{let x=k00+m,y=k11+m,d=x*y-k01*k01;return u*((-y*c0+k01*c1)/d)+t*((k01*c0-x*c1)/d)}
                // Solve exact 2D disk-constrained effective-mass friction:
                // KKT (K+mu I)j=-c, |j|<=radius. Euclidean projection of
                // K^-1 c is not the correct dissipative disk when K anisotropic.
                var wanted=radius==0 ? V.zero:solveAt(0)
                if norm(wanted)>radius&&radius>0{
                    var lo=0.0,hi=1.0
                    while norm(solveAt(hi))>radius&&hi<1e10{hi*=2}
                    guard hi<1e10 else{throw Failure.unresolvedFriction}
                    for _ in 0..<42{let m=(lo+hi)*0.5;if norm(solveAt(m))>radius{lo=m}else{hi=m}}
                    wanted=solveAt(hi)
                }
                apply(c,wanted-tangents[i]);tangents[i]=wanted
            }
            steps=k+1;reverseNormalResidual=0;frictionResidual=0
            for i in 0..<N {let c=constraints[i],n=c.normal,p=pointVelocity(c),vn=dot(p,n),s=vn-targets[i],j=lambda[i]
                reverseNormalResidual=max(reverseNormalResidual,max(0,-s),j>1e-8 ? abs(s):0)
                // If sticking (inside cone) tangent speed must converge to
                // zero. Sliding friction must oppose actual tangent velocity.
                let t=p-n*vn,m=norm(tangents[i]),limit=c.friction*j,slip=norm(t)
                frictionResidual=max(frictionResidual,max(0,m-limit))
                if m<limit-1e-6{frictionResidual=max(frictionResidual,slip)}
                else if m>1e-8&&slip>1e-8{frictionResidual=max(frictionResidual,max(0,1+dot(tangents[i],t)/(m*slip)))}
            }
            if reverseNormalResidual<=1e-6&&frictionResidual<=1e-5{break}
        }
        guard reverseNormalResidual<=1e-6,frictionResidual<=1e-5 else{throw Failure.nonconvergence(reverseNormalResidual,frictionResidual,steps)}
        let L=momentum(w),after=0.5*(dot(v,v)+dot(w,L))
        guard finite(v),finite(w),finite(L),before.isFinite,after.isFinite,after<=before+1e-8*max(1,before)else{throw Failure.energy}
        // Independent simultaneous minimum-translation candidate: project
        // origin onto half-space intersection using Dykstra offsets. No
        // velocity injection, rotation, or arbitrary push through terrain.
        var translation=V.zero,projections=Array(repeating:V.zero,count:N),residual=Double.infinity,translationChange=Double.infinity,iters=0
        for k in 0..<128 {
            let previous=translation
            for i in 0..<N{let c=constraints[i],value=translation+projections[i],missing=c.depth+1e-5-dot(value,c.normal),next=value+c.normal*max(0,missing);projections[i]=value-next;translation=next}
            iters=k+1;residual=constraints.map{max(0,$0.depth+1e-5-dot(translation,$0.normal))}.max() ?? 0
            translationChange=norm(translation-previous);if residual<=1e-7&&translationChange<1e-8{break}
        }
        guard residual<=1e-7,translationChange<1e-8,norm(translation)<=0.5,finite(translation)else{throw Failure.incompatibleGeometry}
        let out=constraints.enumerated().map{i,c in Impulse(id:c.id,normal:lambda[i],tangent:tangents[i],initialClosing:initial[i],finalNormalVelocity:dot(pointVelocity(c),c.normal),target:targets[i])}
        // This is only a conservative magnitude test against source caps,
        // not an invitation to map world angular momentum to stock state.
        return .init(velocity:v,omega:w,worldMomentum:L,translation:translation,energyBefore:before,energyAfter:after,maxNormalResidual:reverseNormalResidual,maxFrictionResidual:frictionResidual,maxTranslationResidual:residual,impulseIterations:steps,translationIterations:iters,impulses:out,withinOldRateEnvelope:norm(w)<=3.3)
    }
}
