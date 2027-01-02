import Foundation
@main struct AcademySourceCameraChecks {
    struct Command:Decodable{let steer,throttle,brake,handbrake:Double;let nitro:Bool}
    struct Expected:Decodable {
        let eye,right,up,back,projection:[Double]
        let fov,screenHorizon,shaderHorizon,sun,scale,frameYaw,sourceDt:Double
        let changed:Bool
        let railBase,cue,nitro,flow,kick,shock,sourceNoisePhase:Double
    }
    struct SourceState:Decodable {
        let s,x,v,heading,slip,yaw,roll,pitch,deflection,ax,ay:Double
        let gear,hits:Int
        let impactSpeed,nitro:Double
        let drifting:Bool,multiplier:Int,time:Double,terminal:Bool
    }
    struct Row:Decodable {
        let serial:Int,name:String,generation,index,draw,tick:Int,reset:Bool,commands:[Command]
        let runDt,renderDt:Double,frozen:Bool,view:NativeAcademySourceCamera.View,w,h:Int,reduced,shake:Bool,look:NativeAcademySourceCamera.Look?,rear,terminal:Bool
        let expected:Expected,sourceState:SourceState
    }
    struct Document:Decodable {let schema,originalRevision,sourceTree,three:String;let actualSourceTwins,physicalDisplay,productActivation:Bool;let rows:[Row]}
    struct Failure:Error,CustomStringConvertible {let description:String}
    static func main()throws {
        let d=try JSONDecoder().decode(Document.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        guard d.schema=="academy-original-camera-v1",d.originalRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274",d.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf",d.three=="187",d.actualSourceTwins,!d.productActivation,!d.physicalDisplay else{throw Failure(description:"original camera fixture identity")}
        var name="",generationNumber = -1,generation=UUID(),owner=NativeAcademySourceCamera(),flow=NativeAcademySourceFlow(),game=try NativeAcademySession(index:0)
        var checks=0,frames=0,terminalFrames=0,actualPhysicsTicks=0,retries=0,viewModes=Set<String>(),lookFrames=0,rearFrames=0,peakCue=0.0,peakRailX=0.0,maxError=0.0
        func check(_ actual:Double,_ expected:Double,_ label:String,_ r:Row,tolerance:Double=1e-8)throws{
            checks+=1;maxError=max(maxError,abs(actual-expected))
            guard actual.isFinite,expected.isFinite,abs(actual-expected)<=tolerance*max(1,abs(expected))else{throw Failure(description:"\(r.name) frame \(r.draw) tick \(r.tick) \(label): actual \(actual), source \(expected), delta \(abs(actual-expected))")}
        }
        func vec(_ act:SIMD3<Double>,_ exp:[Double],_ label:String,_ r:Row)throws {guard exp.count==3 else{throw Failure(description:"vector arity")};for i in 0..<3{try check(act[i],exp[i],label+"[\(i)]",r)}}
        for r in d.rows {
            if name != r.name {name=r.name;generationNumber=r.generation;generation=UUID();owner = .init();flow.reset();game=try .init(index:r.index);guard r.reset else{throw Failure(description:"new source case not reset")}}
            else if generationNumber != r.generation {generationNumber=r.generation;generation=UUID();flow.reset();game=try .init(index:r.index);retries+=1;guard r.reset else{throw Failure(description:"source Retry not reset")}}
            for c in r.commands {
                if game.completed || game.failed{break}
                guard try game.step(.init(steer:c.steer,throttle:c.throttle,brake:c.brake,handbrake:c.handbrake,nitro:c.nitro)) != nil else{throw Failure(description:"actual native source physics did not commit")};actualPhysicsTicks+=1
            }
            let terminal=game.completed || game.failed,j=game.player.judge,h=game.player.history,s=try NativeAcademyCameraSample(game.player.snapshot),e=r.sourceState
            guard h.ticks==r.tick,terminal==r.terminal,terminal==e.terminal,s.gear==e.gear,s.hits==e.hits,j.drifting==e.drifting,j.multiplier==e.multiplier else{throw Failure(description:"\(r.name) actual old physical identity tick \(r.tick) native \(h.ticks), terminal \(terminal)/\(r.terminal), gear \(s.gear)/\(e.gear), hits \(s.hits)/\(e.hits), drift \(j.drifting)/\(e.drifting)")}
            let fields=[("station",s.station,e.s),("lateral",s.lateral,e.x),("speed",s.speed,e.v),("heading",s.heading,e.heading),("slip",s.slip,e.slip),("yaw",s.yaw,e.yaw),("roll",s.roll,e.roll),("pitch",s.pitch,e.pitch),("deflection",s.deflection,e.deflection),("ax",s.ax,e.ax),("ay",s.ay,e.ay),("impactSpeed",s.impactSpeed,e.impactSpeed),("nitro",s.nitro,e.nitro),("time",h.time,e.time)]
            for (k,a,b) in fields{try check(a,b,"physical."+k,r,tolerance:2e-7)}
            if !r.frozen{flow.advance(dt:r.runDt,started:game.lesson.started,terminal:terminal,drifting:j.drifting,multiplier:j.multiplier)}
            let actual=try owner.advance(s,generation:generation,tick:h.ticks,time:h.time,dt:r.renderDt,flow:flow.value,view:r.view,width:r.w,height:r.h,reduced:r.reduced,shake:r.shake,look:r.look,rear:r.rear),x=r.expected
            guard actual.changed==x.changed else{throw Failure(description:"exact source reset boundary wrong")}
            try vec(actual.eye,x.eye,"eye",r);try vec(actual.right,x.right,"right",r);try vec(actual.up,x.up,"up",r);try vec(actual.back,x.back,"back",r)
            guard actual.glProjection.count==x.projection.count else{throw Failure(description:"source projection arity")}
            for i in actual.glProjection.indices{try check(actual.glProjection[i],x.projection[i],"projection[\(i)]",r)}
            let camera=[("fov",actual.fov,x.fov),("screenHorizon",actual.screenHorizon,x.screenHorizon),("shaderHorizon",actual.shaderHorizon,x.shaderHorizon),("sun",actual.sun,x.sun),("scale",actual.scale,x.scale),("frameYaw",actual.frameYaw,x.frameYaw),("sourceDt",actual.sourceDt,x.sourceDt),("railBase",actual.railBase,x.railBase),("cue",actual.cue,x.cue),("nitro",actual.nitro,x.nitro),("flow",actual.flow,x.flow),("kick",actual.kick,x.kick),("shock",actual.shock,x.shock),("noisePhase",actual.sourceNoisePhase,x.sourceNoisePhase)]
            for (k,a,b) in camera{try check(a,b,k,r)}
            frames+=1;terminalFrames+=terminal ? 1:0;viewModes.insert(r.view.rawValue);lookFrames+=r.look==nil ? 0:1;rearFrames+=r.rear ? 1:0;peakCue=max(peakCue,actual.cue);peakRailX=max(peakRailX,abs(actual.eye.x))
        }
        guard retries==1,viewModes==["chase","close","bonnet","cockpit"],lookFrames>0,rearFrames>0,terminalFrames>0,peakCue>0.9 else{throw Failure(description:"source coverage missing")}
        print("ACTUAL_ACADEMY_PHYSICS_AND_ORIGINAL_CAMERA_PASS frames=\(frames) physicsTicks=\(actualPhysicsTicks) comparisons=\(checks) terminalFrames=\(terminalFrames) retries=\(retries) modes=\(viewModes.sorted()) look=\(lookFrames) rear=\(rearFrames) peakCue=\(peakCue) peakRailX=\(peakRailX) maxError=\(maxError) notApple notProduct")
    }
}
