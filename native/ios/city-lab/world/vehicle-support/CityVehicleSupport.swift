import Foundation

/// Isolated fixed-step source support channels. No City vehicle integrator,
/// body motion/flight, force solver, scoring, rendering or network authority.
enum CityVehicleSupportScope:Equatable {
    case stockZxcSportClear,otherVehicle,otherPreset,adrenaline,looseTrail,prototype,ridge,online
}
enum CityVehicleSupportError:Error,Equatable {case unsupportedScope,inactiveOwner,invalidBody,invalidTime,unclearedLift,inconsistentGround,stalePatchPreparation}
enum CitySupportDisposition:String,Equatable,Codable {case clear,farClear,sampled}
struct CitySupportVehicleBody: Codable,Equatable {
    var x,z,altitude,mx,mz,v,vx,azimuth:Double
    var airborne:Bool
    var loose,kerbLift,heaveRate,deflection,strut,strutRate,pitchRate,rollRate:Double
    var roadPulse:Int
    var roadKick,roadSide:Double
    var roadSound:Bool

    fileprivate func validate()throws{
        let coordinates=[x,z],velocities=[mx,mz,vx]
        let support=[heaveRate,deflection,strut,strutRate,pitchRate,rollRate,roadKick,roadSide]
        guard coordinates.allSatisfy({$0.isFinite&&abs($0)<=CityTileGrid.maxCoordinate}),
              altitude.isFinite,(-100...500).contains(altitude),
              velocities.allSatisfy({$0.isFinite&&abs($0)<=200}),
              v.isFinite,(0...200).contains(v),
              azimuth.isFinite,(-Double.pi...Double.pi).contains(azimuth),
              support.allSatisfy({$0.isFinite&&abs($0)<=100}),
              (-0.131...0.081).contains(deflection),
              kerbLift.isFinite,(0...0.3).contains(kerbLift),
              (0...1_000_000_000).contains(roadPulse) else{throw CityVehicleSupportError.invalidBody}
        guard loose==0 else{throw CityVehicleSupportError.unsupportedScope}
    }

    /// The original City step removes the previous patch lift before
    /// motion/flight. A pure value operation, not a second application.
    func strippingPriorKerbLift()throws->CitySupportVehicleBody{
        try validate()
        var p=self
        p.altitude-=p.kerbLift;p.kerbLift=0
        try p.validate()
        return p
    }
}
struct CityWheelPatchMemory:Equatable,Codable {
    fileprivate(set) var words:[UInt32]=[0,0,0,0]
    fileprivate(set) var ready=false
    fileprivate(set) var quiet=0.0
    /// Actual WheelContact.clear() retains the four previous Float32 words.
    fileprivate mutating func clear(){ready=false;quiet=0}
}
struct CityWheelSupportSnapshot:Equatable {
    let patchMemory:CityWheelPatchMemory
    let time:Double?
    let selectedGround:CityFloorSupport?
    init(patchMemory:CityWheelPatchMemory,time:Double?,selectedGround:CityFloorSupport?=nil){
        self.patchMemory=patchMemory;self.time=time;self.selectedGround=selectedGround
    }
}
struct CityWheelPatch:Equatable {
    let index:Int
    let x,z,curbHeight:Double
}
struct CityWheelSupportReceipt {
    let disposition:CitySupportDisposition
    let ground:CityFloorSupport
    let body:CitySupportVehicleBody
    let memory:CityWheelPatchMemory
    /// Empty when original source clears or takes the no-curb fast path.
    /// These are curb contact samples, NOT four fabricated terrain supports.
    let samples:[CityWheelPatch]
}
/// A pure proposed patch effect, bound to the exact active tile window,
/// patch history and owner. No source wheel state changes until commit.
struct CityWheelSupportPreparation {
    fileprivate let lease:CityTileLease
    fileprivate let windowRevision,patchRevision:UInt64
    fileprivate let time:Double
    fileprivate let selection:CitySelectedFloor?
    let receipt:CityWheelSupportReceipt
}
/// Prepared same-owner source travel reset. The old Float32 words and
/// original fixed-step time survive; new selected floor belongs to the
/// actual authenticated recovery target. No writes before commit.
struct CityWheelRecoveryPreparation {
    fileprivate let lease:CityTileLease
    fileprivate let windowRevision,patchRevision:UInt64
    fileprivate let clock:Double
    let x,z:Double
    let ground:CityFloorSupport
    let snapshot:CityWheelSupportSnapshot
}
/// A source next-floor witness selected at the original pre-wall center.
/// Only this owner can mint it; it expires on history commit or admission.
struct CitySelectedFloor {
    fileprivate let lease:CityTileLease
    fileprivate let windowRevision,patchRevision:UInt64
    let x,z:Double
    let floor:CityFloorSupport
}
struct CityGroundLoadContext {
    let ground:CityFloorSupport
    let travelSpeed,slope,crossSlope,verges,grip,normalAccel,launch:Double
    let sampleSpan,forwardHeight,backHeight:Double?
}

