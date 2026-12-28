import Foundation

/// Local original City post-wheel street-prop stage. No challenge gates,
/// remote events, shelter fracture/rebuild, body flight or scene authority.
enum CityStreetResponseError:Error,Equatable {case unsupportedScope,invalidBody,invalidTime,invalidHistory,unavailableOwner,stalePreparation,unsupportedSite(Int)}
struct CityStreetVehicleBody:Codable,Equatable {
    var support:CitySupportVehicleBody
    var yawRate,airY:Double
}
struct CityStreetHit:Equatable {
    let id:Int
    let at:Double
    let sound:String
    /// Original JS Math.round, including negative zero (no Int coercion).
    let vx,vz:Double
    let seq:Int
}
struct CityStreetHistory:Equatable {
    /// Original JS Map insertion order, not nearest-site order or sorted IDs.
    fileprivate(set) var active:[CityStreetHit]=[]
    fileprivate(set) var queue:[CityStreetHit]=[]
    fileprivate(set) var total=0,revision=0
    fileprivate(set) var audio:CityStreetHit?
    fileprivate(set) var until=0.0
    fileprivate(set) var time:Double?
    init(){} // Only the source kernel can advance this local history.
}
struct CityStreetEffect:Equatable {
    let id:Int
    let loss,side,speedBefore,speedAfter:Double
    let heavy:Bool
}
struct CityStreetReceipt:Equatable {
    let body:CityStreetVehicleBody
    let history:CityStreetHistory
    let effects:[CityStreetEffect]
}
struct CityStreetPreparation {
    fileprivate let lease:CityTileLease
    fileprivate let windowRevision,stateRevision:UInt64
    let receipt:CityStreetReceipt
}

/// The exact source swept centerline/visible lower surfaces, including
/// fence segment/rectangle intersection and distinct table/chair discs.
/// x13's guard is first-hit-only; this ordered solver needs each physical
/// candidate, including ones behind an already broken site. No renderer
/// mesh, visual asset bounds or generalized obstacle substitute.
private enum CityStreetFootprint {
    static let bumper=sqrt(0.88)
    static func clamp(_ v:Double,_ lo:Double,_ hi:Double)->Double{max(lo,min(hi,v))}
    private static func round(_ dx:Double,_ dz:Double,_ f:Double,_ c:Double,_ reach:Double,_ radius:Double)->Bool{
        let along=clamp(dx*f-dz*c,-reach,1.4),x=dx-f*along,z=dz+c*along,r=radius+bumper
        return x*x+z*z<=r*r
    }
    private static func endMeetsBox(_ x:Double,_ z:Double,_ w:Double,_ d:Double)->Bool{
        let u=max(0,abs(x)-w),v=max(0,abs(z)-d);return u*u+v*v<=0.88
    }
    private static func cornerMeetsSpine(_ x:Double,_ z:Double,_ f:Double,_ g:Double,_ h:Double)->Bool{
        abs(x*f+z*g)<=h && abs(x*g-z*f)<=bumper
    }
    private static func fence(_ o:CityStreetCollider,_ dx:Double,_ dz:Double,_ f:Double,_ c:Double,_ reach:Double)->Bool{
        let F=f*o.cs+c*o.sn,G=f*o.sn-c*o.cs,mid=(1.4-reach)*0.5,h=(1.4+reach)*0.5
        let x=dx*o.cs-dz*o.sn-mid*F,z=dx*o.sn+dz*o.cs-mid*G,w=o.w,d=o.d,ax=abs(x),az=abs(z),hx=h*F,hz=h*G
        let X=w+abs(hx),Z=d+abs(hz)
        if ax>X+bumper || az>Z+bumper{return false}
        let normal=abs(x*G-z*F),span=w*abs(G)+d*abs(F)
        if normal>span+bumper{return false}
        if ax<=X && az<=Z && normal<=span{return true}
        return endMeetsBox(x-hx,z-hz,w,d)||endMeetsBox(x+hx,z+hz,w,d)||cornerMeetsSpine(x-w,z-d,F,G,h)||cornerMeetsSpine(x-w,z+d,F,G,h)||cornerMeetsSpine(x+w,z-d,F,G,h)||cornerMeetsSpine(x+w,z+d,F,G,h)
    }
    static func touches(_ o:CityStreetCollider,_ dx:Double,_ dz:Double,_ f:Double,_ c:Double,_ reach:Double)->Bool{
        switch o.kind{
        case "railing","timber":return fence(o,dx,dz,f,c,reach)
        case "fountain":return round(dx,dz,f,c,reach,2.3)
        case "pot":return round(dx,dz,f,c,reach,0.69)
        case "urn":return round(dx,dz,f,c,reach,0.579)
        case "table":
            if round(dx,dz,f,c,reach,0.68){return true}
            let a=1.153*o.cs,b=1.153*o.sn
            return round(dx+a,dz-b,f,c,reach,0.287)||round(dx-a,dz+b,f,c,reach,0.287)
        default:
            let along=clamp(dx*f-dz*c,-reach,1.4),x=dx-f*along,z=dz+c*along
            let u=max(0,abs(x*o.cs-z*o.sn)-o.w),v=max(0,abs(x*o.sn+z*o.cs)-o.d)
            return u*u+v*v<=0.88
        }
    }
}

