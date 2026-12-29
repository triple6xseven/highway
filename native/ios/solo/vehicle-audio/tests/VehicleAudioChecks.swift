import Foundation
private struct Oracle:Decodable{
    struct Event:Decodable {let name,kind:String;let value,t,decay:Double}
    struct Row:Decodable {let t:Double,p:VehicleSoundInput,rain,water:Double;let targets:[[Double]],events:[Event],environment:[Double]}
    struct Landing:Decodable{let p:VehicleSoundInput,t,rain:Double;let played:Bool,events:[Event];let rate,gain:Double?}
    let schema:Int, names:[String], waves:[[[[Float]]]], rows:[Row], impulse:[Float], landingRows:[Landing]
}
@main struct VehicleAudioChecks{
    static func check(_ predicate: Bool,_ message: String) {
        if !predicate { fatalError(message) }
    }
    static func main() throws {
        let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var errors:Double=0
        check(o.schema==1 && o.waves.count==33 && o.rows.count==3300,"oracle scope")
        for (i,s) in VehicleVoice.all.enumerated() {
            for j in 0...1{
                let w=s.harmonics(intake:j==1)
                for k in 0..<181{
                    check(abs(w.real[k]-o.waves[i][j][0][k])<1e-7,"real \(i)/\(j)/\(k)")
                    check(abs(w.imag[k]-o.waves[i][j][1][k])<1e-7,"imag \(i)/\(j)/\(k)")
                }
            }
        }
        let impulse=RoadAudio.impulse()
        check(impulse.count==4800 && zip(impulse,o.impulse).allSatisfy{ abs($0-$1)<1e-6 },"impulse")
        func near(_ a:Double,_ b:Double,_ key:String){
            errors=max(errors,abs(a-b)); check(abs(a-b)<max(1e-9,abs(b)*1e-11),"\(key) \(a) vs \(b)")
        }
        func shotEvents(_ shot:SoundShot,name:String,at now:Double)->[Oracle.Event]{
            let t=now+shot.delay
            var ev=[Oracle.Event(name:name+"Pitch",kind:"set",value:shot.startPitch,t:t,decay:0),
                    .init(name:name+"Pitch",kind:"exp",value:shot.endPitch,t:t+shot.sweep,decay:0),
                    .init(name:name+"Volume",kind:"target",value:shot.peak,t:t,decay:shot.attack/3),
                    .init(name:name+"Volume",kind:"target",value:0,t:t+shot.attack,decay:shot.decay)]
            if shot.repeatDelay>0{
                ev.append(.init(name:name+"Volume",kind:"target",value:shot.repeatPeak,t:t+shot.repeatDelay,decay:shot.repeatAttack/3))
                ev.append(.init(name:name+"Volume",kind:"target",value:0,t:t+shot.repeatDelay+shot.repeatAttack,decay:shot.repeatDecay))
            }
            return ev
        }
        var model=EngineSoundModel(),lastID = -1,nEvents=0
        for row in o.rows{
            if row.p.variant != lastID {model.reset();lastID=row.p.variant}
            let f=try model.update(row.p,audioTime:row.t),t=f.targets
            let slots=[t.enginePitch,t.inletPitch,t.rattlePitch,t.rattleVolume,t.flutterVolume,t.mufflerFrequency,t.throatFrequency,t.engineVolume,t.inletVolume,t.hissPitch,t.hissVolume,t.whinePitch,t.whineVolume]
            for (i,target) in slots.enumerated(){
                near(target.value,row.targets[i][0],o.names[i]);near(target.decay,row.targets[i][1],o.names[i]);near(target.tolerance,row.targets[i][2],o.names[i])
            }
            var events=[Oracle.Event]()
            if let b=f.burst{
                if let w=b.wastegate {events+=shotEvents(w,name:"wastegate",at:row.t)}
                events+=shotEvents(b.thud,name:"thud",at:row.t)
                events+=shotEvents(b.crack,name:"crack",at:row.t)
                // Source schedules the second wastegate target after the first
                // wastegate envelope and before the thud/crack.
            }
            check(events.count==row.events.count,"transient count \(row.p.variant): \(row.t) got \(events.count) want \(row.events.count)")
            for (a,b) in zip(events,row.events){check(a.name==b.name && a.kind==b.kind,"event ID");near(a.value,b.value,a.name);near(a.t,b.t,a.name);near(a.decay,b.decay,a.name)}
            nEvents += events.count
            let r=RoadAudio.targets(row.p,rain:row.rain,water:row.water)
            let env=[r.jetPitch,r.jetVolume,r.spoolPitch,r.spoolVolume,r.windPitch,r.windVolume,r.tyrePitch,r.tyreVolume,r.waterFrequency]
            for (a,b) in zip(env,row.environment){near(a.value,b,"road \(row.t)")}
        }
        for row in o.landingRows {
            let actual=RoadAudio.landing(row.p,rain:row.rain)
            check((actual != nil)==row.played,"landing gate")
            if let a=actual {
                near(a.playbackRate,row.rate!,"landing rate");near(a.gain,row.gain!,"landing gain")
                let events=shotEvents(a.tread,name:"tread",at:row.t)
                check(events.count==row.events.count,"landing events")
                for (a,b) in zip(events,row.events){check(a.name==b.name && a.kind==b.kind,"landing event ID");near(a.value,b.value,a.name);near(a.t,b.t,a.name);near(a.decay,b.decay,a.name)}
            }
        }
        check(o.landingRows.count==264,"landing cases")
        print("NATIVE_VEHICLE_AUDIO_PARITY_PASS cars=33 harmonicValues=23892 impulse=4800 landingCases=264 controlFrames=3300 engineAndRoadTargets=72600 events=\(nEvents) maxError=\(errors)")
    }
}