/// Actual bundled source City's stock ZXC31 setup and fixed-step lane.
/// Independent from the old Canyon pin; witnessed by actual City constructor.
enum CityVehicleSupportReference {
    static let sourceRevision=CityTileGrid.sourceRevision
    static let vehicleID=31
    static let ruleset="3.1.1.1.2.1.2-air2-zxc2-tune2-drive3-end2-support2-sport2-contact2-body2-crest2-pivot2-taxi2-rejoin2-catch3"
    static let wheelbase=2.705,track=1.75,frontWeight=0.465
    static let dt=1.0/120.0
    fileprivate static func clamp(_ x:Double,_ lo:Double,_ hi:Double)->Double{max(lo,min(hi,x))}

    // Two finite arguments of V8 FastMathHypot, from official Node v24.24.0
    // deps/v8/src/builtins/math.tq (SHA256 a877efef0ff786b2eee1cae2b768f767ef84ffe3ccbdc8ad1d49a12e1a5ecb0c).
    // Copyright 2019 the V8 project authors. BSD-style license:
    // native/ios/core/physics/math/V8-LICENSE.txt. Only this bounded source
    // norm is used here. Libc hypot differs at the *actual* 4 m/s boundary.
    fileprivate static func travelSpeed(_ x:Double,_ z:Double)->Double {
        let a=abs(x),b=abs(z),m=max(a,b)
        if m==0{return 0}
        let u=a/m,v=b/m
        return sqrt(u*u+v*v)*m
    }
}

