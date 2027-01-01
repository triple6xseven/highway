import Foundation

/// Offline crash owner. A real swept 3D collision creates an independent
/// rigid-body state with full world angular momentum, NOT capped Euler
/// rates shoved into the stock pure-roll flight/session. This owner can
/// advance bounded speculative substeps until the first contact requiring
/// a new qualified impulse/support owner. It never writes a stock session,
/// drives the game, claims a landing, or auto-recovers a user.
@MainActor final class TidalPostImpactRigidCandidate {
    typealias V=TidalAirborneBoxContact.V
    typealias C=TidalAirborneBoxContact
    enum Failure:Error,Equatable {case invalidSeed,unavailable,invalidState,unsupportedGround,unqualifiedObstacle,unresolvedSweep,angularDrift,limit}
    struct Token:Equatable{fileprivate let identity:UUID}
    struct Axes:Equatable {
        let right,up,back:V
        func vector(_ local:V)->V{right*local.x+up*local.y+back*local.z}
        var valid:Bool {
            [right,up,back].allSatisfy{abs(C.dot($0,$0)-1)<1e-8} && abs(C.dot(right,up))<1e-8 && abs(C.dot(right,back))<1e-8 && abs(C.dot(up,back))<1e-8 && C.dot(C.cross(right,up),back)>1-1e-8
        }
        func rotating(omega w:V,dt:Double)->Self{
            let q=C.norm(w),angle=q*dt
            if q<1e-14{return self}
            let n=w/q,c=cos(angle),s=sin(angle)
            func turn(_ a:V)->V{a*c+C.cross(n,a)*s+n*(C.dot(n,a)*(1-c))}
            return .init(right:turn(right),up:turn(up),back:turn(back))
        }
    }
    struct State:Equatable {
        let time:Double,substeps:Int
        let com,velocity,worldMomentum:V,axes:Axes
    }
    enum SupportFeature:Equatable {case wheel(Int),bodyProxyCorner(Int)}
    struct SupportWitness:Equatable {
        let feature:SupportFeature,section:String,kind:TidalWorldSurface.Kind
        let point,normal:V,sourceHeight,gap,closing:Double
    }
    struct ObstacleWitness:Equatable {let id:String,clearUntil,touchBy,depth:Double,normal:V}
    enum Phase:Equatable {case airborne,supportPending(SupportWitness),obstaclePending(ObstacleWitness),blocked(Failure),retired}
    struct Receipt {let state:State,phase:Phase,sourceContactTime,angularEnergyDrift:Double}
    private struct Proxy {let id:String,box:C.Box?,center:V,height,extentX,extentZ:Double}
    private struct MotionPath {
        let old:State,omega:V,dt:Double
        func at(_ f:Double)->State{
            let t=dt*f,gravity=V(0,-9.81,0)
            return .init(time:old.time+t,substeps:old.substeps+(f==1 ? 1:0),com:old.com+old.velocity*t+gravity*(0.5*t*t),velocity:old.velocity+gravity*t,worldMomentum:old.worldMomentum,axes:old.axes.rotating(omega:omega,dt:t))
        }
    }
    private enum SweepResult {case clear,hit(ObstacleWitness),unresolved}
    private static let setup=PassSuspensionData.profiles[31],cg=setup.cgHeight
    static let step=1.0/480.0 // four bounded crash substeps per ordinary 120Hz tick
    private static let yawK=PassSessionData.profiles[31].inertia/setup.mass
    private static let pitchK=0.17*setup.wheelbase*setup.wheelbase+cg*cg,rollK=0.14*setup.track*setup.track+0.38*cg*cg
    let token=Token(identity:UUID())
    private let district:TidalPreparedDistrict,proxies:[Proxy],seedCOM:V,initialEnergy:Double
    private(set) var state:State,phase:Phase = .airborne
    let contactTime:Double,initialResponse:C.Response
    private(set) var maxAngularEnergyDrift=0.0
    private static func momentum(_ w:V,_ a:Axes)->V{a.right*(C.dot(w,a.right)*pitchK)+a.up*(C.dot(w,a.up)*yawK)+a.back*(C.dot(w,a.back)*rollK)}
    static func omega(_ s:State)->V{let a=s.axes,l=s.worldMomentum;return a.right*(C.dot(l,a.right)/pitchK)+a.up*(C.dot(l,a.up)/yawK)+a.back*(C.dot(l,a.back)/rollK)}
    private static func energy(_ s:State)->Double{0.5*C.dot(omega(s),s.worldMomentum)}
    static func box(_ s:State)->C.Box{
        let a=s.axes,center=s.com+a.up*(C.height*0.5-cg)
        return .init(center:center,half:.init(C.halfWidth,C.height*0.5,C.halfLength),right:a.right,up:a.up,back:a.back)
    }
    private static func finite(_ v:V)->Bool{v.x.isFinite&&v.y.isFinite&&v.z.isFinite}
    init(district d:TidalPreparedDistrict,previous:C.Pose,proposed:C.Pose,velocity:C.Velocity,obstacleID:String)throws{
        guard let object=d.mesh.obstacles.first(where:{$0.id==obstacleID}),case let .contact(br)=try C.sweep(from:previous,to:proposed,obstacle:object)else{throw Failure.invalidSeed}
        let r=try C.response(pose:br.pose,velocity:velocity,hit:br.hit,obstacle:object)
        guard !r.withinSourceRateBounds,r.closing>0,r.energyAfter<=r.energyBefore else{throw Failure.invalidSeed}
        let corrected=C.Pose(origin:r.correctedOrigin,azimuth:br.pose.azimuth,pitch:br.pose.pitch,bank:br.pose.bank,rigidRoll:br.pose.rigidRoll,rigidPitch:0)
        let g=try C.geometry(corrected),a=Axes(right:g.car.right,up:g.car.up,back:g.car.back),v=V(r.velocity.mx,r.velocity.my,r.velocity.mz)
        let l=Self.momentum(r.worldOmega,a),s=State(time:0,substeps:0,com:g.com,velocity:v,worldMomentum:l,axes:a)
        guard a.valid,Self.finite(l),Self.finite(v),C.norm(r.worldOmega)<35,C.norm(v)<100 else{throw Failure.invalidSeed}
        let ps=try d.mesh.obstacles.sorted(by:{$0.id<$1.id}).compactMap{(o:C.Obstacle)throws->Proxy? in
            // Fixed nearby witness region. Cannot become a general district
            // collision owner or continue beyond 3m of this original impact.
            let x:Double,z:Double,b:C.Box?
            switch o.shape{case .box(let r,let f,let w,let l):b=try C.obstacleBox(o);x=abs(r.x)*w*0.5+abs(f.x)*l*0.5;z=abs(r.z)*w*0.5+abs(f.z)*l*0.5
            case .taperedPolygon(let a,_,_):b=nil;x=a;z=a}
            guard abs(o.center.x-g.com.x)<=x+7,abs(o.center.z-g.com.z)<=z+7,abs(o.center.y-g.com.y)<=o.height+7 else{return nil}
            return .init(id:o.id,box:b,center:o.center,height:o.height,extentX:x,extentZ:z)
        }
        guard ps.count<=64,ps.contains(where:{$0.id==obstacleID})else{throw Failure.invalidSeed}
        district=d;proxies=ps;state=s;seedCOM=g.com;initialEnergy=Self.energy(s);contactTime=br.touchBy;initialResponse=r
        // The actual source floor is queried even at handoff; an already
        // lowered wheel or conservative hull corner cannot be ignored.
        do{if let w=try firstSupport(s){phase = .supportPending(w)}}catch{phase = .blocked(.unsupportedGround)}
    }
    func retire(_ requested:Token)->Bool{guard requested==token,phase != .retired else{return false};phase = .retired;return true}
    /// Real immutable source local triangle/analytic-road query. Ground
    /// contact is a WITNESS, not a claim that the original upright landing
    /// solver can consume arbitrary world inertia. A wheel cylinder is the
    /// existing stock wheelbase/track/radius and original tyre half-width
    /// 0.31*radius; a box-corner is a conservative body proxy only.
    func supportSamples(_ s:State)throws->[SupportWitness]{
        let root=s.com-s.axes.up*Self.cg,box=Self.box(s),omega=Self.omega(s),radius=StockPassData.profiles[31].radius
        var result=[SupportWitness]();result.reserveCapacity(12)
        func sample(_ p:V,_ f:SupportFeature)throws{
            guard let floor=district.field.contact(x:p.x,z:p.z),floor.normal.y>0.001 else{throw Failure.unsupportedGround}
            let v=s.velocity+C.cross(omega,p-s.com),gap=p.y-floor.height
            guard gap.isFinite,Self.finite(floor.normal),Self.finite(v)else{throw Failure.invalidState}
            result.append(.init(feature:f,section:floor.sectionID,kind:floor.kind,point:p,normal:floor.normal,sourceHeight:floor.height,gap:gap,closing: -C.dot(v,floor.normal)))
        }
        for i in 0..<4{
            let side=i&1 != 0 ? 1.0:-1.0,axle=Self.setup.wheelbase*((i<2 ? 1.0:0)-Self.setup.frontWeight)
            let c=root+s.axes.vector(.init(side*Self.setup.track*0.5,radius,-axle))
            // Fixed downward support of the oriented finite tyre cylinder.
            // Exact source terrain is sampled at the resulting world point;
            // does NOT assert exact sphere/triangle or arbitrary sloped
            // cylinder support. Pending receipt requires later validation.
            let down=V(0,1,0),component=C.dot(down,s.axes.right),radial=down-s.axes.right*component,m=C.norm(radial)
            guard m>1e-6 else{throw Failure.unsupportedGround}
            let sideEnd=component==0 ? 0:(component>0 ? 1.0:-1.0)
            let p=c-radial*(radius/m)-s.axes.right*(sideEnd*0.31*radius)
            try sample(p,.wheel(i))
        }
        for i in 0..<8{try sample(box.corner(i),.bodyProxyCorner(i))}
        return result
    }
    private func firstSupport(_ s:State)throws->SupportWitness?{
        try supportSamples(s).filter{$0.gap<=0}.min(by:{$0.gap<$1.gap})
    }
    private func obstacleSweep(_ path:MotionPath,_ p:Proxy)throws->SweepResult{
        let a=path.old,mid=path.at(0.5),rate=C.norm(path.omega),pad=3.0*rate*path.dt+C.norm(a.velocity)*path.dt+0.5*9.81*path.dt*path.dt
        guard abs(mid.com.x-p.center.x)<=p.extentX+3+pad,abs(mid.com.z-p.center.z)<=p.extentZ+3+pad,mid.com.y+3+pad>=p.center.y,mid.com.y-3-pad<=p.center.y+p.height else{return .clear}
        guard let object=p.box else{throw Failure.unqualifiedObstacle}
        let initial=C.separation(Self.box(a),object)
        if initial.gap < -1e-10{return .hit(.init(id:p.id,clearUntil:0,touchBy:0,depth:-initial.gap,normal:initial.normal))}
        var first:Double?,actual:(Double,C.Separation)?,work=0
        func scan(_ l:Double,_ h:Double){
            if actual != nil||work>512{return};work+=1
            let m=(l+h)*0.5,s=path.at(m),gap=C.separation(Self.box(s),object)
            // Every point lies within radius <3.0m of the COM. Use the
            // derivative bound of the fixed midpoint angular path and exact
            // ballistic translation; this is a conservative sweep of boxes.
            let velocityBound=abs(C.dot(a.velocity,gap.normal))+9.81*path.dt*abs(gap.normal.y)
            let bound=(velocityBound+3.0*rate)*path.dt*(h-l)*0.5
            if gap.gap>bound+1e-9{return}
            if h-l<=1e-5{if first==nil{first=l};if gap.gap < -1e-10{actual=(m,gap);return};let end=C.separation(Self.box(path.at(h)),object);if end.gap < -1e-10{actual=(h,end)};return}
            scan(l,m);scan(m,h)
        }
        scan(0,1)
        if let l=first,let (h,g)=actual,h-l<=1e-4{return .hit(.init(id:p.id,clearUntil:l,touchBy:h,depth:-g.gap,normal:g.normal))}
        return first==nil&&work<=512 ? .clear:.unresolved
    }
    private static func integrationPath(_ s:State)throws->MotionPath {
        let dt=Self.step
        guard s.axes.valid,finite(s.com),finite(s.velocity),finite(s.worldMomentum),s.time.isFinite,s.substeps>=0,s.substeps<Int.max else{throw Failure.invalidState}
        let omega0=Self.omega(s),half=s.axes.rotating(omega:omega0,dt:dt*0.5),mid=State(time:s.time+dt*0.5,substeps:s.substeps,com:s.com,velocity:s.velocity,worldMomentum:s.worldMomentum,axes:half),w=Self.omega(mid)
        guard C.norm(w)*dt<=0.08 else{throw Failure.invalidState}
        return .init(old:s,omega:w,dt:dt)
    }
    /// Isolated torque-free integrator witness, deliberately cannot change
    /// owner phase or mint a support/obstacle/stock-session receipt.
    static func freeSubstepForQualification(_ s:State)throws->State{try integrationPath(s).at(1)}
    static func angularEnergyForQualification(_ s:State)->Double{energy(s)}
    /// No source game state is advanced. Never accept a pose beyond the
    /// first uncertain geometric branch. A sampled ground event is kept as
    /// pending support, not a ground/air toggle. Retire explicitly.
    func advance(_ requested:Token)throws->Receipt {
        guard requested==token,phase == .airborne else{throw Failure.unavailable}
        let old=state
        guard old.substeps<240,C.norm(old.com-seedCOM)<2.9 else{phase = .blocked(.limit);return receipt()}
        let path:MotionPath
        do{path=try Self.integrationPath(old)}catch{phase = .blocked(.invalidState);return receipt()}
        let candidate=path.at(1)
        guard candidate.axes.valid,Self.finite(candidate.com),Self.finite(candidate.velocity),C.norm(candidate.com-seedCOM)<3 else{phase = .blocked(.invalidState);return receipt()}
        let error=abs(Self.energy(candidate)-initialEnergy)/max(1,initialEnergy)
        guard error<=5e-4 else{phase = .blocked(.angularDrift);return receipt()}
        var earliest:ObstacleWitness?
        do{for p in proxies{switch try obstacleSweep(path,p){case .clear:break;case .unresolved:phase = .blocked(.unresolvedSweep);return receipt();case .hit(let h):if earliest==nil||h.touchBy<earliest!.touchBy{earliest=h}}}}
        catch{phase = .blocked(.unqualifiedObstacle);return receipt()}
        // Sample actual source floor at bounded midpoint and endpoint. This
        // is not a continuous terrain-wide certificate. Retain the former
        // safe state and give a typed pending contact rather than commit
        // any known nonpositive clearance or fabricate a stable landing.
        do{
            let prior=try supportSamples(old),mid=try supportSamples(path.at(0.5)),end=try supportSamples(candidate)
            guard prior.count==12,mid.count==12,end.count==12 else{throw Failure.unsupportedGround}
            if let h=earliest {
                // No ground receipt after a possible obstacle collision is
                // authoritative. A previous real contact remains a blocker.
                if h.touchBy>=0.5,let f=mid.filter({$0.gap<=0}).min(by:{$0.gap<$1.gap}){phase = .supportPending(f);return receipt()}
                phase = .obstaclePending(h);return receipt()
            }
            if let f=(mid+end).filter({$0.gap<=0}).min(by:{$0.gap<$1.gap}){phase = .supportPending(f);return receipt()}
            // Source-supported region changed, even though no sampled point
            // penetrates: no continuous height/collision authority for it.
            guard zip(prior,mid).allSatisfy({$0.0.section==$0.1.section}),zip(mid,end).allSatisfy({$0.0.section==$0.1.section})else{throw Failure.unsupportedGround}
        }catch{phase = .blocked(.unsupportedGround);return receipt()}
        state=candidate;maxAngularEnergyDrift=max(maxAngularEnergyDrift,error);return receipt()
    }
    private func receipt()->Receipt{.init(state:state,phase:phase,sourceContactTime:contactTime,angularEnergyDrift:maxAngularEnergyDrift)}
    /// No completed stock landing. Only the original user-controlled Recover
    /// or a later separately qualified rigid contact/support owner may consume
    /// the pending state. There is deliberately no snap or resume method.
}
