import Foundation

/// Only source post-wheel traffic state; caller's tyre/drivetrain/pose
/// ownership is unchanged. Original jolt changes suspension and pulse, not
/// XZ motion, velocity, yaw or previously published strutRate.
struct CityTrafficVehicleBody:Codable,Equatable {
    var support:CitySupportVehicleBody
    var invulnerable,tank:Double
    var empty:Bool
    var closePasses:Int
    var yawRate:Double
}
struct CityTrafficBurst:Equatable {
    let id:Int,x,y,z,at,speed:Double
}
struct CityTrafficHistory:Equatable {
    fileprivate(set) var clock=0.0,combo=0,until=0.0,reward=0,serial=0,destroyed=0
    fileprivate(set) var started=false
    fileprivate(set) var bursts:[CityTrafficBurst]=[]
    fileprivate(set) var last=[Double](repeating:-100,count:288)
    fileprivate(set) var hiddenUntil=[Double](repeating:0,count:288)
    fileprivate(set) var parkedUntil=[Double](repeating:0,count:63)
    fileprivate(set) var cache=CityTrafficWindowState()
    init(){}
    /// Original outer City.step (not TrafficPasses.update) clears only
    /// combo when the counted wall-hit counter changes after a prior tick.
    /// Reward, until, serial and all NPC history remain source-stale.
    func resettingComboAfterWallHit()->CityTrafficHistory{
        var next=self;next.combo=0;return next
    }
    /// Original City.travel clears only combo and until. Reward, serial,
    /// current clock, destroyed/hidden/cooldown/FIFO/cache state survive.
    /// The player closePasses readout is separately reset by the session.
    func resettingComboAfterRecover()->CityTrafficHistory{
        var next=self;next.combo=0;next.until=0;return next
    }
}
struct CityTrafficReceipt:Equatable {
    let body:CityTrafficVehicleBody
    let history:CityTrafficHistory
}
struct CityTrafficPreparation {
    fileprivate let lease:CityTileLease
    fileprivate let windowRevision,stateRevision:UInt64
    let receipt:CityTrafficReceipt
}

