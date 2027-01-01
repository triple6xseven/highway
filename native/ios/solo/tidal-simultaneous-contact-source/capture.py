from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1])/'TidalSportSession.swift'; o=Path(sys.argv[2]); data=p.read_bytes();assert hashlib.sha256(data).hexdigest()=='57d9990f891b91168ee8d51e8d862d395bf520321629f37656a0c4284091c831';s=data.decode()
def repl(a,b):
 global s
 assert s.count(a)==1,a;s=s.replace(a,b)
repl('    private var hitBuffer=[TidalObstacleField.Hit]()','''    private var hitBuffer=[TidalObstacleField.Hit]()
    struct Witness {
        let before,proposed:TidalAirborneBoxContact.Pose,velocity,beforeVelocity:TidalAirborneBoxContact.Velocity
        let beforeSprung,proposedSprung:PassSuspensionState
        let beforeRack,proposedRack,beforeDistance,proposedDistance:Double
        let supportY:Double,obstacles:[TidalDistrictMesh.Obstacle]
    }
    struct AirFrame {let tick:Int,pose:TidalAirborneBoxContact.Pose,velocity:TidalAirborneBoxContact.Velocity,sprung:PassSuspensionState,rack:Double}
    private(set) var witness:Witness?
    private(set) var airFrames=[AirFrame]()
''')
repl('            guard hitBuffer.isEmpty else{throw Failure.unsupportedFlight}','''            if !hitBuffer.isEmpty {
                let a=TidalAirborneBoxContact.Pose(origin:.init(old.x,old.y,old.z),azimuth:old.azimuth,pitch:old.pitch,bank:old.bank,rigidRoll:old.tyres.suspension.tumbleRoll,rigidPitch:old.tyres.suspension.tumblePitch)
                let b=TidalAirborneBoxContact.Pose(origin:.init(x,y,z),azimuth:moved.azimuth,pitch:pitch,bank:bank,rigidRoll:nextTyres.suspension.tumbleRoll,rigidPitch:nextTyres.suspension.tumblePitch)
                let v=TidalAirborneBoxContact.Velocity(mx:mx,my:flight.velocity,mz:mz,yawRate:rate,flightRate:nextTyres.suspension.flightRate,bankRate:nextTyres.suspension.bankRate)
                let priorV=TidalAirborneBoxContact.Velocity(mx:old.mx,my:old.flight.velocity,mz:old.mz,yawRate:old.yawRate,flightRate:old.tyres.suspension.flightRate,bankRate:old.tyres.suspension.bankRate)
                witness = .init(before:a,proposed:b,velocity:v,beforeVelocity:priorV,beforeSprung:old.tyres.suspension,proposedSprung:nextTyres.suspension,beforeRack:old.controls.assists.wheelAngle,proposedRack:control.state.assists.wheelAngle,beforeDistance:old.distance,proposedDistance:moved.s,supportY:selected.y,obstacles:hitBuffer.compactMap{obstacleRecords[$0.id]})
                throw Failure.unsupportedFlight
            }''')
repl('        revision+=1;snapshot=next;return next','''        if next.flight.airborne {
            let p=TidalAirborneBoxContact.Pose(origin:.init(next.x,next.y,next.z),azimuth:next.azimuth,pitch:next.pitch,bank:next.bank,rigidRoll:next.tyres.suspension.tumbleRoll,rigidPitch:next.tyres.suspension.tumblePitch)
            let v=TidalAirborneBoxContact.Velocity(mx:next.mx,my:next.flight.velocity,mz:next.mz,yawRate:next.yawRate,flightRate:next.tyres.suspension.flightRate,bankRate:next.tyres.suspension.bankRate)
            if airFrames.count<256{airFrames.append(.init(tick:next.ticks,pose:p,velocity:v,sprung:next.tyres.suspension,rack:next.controls.assists.wheelAngle))}
        }
        revision+=1;snapshot=next;return next''')
s=s.replace('TidalSportSession','MultiWitnessTidalSportSession');o.write_text(s)
