import Foundation
@main enum HighwayRoadHorizonHostChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ context:String)throws{if try !yes(){throw Failure(description:context)}}
    struct Blob:Decodable{let path,sha256:String;let bytes:Int}
    struct Uniform:Decodable{let submerged,nitro,run,magic,dream,finishIn,detail,lift,wide,fullMirror,horizon,sun,scale,aspect,clock,distanceM,flow,dusk,roadRange,valleyRange,circuit,lapPosition,direction,passRoad,plaza,eclipseStation,eclipseDirection,passPaint,musicPulse:Double;let storm,resolution,tail,lampOrigin,lampSpread,horizonColor,cameraPosition:[Double]}
    struct Frame:Decodable{let id:String,tick,district,width,height,sourceWidth,sourceHeight:Int;let station:Double;let roadBlob:Blob;let projection,view:[Double];let uniforms:Uniform}
    struct SourceRange:Decodable{let start,count:Int}
    struct SourceSun:Decodable{let visible:Bool;let position:[Double],radius:Double}
    struct SourceHorizonFrame:Decodable{let id:String;let sky,solarDirection:[Double];let sun:SourceSun,ridges:[[Double]],seaRange:SourceRange;let seaBaseY:Double}
    struct SourceHorizon:Decodable{let frames:[SourceHorizonFrame]}
    struct Oracle:Decodable{let schema:Int,sourceRevision:String;let frames:[Frame]}
    struct CameraFrame:Decodable{let tick,w,h:Int;let dt:Double}
    struct CameraScenario:Decodable{let name:String;let reduced:Bool,cadence:Int;let frames:[CameraFrame]}
    struct CameraOracle:Decodable{let scenarios:[CameraScenario]}
    struct Record:Decodable{let command:PassAssistCommand}
    struct Tape:Decodable{let seed:Int;let steps:[Record]}
    struct Row:Encodable {let id:String,width,height,tick,district:Int;let roadPath:String;let uniforms:[Float];let seaStart,seaCount:Int;let sunVisible:Bool}
    struct Output:Encodable {let schema=1,sourceRevision="2bb35b1ea71b80acae63d5effbf8e616adc08274",qualifiedParent="cf9a879c31fdaec40827a9629613a1f6c2b15277";let frames:[Row]}
    struct Compare {
        var comparisons=0,maxAbsolute=0.0,maxPath=""
        mutating func scalar(_ a:Double,_ b:Double,_ p:String)throws{let d=abs(a-b),limit=max(2e-6,abs(b)*2e-7);guard a.isFinite,b.isFinite,d<=limit else{throw Failure(description:"\(p) native \(a) vs source \(b), delta \(d), limit \(limit)")};comparisons+=1;if d>maxAbsolute{maxAbsolute=d;maxPath=p}}
        mutating func array(_ a:[Double],_ b:[Double],_ p:String)throws{try require(a.count==b.count,p+" shape");for (i,v) in zip(a,b).enumerated(){try scalar(v.0,v.1,p+"[\(i)]")}}
    }
    static func bytes<T>(_ a:[T])->Data{a.withUnsafeBytes{Data($0)}}
    static func main()throws {
        let args=CommandLine.arguments,d=JSONDecoder(),inputs=URL(fileURLWithPath:args[1]),scenes=URL(fileURLWithPath:args[2]),stockRoot=URL(fileURLWithPath:args[3]),tapeURL=URL(fileURLWithPath:args[4]),cameraURL=URL(fileURLWithPath:args[5]),out=URL(fileURLWithPath:args[6]);try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let oracle=try d.decode(Oracle.self,from:Data(contentsOf:inputs.appendingPathComponent("GPU-ROAD-INPUTS.json"))),sc=try d.decode(CameraOracle.self,from:Data(contentsOf:cameraURL)).scenarios.first{$0.name=="rigid-fresh-steer" && !$0.reduced && $0.cadence==1}!,cam=Dictionary(uniqueKeysWithValues:sc.frames.map{($0.tick,$0)}),tape=try d.decode(Tape.self,from:Data(contentsOf:tapeURL)),seed=UInt32(tape.seed)
        let horizonSource=try d.decode(SourceHorizon.self,from:Data(contentsOf:URL(fileURLWithPath:args[10]))),horizonBy=Dictionary(uniqueKeysWithValues:horizonSource.frames.map{($0.id,$0)})
        try require(oracle.schema==1 && oracle.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && oracle.frames.count==15 && seed==1027,"exact source GPU input")
        let shell=try Data(contentsOf:stockRoot.appendingPathComponent("stock-shell-positions.bin")),wheel=try Data(contentsOf:stockRoot.appendingPathComponent("stock-wheel-positions.bin")),desc=try Data(contentsOf:stockRoot.appendingPathComponent("PLAZA-DESCRIPTORS.json"));let support=try HighwayStockVisualSupport(shell:shell,wheel:wheel,sha256:{ $0==shell ? args[7]:$0==wheel ? args[8]:"" }),plaza=try HighwayPlazaDescriptors.checked(desc,sha256:{ $0==desc ? args[9]:"" })
        let generation=UUID();var ride=try HighwayFreeRideSourceRide(seed:seed),camera=NativeOriginalHighwayChase(generation:generation,reduced:false),stock=NativeHighwayStockVisual(generation:generation,seed:seed,reduced:false,support:support),dream=0.0,domains=[Int:NativeHighwayVisualDomain](),serials=[Int:UInt64](),compare=Compare(),rows=[Row]()
        let cases=Dictionary(grouping:oracle.frames,by:\.tick)
        for i in 0...oracle.frames.last!.tick {if i>0{_=try ride.step(tape.steps[i-1].command)};let snap=ride.snapshot,f=cam[i]!,proposal=try camera.prepare(snap,generation:generation,displayDelta:f.dt,width:f.w,height:f.h),c=proposal.pose;try camera.commit(proposal);dream+=f.dt*(1+0.83*c.flow+1.4*snap.ground.assists.nitro);let s=try stock.advance(snap,generation:generation,displayDelta:f.dt,shock:c.shock)
            for e in cases[i] ?? [] {try require(e.width*2==f.w && e.height*2==f.h && e.sourceWidth==f.w && e.sourceHeight==f.h,e.id+" source size");if domains[e.district]==nil{domains[e.district] = .init(generation:UUID(),seed:seed,start:SoloHighwayDistrict(rawValue:e.district)!,plaza:plaza)};let domain=domains[e.district]!,serial=(serials[e.district] ?? 0)+1;serials[e.district]=serial
                let presentation=NativeHighwayVisualDomain.Presentation(clock:snap.events.time,flow:c.flow,detail:1,factor:0.69,aspect:Double(f.w)/Double(f.h),eco:false,reduced:false)
                let u=e.uniforms;try require(u.wide==1 && u.circuit==0 && u.direction==1 && u.passRoad==0 && u.fullMirror==1 && u.finishIn == -200 && u.storm==[0,0,0,0],e.id+" mobile clear sky branch")
                try domain.withFrame(generation:domain.generation,serial:serial,snapshot:snap,presentation:presentation){packet -> Void in
                    try domain.validateForEncoding(packet);let native=try NativeHighwayWideRoadFrame(snapshot:snap,visual:packet,view:c,stock:s,width:e.width,height:e.height,dream:dream)
                    try compare.array(native.projection,e.projection,e.id+" projection")
                    try compare.array(native.view,e.view,e.id+" view")
                    try compare.array(native.eye,u.cameraPosition+[0],e.id+" eye")
                    try compare.array(native.screen,u.resolution+[u.horizon,u.sun],e.id+" screen")
                    try compare.array(native.camera,[u.aspect,u.scale,u.clock,u.dream],e.id+" camera")
                    try compare.array(native.atmos,[u.submerged,u.magic,u.dusk,u.nitro],e.id+" atmos")
                    try compare.array(native.route,[u.distanceM,u.run,u.plaza,u.direction],e.id+" route")
                    try compare.array(native.quality,[u.detail,u.roadRange,0,u.flow],e.id+" quality")
                    try compare.array(native.horizonColor,u.horizonColor+[0],e.id+" horizonColor")
                    try compare.array(native.lampOrigin,u.lampOrigin,e.id+" lampOrigin")
                    try compare.array(native.lampSpread,u.lampSpread+[0],e.id+" lampSpread")
                    try compare.array(native.tail,u.tail+[u.lift],e.id+" tail")
                    let source=try Data(contentsOf:scenes.appendingPathComponent(e.roadBlob.path)),sourceWords:[Float]=source.withUnsafeBytes{b in stride(from:0,to:b.count,by:4).map{Float(bitPattern:UInt32(littleEndian:b.loadUnaligned(fromByteOffset:$0,as:UInt32.self)))}};try compare.array(packet.road.map(Double.init),sourceWords.map(Double.init),e.id+" actual source ribbon")
                    let horizon=try NativeHighwayHorizonVisual(snapshot:snap,visual:packet,view:c),h=horizonBy[e.id]!
                    try compare.array(horizon.sky,h.sky,e.id+" horizon sky");try compare.array(horizon.sunPosition,h.sun.position,e.id+" horizon sun");try compare.scalar(horizon.sunRadius,h.sun.radius,e.id+" sun radius");try compare.array(horizon.solarDirection,h.solarDirection,e.id+" solar direction");try compare.array(horizon.ridges[0],h.ridges[0],e.id+" ridge0");try compare.array(horizon.ridges[1],h.ridges[1],e.id+" ridge1");try compare.scalar(horizon.seaBaseY,h.seaBaseY,e.id+" wide sea drop");try require(horizon.sunVisible==h.sun.visible && horizon.seaRange.start==h.seaRange.start && horizon.seaRange.count==h.seaRange.count,e.id+" actual source horizon range and visibility")
                    let packed=try horizon.fillingHorizon(in:native.words),roadPath=e.id+".road.bin";try bytes(packet.road).write(to:out.appendingPathComponent(roadPath));rows.append(.init(id:e.id,width:e.width,height:e.height,tick:e.tick,district:e.district,roadPath:roadPath,uniforms:packed,seaStart:horizon.seaRange.start,seaCount:horizon.seaRange.count,sunVisible:horizon.sunVisible))
                };try require(snap==ride.snapshot,e.id+" presentation modified source owner")
            }
        }
        try require(rows.count==15,"actual native input coverage");try bytes(SoloHighwayRibbon.indices).write(to:out.appendingPathComponent("indices.u16"));try bytes(SoloHighwayRibbon.stations).write(to:out.appendingPathComponent("stations.f32"));let enc=JSONEncoder();enc.outputFormatting=[.sortedKeys,.prettyPrinted];try enc.encode(Output(frames:rows)).write(to:out.appendingPathComponent("NATIVE-GPU-ROAD-INPUTS.json"));print("FREE_RIDE_ACTUAL_NATIVE_ROAD_HORIZON_INPUTS_PASS",rows.count,"numeric",compare.comparisons,"max",compare.maxAbsolute,"path",compare.maxPath,"actualStage=false Metal=false productActivation=false")
    }
}