/// Exact same contact/cache owner for base terrain and stock curb patches.
/// A candidate value and its four Float32 words commit only after all
/// support sampling succeeds. No independent mutable input/drive owner.
@MainActor
final class CityVehicleSupportOwner {
    private let contact:CityContactOwner
    private var activeLease:CityTileLease?
    private var current:CityTileWindow?
    private var memory=CityWheelPatchMemory()
    private var lastTime:Double?
    private var patchRevision:UInt64=0
    private var selectedGround:(floor:CityFloorSupport,x:Double,z:Double)?
    init(archive:CityTileArchive,capacity:Int=2,scope:CityVehicleSupportScope = .stockZxcSportClear)throws{
        guard scope == .stockZxcSportClear else{throw CityVehicleSupportError.unsupportedScope}
        contact=try CityContactOwner(archive:archive,capacity:capacity)
    }
    @discardableResult func begin()->CityTileLease{
        let lease=contact.begin()
        activeLease=lease;current=nil;memory=CityWheelPatchMemory();lastTime=nil;patchRevision=0;selectedGround=nil
        return lease
    }
    @discardableResult func admit(_ ids:[Int],lease:CityTileLease)throws->CityTileWindow?{
        guard let next=try contact.admit(ids,lease:lease)else{return nil}
        current=next
        // Crossing/re-entering real tiles does not reset patch history.
        return next
    }
    @discardableResult func retire(_ lease:CityTileLease)->Bool{
        guard contact.retire(lease)else{return false}
        activeLease=nil;current=nil;memory=CityWheelPatchMemory();lastTime=nil;patchRevision=0;selectedGround=nil
        return true
    }
    private func live(_ lease:CityTileLease)throws->CityTileWindow{
        guard activeLease==lease,let w=current,contact.accepts(w)else{throw CityVehicleSupportError.inactiveOwner}
        return w
    }
    func snapshot(lease:CityTileLease)throws->CityWheelSupportSnapshot{
        _=try live(lease)
        return .init(patchMemory:memory,time:lastTime,selectedGround:selectedGround?.floor)
    }
    /// Original recoveryPoint floorAt(x,z,elevation(x,z)) and margin
    /// occupancy through this SAME live contact/cache/lease. Read only.
    func recoveryFloor(x:Double,z:Double,lease:CityTileLease)throws->CityFloorSupport{
        let w=try live(lease),base=try w.baseHeight(x:x,z:z)
        return try contact.floor(x:x,z:z,altitude:base,lease:lease)
    }
    func recoveryInsideSolid(x:Double,y:Double,z:Double,lease:CityTileLease)throws->Bool{
        _=try live(lease)
        return try contact.insideSolid(x:x,y:y,z:z,margin:2.5,lease:lease)
    }
    /// Source City.travel calls actual floorAt at the recovery target,
    /// then WheelContact.clear() at the SAME simulation time. This
    /// preparation does not reset owner, patch words, clock or residency.
    func prepareRecovery(x:Double,z:Double,clock:Double,lease:CityTileLease)throws->CityWheelRecoveryPreparation{
        let w=try live(lease)
        guard clock.isFinite,clock>=0,patchRevision<UInt64.max,
              lastTime==clock || (lastTime==nil && clock==0) else{throw CityVehicleSupportError.invalidTime}
        let floor=try recoveryFloor(x:x,z:z,lease:lease)
        guard floor.kind == .terrain,try w.streetDistance(x:x,z:z)<=8,
              try !recoveryInsideSolid(x:x,y:floor.y+0.7,z:z,lease:lease) else{throw CityVehicleSupportError.unsupportedScope}
        var next=memory;next.clear()
        // At constructor time there is no previous tick to bind. The
        // next initial-ground validation resamples this exact target.
        let patch=CityWheelSupportSnapshot(patchMemory:next,time:lastTime,selectedGround:lastTime == nil ? nil:floor)
        return .init(lease:lease,windowRevision:w.revision,patchRevision:patchRevision,clock:clock,x:x,z:z,ground:floor,snapshot:patch)
    }
    /// The one actual wheel-owner write of an approved recovery. No
    /// operation which can fail remains after changing the patch history.
    @discardableResult func commitRecovery(_ proposed:CityWheelRecoveryPreparation,lease:CityTileLease)throws->CityWheelSupportSnapshot{
        let w=try live(lease)
        guard proposed.lease==lease,proposed.windowRevision==w.revision,proposed.patchRevision==patchRevision,
              patchRevision<UInt64.max,proposed.snapshot.time==lastTime,
              lastTime==proposed.clock || (lastTime==nil && proposed.clock==0) else{throw CityVehicleSupportError.stalePatchPreparation}
        memory=proposed.snapshot.patchMemory
        selectedGround=proposed.snapshot.selectedGround.map{(floor:$0,x:proposed.x,z:proposed.z)}
        patchRevision+=1
        return proposed.snapshot
    }
    /// Deliberate source retrace/reset of wheel contact only. Prior words
    /// remain for the source fast-path guard; no false falling-edge impulse.
    func clearWheelContact(lease:CityTileLease)throws{
        _=try live(lease)
        guard patchRevision<UInt64.max else{throw CityVehicleSupportError.stalePatchPreparation}
        memory.clear();patchRevision+=1
    }

