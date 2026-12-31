import Foundation
#if canImport(simd)
import simd
#endif

/// Metal clip space: +X is the driver's right, +Y up, visible depth 0...1.
struct TidalLiveCamera: Equatable {
    let eye, target, forward, right, up: SIMD3<Float>
    let aspect, tanHalfVerticalFOV: Float
    let clip0, clip1, clip2, clip3: SIMD4<Float>
    #if canImport(simd)
    var metalMatrix: simd_float4x4 { .init(columns:(clip0,clip1,clip2,clip3)) }
    #endif
}

/// Stock ZXC original baked-wheel transforms. No dynamic vertices or physics writes.
struct TidalLivePose: Equatable {
    let chassis,sprung,frontLeft,frontRight,rearLeft,rearRight: CityVehicleModel
    let frontSpin,rearSpin,braking: Double
    var optics: CityVehicleModel { sprung }
}

struct TidalLiveFrame: Equatable {
    let tick:Int
    let revision:UInt64
    let camera:TidalLiveCamera
    let pose:TidalLivePose
}

/// Owned by one stage and sampled only inside TidalSportSession.withFrame.
/// Reset on owner replacement; no static scene singleton or history array.
struct TidalLivePresentation {
    typealias Frame = TidalLiveFrame
    private struct History {
        let tick:Int, revision:UInt64
        let time,bearing,base,pace,rush,reach,front,rear:Double
    }
    private var last:History?
    mutating func reset() { last=nil }

