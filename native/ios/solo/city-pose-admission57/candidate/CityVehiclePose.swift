import Foundation
#if canImport(simd)
import simd
#endif

enum CityVehiclePoseError:Error,Equatable {case unavailableOwner,staleSnapshot,invalidSample,unsupportedPose,nestedEncoding,generationExhausted}

/// Affine column-major transform in source metres/three.js right-handed
/// coordinates. Keep double precision until the existing Metal uniform
/// boundary, with no CPU mesh rewrite, road approximation or contact lift.
struct CityVehicleModel:Equatable {
    let right,up,back,position:SIMD3<Double>
    static let identity=Self(right:SIMD3(1,0,0),up:SIMD3(0,1,0),back:SIMD3(0,0,1),position:.zero)
    static func translation(_ p:SIMD3<Double>)->Self {.init(right:identity.right,up:identity.up,back:identity.back,position:p)}
    static func x(_ a:Double)->Self {let c=cos(a),s=sin(a);return .init(right:identity.right,up:SIMD3(0,c,s),back:SIMD3(0,-s,c),position:.zero)}
    static func y(_ a:Double)->Self {let c=cos(a),s=sin(a);return .init(right:SIMD3(c,0,-s),up:identity.up,back:SIMD3(s,0,c),position:.zero)}
    static func z(_ a:Double)->Self {let c=cos(a),s=sin(a);return .init(right:SIMD3(c,s,0),up:SIMD3(-s,c,0),back:identity.back,position:.zero)}
    func direction(_ v:SIMD3<Double>)->SIMD3<Double> {right*v.x+up*v.y+back*v.z}
    func point(_ v:SIMD3<Double>)->SIMD3<Double> {direction(v)+position}
    func then(_ local:Self)->Self {.init(right:direction(local.right),up:direction(local.up),back:direction(local.back),position:point(local.position))}
    static func pivot(_ rotation:Self,at center:SIMD3<Double>)->Self {
        .init(right:rotation.right,up:rotation.up,back:rotation.back,position:center-rotation.direction(center))
    }
    static func rack(_ t:ZxcNativeWheelTransform)->Self {.init(right:t.axes.right,up:t.axes.up,back:t.axes.back,position:t.translation)}
    var columns:[Double] {[right.x,right.y,right.z,0,up.x,up.y,up.z,0,back.x,back.y,back.z,0,position.x,position.y,position.z,1]}
    #if canImport(simd)
    /// Existing ZxcMaterialUniforms.model ABI, not a Metal scene token.
    var metalMatrix:simd_float4x4 {
        func f(_ v:SIMD3<Double>,_ w:Float)->SIMD4<Float>{SIMD4(Float(v.x),Float(v.y),Float(v.z),w)}
        return simd_float4x4(columns:(f(right,0),f(up,0),f(back,0),f(position,1)))
    }
    #endif
}

/// Exactly the already-published neutral baked ZXC31 geometry partitions.
/// The optical child uses the identical sprung transform. Rolling wheels
/// require the existing rear range to be split at 54,084 in a future draw
/// owner; this component does not edit or issue any draw calls.
enum CityVehiclePoseAsset {
    static let sourceRevision="2bb35b1ea71b80acae63d5effbf8e616adc08274"
    static let vehicleID=31
    static let bodyIndices=0..<45_948,opticalIndices=0..<4_392
    static let frontLeft=45_948..<48_660,frontRight=48_660..<51_372,rearLeft=51_372..<54_084,rearRight=54_084..<56_796
    static let radius=0.35
}

/// Immutable projection of one actual committed native City snapshot.
/// The stock REDUCED motion Chase source bearing/base is not its complete
/// camera: wall boom, eye/aim/projection, cinematic and shake are separate.
struct CityVehiclePoseFrame {
    let snapshot:CitySessionSnapshot
    let chassis,sprung,frontLeft,frontRight,rearLeft,rearRight:CityVehicleModel
    let rack:ZxcNativeWheelRack
    let frontSpin,rearSpin,braking:Double
    let direction,sceneBearing,verticalBase:Double
    var optics:CityVehicleModel {sprung}
    fileprivate let lease:CityTileLease
    fileprivate let binding:UUID
    fileprivate let generation:UInt64
    fileprivate let wasPaused:Bool
}