    /// Original City groundLoad on the actual source floor at this pose.
    /// Terrain acceleration is along velocity, not bonnet heading, across
    /// multiple physical terrain cells. No launch integration is implied.
    func groundLoad(_ p:CitySupportVehicleBody,lease:CityTileLease)throws->CityGroundLoadContext{
        let w=try live(lease)
        try p.validate()
        guard p.kerbLift==0 else{throw CityVehicleSupportError.unclearedLift}
        let floor=try contact.floor(x:p.x,z:p.z,altitude:p.altitude,lease:lease)
        return try load(p,floor:floor,window:w)
    }
    /// Original City retains the selected next floor across a wall's XZ
    /// projection. Next motion must use that history, not floorAt(corrected).
    /// Only the one previously committed exact pose and clock authorize it.
    func committedGroundLoad(_ p:CitySupportVehicleBody,prior:CityFloorSupport,time:Double,lease:CityTileLease)throws->CityGroundLoadContext{
        let w=try live(lease)
        try p.validate()
        guard p.kerbLift==0 else{throw CityVehicleSupportError.unclearedLift}
        _=try w.tile(CityTileGrid.owner(p.x,p.z))
        if let selected=selectedGround{
            guard lastTime==time,selected.floor==prior,selected.x==p.x,selected.z==p.z else{throw CityVehicleSupportError.inconsistentGround}
            return try load(p,floor:selected.floor,window:w)
        }
        guard lastTime==nil,time==0 else{throw CityVehicleSupportError.inconsistentGround}
        let initial=try groundLoad(p,lease:lease)
        guard initial.ground==prior else{throw CityVehicleSupportError.inconsistentGround}
        return initial
    }
    func selectGroundLoad(_ p:CitySupportVehicleBody,lease:CityTileLease)throws->(CityGroundLoadContext,CitySelectedFloor){
        let w=try live(lease),load=try groundLoad(p,lease:lease)
        return (load,.init(lease:lease,windowRevision:w.revision,patchRevision:patchRevision,x:p.x,z:p.z,floor:load.ground))
    }
    private func live(_ selection:CitySelectedFloor,lease:CityTileLease)throws->CityTileWindow{
        let w=try live(lease)
        guard selection.lease==lease,selection.windowRevision==w.revision,selection.patchRevision==patchRevision else{throw CityVehicleSupportError.stalePatchPreparation}
        return w
    }
    func wallWindow(_ selection:CitySelectedFloor,lease:CityTileLease)throws->CityTileWindow{
        try live(selection,lease:lease)
    }
    /// Same contact/cache owner and authenticated original candidate list.
    /// Only the source same-tile wall corridor may consume this witness.
    func wallContact(_ selection:CitySelectedFloor,serial:Int,x:Double,z:Double,azimuth:Double,lease:CityTileLease)throws->CityStockWallContact?{
        let w=try live(selection,lease:lease)
        guard try CityTileGrid.owner(x,z)==CityTileGrid.owner(selection.x,selection.z),
              try w.wallCandidateIDs(x:selection.x,z:selection.z).contains(serial)else{throw CityVehicleSupportError.inconsistentGround}
        return try contact.stockWallContact(serial:serial,x:x,z:z,altitude:selection.floor.y,azimuth:azimuth,lease:lease)
    }
    private func load(_ p:CitySupportVehicleBody,floor:CityFloorSupport,window w:CityTileWindow)throws->CityGroundLoadContext{
        let sn=sin(p.azimuth),cs=cos(p.azimuth)
        let slope=floor.gx*sn-floor.gz*cs,cross=floor.gx*cs+floor.gz*sn
        let verges=floor.kind == .terrain ? try w.streetDistance(x:p.x,z:p.z):0
        // The real trail registry has no trail in the four qualified tiles.
        // Clear stock source drive grip and weather grip are exactly one.
        let grip=verges<13 ? 1.0:0.86
        let v=CityVehicleSupportReference.travelSpeed(p.mx,p.mz)
        if p.airborne || v<4 || floor.kind != .terrain{
            return .init(ground:floor,travelSpeed:v,slope:slope,crossSlope:cross,verges:verges,grip:grip,
                         normalAccel:0,launch:0,sampleSpan:nil,forwardHeight:nil,backHeight:nil)
        }
        let span=CityVehicleSupportReference.clamp(0.104*v,4.5,9)
        let dx=p.mx*span/v,dz=p.mz*span/v
        // Independent source base-height queries, not a four-wheel average
        // or a clamp at the tile boundary. Missing terrain refuses.
        let forward=try w.baseHeight(x:p.x+dx,z:p.z+dz),back=try w.baseHeight(x:p.x-dx,z:p.z-dz)
        let grade=(forward-back)/(2*span)
        let q=v/span
        let normal=(forward+back-2*floor.y)*(q*q)/pow(1+grade*grade,1.5)
        let g=9.81+0.00028*v*v
        let launch=v>14 && normal < -g*0.985 ? g:0
        guard normal.isFinite,launch.isFinite else{throw CityVehicleSupportError.invalidBody}
        return .init(ground:floor,travelSpeed:v,slope:slope,crossSlope:cross,verges:verges,grip:grip,
                     normalAccel:normal,launch:launch,sampleSpan:span,forwardHeight:forward,backHeight:back)
    }