    private static func unit(_ v:SIMD3<Double>) -> SIMD3<Double> { v/sqrt(dot(v,v)) }
    private static func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>) -> Double { a.x*b.x+a.y*b.y+a.z*b.z }
    private static func wrap(_ x:Double)->Double { atan2(sin(x),cos(x)) }
    private static func smooth(_ lo:Double,_ hi:Double,_ x:Double)->Double {
        let t=max(0,min(1,(x-lo)/(hi-lo)));return t*t*(3-2*t)
    }
    private static func damp(_ a:Double,_ b:Double,_ k:Double,_ dt:Double)->Double {
        a+(b-a) * -expm1(-k*dt)
    }

    /// The optional read-only clearance query returns the *unobstructed fraction*
    /// of the segment anchor->desired eye (0...1), allowing immediate pull-in.
    /// No history advances on duplicate/layout-only draws or rejected input.
    mutating func sample(_ s:TidalSportSession.Snapshot,revision:UInt64,width:Int,height:Int,
                         clearFraction:((SIMD3<Double>,SIMD3<Double>)->Double)?=nil,
                         contactSupport:ZxcNativeContactSupport?=nil)->TidalLiveFrame? {
        guard width>0,height>0,width<=32768,height<=32768,s.ticks>=0,
              s.time.isFinite,s.time>=0,s.distance.isFinite,s.distance>=0,
              s.x.isFinite,s.y.isFinite,s.z.isFinite,abs(s.x)<1e7,abs(s.y)<1e6,abs(s.z)<1e7,
              s.azimuth.isFinite,s.grade.isFinite,s.bank.isFinite,s.pitch.isFinite,
              s.slip.isFinite,s.speed.isFinite,s.speed<1000,revision>=UInt64(s.ticks) else{return nil}
        let q=s.tyres.suspension, a=s.controls.assists, ft=s.tyres.tyres.front.wheel,rt=s.tyres.tyres.rear.wheel
        guard q.tumbleRoll.isFinite,q.tumblePitch.isFinite,q.pitch.isFinite,q.roll.isFinite,q.deflection.isFinite,
              ft.isFinite,rt.isFinite,abs(ft)<1000,abs(rt)<1000,a.brake.isFinite,
              let rack=try? ZxcNativeWheelRack(angle:a.wheelAngle) else{return nil}

        let elapsed:Double, resetView:Bool
        if let h=last {
            guard revision>=h.revision,s.ticks>=h.tick,s.time>=h.time else{return nil}
            let tickDelta=UInt64(s.ticks-h.tick), revDelta=revision-h.revision
            guard revDelta>=tickDelta,(tickDelta==0 ? s.time==h.time : s.time>h.time) else{return nil}
            elapsed=s.time-h.time
            // Exactly one revision per committed tick; extras are explicit recoveries,
            // including recoveries followed by more ticks before the next display draw.
            resetView=revDelta != tickDelta || elapsed>0.25
        }else{elapsed=0;resetView=true}
        let prev=resetView ? nil:last
        let tau=Double.pi*2,radius=CityVehiclePoseAsset.radius
        let seed=(s.distance/radius).truncatingRemainder(dividingBy:tau)
        let front=((prev?.front ?? seed)+(prev == nil ? 0:ft*elapsed/radius)).truncatingRemainder(dividingBy:tau)
        let rear=((prev?.rear ?? seed)+(prev == nil ? 0:rt*elapsed/radius)).truncatingRemainder(dividingBy:tau)

        // Same City root Y-X-Z, body spring around .347, source Ackermann
        // rack and front/rear roll phases. Never assign a reconstructed yaw to physics.
        let baseAxes=CityVehicleModel.y(-s.azimuth).then(.x(s.pitch)).then(.z(s.bank))
        let attitude=CityVehicleModel.y(-s.azimuth).then(.x(s.pitch+q.tumblePitch)).then(.z(s.bank+q.tumbleRoll))
        var center=SIMD3(s.x,s.y,s.z)
        if q.tumbleRoll != 0 || q.tumblePitch != 0 {
            // Fixed ZXC centre of mass, for the displayed shell (not the world owner).
            if let support=contactSupport,q.tumblePitch==0 {
                let w=s.wheel,fg=(w.frontLeft.y+w.frontRight.y)*0.5,rg=(w.rearLeft.y+w.rearRight.y)*0.5
                let cross=(w.frontRight.y+w.rearRight.y-w.frontLeft.y-w.rearLeft.y)/(2*1.75)
                let along=(fg-rg)/2.705,cs=cos(s.azimuth),sn=sin(s.azimuth)
                let gx=cross*cs+along*sn,gz=cross*sn-along*cs
                guard let projected=try? support.project(axes:.init(right:baseAxes.right,up:baseAxes.up,back:baseAxes.back),
                    rigidRoll:q.tumbleRoll,springPitch:q.pitch,springRoll:q.roll,travel:q.deflection,
                    airY:max(0,s.y-(rg+0.465*(fg-rg))),gx:gx,gz:gz,rack:support.steeredWheels ? rack:nil) else{return nil}
                center+=projected.correction
            }else{center+=(baseAxes.up-attitude.up)*ZxcNativeContactSupport.cgHeight}
        }
        let chassis=CityVehicleModel.translation(center).then(attitude)
        let sprung=chassis.then(.translation(.init(0,0.347+q.deflection,0))).then(.x(q.pitch)).then(.z(q.roll)).then(.translation(.init(0,-0.347,0)))
        func wheel(_ c:SIMD3<Double>,_ phase:Double,_ rack:ZxcNativeWheelTransform?)->CityVehicleModel {
            chassis.then(rack.map(CityVehicleModel.rack) ?? .identity).then(.pivot(.x(-phase),at:c))
        }
        let pose=TidalLivePose(chassis:chassis,sprung:sprung,
                             frontLeft:wheel(.init(-0.849,0.339,-1.38),front,rack.left),
                             frontRight:wheel(.init(0.849,0.339,-1.38),front,rack.right),
                             rearLeft:wheel(.init(-0.87,0.339,1.38),rear,nil),
                             rearRight:wheel(.init(0.87,0.339,1.38),rear,nil),
                             frontSpin:front,rearSpin:rear,braking:a.brake)

        // A horizon-stable chase, not an attitude copied from the body. Wrapped,
        // damped yaw retains drift movement without flipping the camera in reverse.
        let speed=s.speed
        let trail=(s.reverse || s.flight.airborne) ? 0 : sin(s.slip)*Self.smooth(0.9,6.1,speed)*(1-0.52*Self.smooth(1.38,2.7,abs(s.slip)))
        let wantedBearing=s.azimuth-0.44*trail
        let error=Self.wrap(wantedBearing-(prev?.bearing ?? wantedBearing))
        let bearing=Self.wrap((prev?.bearing ?? wantedBearing)+Self.damp(0,error,11.5+5*Self.smooth(0.06,0.38,abs(error)),elapsed))
        let h=s.y+0.20*q.deflection
        let base=Self.damp(prev?.base ?? h,h,s.flight.airborne ? 13:19,elapsed)
        let speedMix=min(1,max(0,(speed-5)/48)),speedRush=Self.smooth(27,65,speed)
        let pace=Self.damp(prev?.pace ?? speedMix,speedMix,5,elapsed)
        let rush=Self.damp(prev?.rush ?? speedRush,speedRush,7,elapsed)
        let aspect=Double(width)/Double(height),portrait=aspect<1
        let heading=SIMD3(sin(bearing),0,-cos(bearing))
        let length=(portrait ? 7.53:6.14)-0.32*pace
        let slope=max(-0.65,min(0.65,tan(s.grade)))
        let rise=(portrait ? 2.78:2.32)-0.28*pace-0.15*rush-slope*length
        let anchor=SIMD3(s.x,base+1.12,s.z),desired=SIMD3(s.x,base+rise,s.z)-heading*length
        let fraction=clearFraction?(anchor,desired) ?? 1
        guard fraction.isFinite,(0...1).contains(fraction) else{return nil}
        let available=length*fraction
        let reach=min(available,Self.damp(prev?.reach ?? available,available,5.6,elapsed))
        let eye=anchor+(desired-anchor)*(reach/length)
        let squeeze=1-Self.smooth(1.35,min(length,5.15),reach)
        let ahead=5+1.6*pace-3.85*squeeze
        let target=SIMD3(s.x,base+0.91+ahead*slope,s.z)+heading*ahead
        let f=Self.unit(target-eye),r=Self.unit(.init(-f.z,0,f.x))
        let u=SIMD3(r.y*f.z-r.z*f.y,r.z*f.x-r.x*f.z,r.x*f.y-r.y*f.x)
        let tanY=tan(((portrait ? 64.0:53.0)+7*pace+4*rush)*Double.pi/360)
        let near=0.15,far=800.0,sz=far/(far-near),sx=tanY*aspect
        func column(_ i:Int)->SIMD4<Float>{.init(Float(r[i]/sx),Float(u[i]/tanY),Float(f[i]*sz),Float(f[i]))}
        let w = -Self.dot(f,eye)
        let cam=TidalLiveCamera(eye:.init(eye),target:.init(target),forward:.init(f),right:.init(r),up:.init(u),
                aspect:Float(aspect),tanHalfVerticalFOV:Float(tanY),clip0:column(0),clip1:column(1),clip2:column(2),
                clip3:.init(Float(-Self.dot(r,eye)/sx),Float(-Self.dot(u,eye)/tanY),Float((w-near)*sz),Float(w)))
        last=History(tick:s.ticks,revision:revision,time:s.time,bearing:bearing,base:base,pace:pace,rush:rush,reach:reach,front:front,rear:rear)
        return .init(tick:s.ticks,revision:revision,camera:cam,pose:pose)
    }
}
