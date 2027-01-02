import Foundation
@main enum HighwayChaseChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ context:String)throws{if try !yes(){throw Failure(description:context)}}
    struct Mount:Decodable{let yaw,lane,shoulder,distance,height,lens,horizon:Double;let armed:Bool}
    struct Source:Decodable{let position,quaternion,euler,projection,viewInverse:[Double];let fov,horizon,sourceHorizon,sun,scale,grade,flow,cameraAir,shock,kick,cue:Double;let mount:Mount}
    struct Frame:Decodable{let tick,w,h:Int;let dt:Double;let reduced:Bool;let source:Source}
    struct Scenario:Decodable{let name:String;let reduced:Bool;let cadence:Int;let frames:[Frame]}
    struct Oracle:Decodable{let schema:Int;let sourceRevision,sourceWorldSHA256,scope:String;let scenarios:[Scenario]}
    struct Record:Decodable{let command:PassAssistCommand}
    struct Tape:Decodable{let seed:Int;let steps:[Record]}
    struct Comparison {
        var comparisons=0,maxAbsolute=0.0,maxPath="",perField:[String:Double]=[:]
        mutating func scalar(_ a:Double,_ b:Double,_ path:String,_ field:String)throws {let d=abs(a-b),limit=max(1e-7,abs(b)*2e-10);guard a.isFinite,b.isFinite,d<=limit else{throw Failure(description:"\(path) \(field) native \(a) vs source \(b), delta \(d), limit \(limit)")};comparisons+=1;perField[field]=max(perField[field] ?? 0,d);if d>maxAbsolute{maxAbsolute=d;maxPath=path+" "+field}}
        mutating func array(_ a:[Double],_ b:[Double],_ path:String,_ name:String)throws{try require(a.count==b.count,path+" shape "+name);for (i,p) in zip(a,b).enumerated(){try scalar(p.0,p.1,path,"\(name)[\(i)]")}}
        mutating func pose(_ a:NativeOriginalHighwayChase.Pose,_ b:Source,_ path:String)throws {
            for (name,x,y) in [("position",a.position,b.position),("quaternion",a.quaternion,b.quaternion),("euler",a.euler,b.euler),("projection",a.projection,b.projection),("viewInverse",a.viewInverse,b.viewInverse)]{try array(x,y,path,name)}
            for (name,x,y) in [("fov",a.fov,b.fov),("horizon",a.horizon,b.horizon),("sourceHorizon",a.sourceHorizon,b.sourceHorizon),("sun",a.sun,b.sun),("scale",a.scale,b.scale),("grade",a.grade,b.grade),("flow",a.flow,b.flow),("cameraAir",a.cameraAir,b.cameraAir),("shock",a.shock,b.shock),("kick",a.kick,b.kick),("cue",a.cue,b.cue),("mountYaw",a.mount.yaw,b.mount.yaw),("mountLane",a.mount.lane,b.mount.lane),("mountShoulder",a.mount.shoulder,b.mount.shoulder),("mountDistance",a.mount.distance,b.mount.distance),("mountHeight",a.mount.height,b.mount.height),("mountLens",a.mount.lens,b.mount.lens),("mountHorizon",a.mount.horizon,b.mount.horizon)] {try scalar(x,y,path,name)}
            try require(a.mount.armed==b.mount.armed,path+" mount identity")
        }
    }
    static func reject(_ action:()throws->Void)throws{do{try action()}catch{return};throw Failure(description:"wrong/stale camera authority accepted")}
    static func main()throws {
        let d=JSONDecoder(),oracle=try d.decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))),root=URL(fileURLWithPath:CommandLine.arguments[2]);try require(oracle.schema==1 && oracle.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && oracle.sourceWorldSHA256=="675b54952e6b14206796fc38978cf653bc1dfe2461d9ec4604958b7d0786a906","pinned source world camera")
        var total=Comparison(),frames=0,flight=0,rigid=0,resizes=0
        for sc in oracle.scenarios {
            let t=try d.decode(Tape.self,from:Data(contentsOf:root.appendingPathComponent(sc.name+".json"))),generation=UUID();var ride=try HighwayFreeRideSourceRide(seed:UInt32(t.seed)),camera=NativeOriginalHighwayChase(generation:generation,reduced:sc.reduced),prior=0,lastWidth:Int?,localFrames=0
            try reject{_=try camera.prepare(ride.snapshot,generation:UUID(),displayDelta:0,width:960,height:540)}
            for frame in sc.frames {
                try require(frame.tick>=prior && frame.tick<=t.steps.count && frame.reduced==sc.reduced && frame.dt==Double(frame.tick-prior)/120,"exact source presentation cadence")
                for i in prior..<frame.tick{_=try ride.step(t.steps[i].command)};prior=frame.tick
                let snap=ride.snapshot,path="\(sc.name) reduced=\(sc.reduced) tick=\(frame.tick)";let proposal=try camera.prepare(snap,generation:generation,displayDelta:frame.dt,width:frame.w,height:frame.h);let duplicate=try camera.prepare(snap,generation:generation,displayDelta:frame.dt,width:frame.w,height:frame.h)
                try require(proposal.pose==duplicate.pose,path+" prepare cannot advance camera twice")
                try total.pose(proposal.pose,frame.source,path);try camera.commit(proposal);try reject{try camera.commit(duplicate)};try require(snap==ride.snapshot,path+" read-only camera changed solver")
                if snap.crest.airborne{flight+=1};if snap.ground.suspension.tumbleRoll != 0 || snap.ground.suspension.bankRate != 0{rigid+=1};if lastWidth != nil && lastWidth != frame.w{resizes+=1};lastWidth=frame.w;frames+=1;localFrames+=1
            }
            camera.retire();try reject{_=try camera.prepare(ride.snapshot,generation:generation,displayDelta:0,width:960,height:540)}
            print("FREE_RIDE_ORIGINAL_SOURCE_CHASE_RUN_PASS",sc.name,"reduced",sc.reduced,"frames",localFrames,"committed",prior)
        }
        try require(frames==5187 && flight>0 && rigid>0 && resizes==3,"source camera coverage")
        print("FREE_RIDE_ACTUAL_NATIVE_SOURCE_CHASE_PASS",frames,"air",flight,"rigid",rigid,"resizes",resizes,"numeric",total.comparisons,"max",total.maxAbsolute,"path",total.maxPath,"actualStage=false Metal=false productActivation=false")
    }
}
