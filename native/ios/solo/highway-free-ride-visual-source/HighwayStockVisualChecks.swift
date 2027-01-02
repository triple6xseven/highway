import Foundation
@main enum HighwayStockVisualChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ context:String)throws{if try !yes(){throw Failure(description:context)}}
    struct Root:Decodable{let position,rotation,quaternion:[Double]}
    struct Wheel:Decodable{let position,matrix:[Double]}
    struct Rack:Decodable{let angle,frontSpin,rearSpin:Double}
    struct Frame:Decodable{let name:String,seed,tick:Int;let reduced,near,supported:Bool;let shock,grade,rawRoll,airY:Double;let first:Root;let position,rotation,quaternion,chassis,sprung,shell,preSupportShell,lampOrigin,lampSpread:[Double];let wheels:[Wheel];let rack:Rack}
    struct Oracle:Decodable{let schema:Int;let sourceRevision:String;let frames:[Frame]}
    struct CameraFrame:Decodable{let tick,w,h:Int;let dt:Double}
    struct CameraScenario:Decodable{let name:String;let reduced:Bool,cadence:Int;let frames:[CameraFrame]}
    struct CameraOracle:Decodable{let scenarios:[CameraScenario]}
    struct Record:Decodable{let command:PassAssistCommand}
    struct Tape:Decodable{let seed:Int;let steps:[Record]}
    struct Compare {
        var numeric=0,maxAbsolute=0.0,maxPath=""
        mutating func scalar(_ a:Double,_ b:Double,_ path:String)throws{let d=abs(a-b),limit=max(2e-6,abs(b)*2e-8);guard a.isFinite,b.isFinite,d<=limit else{throw Failure(description:"\(path) native \(a) vs source \(b), delta \(d), limit \(limit)")};numeric+=1;if d>maxAbsolute{maxAbsolute=d;maxPath=path}}
        mutating func vector(_ a:[Double],_ b:[Double],_ path:String)throws{try require(a.count==b.count,path+" shape");for (i,p) in zip(a,b).enumerated(){try scalar(p.0,p.1,path+"[\(i)]")}}
        mutating func root(_ a:NativeHighwayStockVisual.Root,_ b:Root,_ path:String)throws{for (k,x,y) in [("position",a.position,b.position),("rotation",a.rotation,b.rotation),("quaternion",a.quaternion,b.quaternion)]{try vector(x,y,path+" "+k)}}
        mutating func pose(_ a:NativeHighwayStockVisual.Pose,_ b:Frame,_ shock:Double,_ path:String)throws{try scalar(shock,b.shock,path+" shock");try root(a.first,b.first,path+" first");try root(a.root,.init(position:b.position,rotation:b.rotation,quaternion:b.quaternion),path+" final");try require(a.near==b.near && a.supported==b.supported,path+" support branch native \(a.near)/\(a.supported) expected \(b.near)/\(b.supported)");try scalar(a.grade,b.grade,path+" grade");try scalar(a.angle,b.rack.angle,path+" rack");try scalar(a.frontSpin,b.rack.frontSpin,path+" front spin");try scalar(a.rearSpin,b.rack.rearSpin,path+" rear spin");for (name,x,y) in [("chassis",a.chassis,b.chassis),("sprung",a.sprung,b.sprung),("shell",a.shell,b.shell),("preSupportShell",a.preSupportShell,b.preSupportShell),("lampOrigin",a.lampOrigin,b.lampOrigin),("lampSpread",a.lampSpread,b.lampSpread)]{try vector(x,y,path+" "+name)};for id in 0..<4{try vector(a.wheels[id],b.wheels[id].matrix,path+" wheel\(id)")}}
    }
    static func reject(_ action:()throws->Void)throws{do{try action()}catch{return};throw Failure(description:"stale/wrong stock data accepted")}
    static func main()throws {
        let d=JSONDecoder(),root=URL(fileURLWithPath:CommandLine.arguments[1]),source=URL(fileURLWithPath:CommandLine.arguments[2]),cameraURL=URL(fileURLWithPath:CommandLine.arguments[3]),oracle=try d.decode(Oracle.self,from:Data(contentsOf:root.appendingPathComponent("STOCK-POSES.json"))),cam=try d.decode(CameraOracle.self,from:Data(contentsOf:cameraURL))
        try require(oracle.schema==1 && oracle.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && oracle.frames.count==44,"pinned original stock")
        let shell=try Data(contentsOf:root.appendingPathComponent("stock-shell-positions.bin")),wheel=try Data(contentsOf:root.appendingPathComponent("stock-wheel-positions.bin"))
        let support=try HighwayStockVisualSupport(shell:shell,wheel:wheel,sha256:{ $0==shell ? CommandLine.arguments[4]:$0==wheel ? CommandLine.arguments[5]:"" });try reject{_=try HighwayStockVisualSupport(shell:Data(shell.dropLast()),wheel:wheel,sha256:{_ in ""})}
        var total=Compare(),frames=0,near=0,rigid=0,normal=0
        for (name,reduced) in [("rigid-fresh-steady",true),("rigid-fresh-steer",true),("rigid-fresh-steer",false)] {
            let tape=try d.decode(Tape.self,from:Data(contentsOf:source.appendingPathComponent(name+".json"))),seed=UInt32(tape.seed),generation=UUID(),f=oracle.frames.filter{$0.name==name && $0.reduced==reduced},expected=Dictionary(uniqueKeysWithValues:f.map{($0.tick,$0)}),last=f.last!.tick
            let cameraFrames=reduced ? [:]:Dictionary(uniqueKeysWithValues:cam.scenarios.first{$0.name==name && !$0.reduced && $0.cadence==1}!.frames.map{($0.tick,$0)})
            var ride=try HighwayFreeRideSourceRide(seed:seed),stock=NativeHighwayStockVisual(generation:generation,seed:seed,reduced:reduced,support:support),camera=NativeOriginalHighwayChase(generation:generation,reduced:reduced)
            try reject{_=try stock.advance(ride.snapshot,generation:UUID(),displayDelta:0,shock:0)}
            for i in 0...last {if i>0{_=try ride.step(tape.steps[i-1].command)};let p=ride.snapshot,dt=i==0 ? 0:1.0/120,shock:Double
                if reduced{shock=0}else{let c=cameraFrames[i]!,proposal=try camera.prepare(p,generation:generation,displayDelta:c.dt,width:c.w,height:c.h);shock=proposal.pose.shock;try camera.commit(proposal)}
                let a=try stock.advance(p,generation:generation,displayDelta:dt,shock:shock)
                if let b=expected[i]{try total.pose(a,b,shock,"\(name) reduced=\(reduced) tick=\(i)");frames+=1;if b.supported{near+=1};if b.rawRoll != 0{rigid+=1};if !reduced{normal+=1}}
                try require(p==ride.snapshot,"stock pose mutated physical owner")
            }
            stock.retire();try reject{_=try stock.advance(ride.snapshot,generation:generation,displayDelta:0,shock:0)};print("FREE_RIDE_ORIGINAL_STOCK_CASE_PASS",name,reduced,f.count,last)
        }
        try require(frames==44 && near>0 && rigid>0 && normal==11,"actual stock scope")
        print("FREE_RIDE_ACTUAL_NATIVE_STOCK_POSE_PASS",frames,"near support",near,"rigid",rigid,"normal",normal,"numeric",total.numeric,"max",total.maxAbsolute,"path",total.maxPath,"actualStage=false Metal=false productActivation=false")
    }
}