/// The bounded source stage itself. No trafficOffset changes, online/game
/// replay import, airborne/loose/prototype roles or app integration.
/// The future session must pass the same authenticated existing tile window
/// that produced its wheel/ground state; no supplied terrain substitute.
struct CityTrafficResponseKernel {
    static let dt=1.0/120.0
    private let registry:CityTrafficRegistry,trig:PassReferenceTrig
    init(registry:CityTrafficRegistry,scope:CityVehicleSupportScope = .stockZxcSportClear,referenceTrig:PassReferenceTrig)throws{
        guard scope == .stockZxcSportClear,referenceTrig == .node24LinuxX64,PassMotionData.profiles[31].name=="ZXC mobile",PassMotionData.ruleset==CityVehicleSupportReference.ruleset else{throw CityTrafficError.unsupportedScope}
        self.registry=registry;trig=referenceTrig
    }
    private func between(_ x:Double,_ r:ClosedRange<Double>)->Bool{x.isFinite&&r.contains(x)}
    private func check(_ input:CityTrafficVehicleBody,_ oldX:Double,_ oldZ:Double)throws{
        let p=input.support
        guard !p.airborne,p.loose==0 else{throw CityTrafficError.unsupportedScope}
        guard [p.x,p.z,oldX,oldZ].allSatisfy({between($0,-1080...1080)}),between(p.altitude,-100...500),between(p.azimuth,-Double.pi...Double.pi),
              [p.mx,p.mz,p.vx].allSatisfy({between($0,-200...200)}),between(p.v,0...200),between(input.yawRate,-120...120),
              [p.heaveRate,p.deflection,p.strut,p.strutRate,p.pitchRate,p.rollRate,p.roadKick,p.roadSide].allSatisfy({between($0,-100...100)}),
              between(p.kerbLift,0...0.3),between(p.deflection,-0.131...0.081),between(input.invulnerable,0...100),between(input.tank,0...1),
              (0...1_000_000_000).contains(p.roadPulse),(0...1_000_000_000).contains(input.closePasses)else{throw CityTrafficError.invalidBody}
    }
    /// Same bounded two-finite-argument V8 FastMathHypot used by the source
    /// City support lane. Reuse its mathematical order (not libc hypot).
    /// Existing V8-license and reference provenance live in
    /// native/ios/core/physics/math/V8-LICENSE.txt.
    private func norm(_ x:Double,_ z:Double)->Double{
        let a=abs(x),b=abs(z),m=max(a,b)
        if m==0{return 0}
        let u=a/m,v=b/m;return sqrt(u*u+v*v)*m
    }
    private func overlaps(_ x:Double,_ z:Double,_ c:Double,_ s:Double,_ a:Double,_ b:Double,_ w:Double,_ l:Double,_ cw:Double,_ cl:Double)->Bool{
        abs(x*b-z*a)<=w && abs(x*a+z*b)<=l && abs(c*x+s*z)<=cw && abs(s*x-c*z)<=cl
    }
    private func explode(_ id:Int,_ x:Double,_ y:Double,_ z:Double,_ speed:Double,_ h:inout CityTrafficHistory)throws{
        guard h.destroyed<1_000_000_000 else{throw CityTrafficError.invalidHistory}
        h.destroyed+=1
        if h.bursts.count==6{h.bursts.removeFirst()}
        h.bursts.append(.init(id:id,x:x,y:y,z:z,at:h.clock,speed:speed))
    }
    private func jolt(_ side:Double,_ relative:Double,_ truck:Bool,_ p:inout CitySupportVehicleBody)throws{
        // Explosions at low relative speed still exist; only the source
        // jolt is suppressed. No invented bumper impulse or speed loss.
        if relative<2.5{return}
        let force=min(1,relative/43)*(truck ? 1.32:0.89),bias=max(-1,min(1,side*0.71))
        guard p.roadPulse<1_000_000_000 else{throw CityTrafficError.invalidBody}
        p.pitchRate-=0.12*force;p.rollRate+=0.26*force*bias;p.heaveRate-=0.31*force
        p.roadPulse+=1;p.roadKick = -1.28*force;p.roadSide = -1.13*force*bias;p.roadSound=false
    }
    func candidate(_ input:CityTrafficVehicleBody,previousX:Double,previousZ:Double,history old:CityTrafficHistory,clock:Double,dt:Double=CityTrafficResponseKernel.dt,window:CityTileWindow)throws->CityTrafficReceipt{
        try check(input,previousX,previousZ)
        guard dt==Self.dt,between(clock,0...10_000_000),!old.started || clock>old.clock else{throw CityTrafficError.invalidClock}
        guard old.last.count==registry.fleet.count,old.hiddenUntil.count==registry.fleet.count,old.parkedUntil.count==registry.parked.count,old.bursts.count<=6,old.combo<=20 else{throw CityTrafficError.invalidHistory}
        // Both actual centers are admitted by the same outer owner; any
        // relevant NPC's terrain query below can also fail atomically.
        _=try window.tile(CityTileGrid.owner(input.support.x,input.support.z));_=try window.tile(CityTileGrid.owner(previousX,previousZ))
        var h=old,p=input;h.clock=clock;h.started=true
        if clock>=h.until{h.combo=0}
        while let first=h.bursts.first,clock-first.at>1.3{h.bursts.removeFirst()}
        let b=p.support,c=trig.cos(b.azimuth),s=trig.sin(b.azimuth),halfX=0.88*abs(c)+1.88*abs(s),halfZ=1.88*abs(c)+0.88*abs(s)
        let stepX=CityTileGrid.wrap(b.x-previousX),stepZ=CityTileGrid.wrap(b.z-previousZ),moving=stepX*stepX+stepZ*stepZ>0.25*dt*dt
        for slot in registry.slots{
            if abs(CityTileGrid.wrap(b.x-slot.x))>28 || abs(CityTileGrid.wrap(b.z-slot.z))>42{continue}
            for id in slot.ids{
                let car=registry.parked[id],until=h.parkedUntil[id]
                if (until != 0 && until>clock) || abs(b.altitude-car.y)>1.45{continue}
                let dx=CityTileGrid.wrap(car.x-b.x),dz=CityTileGrid.wrap(car.z-b.z)
                if abs(dx)>5 || abs(dz)>5{continue}
                let a=trig.sin(car.angle),q=trig.cos(car.angle),dot=abs(c*q-s*a),cross=abs(s*q+c*a)
                let width=1.02+0.88*dot+1.88*cross,length=2.16+0.88*cross+1.88*dot
                let crossWidth=0.88+1.02*dot+2.16*cross,crossLength=1.88+1.02*cross+2.16*dot
                if !overlaps(dx,dz,c,s,a,q,width,length,crossWidth,crossLength){continue}
                if overlaps(dx+stepX,dz+stepZ,c,s,a,q,width,length,crossWidth,crossLength){
                    if until != 0{h.parkedUntil[id]=clock+0.25}
                    continue
                }
                if !moving{continue}
                h.parkedUntil[id]=clock+7
                try explode(registry.fleet.count+id,car.x,car.y,car.z,0,&h)
                try jolt(c*dx+s*dz,norm(b.mx,b.mz),false,&p.support)
            }
        }
        // Exact source candidate order. Hidden vehicles skip terrain just
        // as in JS; otherwise no terrain substitution or stale tile.
        let candidates=try registry.contacts(x:b.x,z:b.z,time:clock,cache:&h.cache)
        for sample in candidates{
            let car=registry.fleet[sample.id],id=car.id
            if clock<h.hiddenUntil[id]{continue}
            let dx=CityTileGrid.wrap(car.x-b.x),ground=try window.baseHeight(x:car.x,z:sample.at)
            if b.altitude>ground+(car.truck ? 3.4:1.55) || b.altitude+0.9<ground{continue}
            let clearance=abs(dx)-car.width-halfX,overlap=car.length+halfZ-abs(sample.gap)
            if clearance<0 && overlap>0{
                h.combo=0;h.last[id]=clock;h.hiddenUntil[id]=clock+7
                try explode(id,car.x,ground,sample.at,sample.speed,&h)
                try jolt(c*dx+s*sample.gap,norm(b.mx,b.mz-sample.speed),car.truck,&p.support)
                continue
            }
            let before=CityTileGrid.wrap(sample.at-sample.speed*dt-previousZ),sameDirection=b.mz*car.dir>0,limit=sameDirection ? 1.12:0.60
            if before*sample.gap>0 || before==sample.gap || clearance<0.03 || clearance>limit || b.v<16 || abs(b.mz-sample.speed)<6 || p.invulnerable>0 || clock-h.last[id]<9{continue}
            guard h.serial<1_000_000_000,p.closePasses<1_000_000_000 else{throw CityTrafficError.invalidHistory}
            h.last[id]=clock;h.combo=min(20,h.combo+1);h.until=clock+6.5;h.reward=min(26,11+3*h.combo);h.serial+=1
            p.closePasses+=1;p.tank=min(1,p.tank+Double(h.reward)/100)
            if p.tank>=0.14{p.empty=false}
        }
        return .init(body:p,history:h)
    }
}