/// A separate presentation sample owner on the actual live session. It
/// NEVER steps, pauses, resumes, admits or retires physics; only samples its
/// own immutable committed state and validates the real support owner lease.
/// Explicit presentation sample cadence (not GPU submissions) drives the
/// same SteeringPose axle phase and reduced Chase damping as original JS.
/// An eventual stage must still gate its own epoch before GPU encoding.
@MainActor final class CityVehiclePoseBinding {
    private weak var session:CityVehicleSession?
    private let lease:CityTileLease,id=UUID()
    private var generation:UInt64=0
    private var current:CityVehiclePoseFrame?
    private var encoding=false
    private var retired=false

    init(session:CityVehicleSession,lease:CityTileLease)throws {
        guard session.lease==lease else{throw CityVehiclePoseError.unavailableOwner}
        let history:CityWheelSupportSnapshot
        do{history=try session.wheelHistory(lease:lease)}catch{throw CityVehiclePoseError.unavailableOwner}
        guard history==session.snapshot.patch else{throw CityVehiclePoseError.unavailableOwner}
        guard StockPassData.profiles[CityVehiclePoseAsset.vehicleID].name=="ZXC mobile",StockPassData.profiles[CityVehiclePoseAsset.vehicleID].radius==CityVehiclePoseAsset.radius,
              PassAssistData.profiles[CityVehiclePoseAsset.vehicleID].lock==ZxcNativeWheelRack.sourceLock else{throw CityVehiclePoseError.unsupportedPose}
        self.session=session;self.lease=lease
    }
    private func live(_ request:CityTileLease,_ wanted:CitySessionSnapshot)throws->CityVehicleSession {
        guard !retired,request==lease,let owner=session,owner.lease==request else{throw CityVehiclePoseError.unavailableOwner}
        let history:CityWheelSupportSnapshot
        do{history=try owner.wheelHistory(lease:request)}catch{throw CityVehiclePoseError.unavailableOwner}
        guard owner.snapshot==wanted,history==wanted.patch else{throw CityVehiclePoseError.staleSnapshot}
        guard owner.tileIDs.contains(try CityTileGrid.owner(wanted.pose.body.x,wanted.pose.body.z)) else{throw CityVehiclePoseError.unavailableOwner}
        return owner
    }
    private static func check(_ s:CitySessionSnapshot)throws {
        let p=s.pose,b=p.body,q=s.tyres.suspension,a=s.controls.assists
        guard s.ticks>=0,p.time.isFinite,p.time>=0,p.s.isFinite,p.s>=0,
              (s.ticks==0 ? p.time==0 && s.patch.time==nil:p.time>0 && s.patch.time==p.time),
              [b.x,b.z,b.altitude,p.airPitch,p.bank,p.grade,p.slip,b.azimuth,b.v,b.strut,q.pitch,q.roll,p.frontWheel,p.rearWheel,a.wheelAngle,a.brake].allSatisfy(\.isFinite),
              abs(b.x)<=CityTileGrid.maxCoordinate,abs(b.z)<=CityTileGrid.maxCoordinate,(-100...500).contains(b.altitude),
              (-Double.pi...Double.pi).contains(b.azimuth),(-Double.pi...Double.pi).contains(p.slip),
              abs(p.airPitch)<=Double.pi/2,abs(p.bank)<=Double.pi/2,abs(p.grade)<=Double.pi/2,abs(q.pitch)<=Double.pi/2,abs(q.roll)<=Double.pi/2,
              (0...200).contains(b.v),(-0.131...0.081).contains(b.strut),abs(p.frontWheel)<=500,abs(p.rearWheel)<=500,
              (0...1).contains(a.brake),q.deflection==b.strut,p.airPitch==q.airPitch,
              p.frontWheel==s.tyres.tyres.front.wheel,p.rearWheel==s.tyres.tyres.rear.wheel else{throw CityVehiclePoseError.invalidSample}
        guard !b.airborne,b.loose==0,p.tumbleRoll==0,p.tumblePitch==0,p.bankRate==0,p.endRate==0,
              q.tumbleRoll==0,q.tumblePitch==0,q.bankRate==0,q.endRate==0 else{throw CityVehiclePoseError.unsupportedPose}
    }
    private static func smooth(_ a:Double,_ b:Double,_ x:Double)->Double {let t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
    private static func angle(_ a:Double)->Double {atan2(sin(a),cos(a))}

    /// Source render-sample boundary. Source `main.js` clamps live display
    /// dt to 0.1 and paused redraws supply zero. A skipped physics tick or
    /// GPU frame is not separately integrated; the source rack uses actual
    /// elapsed committed simulation time and the LAST observed axle speed.
    /// `resetView` represents a deliberate reselected stock Chase, not a
    /// physics/position restore. All failures leave prior visual state intact.
    @discardableResult func sample(_ snapshot:CitySessionSnapshot,lease request:CityTileLease,displaySeconds dt:Double,resetView:Bool=false)throws->CityVehiclePoseFrame {
        guard !encoding else{throw CityVehiclePoseError.nestedEncoding}
        guard generation<UInt64.max else{throw CityVehiclePoseError.generationExhausted}
        try Self.check(snapshot)
        let owner=try live(request,snapshot)
        guard dt.isFinite,(0...0.1).contains(dt),!owner.paused || dt==0 else{throw CityVehiclePoseError.invalidSample}
        let p=snapshot.pose,b=p.body,q=snapshot.tyres.suspension,a=snapshot.controls.assists
        let prior=current
        guard prior.map({$0.snapshot.ticks<=snapshot.ticks && $0.snapshot.pose.time<=p.time && $0.snapshot.pose.s<=p.s}) ?? true else{throw CityVehiclePoseError.staleSnapshot}
        let reset=prior==nil || resetView,tau=2*Double.pi,radius=CityVehiclePoseAsset.radius
        let rack=try ZxcNativeWheelRack(angle:a.wheelAngle)
        // Actual SteeringPose.update(p,dt,reset,true,time,setup.radius).
        let frontSpin:Double,rearSpin:Double
        if let old=prior,!reset {
            let elapsed=(p.time-old.snapshot.pose.time)/radius
            frontSpin=elapsed>0 ? (old.frontSpin+p.frontWheel*elapsed).truncatingRemainder(dividingBy:tau):old.frontSpin
            rearSpin=elapsed>0 ? (old.rearSpin+p.rearWheel*elapsed).truncatingRemainder(dividingBy:tau):old.rearSpin
        }else{frontSpin=(p.s/radius).truncatingRemainder(dividingBy:tau);rearSpin=frontSpin}
        // Original city/view.js stock reduced Chase, no glance/rear/flight/
        // ridge/cinematic: the *scene* azimuth and vertical reference only.
        let trail=sin(p.slip)*Self.smooth(0.9,6.1,b.v)*(1-0.52*Self.smooth(1.38,2.7,abs(p.slip)))
        let direction=b.azimuth-(p.reverse ? 0:trail*0.44)
        let bearing:Double,base:Double
        if let old=prior,!reset {
            let error=Self.angle(direction-old.sceneBearing),rate=11.5+5*Self.smooth(0.06,0.38,abs(error))
            bearing=Self.angle(old.sceneBearing+error * -expm1(-dt*rate))
            let f=1-exp(-19*dt) // THREE.MathUtils.damp = (1-f)*old + f*target
            base=(1-f)*old.verticalBase+f*b.altitude
        }else{bearing=direction;base=b.altitude}
        // chassisPose root YXZ and body/optics spring Group XYZ in cars.js.
        let chassis=CityVehicleModel.translation(SIMD3(b.x,b.altitude,b.z)).then(.y(-b.azimuth)).then(.x(p.airPitch)).then(.z(p.bank))
        let spring=CityVehicleModel.x(q.pitch).then(.z(q.roll))
        let local=CityVehicleModel.translation(SIMD3(0,0.347+b.strut,0)).then(spring).then(.translation(SIMD3(0,-0.347,0)))
        let sprung=chassis.then(local)
        // Source rim order YXZ, neutral mirror/scale already baked in the
        // immutable native wheel mesh. Both scale matrices cancel here.
        // Reuse the existing native Ackermann rack exactly; no new steering.
        func wheel(_ center:SIMD3<Double>,_ spin:Double,_ steer:ZxcNativeWheelTransform?)->CityVehicleModel {
            let turn=steer.map(CityVehicleModel.rack) ?? .identity
            return chassis.then(turn).then(.pivot(.x(-spin),at:center))
        }
        let fl=wheel(SIMD3(-0.849,0.339,-1.38),frontSpin,rack.left),fr=wheel(SIMD3(0.849,0.339,-1.38),frontSpin,rack.right)
        let rl=wheel(SIMD3(-0.87,0.339,1.38),rearSpin,nil),rr=wheel(SIMD3(0.87,0.339,1.38),rearSpin,nil)
        let next=CityVehiclePoseFrame(snapshot:snapshot,chassis:chassis,sprung:sprung,frontLeft:fl,frontRight:fr,rearLeft:rl,rearRight:rr,
                                      rack:rack,frontSpin:frontSpin,rearSpin:rearSpin,braking:a.brake,direction:direction,sceneBearing:bearing,verticalBase:base,
                                      lease:lease,binding:id,generation:generation+1,wasPaused:owner.paused)
        generation+=1;current=next;return next
    }
    /// Immutable readback only: no wheel/camera time advancement on encode,
    /// cancelled draw or duplicate presentation. No token survives a new
    /// sample, committed tick, owner loss, phase mismatch or explicit close.
    func withAccepted<T>(_ frame:CityVehiclePoseFrame,_ read:(CityVehiclePoseFrame)throws->T)throws->T? {
        guard !encoding else{throw CityVehiclePoseError.nestedEncoding}
        guard !retired,frame.binding==id,frame.lease==lease,let current,current.generation==generation,current.generation==frame.generation else{return nil}
        guard let owner=try? live(lease,frame.snapshot),owner.paused==frame.wasPaused else{return nil}
        encoding=true;defer{encoding=false};return try read(current)
    }
    /// The advanced wrapper formerly performed a complete lower read with
    /// a constant reader just to convert an already-encoding refusal to nil,
    /// then repeated the same lower validation for its real reader. Preserve
    /// that nil decision without a second lease/snapshot check, and let every
    /// error from the actual reader propagate unchanged. MainActor only; no
    /// suspension, mutable callback or state change between these two guards.
    func withAcceptedIfIdle<T>(_ frame:CityVehiclePoseFrame,_ read:(CityVehiclePoseFrame)throws->T)throws->T? {
        guard !encoding else{return nil}
        return try withAccepted(frame,read)
    }
    /// Stage epoch invalidation stays caller-owned and must use its existing
    /// lifecycle gate; same-tick pause→resume isn't observable in snapshot.
    /// Unlike `retire`, this does not remove the visual phase history.
    func invalidateFrame()throws {
        guard !encoding else{throw CityVehiclePoseError.nestedEncoding}
        guard generation<UInt64.max else{throw CityVehiclePoseError.generationExhausted}
        generation+=1
    }
    func retire()throws {
        guard !encoding else{throw CityVehiclePoseError.nestedEncoding}
        retired=true;current=nil;session=nil
    }
}