/// Immutable kernel. Future outer session must pass its authenticated
/// existing active tile window and commit this candidate only with the
/// rest of the tick. The standalone owner below is for host qualification.
struct CityStreetResponseKernel {
    static let dt=1.0/120.0,restore=16.0+0.58,activeLimit=128,queueLimit=4
    private let archive:CityTileArchive,trig:PassReferenceTrig
    private let mass=PassMotionData.profiles[31].mass
    init(archive:CityTileArchive,scope:CityVehicleSupportScope = .stockZxcSportClear,referenceTrig:PassReferenceTrig)throws{
        guard scope == .stockZxcSportClear,referenceTrig == .node24LinuxX64,
              PassMotionData.profiles[31].name=="ZXC mobile",mass==1345,
              PassMotionData.ruleset==CityVehicleSupportReference.ruleset else{throw CityStreetResponseError.unsupportedScope}
        self.archive=archive;trig=referenceTrig
    }
    private func range(_ x:Double,_ r:ClosedRange<Double>)->Bool{x.isFinite&&r.contains(x)}
    private func check(_ input:CityStreetVehicleBody)throws{
        let b=input.support
        guard !b.airborne,b.loose==0,input.airY==0 else{throw CityStreetResponseError.unsupportedScope}
        guard [b.x,b.z].allSatisfy({range($0,-1080...1080)}),range(b.altitude,-100...500),range(b.azimuth,-Double.pi...Double.pi),
              [b.mx,b.mz,b.vx].allSatisfy({range($0,-200...200)}),range(b.v,0...200),range(input.yawRate,-120...120),
              [b.heaveRate,b.deflection,b.strut,b.strutRate,b.pitchRate,b.rollRate,b.roadKick,b.roadSide].allSatisfy({range($0,-100...100)}),
              range(b.kerbLift,0...0.3),range(b.deflection,-0.131...0.081),(0...1_000_000_000).contains(b.roadPulse)else{throw CityStreetResponseError.invalidBody}
    }
    // JS Math.round is nearest, ties toward positive infinity; negative
    // values in [-.5,0) still produce -0. Do not round velocity before
    // calculating the physical impulse or use Swift's away-from-zero tie.
    private func roundJS(_ v:Double)->Double{
        if v==0{return v}
        if v<0 && v>=(-0.5){return -0.0}
        let lo=floor(v);return v-lo<0.5 ? lo:lo+1
    }
    private func clamp(_ v:Double,_ lo:Double,_ hi:Double)->Double{CityStreetFootprint.clamp(v,lo,hi)}
    private func live(_ h:CityStreetHit,_ t:Double)->Bool{t>=h.at && t-h.at<Self.restore}
    private func knock(_ site:CityStreetCollider,_ t:Double,_ p:CitySupportVehicleBody,_ history:inout CityStreetHistory)throws->Bool{
        // Both actual paired marble support IDs live outside the sealed
        // four Helios tiles; archive validation disallows that collider
        // kind. Never generalize the local no-sibling rule to other maps.
        guard site.id != 11308,site.id != 11309 else{throw CityStreetResponseError.unsupportedSite(site.id)}
        let old=history.active.firstIndex(where:{$0.id==site.id})
        if let old,live(history.active[old],t){return false}
        guard history.revision<1_000_000_000,history.total<1_000_000_000 else{throw CityStreetResponseError.invalidHistory}
        history.revision+=1;history.total+=1
        let hit=CityStreetHit(id:site.id,at:t,sound:site.sound,vx:roundJS(p.mx),vz:roundJS(p.mz),seq:history.revision)
        if let old{history.active.remove(at:old)}
        if history.active.count>=Self.activeLimit{history.active.removeFirst()}
        history.active.append(hit)
        if history.queue.count>=Self.queueLimit{history.queue.removeFirst()}
        history.queue.append(hit);history.audio=hit
        return true
    }
    func candidate(_ input:CityStreetVehicleBody,history old:CityStreetHistory,time:Double,dt:Double=CityStreetResponseKernel.dt,window:CityTileWindow)throws->CityStreetReceipt{
        try check(input)
        guard dt==Self.dt,range(time,0...1_000_000_000),old.time.map({time>$0}) ?? true else{throw CityStreetResponseError.invalidTime}
        guard old.active.count<=Self.activeLimit,old.queue.count<=Self.queueLimit,old.revision==old.total else{throw CityStreetResponseError.invalidHistory}
        // Even a stationary tick requires its current admitted physical
        // tile; the original restore clock is a pure proposed effect.
        _=try window.tile(CityTileGrid.owner(input.support.x,input.support.z))
        var next=old,p=input,effects=[CityStreetEffect]()
        next.time=time
        if time>=next.until{
            next.until=time+0.5
            // No fractured static shelter in the fresh local Helios lane.
            next.active.removeAll(where:{time-$0.at>=Self.restore})
        }
        if p.support.v<1.6{return .init(body:p,history:next,effects:effects)}
        // Actual source reads v/reach and heading ONCE, before all contacts.
        // Later site knock velocity and force/loss use the mutated speed.
        let f=trig.sin(p.support.azimuth),c=trig.cos(p.support.azimuth),reach=1.41+min(0.65,p.support.v*dt*0.5)
        let x=p.support.x,z=p.support.z,ids=try window.streetCandidateIDs(x:x,z:z)
        for id in ids{
            guard let o=archive.streetCollider(id)else{throw CityTileError.invalidMembership}
            if o.kind=="post"{continue} // original invisible challenge marker in bare local rides
            let dx=CityTileGrid.wrap(o.x-x),dz=CityTileGrid.wrap(o.z-z),r=o.queryRange
            if abs(dx)>r || abs(dz)>r || p.support.altitude>o.y+o.h || p.support.altitude+1.1<o.y{continue}
            guard CityStreetFootprint.touches(o,dx,dz,f,c,reach),try knock(o,time,p.support,&next)else{continue}
            let tree=o.kind=="palm" || o.kind=="pine",mast=o.kind=="signal",heavy=tree||mast
            let side=clamp(dx*c+dz*f,-1,1),speedBefore=p.support.v
            let loss=min(0.12,(tree ? 1.64:mast ? 1.46:1)*o.mass/(mass+o.mass))
            if heavy{
                let force=clamp(p.support.v/32,0.18,1)*(mast ? 1.16:1)
                guard p.support.roadPulse<1_000_000_000 else{throw CityStreetResponseError.invalidBody}
                p.support.heaveRate-=0.67*force;p.support.rollRate+=0.39*force*side;p.support.pitchRate-=0.22*force
                // Source roadPulse defaults sound=false and does NOT
                // synchronize strutRate to the newly changed heave rate.
                p.support.roadPulse+=1;p.support.roadKick = -1.64*force;p.support.roadSide = -1.22*force*side;p.support.roadSound=false
            }
            p.support.mx*=1-loss;p.support.mz*=1-loss;p.support.v*=1-loss;p.support.vx*=1-loss
            p.yawRate+=clamp((dx*c+dz*f)*loss*p.support.v*0.064,-0.19,0.19)
            p.support.pitchRate-=min(0.31,loss*p.support.v*0.14)
            effects.append(.init(id:id,loss:loss,side:side,speedBefore:speedBefore,speedAfter:p.support.v,heavy:heavy))
        }
        try check(p)
        return .init(body:p,history:next,effects:effects)
    }
}

