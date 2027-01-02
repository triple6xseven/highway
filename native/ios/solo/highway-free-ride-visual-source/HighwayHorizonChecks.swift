import Foundation
@main enum HighwayHorizonChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ context:String)throws{if try !yes(){throw Failure(description:context)}}
    struct Range:Decodable{let start,count:Int}
    struct Sun:Decodable{let visible:Bool;let position:[Double],radius:Double}
    struct Frame:Decodable{let id:String,tick,district:Int;let station,sea,magic,seaBaseY:Double;let cameraPosition,quaternion,sky,solarDirection:[Double];let sun:Sun,ridges:[[Double]],seaRange,narrowCounterexample:Range}
    struct Asset:Decodable{let id,path,sha256:String;let bytes,vertices,indices:Int}
    struct Oracle:Decodable{let schema:Int,sourceRevision:String;let frames:[Frame];let meshes:[Asset]}
    struct CameraFrame:Decodable{let tick,w,h:Int;let dt:Double}
    struct CameraScenario:Decodable{let name:String;let reduced:Bool,cadence:Int;let frames:[CameraFrame]}
    struct CameraOracle:Decodable{let scenarios:[CameraScenario]}
    struct Record:Decodable{let command:PassAssistCommand}
    struct Tape:Decodable{let seed:Int;let steps:[Record]}
    struct Compare{var count=0,maxAbsolute=0.0,maxPath="";mutating func scalar(_ a:Double,_ b:Double,_ p:String)throws{let d=abs(a-b);guard a.isFinite,b.isFinite,d<=max(1e-7,abs(b)*2e-10) else{throw Failure(description:"\(p) native \(a) vs source \(b), delta \(d)")};count+=1;if d>maxAbsolute{maxAbsolute=d;maxPath=p}};mutating func vector(_ a:[Double],_ b:[Double],_ path:String)throws{try require(a.count==b.count,path+" shape");for (i,p) in zip(a,b).enumerated(){try scalar(p.0,p.1,path+"[\(i)]")}}}
    static func main()throws {
        let a=CommandLine.arguments,d=JSONDecoder(),source=URL(fileURLWithPath:a[1]),cameraURL=URL(fileURLWithPath:a[2]),tapeURL=URL(fileURLWithPath:a[3]),desc=try Data(contentsOf:URL(fileURLWithPath:a[4])),plaza=try HighwayPlazaDescriptors.checked(desc,sha256:{_ in a[5]})
        let oracle=try d.decode(Oracle.self,from:Data(contentsOf:source.appendingPathComponent("HORIZON.json"))),sc=try d.decode(CameraOracle.self,from:Data(contentsOf:cameraURL)).scenarios.first{$0.name=="rigid-fresh-steer" && !$0.reduced && $0.cadence==1}!,cam=Dictionary(uniqueKeysWithValues:sc.frames.map{($0.tick,$0)}),tape=try d.decode(Tape.self,from:Data(contentsOf:tapeURL)),seed=UInt32(tape.seed)
        try require(oracle.schema==1 && oracle.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && seed==1027 && oracle.frames.count==15 && oracle.meshes.count==5,"actual original horizon pin")
        for m in oracle.meshes{let x=try Data(contentsOf:source.appendingPathComponent(m.path));try require(m.sha256==NativeHighwayHorizonVisual.sourceGeometryPins[m.id] && x.count==m.bytes && m.bytes==m.vertices*12+m.indices*2,"source horizon mesh identity \(m.id)")}
        let generation=UUID();var ride=try HighwayFreeRideSourceRide(seed:seed),camera=NativeOriginalHighwayChase(generation:generation,reduced:false),domains=[Int:NativeHighwayVisualDomain](),serials=[Int:UInt64](),compare=Compare(),frames=0,hidden=0,wideDifferent=0
        let cases=Dictionary(grouping:oracle.frames,by:\.tick)
        for i in 0...oracle.frames.last!.tick {if i>0{_=try ride.step(tape.steps[i-1].command)};let snap=ride.snapshot,f=cam[i]!,proposal=try camera.prepare(snap,generation:generation,displayDelta:f.dt,width:f.w,height:f.h),c=proposal.pose;try camera.commit(proposal)
            for e in cases[i] ?? [] {if domains[e.district]==nil{domains[e.district] = .init(generation:UUID(),seed:seed,start:SoloHighwayDistrict(rawValue:e.district)!,plaza:plaza)};let domain=domains[e.district]!,serial=(serials[e.district] ?? 0)+1;serials[e.district]=serial
                let presentation=NativeHighwayVisualDomain.Presentation(clock:snap.events.time,flow:c.flow,detail:1,factor:0.69,aspect:Double(f.w)/Double(f.h),eco:false,reduced:false)
                try domain.withFrame(generation:domain.generation,serial:serial,snapshot:snap,presentation:presentation){packet -> Void in
                    try domain.validateForEncoding(packet);let native=try NativeHighwayHorizonVisual(snapshot:snap,visual:packet,view:c),narrow=try NativeHighwayHorizonVisual.seaWindow(view:c,wide:false)
                    try compare.vector(native.sky,e.sky,e.id+" sky");try compare.vector(native.sunPosition,e.sun.position,e.id+" sun");try compare.scalar(native.sunRadius,e.sun.radius,e.id+" sun radius");try compare.vector(native.solarDirection,e.solarDirection,e.id+" sun direction");try compare.vector(native.ridges[0],e.ridges[0],e.id+" ridge0");try compare.vector(native.ridges[1],e.ridges[1],e.id+" ridge1");try compare.scalar(native.seaBaseY,e.seaBaseY,e.id+" wide sea drop");try compare.scalar(packet.station,e.station,e.id+" station");try compare.scalar(packet.atmosphere.sea,e.sea,e.id+" sea");try compare.scalar(packet.atmosphere.magic,e.magic,e.id+" magic")
                    try require(native.sunVisible==e.sun.visible && native.seaRange.start==e.seaRange.start && native.seaRange.count==e.seaRange.count && narrow.start==e.narrowCounterexample.start && narrow.count==e.narrowCounterexample.count,e.id+" actual source sun visibility/wide and narrow row windows")
                    try require(narrow != native.seaRange,e.id+" wrong narrow sea accepted")
                    if !native.sunVisible{hidden+=1};wideDifferent+=1;frames+=1;print("FREE_RIDE_ACTUAL_HORIZON_PACKET_CASE_PASS",e.id,"wide",native.seaRange.start,native.seaRange.count,"narrow",narrow.start,narrow.count,"sun",native.sunVisible)
                };try require(snap==ride.snapshot,e.id+" horizon modified physical owner")
            }
        }
        try require(frames==15 && wideDifferent==15 && hidden>0,"source horizon evidence")
        print("FREE_RIDE_ACTUAL_NATIVE_HORIZON_PACKET_PASS",frames,"wide versus narrow",wideDifferent,"hidden original sun",hidden,"numeric",compare.count,"max",compare.maxAbsolute,"path",compare.maxPath,"actualStage=false Metal=false productActivation=false")
    }
}