    /// Real 120 m curb ring in this four-tile paved scope. Actual tile 189
    /// is the Orbital ridge14 gate tile, whose *south* curb has the exact
    /// direction-dependent mouth opening. No raised sidewalk substitute.
    func curbHeight(x:Double,z:Double,lease:CityTileLease)throws->Double{
        try curbHeight(x:x,z:z,window:live(lease))
    }
    private func curbHeight(x:Double,z:Double,window:CityTileWindow)throws->Double{
        let id=try CityTileGrid.owner(x,z)
        _=try window.tile(id)
        let u=floor(x/120)*120+60,v=floor(z/120)*120+60
        let dx=abs(x-u),dz=abs(z-v),d=max(dx,dz),s=min(dx,dz)
        let edge=49.57,face=49.38,lip=48.55,back=45.04,end=47.0,rise=0.224,low=0.032
        if d>edge || d<back-1 || s>end{return 0}
        // All actual four tile centers are paved and have no source trail.
        // gateTile(60,180) is ridge14, dir -1; no other gate is in scope.
        if dx<end/4 && id==189 && v-z<0{return 0}
        let high=low+(rise-low)*min(1,(end-s)*8/end)
        if d>face{return high*(edge-d)/(edge-face)}
        if d>lip{return high-0.012*(face-d)/(face-lip)}
        if d>back{return high*0.42+(high*0.58-0.012)*(d-back)/(lip-back)}
        return high*0.42*(d-back+1)
    }
    private func tyresNearCurb(_ x:Double,_ z:Double)->Bool{
        let w=CityVehicleSupportReference.wheelbase,t=CityVehicleSupportReference.track,f=CityVehicleSupportReference.frontWeight
        let reach=t*0.5+w*max(f,1-f)+1e-8
        let path=min(abs(x-120*floor(x/120+0.5)),abs(z-120*floor(z/120+0.5)))
        return path+reach>=60-49.57 && path-reach<=60-45.04+1
    }

    /// Original WheelContact.update restricted to stock, clear, paved
    /// Street mode after the caller's centerline flight/floor step, with
    /// prior kerbLift stripped. It returns support-channel effects only.
    /// The actual application motion, flight, body wall response and
    /// subsequent street contacts are still outside this component.
    func wheelContact(_ input:CitySupportVehicleBody,time:Double,lease:CityTileLease)throws->CityWheelSupportReceipt{
        let proposed=try prepareWheelContact(input,time:time,lease:lease)
        return try commitWheelContact(proposed,lease:lease)
    }

