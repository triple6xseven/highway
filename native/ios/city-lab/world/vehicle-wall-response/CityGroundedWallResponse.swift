import Foundation

/// Authenticated original grounded tower-face collision cohort. No
/// fabricated wall impulses, player commit, rounded edge lever, rail, body
/// tipping, multiple-wall sequence or other shape is activated here.
enum CityWallError:Error,Equatable {case unsupportedScope,unavailableOwner,invalidState,invalidTime,inconsistentGround,unsupportedCollider(Int),unsupportedRounded(Int),unsupportedMultiple(Int,Int),unsupportedTip(Int),unsupportedProjection,inconsistentGeometry(Int)}
struct CityWallBody:Codable,Equatable {
    var x,z,altitude,mx,mz,azimuth,s,yawRate,rollRate,pitchRate,airV:Double
    var airborne,reverse:Bool
    var tumbleRoll,tumblePitch,bankRate,endRate:Double
}
struct CityWallHistory:Codable,Equatable {
    var hits,gameHits:Int
    var invulnerable,impact,impactSpeed,scrape,bump:Double
    var hitArm,hitSide:Double?
    static let fresh=Self(hits:0,gameHits:0,invulnerable:0,impact:0,impactSpeed:0,scrape:0,bump:-1,hitArm:nil,hitSide:nil)
}
struct CityWallState:Codable,Equatable {
    var body:CityWallBody
    var history:CityWallHistory
}
struct CityWallReadout:Equatable {
    let v,vx,heading,yaw,slip:Double
}
struct CityWallStrike:Equatable {
    let serial:Int
    let nx,nz,depth,arm,pressureLow,pressureHigh,speed,heightArm,rotMass,push,glide,drag:Double
    let countedHit,scraped,projectionOnly:Bool
}
struct CityWallReceipt:Equatable {
    let state:CityWallState
    let readout:CityWallReadout
    let strike:CityWallStrike?
    let originalCandidates:Int
}

