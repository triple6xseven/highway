from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1])/'TidalSportSession.swift'; o=Path(sys.argv[2]); data=p.read_bytes();assert hashlib.sha256(data).hexdigest()=='57d9990f891b91168ee8d51e8d862d395bf520321629f37656a0c4284091c831';s=data.decode()
def repl(a,b):
 global s
 assert s.count(a)==1,a;s=s.replace(a,b)
repl('    private var hitBuffer=[TidalObstacleField.Hit]()','''    private var hitBuffer=[TidalObstacleField.Hit]()
    struct AirDecision {
        let launched,leaving,crest:Bool,priorY,selectedY,verticalY,closing:Double
        let before,proposed:TidalAirborneBoxContact.Pose,velocity,beforeVelocity:TidalAirborneBoxContact.Velocity
        let beforeRack,proposedRack:Double,sprung:PassSuspensionState
        let originalTouch:Bool,wasAirborne:Bool
    }
    private(set) var decision:AirDecision?
''')
repl('        try live(token);guard !paused else{throw Failure.paused}','        try live(token);guard !paused else{throw Failure.paused};decision=nil')
repl('''            if try selected.y<=old.y+0.34 && (suspension.pureRollTouches(state:nextTyres.suspension,height:y-selected.y,closing:closing)) {''','''            let originalTouch=try selected.y<=old.y+0.34 && (suspension.pureRollTouches(state:nextTyres.suspension,height:y-selected.y,closing:closing))
            let before=TidalAirborneBoxContact.Pose(origin:.init(old.x,old.y,old.z),azimuth:old.azimuth,pitch:old.pitch,bank:old.bank,rigidRoll:old.tyres.suspension.tumbleRoll,rigidPitch:old.tyres.suspension.tumblePitch)
            let proposed=TidalAirborneBoxContact.Pose(origin:.init(x,y,z),azimuth:moved.azimuth,pitch:pitch,bank:bank,rigidRoll:nextTyres.suspension.tumbleRoll,rigidPitch:nextTyres.suspension.tumblePitch)
            let v=TidalAirborneBoxContact.Velocity(mx:mx,my:flight.velocity,mz:mz,yawRate:rate,flightRate:nextTyres.suspension.flightRate,bankRate:nextTyres.suspension.bankRate)
            let beforeV=TidalAirborneBoxContact.Velocity(mx:old.mx,my:old.flight.velocity,mz:old.mz,yawRate:old.yawRate,flightRate:old.tyres.suspension.flightRate,bankRate:old.tyres.suspension.bankRate)
            decision = .init(launched:!old.flight.airborne,leaving:leaving,crest:crest,priorY:old.y,selectedY:selected.y,verticalY:y,closing:closing,before:before,proposed:proposed,velocity:v,beforeVelocity:beforeV,beforeRack:old.controls.assists.wheelAngle,proposedRack:control.state.assists.wheelAngle,sprung:nextTyres.suspension,originalTouch:originalTouch,wasAirborne:old.flight.airborne)
            if originalTouch {''')
s=s.replace('TidalSportSession','EarlyWitnessTidalSportSession');o.write_text(s)
