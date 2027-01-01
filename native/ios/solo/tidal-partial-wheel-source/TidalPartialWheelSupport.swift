import Foundation

/// Offline single-tyre phase. This is a new bounded contact owner, not the
/// stock whole-body landing solver and not a production City admission.
/// Contact uses the original physical tyre radius and actual indexed world
/// plane; independently test the outer stock rotating-rubber envelope.
/// State retains world angular momentum, not capped source Euler rates.
enum TidalPartialWheelSupport {
    typealias V=TidalAirborneBoxContact.V
    typealias C=TidalAirborneBoxContact
    typealias P=TidalTyrePlaneSweep
    typealias F=TidalWorldSurface.SupportPlane
    typealias G=TidalFiniteSupportGJK
    typealias S=TidalSimultaneousContact
    typealias Axes=TidalPostImpactRigidCandidate.Axes
    enum Failure:Error,Equatable {case invalidSource,unqualifiedInitialContact,unresolvedSource,unqualifiedResidual(String),contactEnergy,stockHandoff}
    static let dt=1.0/120.0
    private static let setup=PassSuspensionData.profiles[31],cg=setup.cgHeight
    private static let yawK=PassSessionData.profiles[31].inertia/setup.mass
    private static let pitchK=0.17*setup.wheelbase*setup.wheelbase+cg*cg,rollK=0.14*setup.track*setup.track+0.38*cg*cg
    static let friction=0.17 // same previous isolated rigid contact candidate, not claimed stock rolling traction
    static let maxLocalPenetration=0.000025 // discrete unilateral contact tolerance, 25µm
    struct SourceStep {
        let path:P.Path,beforeVelocity,endVelocity:C.Velocity,gravity:Double
        let tick:Int,previousAirborne,sourceTouch:Bool
        let originalSelectedHeight,originalClosing:Double,sourceSuspension:PassSuspensionState
    }
    struct State {
        let t:Double,com,velocity,worldMomentum:V,axes:Axes,rack:Double
        var root:V {com-axes.up*cg}
        var omega:V {TidalPartialWheelSupport.angularVelocity(worldMomentum,axes)}
        var box:C.Box{.init(center:com+axes.up*(C.height*0.5-cg),half:.init(C.halfWidth,C.height*0.5,C.halfLength),right:axes.right,up:axes.up,back:axes.back)}
        var energy:Double {0.5*(C.dot(velocity,velocity)+C.dot(omega,worldMomentum))}
    }
    struct Sample {let com,velocity,omega:V,axes:Axes,rack:Double
        var root:V {com-axes.up*cg}
        var box:C.Box{.init(center:com+axes.up*(C.height*0.5-cg),half:.init(C.halfWidth,C.height*0.5,C.halfLength),right:axes.right,up:axes.up,back:axes.back)}
    }
    struct Contact {let timeLower,timeUpper:Double,point,normal:V,face:F,gap,closing:Double,wheel:Int}
    struct Impulse {
        let at:Double,wheel:Int,normal:Double,tangent:V,point:V,energyLoss,normalResidual,translation:Double,iterations:Int
    }
    struct Certificate {
        let faces,intervals,obstacles:Int,maxAllowedDepth:Double
    }
    struct Result {
        let sourceChordFraction:Double,sourceContact:Contact,sourceSample:Sample,sourceRawClosing:Double
        let postImpact,final:State,impulses:[Impulse],substeps:Int
        let sourceBeforeCenterGap,sourceCenterGap,finalCenterGap,finalCenterClosing,sourceCenterClosing:Double
        let originalStockTouch,finalHistoricalStockTouch:Bool
        let sourceGateWithWheelClosing:Bool
        let sourceCertificate,residualCertificate:Certificate
        let maxEnergyDrift,maxLocalCorrection,finalPhysicalGap:Double
        let otherPhysicalGaps,finalRubberGaps:[Double]
    }
    private struct Wheel {
        let center,axis:V,rings:[P.Ring]
        func support(_ n:V)->V{
            let a=C.dot(axis,n),r=n-axis*a,m=C.norm(r)
            let best=rings.min(by:{$0.axial*a-$0.radius*m < $1.axial*a-$1.radius*m})!
            return center+axis*best.axial-(m>1e-12 ? r*(best.radius/m):.zero)
        }
    }
    private struct Track {
        let sample:(Double)throws->Sample
        let lower,upper:Double
        let linearStart,linearEnd:V
        let angularSpeed,rackSpeed:Double
        /// All stock tyre/body points lie within 4m of the integrated root
        /// (source) or COM (rigid); source Ackermann Lipschitz bound is 3.
        func speed(_ n:V)->Double {max(abs(C.dot(linearStart,n)),abs(C.dot(linearEnd,n)))+4*(angularSpeed+3*rackSpeed)}
        var speedBound:Double{max(C.norm(linearStart),C.norm(linearEnd))+4*(angularSpeed+3*rackSpeed)}
        func prefix(_ t:Double)->Track{.init(sample:sample,lower:lower,upper:t,linearStart:linearStart,linearEnd:linearEnd,angularSpeed:angularSpeed,rackSpeed:rackSpeed)}
    }
    private struct Count {var faces=0,intervals=0,obstacles=0}
    private static func finite(_ v:V)->Bool{v.x.isFinite&&v.y.isFinite&&v.z.isFinite}
    private static func angularVelocity(_ l:V,_ a:Axes)->V{a.right*(C.dot(l,a.right)/pitchK)+a.up*(C.dot(l,a.up)/yawK)+a.back*(C.dot(l,a.back)/rollK)}
    private static func momentum(_ w:V,_ a:Axes)->V{a.right*(C.dot(w,a.right)*pitchK)+a.up*(C.dot(w,a.up)*yawK)+a.back*(C.dot(w,a.back)*rollK)}
    private static func angleDelta(_ a:Double,_ b:Double)->Double{atan2(sin(b-a),cos(b-a))}
    private static func require(_ x:Bool,_ e:Failure)throws{guard x else{throw e}}
    private static func sourceTrack(_ s:SourceStep)throws->(Track,V) {
        let p=s.path.before,q=s.path.after,v0=V(s.beforeVelocity.mx,s.beforeVelocity.my,s.beforeVelocity.mz),v1=V(s.endVelocity.mx,s.endVelocity.my,s.endVelocity.mz)
        try require(s.tick>0&&s.previousAirborne && !s.sourceTouch && s.gravity.isFinite&&(9.81...35).contains(s.gravity)&&finite(v0)&&finite(v1)&&C.norm(v0)<100&&C.norm(v1)<100&&s.sourceSuspension.frontLoad==0&&s.sourceSuspension.rearLoad==0&&p.rigidPitch==0&&q.rigidPitch==0,.invalidSource)
        // The horizontal signed source displacement is trapezoidal,
        // vertical is the actual constant launch-gravity equation. Confirm
        // both from the unchanged real source endpoints before subdividing.
        let acc=(v1-v0)/dt
        try require(abs(acc.y+s.gravity)<1e-9 && C.norm(p.origin+(v0+v1)*(dt*0.5)-q.origin)<1e-10,.invalidSource)
        let yaw=angleDelta(p.azimuth,q.azimuth)/dt,pitch=(q.pitch-p.pitch)/dt,bank=(q.bank-p.bank)/dt,roll=angleDelta(p.rigidRoll,q.rigidRoll)/dt
        // Restricted to actual stable-bank pure-roll airborne stock step.
        // Rates come from the displacement, not a fictitious interpolator
        // that treats a post-wind yaw rate as the already integrated rate.
        try require(abs(bank)<1e-10&&abs(pitch-s.endVelocity.flightRate)<1e-9&&abs(roll-s.endVelocity.bankRate)<1e-9 && abs(yaw)<4.8&&abs(pitch)<3.3&&abs(roll)<9&&s.path.beforeRack.isFinite&&s.path.afterRack.isFinite,.invalidSource)
        let rackSpeed=abs(s.path.afterRack-s.path.beforeRack)/dt
        let t=Track(sample:{ t in
            let f=t/dt,k=s.path.pose(f),origin=p.origin+v0*t+acc*(0.5*t*t),pose=C.Pose(origin:origin,azimuth:k.azimuth,pitch:k.pitch,bank:k.bank,rigidRoll:k.rigidRoll,rigidPitch:0)
            let g=try C.geometry(pose),a=Axes(right:g.car.right,up:g.car.up,back:g.car.back),base=g.com-origin
            let baseOmega=V(0,-yaw,0)+g.pitchAxis*pitch+g.rollAxis*bank
            return .init(com:g.com,velocity:v0+acc*t+C.cross(baseOmega,base),omega:baseOmega+g.rollAxis*roll,axes:a,rack:s.path.rack(f))
        },lower:0,upper:dt,linearStart:v0,linearEnd:v1,angularSpeed:abs(yaw)+abs(pitch)+abs(bank)+abs(roll),rackSpeed:rackSpeed)
        return (t,acc)
    }
    private static func wheel(_ p:P.Profile,_ s:Sample)throws->Wheel {
        try require(s.rack.isFinite&&abs(s.rack)<=0.8552113334772214+1e-12&&s.axes.valid&&(1...2048).contains(p.rings.count),.invalidSource)
        let a=s.axes,x=p.wheel==0 ? -0.849:0.849,turn=tan(s.rack),steer=p.wheel<2 ? -atan2(turn,1-turn*x/2.76):0
        return .init(center:s.root+a.vector(p.center),axis:a.right*cos(steer)-a.back*sin(steer),rings:p.rings)
    }
    private static func axes(_ f:F)->[(V,V)]{
        let v=f.vertices,c=(f.a+f.b+f.c)/3
        var out=[(f.normal,f.a)]
        for i in 0..<3{let a=v[i],b=v[(i+1)%3],d=b-a,n0=V(d.z,0,-d.x),m=C.norm(n0);if m>1e-10{let n=n0/m;out.append((C.dot(c-a,n)>0 ? -n:n,a))}}
        return out
    }
    private static func probe(_ w:Wheel,_ f:F)->G.Result {
        G.probe(wheel:.init(maximum:{w.support(-$0)}),terrain:.init(top:f.vertices,bottom:min(f.a.y,f.b.y,f.c.y,w.support(.init(0,1,0)).y)-4),seed:w.center-(f.a+f.b+f.c)/3)
    }
    private static func selectedPoint(_ w:Wheel,face:F,field:TidalWorldSurface)throws->(V,Double) {
        let point=w.support(face.normal),gap=C.dot(point-face.a,face.normal)
        guard let q=field.sourceSupportPlane(x:point.x,z:point.z),q==face,
              let floor=field.contact(x:point.x,z:point.z),floor.normal==face.normal,
              abs((point.y-floor.height)*face.normal.y-gap)<1e-8 else{throw Failure.unqualifiedResidual("selected source plane changed")}
        return(point,gap)
    }
    /// Exact convex separation or a bounded local normal allowance ONLY on
    /// the authenticated supporting triangle. Each allowed interval must
    /// keep the actual point-selected source plane; other finite triangles
    /// and analytic road candidates cannot be silently waived.
    private static func certify(_ track:Track,profiles:[P.Profile],field:TidalWorldSurface,allowedWheel:Int?,allowedFace:F?,allowance:Double,counter:inout Count)throws {
        try require(allowance>=0&&allowance<=maxLocalPenetration,.invalidSource)
        let mid=(track.lower+track.upper)*0.5,delta=track.upper-track.lower
        for p in profiles {
            let w=try wheel(p,track.sample(mid)),radius=0.65+track.speedBound*delta*0.5
            let faces=field.supportCandidates(x:w.center.x,z:w.center.z,radius:radius)
            try require(!faces.isEmpty&&faces.count<=256 && !field.roadCouldOverride(x:w.center.x,z:w.center.z,radius:radius),.unqualifiedResidual("unsupported terrain/road"))
            for f in faces {
                counter.faces+=1
                let allowed=p.shape == .sourcePhysicalCylinder && p.wheel==allowedWheel && f==allowedFace
                var work=0
                func go(_ l:Double,_ u:Double)throws {
                    work+=1;guard work<=2048 else{throw Failure.unqualifiedResidual("face sweep budget")}
                    let mm=(l+u)*0.5,s=try track.sample(mm),q=try wheel(p,s),length=u-l
                    for(n,v) in axes(f) where C.dot(q.support(n)-v,n)>track.speed(n)*length*0.5+1e-9{return}
                    if case let .separated(n,gap)=probe(q,f),gap>track.speed(n)*length*0.5+1e-9{return}
                    if allowed {
                        let (point,gap)=try selectedPoint(q,face:f,field:field)
                        // The support function value is Lipschitz in all
                        // directions; the selected support point itself can
                        // move with curvature. Here, rear tyre axle/ring
                        // feature has same sign with ample margin; |du/dt|
                        // of radial projection is <= 2|omega| / |radial|.
                        let axial=C.dot(q.axis,f.normal),radial=sqrt(max(0,1-axial*axial)),angle=track.angularSpeed*length*0.5
                        let stableFeature=abs(axial)>angle+1e-8&&radial>0.95
                        let pad=(track.speedBound+2*0.36*track.angularSpeed/0.95)*length*0.5+1e-9
                        if stableFeature&&gap+allowance>=track.speed(f.normal)*length*0.5&&field.stablePlaneDisk(f,x:point.x,z:point.z,radius:pad){return}
                    }
                    guard length>1e-8 else{throw Failure.unqualifiedResidual("uncertain wheel \(p.wheel) \(p.shape.rawValue) face \(f.id) allowed \(allowed)")}
                    try go(l,mm);try go(mm,u)
                }
                try go(track.lower,track.upper);counter.intervals+=work
            }
        }
    }
    private static func firstContact(track:Track,p:P.Profile,face:F,field:TidalWorldSurface)throws->Contact {
        var first:Double?,actual:(Double,V,Double)?,work=0
        func search(_ l:Double,_ u:Double)throws{
            if actual != nil{return};work+=1;guard work<=2048 else{throw Failure.unresolvedSource}
            let m=(l+u)*0.5,w=try wheel(p,track.sample(m)),gap=C.dot(w.support(face.normal)-face.a,face.normal)
            if gap>track.speed(face.normal)*(u-l)*0.5+1e-9{return}
            if u-l<=1e-8{
                if first==nil{first=l}
                for t in [m,u]{
                    let q=try wheel(p,track.sample(t)),(point,g)=try selectedPoint(q,face:face,field:field)
                    if g<=0{actual=(t,point,g);return}
                }
                return
            }
            try search(l,m);try search(m,u)
        }
        try search(track.lower,track.upper)
        guard let lo=first,let (hi,pnt,gap)=actual,hi-lo<=1e-7,
              field.stablePlaneDisk(face,x:pnt.x,z:pnt.z,radius:track.speedBound*(hi-lo)+1e-7)else{throw Failure.unresolvedSource}
        let s=try track.sample(hi),closing = -C.dot(s.velocity+C.cross(s.omega,pnt-s.com),face.normal)
        try require(closing>0&&gap>=(-1e-6),.unresolvedSource)
        return .init(timeLower:lo,timeUpper:hi,point:pnt,normal:face.normal,face:face,gap:gap,closing:closing,wheel:p.wheel)
    }
    private static func rigidTrack(_ s:State,_ dt:Double,_ acc:V,_ rackRate:Double)throws->Track {
        try require(s.axes.valid&&finite(s.velocity)&&finite(s.worldMomentum)&&dt>0&&dt<=1.0/960.0+1e-12,.invalidSource)
        let half=s.axes.rotating(omega:s.omega,dt:dt*0.5),w=angularVelocity(s.worldMomentum,half)
        try require(C.norm(w)*dt<=0.08,.invalidSource)
        return .init(sample:{ t in
            let t=t-s.t,a=s.axes.rotating(omega:w,dt:t)
            return .init(com:s.com+s.velocity*t+acc*(0.5*t*t),velocity:s.velocity+acc*t,omega:angularVelocity(s.worldMomentum,a),axes:a,rack:s.rack+rackRate*t)
        },lower:s.t,upper:s.t+dt,linearStart:s.velocity,linearEnd:s.velocity+acc*dt,angularSpeed:C.norm(w),rackSpeed:abs(rackRate))
    }
    /// Original obstacle boxes checked continuously against existing
    /// conservative hull. Nearby tapered polygons remain unsupported;
    /// this is not a new city-wide body-vs-floor hull.
    private static func certifyObstacles(_ track:Track,d:TidalPreparedDistrict,counter:inout Count)throws {
        let mid=try track.sample((track.lower+track.upper)*0.5),pad=track.speedBound*(track.upper-track.lower)*0.5+3
        for o in d.mesh.obstacles {
            let x:Double,z:Double
            switch o.shape{
            case .box(let r,let f,let w,let l):x=abs(r.x)*w*0.5+abs(f.x)*l*0.5;z=abs(r.z)*w*0.5+abs(f.z)*l*0.5
            case .taperedPolygon(let a,_,_):x=a;z=a
            }
            if abs(mid.com.x-o.center.x)>x+pad || abs(mid.com.z-o.center.z)>z+pad || mid.com.y+pad<o.center.y || mid.com.y-pad>o.center.y+o.height{continue}
            let box:C.Box;do{box=try C.obstacleBox(o)}catch{throw Failure.unqualifiedResidual("nearby unsupported obstacle \(o.id)")}
            counter.obstacles+=1;var work=0
            func go(_ l:Double,_ u:Double)throws{
                work+=1;guard work<=1024 else{throw Failure.unqualifiedResidual("obstacle budget")}
                let m=(l+u)*0.5,sep=C.separation(try track.sample(m).box,box)
                if sep.gap>track.speed(sep.normal)*(u-l)*0.5+1e-9{return}
                guard u-l>1e-8 else{throw Failure.unqualifiedResidual("obstacle \(o.id)")}
                try go(l,m);try go(m,u)
            }
            try go(track.lower,track.upper);counter.intervals+=work
        }
    }
    private static func pointImpulse(s:Sample,t:Double,wheel:Int,point:V,face:F,gap:Double)throws->(State,Impulse) {
        let out=try S.solve(body:.init(com:s.com,axes:s.box,velocity:s.velocity,omega:s.omega),contacts:[.init(id:"tyre.\(wheel).face.\(face.id)",kind:.wheelProxy,point:point,normal:face.normal,depth:max(0,-gap),restitution:0,friction:friction)])
        let j=out.impulses[0],distance=C.norm(out.translation)
        try require(out.energyAfter<=out.energyBefore&&out.maxNormalResidual<=1e-6&&out.maxFrictionResidual<=1e-5&&distance<=maxLocalPenetration+1.0001e-5&&j.normal>=0&&C.norm(j.tangent)<=friction*j.normal+1e-7,.contactEnergy)
        let state=State(t:t,com:s.com+out.translation,velocity:out.velocity,worldMomentum:out.worldMomentum,axes:s.axes,rack:s.rack)
        return(state,.init(at:t,wheel:wheel,normal:j.normal,tangent:j.tangent,point:point,energyLoss:out.energyBefore-out.energyAfter,normalResidual:out.maxNormalResidual,translation:distance,iterations:out.impulseIterations))
    }
    /// Recompute authentic first contact rather than accepting caller-made
    /// witness. Only the single fresh physical contact with all other
    /// physical & rotating stock rubber footprints independently cleared.
    @MainActor static func solve(step s:SourceStep,mesh:TidalStockGeometryWitness,district d:TidalPreparedDistrict)throws->Result {
        let profiles=try (0..<4).flatMap{[try P.Profile.physical($0),try P.Profile.rubber($0,mesh:mesh)]}
        let (source,acc)=try sourceTrack(s),solver=P(),rackRate=(s.path.afterRack-s.path.beforeRack)/dt
        let obstacles=try TidalObstacleField(mesh:d.mesh)
        func center(_ q:V,altitude:Double)->(Double,V)?{
            guard let f=d.field.contact(x:q.x,z:q.z),f.normal.y>0.001 else{return nil}
            if let p=obstacles.platformSupport(x:q.x,z:q.z,altitude:altitude),p.y>f.height{return(p.y,V(0,1,0))}
            return(f.height,f.normal)
        }
        let oldOrigin=s.path.before.origin,newOrigin=s.path.after.origin
        guard let beforeCenter=center(oldOrigin,altitude:oldOrigin.y),let proposedCenter=center(newOrigin,altitude:oldOrigin.y),
              proposedCenter.0.bitPattern==s.originalSelectedHeight.bitPattern else{throw Failure.invalidSource}
        let sourceClosing=(-proposedCenter.1.x/proposedCenter.1.y)*s.endVelocity.mx+(-proposedCenter.1.z/proposedCenter.1.y)*s.endVelocity.mz-s.endVelocity.my
        try require(abs(sourceClosing-s.originalClosing)<1e-10,.invalidSource)
        var hits=[(P.Profile,Double,Double,P.Witness)]()
        for p in profiles{
            let a=try solver.analyze(profile:p,path:s.path,field:d.field)
            try require(!a.roadPossible&&a.uncertainFaces==0&&a.retained.isEmpty,.unqualifiedInitialContact)
            for(l,u,w,cert) in a.crossings{
                try require(cert&&w.witnessKind == .normalSupport&&p.shape == .sourcePhysicalCylinder,.unqualifiedInitialContact)
                hits.append((p,l,u,w))
            }
        }
        guard hits.count==1,let (p,_,u,h)=hits.first,p.wheel>=2 else{throw Failure.unqualifiedInitialContact}
        let actual=try firstContact(track:source,p:p,face:h.face,field:d.field)
        var sourceCount=Count()
        // At the first event, only the one known tiny bracket may touch.
        // Earlier source interval certified independently by firstContact.
        // Verify all other profiles and all non-selected finite faces.
        try certify(source.prefix(actual.timeUpper),profiles:profiles,field:d.field,allowedWheel:p.wheel,allowedFace:h.face,allowance:1e-6,counter:&sourceCount)
        try certifyObstacles(source.prefix(actual.timeUpper),d:d,counter:&sourceCount)
        let seed=try source.sample(actual.timeUpper),raw=try S.makeBody(pose:s.path.pose(actual.timeUpper/dt),velocity:s.endVelocity),rawClosing = -C.dot(raw.velocity+C.cross(raw.omega,actual.point-raw.com),h.face.normal)
        let suspension=try PassSuspension(vehicleID:31,mode:.init(handling:"sport",ruleset:StockPassMode.supportedRuleset,scope:"standalone-pass",stock:true))
        let originalGap=s.path.after.origin.y-s.originalSelectedHeight
        let originalTouch=try suspension.pureRollTouches(state:s.sourceSuspension,height:originalGap,closing:s.originalClosing)
        let ifWheelClosing=try suspension.pureRollTouches(state:s.sourceSuspension,height:originalGap,closing:actual.closing)
        try require(!originalTouch && !ifWheelClosing && originalGap>0,.stockHandoff)
        let (post,j)=try pointImpulse(s:seed,t:actual.timeUpper,wheel:p.wheel,point:actual.point,face:h.face,gap:actual.gap)
        try require(j.normal>0,.contactEnergy)
        var state=post,impulses=[j],n=0,remainingCount=Count(),drift=0.0,correction=j.translation
        func certifyCorrection(from a:V,to b:State,allowance:Double,counter:inout Count)throws {
            let path=Track(sample:{f in .init(com:a+(b.com-a)*f,velocity:b.velocity,omega:b.omega,axes:b.axes,rack:b.rack)},lower:0,upper:1,
                           linearStart:b.com-a,linearEnd:b.com-a,angularSpeed:0,rackSpeed:0)
            try certify(path,profiles:profiles,field:d.field,allowedWheel:p.wheel,allowedFace:h.face,allowance:allowance,counter:&counter)
            try certifyObstacles(path,d:d,counter:&counter)
        }
        try certifyCorrection(from:seed.com,to:post,allowance:1e-6,counter:&remainingCount)
        // Tiny independent remaining fraction. No stock touchdown, no
        // per-axle grounding, no torque or velocity cap, no synthetic spring
        // boost. Gravity and actual source horizontal discrete acceleration
        // are applied once; world angular momentum moves torque-free between
        // the authenticated unilateral impulses.
        while state.t<dt-1e-12 {
            n+=1;try require(n<=16,.unqualifiedResidual("step budget"))
            let length=min(1.0/960,dt-state.t),track=try rigidTrack(state,length,acc,rackRate)
            try certify(track,profiles:profiles,field:d.field,allowedWheel:p.wheel,allowedFace:h.face,allowance:maxLocalPenetration,counter:&remainingCount)
            try certifyObstacles(track,d:d,counter:&remainingCount)
            let end=try track.sample(track.upper),unconstrained=State(t:track.upper,com:end.com,velocity:end.velocity,worldMomentum:state.worldMomentum,axes:end.axes,rack:end.rack)
            let error=abs(unconstrained.energy-state.energy-C.dot(acc,end.com-state.com));drift=max(drift,error)
            try require(error<1e-6,.contactEnergy)
            let (point,gap)=try selectedPoint(wheel(p,end),face:h.face,field:d.field)
            if gap<=0{
                let (next,j)=try pointImpulse(s:end,t:track.upper,wheel:p.wheel,point:point,face:h.face,gap:gap)
                state=next;impulses.append(j);correction=max(correction,j.translation)
                // Bound the solver's positional correction path; the
                // translation cannot introduce a second tyre/obstacle hit.
                try certifyCorrection(from:unconstrained.com,to:state,allowance:maxLocalPenetration,counter:&remainingCount)
            }else{state=unconstrained}
            let finalSample=Sample(com:state.com,velocity:state.velocity,omega:state.omega,axes:state.axes,rack:state.rack)
            let finalGap=try selectedPoint(wheel(p,finalSample),face:h.face,field:d.field).1
            try require(finalGap>=(-1e-9),.unqualifiedResidual("retained penetration"))
        }
        let finalSample=Sample(com:state.com,velocity:state.velocity,omega:state.omega,axes:state.axes,rack:state.rack)
        // Explicit final genuine center floor plus original platform
        // precedence, never pretend a tyre touch is zero center height.
        guard let floor=center(state.root,altitude:state.root.y)else{throw Failure.unresolvedSource}
        let finalGap=state.root.y-floor.0,rootV=state.velocity-C.cross(state.omega,state.axes.up*cg),closing = -C.dot(rootV,floor.1)/floor.1.y
        let potentialStockTouch=try suspension.pureRollTouches(state:s.sourceSuspension,height:finalGap,closing:closing)
        try require(finalGap>0 && !potentialStockTouch,.stockHandoff)
        var other=[Double](),rubber=[Double]()
        // Final exact selected-source normal support gap for each tyre.
        // Continuous all-candidate clearance above is the stronger proof;
        // reported minima here use only point-selected source faces.
        for profile in profiles{
            let w=try wheel(profile,finalSample)
            var gaps=[Double]()
            for f in d.field.supportCandidates(x:w.center.x,z:w.center.z,radius:0.65){
                let point=w.support(f.normal)
                if d.field.sourceSupportPlane(x:point.x,z:point.z)==f{gaps.append(C.dot(point-f.a,f.normal))}
            }
            guard let minimum=gaps.min(),minimum>=(-1e-9)else{throw Failure.unqualifiedResidual("final source gap")}
            if profile.shape == .stockRubberOrbit{rubber.append(minimum)}else if profile.wheel != p.wheel{other.append(minimum)}
        }
        let supported=try selectedPoint(wheel(p,finalSample),face:h.face,field:d.field).1
        try require(other.count==3&&other.allSatisfy{$0>0}&&rubber.count==4&&rubber.allSatisfy{$0>0}&&n>0&&abs(state.t-dt)<1e-12,.unqualifiedResidual("multiple or visual tyre contacts"))
        return .init(sourceChordFraction:u,sourceContact:actual,sourceSample:seed,sourceRawClosing:rawClosing,postImpact:post,final:state,impulses:impulses,substeps:n,
                     sourceBeforeCenterGap:s.path.before.origin.y-beforeCenter.0,sourceCenterGap:originalGap,finalCenterGap:finalGap,finalCenterClosing:closing,sourceCenterClosing:s.originalClosing,originalStockTouch:originalTouch,finalHistoricalStockTouch:potentialStockTouch,sourceGateWithWheelClosing:ifWheelClosing,
                     sourceCertificate:.init(faces:sourceCount.faces,intervals:sourceCount.intervals,obstacles:sourceCount.obstacles,maxAllowedDepth:1e-6),residualCertificate:.init(faces:remainingCount.faces,intervals:remainingCount.intervals,obstacles:remainingCount.obstacles,maxAllowedDepth:maxLocalPenetration),
                     maxEnergyDrift:drift,maxLocalCorrection:correction,finalPhysicalGap:supported,otherPhysicalGaps:other,finalRubberGaps:rubber)
    }
}