    /// Separate candidate and commit for the City session. The source
    /// caller's selected next floor must match BEFORE any patch state can
    /// advance; a newly exposed deck after height adjustment is a refusal.
    func prepareWheelContact(_ input:CitySupportVehicleBody,time:Double,lease:CityTileLease,
                             expectedGround:CityFloorSupport?=nil,selected:CitySelectedFloor?=nil)throws->CityWheelSupportPreparation{
        let window=try live(lease)
        guard patchRevision<UInt64.max else{throw CityVehicleSupportError.stalePatchPreparation}
        try input.validate()
        guard input.kerbLift==0 else{throw CityVehicleSupportError.unclearedLift}
        guard time.isFinite,time>=0,time<=1_000_000_000,
              lastTime.map({time>$0}) ?? true else{throw CityVehicleSupportError.invalidTime}
        let ground:CityFloorSupport
        if let selected{
            _=try live(selected,lease:lease)
            guard !input.airborne,selected.floor.y==input.altitude,
                  try CityTileGrid.owner(input.x,input.z)==CityTileGrid.owner(selected.x,selected.z)else{throw CityVehicleSupportError.inconsistentGround}
            ground=selected.floor
        }else{
            ground=try contact.floor(x:input.x,z:input.z,altitude:input.altitude,lease:lease)
        }
        // Do not silently run support at a pose whose prior flight/floor
        // owner has not settled the center. Airborne clear needs no settle.
        guard (input.airborne || input.altitude==ground.y),expectedGround.map({$0==ground}) ?? true else{throw CityVehicleSupportError.inconsistentGround}
        var next=memory,p=input
        let disposition:CitySupportDisposition
        var samples=[CityWheelPatch]()
        if p.airborne || ground.kind != .terrain {
            next.clear()
            disposition = .clear
        }else if next.words.allSatisfy({$0==0}) && !tyresNearCurb(p.x,p.z) {
            // Object.is(Float32Array[i], +0): preserve the sign word.
            // Source deliberately performs no per-wheel sampling here.
            next.ready=true;p.kerbLift=0;p.altitude+=p.kerbLift
            disposition = .farClear
        }else{
            let f=sin(p.azimuth),c=cos(p.azimuth)
            let wheelbase=CityVehicleSupportReference.wheelbase,track=CityVehicleSupportReference.track,
                frontWeight=CityVehicleSupportReference.frontWeight,dt=CityVehicleSupportReference.dt
            samples.reserveCapacity(4)
            // Prove all four genuinely required wheel positions are
            // admitted before calculating any candidate patch-memory effects.
            for i in 0..<4{
                let side=i&1 != 0 ? 1.0:-1.0,end=i<2 ? 1.0:-1.0
                let x=side*track*0.5,z=wheelbase*((end>0 ? 1.0:0)-frontWeight)
                let wx=p.x+c*x+f*z,wz=p.z+f*x-c*z
                let h=try curbHeight(x:wx,z:wz,window:window)
                samples.append(.init(index:i,x:wx,z:wz,curbHeight:h))
            }
            var up=0.0,tilt=0.0,bank=0.0,energy=0.0,height=0.0
            for sample in samples{
                let i=sample.index,side=i&1 != 0 ? 1.0:-1.0,end=i<2 ? 1.0:-1.0
                let h=sample.curbHeight
                let delta=next.ready ? h-Double(Float(bitPattern:next.words[i])):0
                next.words[i]=Float(h).bitPattern
                height+=h*0.25
                if abs(delta)<0.00015{continue}
                let shock=delta*min(1,abs(delta)/dt*0.4)
                up+=shock;tilt+=shock*end;bank+=shock*side;energy+=abs(shock)
            }
            next.ready=true;p.kerbLift=height;p.altitude+=height
            if energy != 0{
                p.heaveRate=CityVehicleSupportReference.clamp(p.heaveRate-up*1.72,-3.4,3.4)
                p.deflection=CityVehicleSupportReference.clamp(p.deflection-up*0.169,-0.131,0.081)
                p.strut=p.deflection;p.strutRate=p.heaveRate
                p.pitchRate+=tilt*0.78;p.rollRate+=bank*1.17
                let loss=min(0.026,energy*0.042)
                p.mx*=1-loss;p.mz*=1-loss;p.v*=1-loss;p.vx*=1-loss
                if energy>0.027 && time>=next.quiet{
                    p.roadPulse+=1
                    p.roadKick=CityVehicleSupportReference.clamp(up*2.85,-1.34,1.34)
                    p.roadSide=bank*1.43;p.roadSound=true
                    next.quiet=time+0.058
                }
            }
            disposition = .sampled
        }
        // Verify all computed channels before committing the one mutable
        // memory. The caller's input is a value and remains untouched.
        try p.validate()
        guard next.words.count==4,next.words.allSatisfy({Float(bitPattern:$0).isFinite}),
              next.quiet.isFinite else{throw CityVehicleSupportError.invalidBody}
        return .init(lease:lease,windowRevision:window.revision,patchRevision:patchRevision,time:time,selection:selected,
                     receipt:.init(disposition:disposition,ground:ground,body:p,memory:next,samples:samples))
    }

    /// Exactly one commit. A replaced window/owner or a reset/advanced
    /// patch history cannot reuse a previously calculated candidate.
    @discardableResult func commitWheelContact(_ proposed:CityWheelSupportPreparation,lease:CityTileLease)throws->CityWheelSupportReceipt{
        let window=try live(lease)
        guard proposed.lease==lease,proposed.windowRevision==window.revision,proposed.patchRevision==patchRevision,
              patchRevision<UInt64.max,lastTime.map({proposed.time>$0}) ?? true else{throw CityVehicleSupportError.stalePatchPreparation}
        let b=proposed.receipt.body
        selectedGround=proposed.selection.map{($0.floor,b.x,b.z)}
        memory=proposed.receipt.memory;lastTime=proposed.time;patchRevision+=1
        return proposed.receipt
    }
}