/// Pure source response, shared by the standalone lab owner and the
/// authenticated active session. It owns no tile cache or mutable history.
@MainActor
final class CityGroundedWallResponseKernel {
    private let archive:CityTileArchive
    private let trig:PassReferenceTrig
    private let protectionLimit:Double
    var referenceProfile:PassReferenceTrig{trig}
    private let setup=PassSuspensionData.profiles[31]
    private let inertia=PassSessionData.profiles[31].inertia
    private static let radius=0.135,length=2.38-radius,width=1.14-radius,g=9.81,dt=1.0/120.0
    init(archive:CityTileArchive,scope:CityVehicleSupportScope = .stockZxcSportClear,referenceTrig:PassReferenceTrig = .platform,allowsRecoverProtection:Bool=false)throws{
        guard scope == .stockZxcSportClear,setup.name=="ZXC mobile",setup.mass==1345,inertia==1980,
              PassSuspensionData.ruleset==CityVehicleSupportReference.ruleset,PassSessionData.ruleset==CityVehicleSupportReference.ruleset else{throw CityWallError.unsupportedScope}
        self.archive=archive;trig=referenceTrig
        // Original counted wall hit grants .42s. ONLY the explicitly
        // qualified local Recover owner can legitimately supply the UI
        // recoverCity grant of 2s; old wall defaults retain their bound.
        protectionLimit=allowsRecoverProtection ? 2:0.42
    }
    private func range(_ x:Double,_ r:ClosedRange<Double>)->Bool{x.isFinite&&r.contains(x)}
    private func clamp(_ x:Double,_ lo:Double,_ hi:Double)->Double{min(hi,max(lo,x))}
    private func sign(_ x:Double)->Double{x==0 ? 0:x<0 ? -1:1}
    private func pressure(_ v:Double)->Double{v/sqrt(v*v+0.002)}
    private func reach(_ f:Double,_ r:Double)->Double{Self.radius+Self.length*abs(f)+Self.width*abs(r)}
    private func angle(_ a:Double)->Double{trig.atan2(trig.sin(a),trig.cos(a))}
    // Same finite two-argument V8 norm as earlier City source labs.
    // Copyright 2019 V8 project authors; core/physics/math/V8-LICENSE.txt.
    private func norm(_ a:Double,_ b:Double)->Double{let m=max(abs(a),abs(b));if m==0{return 0};let x=abs(a)/m,y=abs(b)/m;return sqrt(x*x+y*y)*m}
    private func valid(_ h:CityWallHistory)->Bool{
        (0...1_000_000_000).contains(h.hits)&&(0...1_000_000_000).contains(h.gameHits)&&range(h.invulnerable,0...protectionLimit)&&range(h.impact,0...1)&&range(h.impactSpeed,0...1000)&&range(h.scrape,0...0.08)&&range(h.bump,-1...10_000_000) &&
        (h.hitArm.map{range($0,-2.25...2.25)} ?? true)&&(h.hitSide.map{[-1.0,0,1].contains($0)} ?? true)
    }
    private func valid(_ p:CityWallState)->Bool{
        let b=p.body
        return range(b.x,-1080...1080)&&range(b.z,-1080...1080)&&range(b.altitude,-100...500)&&range(b.azimuth,-Double.pi...Double.pi)&&range(b.s,0...10_000_000) &&
            range(b.mx,-500...500)&&range(b.mz,-500...500)&&range(b.yawRate,-120...120)&&range(b.rollRate,-1000...1000)&&range(b.pitchRate,-1000...1000)&&valid(p.history)
    }
    /// Original #stepPhysics wall-related clock operations, before motion;
    /// actual wall resolver receives the already-decayed history. No time
    /// is privately advanced and no stale impact field is cleared.
    func decayHistory(_ h:CityWallHistory,dt:Double=1.0/120.0)throws->CityWallHistory{
        guard dt==Self.dt else{throw CityWallError.invalidTime}
        guard valid(h)else{throw CityWallError.invalidState}
        var next=h;next.invulnerable=max(0,h.invulnerable-dt);next.impact=max(0,h.impact-2.6*dt);next.scrape=max(0,h.scrape-dt);return next
    }
    private func readout(_ b:CityWallBody)->CityWallReadout{
        let v=norm(b.mx,b.mz),heading=v>0.18 ? trig.atan2(b.mx,-b.mz):b.azimuth
        var slip=v>0.18 ? angle(b.azimuth-heading):0
        if b.reverse{slip=angle(slip-sign(slip)*Double.pi)}
        return .init(v:v,vx:b.mx*trig.cos(b.azimuth)+b.mz*trig.sin(b.azimuth),heading:heading,yaw:b.azimuth,slip:slip)
    }
    /// Original `walls` keeps its initial candidate list and tests each
    /// against the possibly corrected pose, in source order. The cohort
    /// permits at most one actual tower face contact, so a later original
    /// candidate that would hit after the correction fails atomically.
    /// Integrated entry: the floor and geometry are authorized by the
    /// same support/patch owner that staged original center motion. The
    /// correction never reselects the floor at the corrected position.
    func candidate(_ old:CityWallState,previousY:Double,selection:CitySelectedFloor,support:CityVehicleSupportOwner,lease token:CityTileLease)throws->CityWallReceipt{
        let w=try support.wallWindow(selection,lease:token),b=old.body
        guard selection.x==b.x,selection.z==b.z,selection.floor.y==b.altitude else{throw CityWallError.inconsistentGround}
        return try candidate(old,previousY:previousY,floor:selection.floor,window:w){id,p in
            try support.wallContact(selection,serial:id,x:p.x,z:p.z,azimuth:p.azimuth,lease:token)
        }
    }
    fileprivate func validate(_ old:CityWallState,previousY:Double)throws{
        let b=old.body
        guard valid(old),range(previousY,-100...500)else{throw CityWallError.invalidState}
        guard !b.airborne,b.airV==0,b.tumbleRoll==0,b.tumblePitch==0,b.bankRate==0,b.endRate==0 else{throw CityWallError.unsupportedScope}
    }
    fileprivate func candidate(_ old:CityWallState,previousY:Double,floor:CityFloorSupport,window w:CityTileWindow,
                               query:(Int,CityWallBody)throws->CityStockWallContact?)throws->CityWallReceipt{
        let b=old.body
        try validate(old,previousY:previousY)
        guard floor.kind == .terrain,floor.y==b.altitude else{throw CityWallError.inconsistentGround}
        let ids=try w.wallCandidateIDs(x:b.x,z:b.z),tile=try CityTileGrid.owner(b.x,b.z)
        var next=old,strike:CityWallStrike?
        for id in ids{
            guard let collider=archive.staticCollider(id)else{throw CityContactError.invalidSourceCollider}
            let p=next.body
            guard let hit=try query(id,p)else{continue}
            if let strike{throw CityWallError.unsupportedMultiple(strike.serial,id)}
            guard collider.kind=="tower",collider.rail==nil else{throw CityWallError.unsupportedCollider(id)}
            guard hit.shape == .faceSAT else{throw CityWallError.unsupportedRounded(id)}
            strike=try apply(&next,hit:hit,collider:collider)
            // Fixed original candidate list is from the original owner
            // tile. A cross-tile projection requires a different proof.
            _=try w.tile(CityTileGrid.owner(next.body.x,next.body.z))
            guard try CityTileGrid.owner(next.body.x,next.body.z)==tile else{throw CityWallError.unsupportedProjection}
        }
        guard valid(next),next.body.bankRate==0,next.body.endRate==0 else{throw CityWallError.invalidState}
        return .init(state:next,readout:readout(next.body),strike:strike,originalCandidates:ids.count)
    }
    private func apply(_ state:inout CityWallState,hit:CityStockWallContact,collider:CityStaticCollider)throws->CityWallStrike{
        var p=state.body,h=state.history
        let L=Self.length,W=Self.width,R=Self.radius,cg=setup.cgHeight,g=Self.g
        let sn=trig.sin(p.azimuth),cs=trig.cos(p.azimuth)
        // x8 authenticates actual source overlap and face-vs-rounded
        // membership. Pressure-centre branch selection MUST use the same
        // reference arithmetic for all four SAT depths. Comparing a
        // platform-trig depth with a re-derived V8 dx/dz can turn a true
        // wall face into a pin when the two differ by one IEEE bit.
        let x=CityTileGrid.wrap(p.x-collider.x),z=CityTileGrid.wrap(p.z-collider.z),hw=collider.w*0.5+0.21,hd=collider.d*0.5+0.21
        let dx=hw+reach(sn,cs)-abs(x),dz=hd+reach(cs,sn)-abs(z)
        let u=x*sn-z*cs,v=x*cs+z*sn
        let du=L+R+abs(sn)*hw+abs(cs)*hd-abs(u),dv=W+R+abs(cs)*hw+abs(sn)*hd-abs(v)
        let depth=min(dx,dz,du,dv)
        var nx=0.0,nz=0.0
        if depth==dx{nx=x==0 ? 1:sign(x)}
        else if depth==dz{nz=z==0 ? 1:sign(z)}
        else if depth==du{nx=sn*sign(u);nz = -cs*sign(u)}
        else{nx=cs*sign(v);nz=sn*sign(v)}
        // No fabricated contact: same authenticated face normal and
        // penetration, within the prior source comparison roundoff only.
        // Any actual different geometric outcome remains unsupported.
        guard depth>0,abs(depth-hit.depth)<=2e-12,abs(nx-hit.nx)<=2e-12,abs(nz-hit.nz)<=2e-12 else{throw CityWallError.inconsistentGeometry(hit.serial)}
        let forward=sn*nx-cs*nz,right=cs*nx+sn*nz
        let centre=z*nx-x*nz,span=hw*abs(nz)+hd*abs(nx)
        let corner=depth<min(dx,dz),pin=centre+hw*sign(nx)*nz-hd*sign(nz)*nx
        let low=corner ? pin:centre-span,high=corner ? pin:centre+span
        p.x=CityTileGrid.wrap(p.x+nx*depth);p.z=CityTileGrid.wrap(p.z+nz*depth)
        let arm=clamp(W*pressure(right)*forward-L*pressure(forward)*right,low,high)
        let speed = -(p.mx*nx+p.mz*nz+arm*p.yawRate)
        if speed<=0{
            state.body=p
            return .init(serial:hit.serial,nx:nx,nz:nz,depth:depth,arm:arm,pressureLow:low,pressureHigh:high,speed:speed,
                         heightArm:0,rotMass:0,push:0,glide:0,drag:0,countedHit:false,scraped:false,projectionOnly:true)
        }
        let ratio=setup.mass/inertia,bounce=0.035+0.17*speed/(speed+8)
        let hitY=0.5*(max(0.09,hit.bottom-p.altitude)+min(1.19,hit.top-p.altitude)),heightArm=cg-hitY
        // Original rotational mass gate still matters even when the real
        // trip/end energy below is too small to overturn. Never drop it.
        let rollK=0.14*setup.track*setup.track+0.38*cg*cg
        let pitchK=0.17*(setup.wheelbase*setup.wheelbase)+cg*cg
        let rotMass=(abs(heightArm*right*speed)>1.9 || abs(heightArm*forward*speed)>3.2)
            ? heightArm*heightArm*(right*right/rollK+forward*forward/pitchK):0
        let push=(1+bounce)*speed/(1+arm*arm*ratio+rotMass),lever=reach(forward,right)
        let spin=p.yawRate+push*arm*ratio,glide=p.mz*nx-p.mx*nz-lever*spin
        let drag=clamp(glide/(1+lever*lever*ratio),-push*0.17,push*0.17)
        let across=push*right-drag*forward,along=push*forward+drag*right
        // Exact grounded original endStrike + tripContact entry tests.
        // If either would create *any* rigid angular momentum, refuse the
        // entire candidate before committing projection, impulses or hits.
        let impulse=heightArm*along,axle=setup.wheelbase*(impulse<0 ? 1-setup.frontWeight:setup.frontWeight)
        let pivot=pitchK+axle*axle+cg*cg,omega=impulse/pivot
        let end=along != 0 && !(0.5*pivot*(omega*omega)<g*(norm(axle,cg)-cg))
        let edge=setup.track*0.5,edgeK=rollK+cg*cg+edge*edge,rate=across*heightArm/edgeK
        let tip = !(0.5*edgeK*rate*rate<g*(norm(cg,edge)-cg))
        guard !end,!tip else{throw CityWallError.unsupportedTip(hit.serial)}
        p.mx+=nx*push+nz*drag;p.mz+=nz*push-nx*drag
        p.yawRate=clamp(spin+lever*drag*ratio,-4.8,4.8)
        p.rollRate=clamp(p.rollRate-across*0.059,-1.28,1.28)
        p.pitchRate=clamp(p.pitchRate+along*0.045,-0.95,0.95)
        let scraped=abs(glide)>8 && push>0.012
        if scraped{h.scrape=0.08}
        let counted=speed>2.6 && h.invulnerable<=0
        if counted || h.scrape>0{
            h.hitArm=clamp(arm*right-lever*forward,-2.25,2.25)
            h.hitSide=abs(right)>0.01 ? -sign(right):0
        }
        if counted{
            guard h.hits<1_000_000_000,h.gameHits<1_000_000_000 else{throw CityWallError.invalidState}
            h.impactSpeed=speed;h.impact=clamp(speed/17,0.22,1);h.invulnerable=0.42;h.hits+=1;h.gameHits+=1;h.bump=p.s
        }
        state.body=p;state.history=h
        return .init(serial:hit.serial,nx:nx,nz:nz,depth:depth,arm:arm,pressureLow:low,pressureHigh:high,speed:speed,heightArm:heightArm,
                     rotMass:rotMass,push:push,glide:glide,drag:drag,countedHit:counted,scraped:scraped,projectionOnly:false)
    }
}

