import Foundation
/// Host and real Apple offscreen witnesses share this actual physical-owner
/// driver. Expected source rows are read only as oracle metadata/commands;
/// the actual draw packet is built inside the scoped native visual owner.
enum HighwayFullSceneFixtureDriver {
    struct Failure:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ context:String)throws{if try !yes(){throw Failure(description:context)}}
    struct Blob:Decodable{let path,sha256:String;let bytes:Int}
    struct Visibility:Decodable{let factor,detail,road,traffic,abbey:Double}
    struct Atmosphere:Decodable{let sea,magic:Double}
    struct Fog:Decodable{let color:[Double];let near,far:Double}
    struct ExpectedCamera:Decodable{let position,projection,viewInverse:[Double];let sourceHorizon,sun,scale,flow:Double}
    struct ExpectedStock:Decodable{let heroVisible,near,supported:Bool;let chassis,shell,wheelsDecoded:[Double]?;enum CodingKeys:String,CodingKey{case heroVisible,near,supported,chassis,shell,wheelsDecoded}}
    struct ExpectedBatch:Decodable {let id:String,count:Int;let world:[Double],uniforms:[String:NativeHighwayFullVisualFrame.Value];let matrix,opacity,livery,board,atlas,instanceColor:[Float]?}
    struct Frame:Decodable{let id,name:String,seed,tick,district,width,height:Int;let station,flow,clock,dream:Double;let visibility:Visibility;let atmosphere:Atmosphere;let fog:Fog;let camera:ExpectedCamera;let stock:ExpectedStock;let roadBlob:Blob;let packets:[ExpectedBatch]}
    struct Oracle:Decodable{let schema:Int;let sourceRevision:String;let frames:[Frame]}
    struct Material:Decodable{let role:String;let id,sha256:String}
    struct Manifest:Decodable{let textures:[String:Material]}
    struct StockAttr:Decodable{let name,path,sha256:String;let count:Int}
    struct StockMesh:Decodable{let id:String;let attributes:[StockAttr]}
    struct StockOracle:Decodable{let meshes:[StockMesh]}
    struct CameraFrame:Decodable{let tick,w,h:Int;let dt:Double}
    struct CameraScenario:Decodable{let name:String;let reduced:Bool,cadence:Int;let frames:[CameraFrame]}
    struct CameraOracle:Decodable{let scenarios:[CameraScenario]}
    struct Record:Decodable{let command:PassAssistCommand}
    struct Tape:Decodable{let seed:Int;let steps:[Record]}
    static func run(sceneRoot:URL,stockRoot:URL,cameraFile:URL,source:URL,plazaFile:URL,sha256:(Data)->String,consume:(NativeHighwayVisualDomain,NativeHighwayFullVisualFrame,Frame)throws->Void)throws {
        let d=JSONDecoder(),oracle=try d.decode(Oracle.self,from:Data(contentsOf:sceneRoot.appendingPathComponent("FRAMES.json"))),meshes=try d.decode(Manifest.self,from:Data(contentsOf:sceneRoot.appendingPathComponent("MANIFEST.json"))),stock=try d.decode(StockOracle.self,from:Data(contentsOf:stockRoot.appendingPathComponent("CLOSE-STOCK.json"))),cam=try d.decode(CameraOracle.self,from:Data(contentsOf:cameraFile))
        try require(oracle.schema==1 && oracle.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && oracle.frames.count==54,"actual original full source scope")
        let body=stock.meshes.first{$0.id=="stock.body"}!.attributes.first{$0.name=="position"}!,tyre=stock.meshes.first{$0.id=="stock.closeWheel"}!.attributes.first{$0.name=="position"}!,shell=try Data(contentsOf:stockRoot.appendingPathComponent(body.path)),wheel=try Data(contentsOf:stockRoot.appendingPathComponent(tyre.path))
        let support=try HighwayStockVisualSupport(shell:shell,wheel:wheel,detail:.localHeroClose,sha256:sha256),plaza=try HighwayPlazaDescriptors.checked(Data(contentsOf:plazaFile),sha256:sha256),texture=try NativeHighwayFullVisualFrame.Textures(plaza:meshes.textures.values.first{$0.role=="maps"}!.id)
        let names=["rigid-fresh-steady","rigid-fresh-steer","exposed-throttle-extended"]
        for name in names {
            let tape=try d.decode(Tape.self,from:Data(contentsOf:source.appendingPathComponent(name+".json"))),seed=UInt32(tape.seed),generation=UUID(),f=oracle.frames.filter{$0.name==name},cases=Dictionary(grouping:f,by:\.tick),last=f.last!.tick,ca=Dictionary(uniqueKeysWithValues:cam.scenarios.first{$0.name==name && !$0.reduced && $0.cadence==1}!.frames.map{($0.tick,$0)})
            var ride=try HighwayFreeRideSourceRide(seed:seed),camera=NativeOriginalHighwayChase(generation:generation,reduced:false),stock=NativeHighwayStockVisual(generation:generation,seed:seed,reduced:false,support:support),dream=0.0,domains=[Int:NativeHighwayVisualDomain](),serials=[Int:UInt64]()
            for i in 0...last {if i>0{_=try ride.step(tape.steps[i-1].command)};let snap=ride.snapshot,c=ca[i]!,proposal=try camera.prepare(snap,generation:generation,displayDelta:c.dt,width:c.w,height:c.h),pose=proposal.pose;try camera.commit(proposal);dream+=c.dt*(1+0.83*pose.flow+1.4*snap.ground.assists.nitro);let s=try stock.advance(snap,generation:generation,displayDelta:c.dt,shock:pose.shock,cameraAir:pose.cameraAir)
                for e in cases[i] ?? [] {try require(e.width*2==c.w && e.height*2==c.h,e.id+" source extent");if domains[e.district]==nil{domains[e.district] = .init(generation:UUID(),seed:seed,start:SoloHighwayDistrict(rawValue:e.district)!,plaza:plaza)};let domain=domains[e.district]!,serial=(serials[e.district] ?? 0)+1;serials[e.district]=serial
                    let presentation=NativeHighwayVisualDomain.Presentation(clock:snap.events.time,flow:pose.flow,detail:1,factor:0.69,aspect:Double(c.w)/Double(c.h),eco:false,reduced:false)
                    try domain.withFrame(generation:domain.generation,serial:serial,snapshot:snap,presentation:presentation){packet -> Void in
                        try domain.validateForEncoding(packet);let full=try NativeHighwayFullVisualFrame(snapshot:snap,visual:packet,camera:pose,stock:s,width:e.width,height:e.height,dream:dream,textures:texture);try consume(domain,full,e)
                    };try require(snap==ride.snapshot,e.id+" visual altered physical source owner")
                }
            }
            for domain in domains.values{domain.retire()};camera.retire();stock.retire()
        }
    }
}
