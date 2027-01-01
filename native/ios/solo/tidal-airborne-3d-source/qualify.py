# Read-only source overlay: capture only actual pre-refusal physics and contact.
from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1])/'TidalSportSession.swift'; o=Path(sys.argv[2]); data=p.read_bytes();assert hashlib.sha256(data).hexdigest()=='57d9990f891b91168ee8d51e8d862d395bf520321629f37656a0c4284091c831';s=data.decode()
def repl(a,b):
 global s
 assert s.count(a)==1,a;s=s.replace(a,b)
repl('    private var hitBuffer=[TidalObstacleField.Hit]()','''    private var hitBuffer=[TidalObstacleField.Hit]()
    struct AirWitness {
        let before,proposed:TidalAirborneBoxContact.Pose,velocity:TidalAirborneBoxContact.Velocity
        let supportY:Double,obstacles:[TidalDistrictMesh.Obstacle]
    }
    private(set) var witness:AirWitness?
    private(set) var earlierTargetOverlaps=0,earlierTargetSweeps=0,targetAirTicks=0
''')
repl('            guard hitBuffer.isEmpty else{throw Failure.unsupportedFlight}','''            let previous=TidalAirborneBoxContact.Pose(origin:.init(old.x,old.y,old.z),azimuth:old.azimuth,pitch:old.pitch,bank:old.bank,rigidRoll:old.tyres.suspension.tumbleRoll,rigidPitch:old.tyres.suspension.tumblePitch)
            let current=TidalAirborneBoxContact.Pose(origin:.init(x,y,z),azimuth:moved.azimuth,pitch:pitch,bank:bank,rigidRoll:nextTyres.suspension.tumbleRoll,rigidPitch:nextTyres.suspension.tumblePitch)
            if !hitBuffer.isEmpty {
                let v=TidalAirborneBoxContact.Velocity(mx:mx,my:flight.velocity,mz:mz,yawRate:rate,flightRate:nextTyres.suspension.flightRate,bankRate:nextTyres.suspension.bankRate)
                witness = .init(before:previous,proposed:current,velocity:v,supportY:selected.y,obstacles:hitBuffer.compactMap{obstacleRecords[$0.id]})
                throw Failure.unsupportedFlight
            }
            // No mutation to the real pose, force or result. Verify the two
            // actual failing obstacle trajectories had no earlier 3D contact.
            let objects=["fabric.tidal-quay.4.r.body","fabric.glasshouse-crest.2.l.platform"]
            targetAirTicks+=1
            for id in objects{let o=obstacleRecords[id]!
                if (try? TidalAirborneBoxContact.overlap(current,obstacle:o)) != nil{earlierTargetOverlaps+=1}
                if old.flight.airborne {
                    if let s=try? TidalAirborneBoxContact.sweep(from:previous,to:current,obstacle:o){if case .contact=s{earlierTargetSweeps+=1}}
                }
            }''')
s=s.replace('TidalSportSession','WitnessTidalSportSession');o.write_text(s)