/// Standalone component test harness. The actual session uses the pure
/// kernel above, never this secondary cache/owner.
@MainActor
final class CityGroundedWallResponseOwner {
    private let contact:CityContactOwner,kernel:CityGroundedWallResponseKernel
    private var lease:CityTileLease?,window:CityTileWindow?
    init(archive:CityTileArchive,capacity:Int=4,scope:CityVehicleSupportScope = .stockZxcSportClear,referenceTrig:PassReferenceTrig = .platform)throws{
        kernel=try CityGroundedWallResponseKernel(archive:archive,scope:scope,referenceTrig:referenceTrig)
        contact=try CityContactOwner(archive:archive,capacity:capacity)
    }
    var residentHeightBytes:Int{window?.residentHeightBytes ?? 0}
    var tileIDs:[Int]{window?.tileIDs ?? []}
    @discardableResult func begin()->CityTileLease{let token=contact.begin();lease=token;window=nil;return token}
    @discardableResult func admit(_ ids:[Int],lease token:CityTileLease)throws->CityTileWindow?{
        guard lease==token,let w=try contact.admit(ids,lease:token)else{return nil};window=w;return w
    }
    @discardableResult func retire(_ token:CityTileLease)->Bool{
        guard lease==token,contact.retire(token)else{return false};lease=nil;window=nil;return true
    }
    private func live(_ token:CityTileLease)throws->CityTileWindow{
        guard lease==token,let w=window,contact.accepts(w)else{throw CityWallError.unavailableOwner};return w
    }
    func decayHistory(_ h:CityWallHistory,dt:Double=1.0/120.0)throws->CityWallHistory{try kernel.decayHistory(h,dt:dt)}
    func candidate(_ old:CityWallState,previousY:Double,lease token:CityTileLease)throws->CityWallReceipt{
        let w=try live(token),b=old.body
        try kernel.validate(old,previousY:previousY)
        let floor=try contact.floor(x:b.x,z:b.z,altitude:b.altitude,lease:token)
        return try kernel.candidate(old,previousY:previousY,floor:floor,window:w){id,p in
            try contact.stockWallContact(serial:id,x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth,lease:token)
        }
    }
}
