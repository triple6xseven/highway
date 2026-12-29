import Foundation

/// A one-way projection from the existing solver. No mutable physics state,
/// input, camera, playback clock, or synthetic collision may enter the mixer.
enum NativeDriveAudioMode: Equatable {case city, downhill}
struct NativeDriveAudioSample {
    let mode:NativeDriveAudioMode
    let tick:Int
    let input:VehicleSoundInput
    let countedHits:Int
    let impact:Double
}
struct NativeDriveAudioAdmission {
    struct Lease:Equatable {fileprivate let id:UUID;let mode:NativeDriveAudioMode}
    struct Accepted {let sample:NativeDriveAudioSample;let collision:Double?}
    private var lease:Lease?,lastTick:Int?,lastHits:Int?
    mutating func begin(_ mode:NativeDriveAudioMode)->Lease {
        let next=Lease(id:UUID(),mode:mode)
        lease=next;lastTick=nil;lastHits=nil
        return next
    }
    func owns(_ token:Lease)->Bool {lease==token}
    mutating func stop(_ token:Lease)->Bool {
        guard owns(token) else{return false}
        lease=nil;lastTick=nil;lastHits=nil;return true
    }
    mutating func accept(_ s:NativeDriveAudioSample,lease token:Lease)->Accepted? {
        guard owns(token),s.mode==token.mode,s.tick>0,s.input.variant==31,s.input.valid,
              s.countedHits>=0,s.impact.isFinite,(0...1).contains(s.impact),
              lastTick.map({s.tick>$0}) ?? true,lastHits.map({s.countedHits >= $0}) ?? true else{return nil}
        let collision:Double? = lastHits.map({s.countedHits>$0}) == true ? s.impact:nil
        lastTick=s.tick;lastHits=s.countedHits
        return .init(sample:s,collision:collision)
    }
}
enum NativeDriveAudioProjection {
    /// This build is admitted only for stock ZXC Sport clear; the next
    /// vehicle/forecast must bring an actual qualified owner, not a guessed ID.
    static func city(_ s:CitySessionSnapshot)->NativeDriveAudioSample {
        let p=s.pose,b=p.body,a=s.controls.assists,d=s.controls.drivetrain,q=s.tyres.suspension
        var i=VehicleSoundInput(variant:31)
        i.rpm=d.rpm;i.v=b.v;i.boost=a.boost;i.nitro=a.nitro;i.brake=a.brake;i.gear=d.gear;i.shift=d.shift
        i.airborne=b.airborne;i.steer=a.steer;i.handbrake=a.handbrake;i.slip=p.slip
        i.tumbleRoll=p.tumbleRoll;i.tumblePitch=p.tumblePitch;i.x=b.x;i.z=b.z;i.loose=b.loose
        var dyn=VehicleSoundInput.Dynamics()
        dyn.turbo=d.turbo;dyn.torque=d.torque;dyn.frontLoad=q.frontLoad;dyn.rearLoad=q.rearLoad
        dyn.frontLongSlip=s.forces?.front.longSlip;dyn.rearLongSlip=s.forces?.rear.longSlip;dyn.longitudinal=p.longitudinal
        dyn.touchSpeed=q.touchSpeed;i.dynamics=dyn
        if b.roadPulse>=0{i.roadPulse=UInt64(b.roadPulse)}
        i.roadSound=b.roadSound;i.roadKick=b.roadKick
        return .init(mode:.city,tick:s.ticks,input:i,countedHits:s.wallHistory.hits,impact:audioUnit(s.wallHistory.impact))
    }
    static func downhill(_ s:GroundedRideSnapshot,pose:GroundedRidePose)->NativeDriveAudioSample {
        let g=s.ground,p=g.motion,a=g.assists,d=g.drivetrain,q=g.suspension
        var i=VehicleSoundInput(variant:g.vehicleID)
        i.rpm=d.rpm;i.v=pose.speed;i.boost=a.boost;i.nitro=a.nitro;i.brake=a.brake;i.gear=d.gear;i.shift=d.shift
        i.airborne=pose.airborne;i.airY=pose.airY;i.steer=a.steer;i.handbrake=a.handbrake;i.slip=p.slip
        i.tumbleRoll=q.tumbleRoll;i.tumblePitch=q.tumblePitch;i.x=pose.x;i.z=pose.z;i.ridge=true;i.flight=q.airTime
        var dyn=VehicleSoundInput.Dynamics()
        dyn.turbo=d.turbo;dyn.torque=d.torque;dyn.frontLoad=q.frontLoad;dyn.rearLoad=q.rearLoad
        dyn.frontLongSlip=g.force.front.longSlip;dyn.rearLongSlip=g.force.rear.longSlip;dyn.longitudinal=p.longitudinal
        dyn.touchSpeed=q.touchSpeed;i.dynamics=dyn
        if let n=s.crest?.landings,n>=0 {i.landings=UInt64(n)}
        return .init(mode:.downhill,tick:s.history.ticks,input:i,countedHits:s.history.hits,impact:audioUnit(s.history.impact))
    }
}