/// Standalone HOST TEST authority. This wraps the old cache owner, never a
/// renderer/vehicle owner. Actual future CityVehicleSession will reuse its
/// own lease and pure above kernel rather than instantiate this extra cache.
@MainActor final class CityTrafficQualificationOwner {
    private let cache:CityTileCache,kernel:CityTrafficResponseKernel
    private var active:CityTileLease?,window:CityTileWindow?,revision:UInt64=0
    private var history=CityTrafficHistory()
    var residentHeightBytes:Int{cache.residentHeightBytes}
    init(archive:CityTileArchive,registry:CityTrafficRegistry,capacity:Int=4,referenceTrig:PassReferenceTrig = .node24LinuxX64)throws{
        guard archive.scope == .qualifiedWest else{throw CityTrafficError.unsupportedScope}
        cache=try .init(archive:archive,capacity:capacity);kernel=try .init(registry:registry,referenceTrig:referenceTrig)
    }
    func begin()->CityTileLease{
        let token=cache.begin();active=token;window=nil;history = .init();revision=0;return token
    }
    func admit(_ ids:[Int],lease token:CityTileLease)throws{
        guard active==token else{throw CityTrafficError.unavailableOwner}
        guard let next=try cache.admit(ids,lease:token)else{throw CityTrafficError.unavailableOwner};window=next
    }
    func snapshot(lease token:CityTileLease)throws->CityTrafficHistory{
        guard active==token else{throw CityTrafficError.unavailableOwner};return history
    }
    func prepare(_ body:CityTrafficVehicleBody,previousX:Double,previousZ:Double,clock:Double,dt:Double=CityTrafficResponseKernel.dt,lease token:CityTileLease)throws->CityTrafficPreparation{
        guard active==token,let window,cache.accepts(window),revision<UInt64.max else{throw CityTrafficError.unavailableOwner}
        let proposal=try kernel.candidate(body,previousX:previousX,previousZ:previousZ,history:history,clock:clock,dt:dt,window:window)
        return .init(lease:token,windowRevision:window.revision,stateRevision:revision,receipt:proposal)
    }
    func commit(_ candidate:CityTrafficPreparation,lease token:CityTileLease)throws->CityTrafficReceipt{
        guard active==token,let window,cache.accepts(window)else{throw CityTrafficError.unavailableOwner}
        guard candidate.lease==token,candidate.windowRevision==window.revision,candidate.stateRevision==revision,revision<UInt64.max else{throw CityTrafficError.stalePreparation}
        history=candidate.receipt.history;revision+=1;return candidate.receipt
    }
    func retire(_ token:CityTileLease)->Bool{
        guard active==token,cache.retire(token)else{return false}
        active=nil;window=nil;history = .init();return true
    }
}