/// Test-only transactional lifecycle. The integrated session must not
/// instantiate this as a second tile or mutable clock owner.
@MainActor
final class CityStreetResponseOwner {
    private let cache:CityTileCache,kernel:CityStreetResponseKernel
    private var lease:CityTileLease?,window:CityTileWindow?
    private var state=CityStreetHistory(),stateRevision:UInt64=0
    init(archive:CityTileArchive,capacity:Int=4,scope:CityVehicleSupportScope = .stockZxcSportClear,referenceTrig:PassReferenceTrig)throws{
        kernel=try CityStreetResponseKernel(archive:archive,scope:scope,referenceTrig:referenceTrig)
        cache=try CityTileCache(archive:archive,capacity:capacity)
    }
    var residentHeightBytes:Int{window?.residentHeightBytes ?? 0}
    @discardableResult func begin()->CityTileLease{let token=cache.begin();lease=token;window=nil;state=CityStreetHistory();stateRevision=0;return token}
    @discardableResult func admit(_ ids:[Int],lease token:CityTileLease)throws->CityTileWindow?{
        guard lease==token,let w=try cache.admit(ids,lease:token)else{return nil};window=w;return w
    }
    @discardableResult func retire(_ token:CityTileLease)->Bool{
        guard lease==token,cache.retire(token)else{return false};lease=nil;window=nil;state=CityStreetHistory();stateRevision=0;return true
    }
    private func live(_ token:CityTileLease)throws->CityTileWindow{
        guard lease==token,let w=window,cache.accepts(w)else{throw CityStreetResponseError.unavailableOwner};return w
    }
    func snapshot(lease token:CityTileLease)throws->CityStreetHistory{_=try live(token);return state}
    func prepare(_ body:CityStreetVehicleBody,time:Double,lease token:CityTileLease,dt:Double=CityStreetResponseKernel.dt)throws->CityStreetPreparation{
        let w=try live(token)
        guard stateRevision<UInt64.max else{throw CityStreetResponseError.stalePreparation}
        let receipt=try kernel.candidate(body,history:state,time:time,dt:dt,window:w)
        return .init(lease:token,windowRevision:w.revision,stateRevision:stateRevision,receipt:receipt)
    }
    @discardableResult func commit(_ candidate:CityStreetPreparation,lease token:CityTileLease)throws->CityStreetReceipt{
        let w=try live(token)
        guard candidate.lease==token,candidate.windowRevision==w.revision,candidate.stateRevision==stateRevision,stateRevision<UInt64.max,
              let time=candidate.receipt.history.time,state.time.map({time>$0}) ?? true else{throw CityStreetResponseError.stalePreparation}
        state=candidate.receipt.history;stateRevision+=1;return candidate.receipt
    }
    @discardableResult func tick(_ body:CityStreetVehicleBody,time:Double,lease token:CityTileLease,dt:Double=CityStreetResponseKernel.dt)throws->CityStreetReceipt{
        try commit(prepare(body,time:time,lease:token,dt:dt),lease:token)
    }
}
