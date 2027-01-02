import Foundation
import Metal
import CryptoKit

private enum GateFailure:Error {case message(String)}
private func require(_ value:Bool,_ what:String)throws{if !value{throw GateFailure.message(what)}}
private func need<T>(_ value:T?,_ what:String)throws->T{guard let x=value else{throw GateFailure.message(what)};return x}
private func sha(_ d:Data)->String{SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
private struct SunriseTape:Decodable {
    struct Visual:Decodable{let model,webPosition:[Double];let sceneDirection,cameraBase,frontSpin,rearSpin:Double}
    struct Row:Decodable{let command:PassAssistCommand,pose:[Double],airborne:Bool,launch:String,owner:Int,need:[Int],hits,streetTotal,trafficDestroyed:Int,groundTerrain:Bool,groundY,groundGX,groundGZ,road,flight:Double,landings:Int,rampID:Int?,visual:Visual}
    let rows:[Row],spawn:[Double],sourceRevision,sourceTree:String,firstRamp,initialWarp:Int
}
private struct SunriseCheckpoint:Decodable {struct Point:Decodable{let x,z,azimuth,s:Double};let clock:Double,point:Point?}
private struct OriginalTape:Decodable {
    struct State:Decodable{let x,z,y,a,mx,mz,yaw,s:Double,owner,gear:Int;let reverse,airborne:Bool;let ground:String;let hits,streetTotal,trafficDestroyed,closePasses:Int;let streetActive:[Int]}
    struct Row:Decodable{let command:PassAssistCommand,state:State;let sourceFootprint:[Int]}
    let label,sourceRevision,sourceTree:String;let sourceNoTravel:Bool;let rows:[Row];let typedNamedTravel:String?,spawn:[Double]?,initialWarp:Int?
}
@main @MainActor enum AppleAggregateWetOffscreen {
    struct Route {let name,digest:String,ticks:Int;let draws,semantic:Set<Int>;let recover:Bool;var sunrise=false;var keepNamed:CityNamedTravelStop?=nil;var north:String?=nil}
    struct Target {let color,depth:MTLTexture,tag:MTLTexture?}
    struct Resources {
        let legacy:CityStageAssets,physical:CityHeliosProductAssets,composed:CityComposedVisualResources,facades:CityHeliosFacadeSupplement,placements:CityX44StreetPlacements,horizon:CitySkylineVisualResources,obstacles:Data,crest:CityCrestVisualSupport
        let population:CityAsterionPopulationAssets,core:CityAsterionSceneMetal.CoreAssets,libraries:CityAsterionSceneMetal.CoreLibraries,decoration:CityAsterionSceneMetal.DecorationAssets,fauna:CityOriginalReefFaunaResources,keep:CityOriginalKeepResources
    }
    static let sourceRoutes:[Route]=[
        .init(name:"alt223",digest:"c404306eff6dc6103703f73430c8b4934ee5a33599203fd47c10c4a5751228e2",ticks:5935,draws:[0,3801,3891,4500,5000,5087,5935],semantic:[0],recover:false),
        .init(name:"helios-west-152",digest:"bd9291b78cafa41c185f8c765afd9dafbbb824229ea4ddb6de76c7c80bb73788",ticks:2522,draws:[0,2058,2122,2400,2522],semantic:[],recover:true),
        .init(name:"north-spine",digest:"d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914",ticks:12582,draws:[0,3855,3856,5034,5456,5457,5463,5470,5480,5488,5533,5574,5615,5677,5691,10000,12582],semantic:[5691],recover:true),
        .init(name:"west-lateral",digest:"6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb",ticks:12783,draws:[0,3855,3856,5457,5463,5488,5574,5691,9356,9357,12687,12688,12783],semantic:[12783],recover:true),
        .init(name:"west-bridge",digest:"b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4",ticks:14767,draws:[0,7541,7542,12161,12619,12620,12626,12654,12701,12745,12788,12855,12869,14486,14487,14767],semantic:[12869,14767],recover:true),
        .init(name:"sunrise",digest:"61a53b52680ecf348212c2052364157a89366713c30fbe6d25a1634bf329fb51",ticks:1116,draws:[0,462,500,539,540,760,995,996,1116],semantic:[],recover:false,sunrise:true),
        .init(name:"keep-astral",digest:"d3bf3488bbfbf4cf5a9df28bec31460d46e01c93d2e427ba455b160d4d4dd44b",ticks:180,draws:[0,60,180],semantic:[],recover:false,keepNamed:.astral),
        .init(name:"keep-corridor",digest:"c01856981448d98189240a4a3966a0f287befa14e2c303c3ff9f2a35328fe8da",ticks:1670,draws:[0,400,800,1100,1450,1670],semantic:[],recover:false,keepNamed:.moonchalk)]
    static func main()throws {
        let a=CommandLine.arguments;try require(a.count==6&&a[5].count==64,"usage: aggregate original resources, authentic source tapes, compiled mac metallibs, results, verified product source graph");let sourceGraph=a[5]
        let root=URL(fileURLWithPath:a[1]),tapes=URL(fileURLWithPath:a[2]),libs=URL(fileURLWithPath:a[3]),out=URL(fileURLWithPath:a[4],isDirectory:true)
        try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let d=try need(MTLCreateSystemDefaultDevice(),"actual Apple device"),queue=try need(d.makeCommandQueue(),"one actual command queue")
        let names=["Terrain","Buildings","Traffic","Street","Skyline","Player","Sky","Palm","Parked","Landmarks","BuildingGlow","BiomeAir","default","ReefBoundary","BuildingsReef","CityParkedTrafficReef","CityReefGardenManta","CityReefWraith","CityReefParticulate","CityReefShoal","CityReefWhale","WhaleSemantic","CityOriginalKeep"]
        var libraries=[String:MTLLibrary]()
        for n in names{libraries[n]=try d.makeLibrary(URL:libs.appendingPathComponent(n+".metallib"))}
        func lib(_ n:String)throws->MTLLibrary{try need(libraries[n],"authenticated compiled \(n)")}
        // Source test intent and actual product selection are distinct.
        // Old reviewed Build62 product still selects only 136; no 144
        // product flags are present, including in the private test runner.
        let domain=CityExpandedWorldDomain.observedNorthCorridor144
        try require(domain.available&&CityExpandedWorldDomain.product == .observed136&&CityPhysicalArchiveScope.observed136ProductEnabled&&CityTileGrid.asterionSceneIDs==domain.tileIDs,"private exact144 test scene; actual product selection remains136")
        try require(sourceGraph=="5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df","exact final selected 432-leaf graph")
        let northRecipe=try NorthCorridorWitness.recipe(tapes)
        let northRoutes=try ["east","west"].map{key -> Route in
            let r=try need(northRecipe.routes[key],"exact source frame recipe")
            return .init(name:"north-"+key,digest:r.capturedTapeSHA256,ticks:r.sourceTicks,draws:Set(r.frames.map(\.tick)),semantic:[],recover:false,north:key)
        }
        let allRoutes=sourceRoutes+northRoutes
        let rootComposed=root.appendingPathComponent("CityComposedVisualAssetsV1"),composed=try CityComposedVisualResources.load(root:rootComposed),legacy=try CityPracticeResourceBundle.load(root:rootComposed.appendingPathComponent("CityPracticeAssets"))
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        let collisionReceipt=try need(physical.matchedCollisionReceipt,"exact actual matched collision"),archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot,matchedCollision:collisionReceipt)
        try require(archive.tileIDs==domain.tileIDs&&archive.tileIDs.count==144&&archive.staticCount==485&&archive.streetCount==4678&&sha(physical.terrain)==NorthCorridorWitness.archiveSHA&&collisionReceipt.fullWorldMetadata==nil&&CitySunriseRampSource.enabled(scope:archive.scope)&&archive.scope.containsQualifiedPearlSource,"actual exact144 authenticated physical source and authentic old Sunrise")
        // Exercise the real selected product constructor, not a local
        // Boolean that could hide an accidental private product grant.
        do {_=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:physical,domain:domain);throw GateFailure.message("private144 product factory accepted")}
        catch CityHeliosProductSession.Failure.invalidStage {}
        let actualOldNegatives=try NorthCorridorWitness.negativeRoutes(root,tapes:tapes,legacy:legacy.stageAssets)
        let actualPearlNegative=try NorthCorridorWitness.pearl(archive:archive,tapes:tapes)
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings")),facades=try CityHeliosFacadeSupplement.loadProductAsterion(base:base,bundleRoot:root)
        try require(facades.ranges.count==324,"all original facade owners")
        let rampMesh=try need(facades.ranges.first{$0.id==153},"actual original source owner153 mesh"),baseGeometry=facades.base.geometry
        try require(rampMesh.lane == .base&&rampMesh.vertices==1378&&rampMesh.indices==3462&&rampMesh.vertexOffset==1605148&&rampMesh.indexOffset==1627196&&rampMesh.indexStride==2,"actual authenticated original ramp mesh offsets")
        let rampWords=baseGeometry.withUnsafeBytes{(bytes:UnsafeRawBufferPointer)->Set<Int> in
            var result=Set<Int>()
            for i in stride(from:0,to:rampMesh.indices,by:3){
                let a=(0..<3).map{Int(UInt16(littleEndian:bytes.loadUnaligned(fromByteOffset:rampMesh.indexOffset+(i+$0)*2,as:UInt16.self)))}
                if a.allSatisfy({Int(bytes[rampMesh.vertexOffset+16*$0+15])==3}){result.formUnion(i..<(i+3))}
            }
            return result
        }
        try require(rampWords.count==108,"exact original Sunrise deck/wall kind3 index count")
        let skyRoot=root.appendingPathComponent("CityAdvancedSkyX33"),sky=try CityAdvancedSkyGeometry.load(positions:Data(contentsOf:skyRoot.appendingPathComponent("SkyPositions.bin")),indices:Data(contentsOf:skyRoot.appendingPathComponent("SkyIndices.bin")))
        let horizon=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline")),palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),archive:archive),parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:try CityTrafficRegistry(data:physical.registry))
        let placement=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements")),palmPack=try CityAdvancedPalmMetal.loadPack(palmDescriptor:legacy.stageAssets.palmDescriptor,packageRoot:legacy.stageAssets.palmPackageRoot)
        let obstacle=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json")),landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json"))),glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let decoration=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let lookRoot=root.appendingPathComponent("ZxcAppearanceStockV1"),folder=lookRoot.appendingPathComponent("vehicles/zxc-mobile"),manifest=try Data(contentsOf:lookRoot.appendingPathComponent("catalog.json"))
        try require(sha(manifest)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81","actual stock appearance catalog")
        let store=try ZxcAccessoryKitStore(manifest:manifest,root:lookRoot,device:d,library:lib("default"),color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1,renderMode:.boundOpaqueOnly),descriptor=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),factory=try NativeVehicleFinish.stock(vehicleID:31),appearance=try ZxcAppearanceSelectionOwner(store:store,initial:descriptor,projectedPixels:512,finish:factory,allowOriginalStripe:true)
        let forest=try CityOriginalForestResources.load(root:root.appendingPathComponent(CityOriginalForestResources.directory),archive:archive),fauna=try CityOriginalReefFaunaResources.load(root:root.appendingPathComponent(CityOriginalReefFaunaResources.directory)),keep=try CityOriginalKeepResources.load(root:root.appendingPathComponent(CityOriginalKeepResources.directory),archive:archive)
        let crest=try CityCrestVisualSupport.load(base:folder.appendingPathComponent("geometry.json"),sidecar:folder.appendingPathComponent("materials.json"),catalogRoot:lookRoot)
        var population=CityAsterionPopulationAssets(facades:facades,skyline:horizon,palms:palms,parked:parked,appearance:appearance,decoration:decoration);population.forest=forest
        var core=CityAsterionSceneMetal.CoreAssets(sky:sky,palm:palmPack,palmCatalogue:palms,parked:parked,zxcBase:folder.appendingPathComponent("geometry.json"),zxcSidecar:folder.appendingPathComponent("materials.json"));core.forest=forest;core.fullOriginalInk=try CityOriginalInkResource.load(root:root.appendingPathComponent(CityOriginalInkResource.directory));core.reefEffects=try CityOriginalReefEffectsResources.load(root:root.appendingPathComponent(CityOriginalReefEffectsResources.directory));core.reefFauna=fauna;core.keep=keep
        var coreLibraries=try CityAsterionSceneMetal.CoreLibraries(player:lib("Player"),sky:lib("Sky"),palm:lib("Palm"),parked:lib("Parked"));coreLibraries.reefFacadeLibrary=try lib("BuildingsReef");coreLibraries.reefParkedLibrary=try lib("CityParkedTrafficReef");coreLibraries.reefGardenLibrary=try lib("CityReefGardenManta");coreLibraries.reefWraithLibrary=try lib("CityReefWraith");coreLibraries.reefParticulateLibrary=try lib("CityReefParticulate");coreLibraries.reefShoalLibrary=try lib("CityReefShoal");coreLibraries.reefWhaleLibrary=try lib("CityReefWhale");coreLibraries.keepLibrary=try lib("CityOriginalKeep")
        var decor=try CityAsterionSceneMetal.DecorationAssets(data:decoration,landmarkLibrary:lib("Landmarks"),glowLibrary:lib("BuildingGlow"),airLibrary:lib("BiomeAir"));decor.reefBoundaryLibrary=try lib("ReefBoundary")
        let r=Resources(legacy:legacy.stageAssets,physical:physical,composed:composed,facades:facades,placements:placement,horizon:horizon,obstacles:obstacle,crest:crest,population:population,core:core,libraries:coreLibraries,decoration:decor,fauna:fauna,keep:keep)
        func makeGPU()throws->CityAsterionSceneMetal {
            let upload=try need(queue.makeCommandBuffer(),"actual immutable resource upload")
            let gpu=try CityAsterionSceneMetal(queue:queue,upload:upload,resources:r.composed,facades:r.facades,placements:r.placements,distant:r.horizon,terrainLibrary:lib("Terrain"),facadeLibrary:lib("Buildings"),trafficLibrary:lib("Traffic"),streetLibrary:lib("Street"),skylineLibrary:lib("Skyline"),coreAssets:r.core,coreLibraries:r.libraries,decorationAssets:r.decoration)
            try gpu.configureAggregateWhale(resources:r.fauna,library:lib("WhaleSemantic"));upload.commit();upload.waitUntilCompleted();try require(upload.status == .completed&&upload.error==nil,"actual upload terminal");return gpu
        }
        var northDraws=[[String:Any]](),northReceipts=[[String:Any]](),northUnion=Set<Int>()
        var leaves=[String:String](),cases=[[String:Any]](),routeReceipts=[[String:Any]](),sunriseDraws=[[String:Any]](),sunriseReceipt:[String:Any]?,keepDraws=[[String:Any]](),keepArrivals=[[String:Any]](),gpuFrames=0,positiveWet=0,positiveDry=0,phaseCuts=0
        func write(_ data:Data,_ name:String,semantic:Bool)throws->String{try data.write(to:out.appendingPathComponent(name));if semantic{try require(leaves[name]==nil,"unique raw capture");leaves[name]=sha(data)};return name}
        func json(_ x:Any)throws->Data{try JSONSerialization.data(withJSONObject:x,options:[.sortedKeys,.withoutEscapingSlashes])}
        func texture(_ format:MTLPixelFormat,_ w:Int,_ h:Int)throws->MTLTexture {let t=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);t.storageMode = .private;t.usage = .renderTarget;return try need(d.makeTexture(descriptor:t),"actual offscreen attachment")}
        func target(_ w:Int,_ h:Int,tag:Bool=false)throws->Target{try .init(color:texture(.bgra8Unorm_srgb,w,h),depth:texture(.depth32Float,w,h),tag:tag ? texture(.r32Uint,w,h):nil)}
        func pass(_ t:Target)->MTLRenderPassDescriptor {let p=MTLRenderPassDescriptor();p.colorAttachments[0].texture=t.color;p.colorAttachments[0].loadAction = .clear;p.colorAttachments[0].storeAction = .store;p.colorAttachments[0].clearColor = .init(red:0,green:0,blue:0,alpha:0);p.depthAttachment.texture=t.depth;p.depthAttachment.loadAction = .clear;p.depthAttachment.storeAction = .store;p.depthAttachment.clearDepth=1;if let tag=t.tag{p.colorAttachments[1].texture=tag;p.colorAttachments[1].loadAction = .clear;p.colorAttachments[1].storeAction = .store;p.colorAttachments[1].clearColor = .init(red:0,green:0,blue:0,alpha:0)};return p}
        func blitRead(_ command:MTLCommandBuffer,_ targets:[(String,MTLTexture)],width:Int,height:Int)throws->[(String,MTLBuffer,Int)] {
            let e=try need(command.makeBlitCommandEncoder(),"actual raw plane blit"),pitch=((width*4+255)/256)*256
            var buffers=[(String,MTLBuffer,Int)]();for (n,t) in targets{let b=try need(d.makeBuffer(length:pitch*height,options:.storageModeShared),"raw plane buffer");e.copy(from:t,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:width,height:height,depth:1),to:b,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*height);buffers.append((n,b,pitch))};e.endEncoding();return buffers
        }
        func read(_ b:MTLBuffer,_ pitch:Int,_ w:Int,_ h:Int)->Data {var result=Data();result.reserveCapacity(w*h*4);for y in 0..<h{result.append(Data(bytes:b.contents().advanced(by:y*pitch),count:w*4))};return result}
        func counts(_ n:CityAsterionSceneMetal.Counts)->[Int]{[n.terrain,n.facade,n.street,n.traffic,n.skyline,n.streetGlow,n.omittedDynamicIndices,n.player,n.sky,n.palms,n.parked,n.optics,n.rail,n.relic,n.building,n.air,n.dynamicIndices,n.pine,n.reefBoundary,n.reefGarden,n.reefGliders,n.reefWraithFar,n.reefWraithNear,n.reefDust,n.reefPlankton,n.reefWhale,n.reefShoal,n.keepOpaque,n.keepInstances,n.keepTriangles,n.keepAuraPoints]}
        func cols(_ v:[SIMD4<Double>])->[[Double]]{v.map{[$0.x,$0.y,$0.z,$0.w]}}
        func motionJSON(_ f:CityOriginalReefFaunaFrame,draw:Bool,trace:[String:Any]?=nil)->[String:Any] {
            let i=f.input,h=f.history
            var d:[String:Any]=["tick":f.tick,"owner":f.owner,"index":f.presentationIndex,"continuity":f.continuity.uuidString,"x":i.x,"z":i.z,"tideTime":i.time,"depth":i.depth,"nitro":i.nitro,"airY":i.airY,"flow":i.flow,"scatter":h.scatter,"lastTime":h.lastTime,"dt":h.dt,"inner":h.inner,"draw":draw]
            if draw{d["clip"]=cols(i.clip);d["view"]=cols(i.view);d["projection"]=cols(i.projection);if let trace{d["trace"]=trace}};return d
        }
        func frameJSON(_ p:CityAsterionScenePacket,motion:CityOriginalReefFaunaFrame,trace:[String:Any],drawCounts:[Int])->[String:Any] {
            let f=p.source,s=f.sourceReadout.snapshot,b=s.pose.body
            return ["tick":f.tick,"owner":f.palette.owner,"x":b.x,"z":b.z,"bodyAltitude":b.altitude,"kerbLift":b.kerbLift,"ground":s.ground.y,"clock":s.pose.time,"physics":f.sourceReadout.physicsTileIDs,"palette":f.palette.words.map{Int($0.bitPattern)},"rawMasks":f.palette.masks,"material":p.material.vectors.flatMap{[$0.x,$0.y,$0.z,$0.w]}.map{Int($0.bitPattern)},"sourceView":cols(f.camera.view.view),"sourceProjection":cols(f.camera.view.glProjection),"sourceClip":cols(f.camera.view.glClip),"motion":motionJSON(motion,draw:true,trace:trace),"counts":drawCounts]
        }
        let neutral=PassAssistCommand(steer:0,throttle:0,brake:0,handbrake:0,nitro:false)
        for spec in allRoutes {
            let tapeData=try Data(contentsOf:tapes.appendingPathComponent(spec.name+".json"));try require(sha(tapeData)==spec.digest,"exact original route tape \(spec.name)")
            let ordinary:OriginalTape?,sunrise:SunriseTape?,checkpoints:[SunriseCheckpoint],north:NorthCorridorTape?,northPlan:NorthCorridorMetalRecipe.Route?
            let commands:[PassAssistCommand]
            if let key=spec.north{
                let plan=try need(northRecipe.routes[key],"real source capture plan")
                let t=try NorthCorridorWitness.load(tapes,key,plan)
                north=t;northPlan=plan;ordinary=nil;sunrise=nil;checkpoints=[];commands=t.rows.map(\.command)
            }else if spec.sunrise{
                let t=try JSONDecoder().decode(SunriseTape.self,from:tapeData);try require(t.sourceRevision==CityTileGrid.sourceRevision&&t.sourceTree==CityTileGrid.sourceTree&&t.rows.count==spec.ticks&&t.spawn==[6,-189,Double.pi]&&t.firstRamp==462&&t.initialWarp==1,"exact authentic source typed Sunrise named arrival and trajectory")
                let cp=try Data(contentsOf:tapes.appendingPathComponent("sunrise-checkpoints.json"));try require(sha(cp)=="568d4d57529f394ae14830255151cc368851bad75dc4ad05c667ecea26c43220","exact source checkpoint witness")
                checkpoints=try JSONDecoder().decode([SunriseCheckpoint].self,from:cp);try require(checkpoints.count==1116,"actual source checkpoint tape count");ordinary=nil;sunrise=t;north=nil;northPlan=nil;commands=t.rows.map(\.command)
            }else{
                let t=try JSONDecoder().decode(OriginalTape.self,from:tapeData);try require(t.label==spec.name&&t.sourceRevision==CityTileGrid.sourceRevision&&t.sourceTree==CityTileGrid.sourceTree&&t.sourceNoTravel==(spec.keepNamed==nil)&&t.rows.count==spec.ticks,"original route identity")
                if let named=spec.keepNamed{try require(t.typedNamedTravel==named.rawValue&&t.spawn==[named.x,named.z,named.azimuth]&&t.initialWarp==1,"exact authentic source typed Keep named departure") }
                ordinary=t;sunrise=nil;north=nil;northPlan=nil;checkpoints=[];commands=t.rows.map(\.command)
            }
            let session=try CityHeliosProductSession.qualifyAggregateWetOffscreen(r.legacy,physical:r.physical,domain:domain),owner=session.physicalOwnerForHost,gpu=try makeGPU()
            _=try need(session.handlers(),"actual Stage input handlers");try require(session.confirmAttachment(true),"actual host attachment");session.setFocused(true);session.certifyLayout(true)
            if spec.sunrise {
                try require(session.namedTravelStops().contains(.sunrise),"actual typed source Sunrise named destination offered")
                let arrival=try session.travelNamedStop(.sunrise),b=arrival.snapshot.pose.body
                try require(b.x==6&&b.z == -189&&b.azimuth==Double.pi&&b.v==0&&arrival.snapshot.ticks==0&&arrival.physicsTileIDs==[134,135]&&session.activeRun==nil&&arrival.snapshot.recoveryWarp==sunrise?.initialWarp&&session.physicalOwnerForHost==owner,"real typed source named arrival, no setPose and no display permit")
            }
            if let named=spec.keepNamed {
                try require(session.namedTravelStops().contains(named),"actual registered Keep named travel available")
                let a=try session.travelNamedStop(named),b=a.snapshot.pose.body,footprint=try named.requiredFootprint()
                try require(b.x==named.x&&b.z==named.z&&b.azimuth==named.azimuth&&b.v==0&&a.snapshot.ticks==0&&a.physicsTileIDs==footprint&&session.activeRun==nil&&a.snapshot.recoveryWarp==ordinary?.initialWarp&&session.physicalOwnerForHost==owner,"real typed Keep source arrival, same physical owner, no setPose")
                keepArrivals.append(["route":spec.name,"named":named.rawValue,"spawn":[b.x,b.z,b.azimuth],"matchedFootprint":footprint,"samePhysicalOwner":true,"physicalTick":0])
            }
            if spec.north=="west"{
                try require(session.namedTravelStops().contains(.vault)&&Set(session.namedTravelStops())==Set(CityNamedTravelStop.allCases),"actual existing Vault map arrival, no added stop")
                let a=try session.travelNamedStop(.vault),b=a.snapshot.pose.body
                try require([b.x,b.z,b.azimuth,b.altitude,b.v]==[0,-684,0,0,0]&&a.snapshot.ticks==0&&a.physicsTileIDs==[62,63]&&session.activeRun==nil&&a.snapshot.recoveryWarp==1&&session.physicalOwnerForHost==owner,"actual authenticated Vault departure")
            }
            var run=try session.resume();try require(!session.presentationAvailable&&session.readout.snapshot.ticks==0,"actual initial physical-only run")
            func open()throws{try require(try session.openAsterionSource(run:run,terrain:r.composed.terrain,obstacles:r.obstacles,population:r.population,crestSupport:r.crest),"actual selected Stage source")}
            try open()
            var callbacks=[[String:Any]](),visited=Set<Int>(),residual=0.0,lastSource:CityAsterionSourceFrame?,oldRun=run,sourceSamples=0
            let northFrames=Dictionary(uniqueKeysWithValues:(northPlan?.frames ?? []).map{($0.tick,$0)})
            let matchedScope=try CityHeliosAdmission.Scope(archive:archive)
            var northWords=0,northExact=0,northCenters=[[Int]](),lastCenter:Int?,northWrap:Int?,northStale=0,northDuplicate=0,northStaleGPU=0
            var sunriseHalo=Set<Int>(),sunriseRamp=0,sunriseLaunch=0,sunriseLanding=0,sunriseAir=0,sunriseVisualResidual=0.0,sunriseSuspensionResidual=0.0
            func sample(_ tick:Int,render:Bool,label:String,semantic:Bool)throws {
                let before=session.readout
                if let old=lastSource{
                    try require(!session.acceptsAsterionSource(old),"retired prior source cannot be accepted")
                    if north != nil{northStale+=1}
                }
                if !render {
                    let f=try need(try session.observeAggregateWet(run:run,width:986,height:455),"actual skipped source callback")
                    callbacks.append(motionJSON(f,draw:false));sourceSamples+=1;return
                }
                let f=try need(try session.prepareAsterionSource(run:run,width:986,height:455),"actual current source packet")
                let motion=try need(f.reefFauna,"actual contiguous source fauna motion")
                try require(motion.matches(f)&&motion.input.airY==max(0,f.sourceReadout.snapshot.pose.body.altitude-f.sourceReadout.snapshot.pose.body.kerbLift-f.sourceReadout.snapshot.ground.y),"same actual source history/body")
                let accepted=try session.withAsterionScene(f){p,authority,traffic,current -> Bool in
                    let w=p.input.width,h=p.input.height
                    let env=try CityOriginalReefEnvironment.prepare(p.source)
                    if north != nil{try NorthCorridorWitness.checkFrame(try need(northFrames[tick],"exact preselected actual north frame"),source:p,env:env)}
                    var sunriseSource:[String:Any]?,sunrisePlanes:[String:Any]?
                    if spec.sunrise {
                        let actual=p.source.camera.pose.pose
                        let selectedRows=p.facadeRows.filter{$0.mesh.id==153};try require(selectedRows.count<=1&&selectedRows.allSatisfy{$0.mesh==rampMesh},"actual authored geometry owner is unique")
                        let selectedRuns=selectedRows.flatMap{$0.runs};try require(selectedRuns.allSatisfy{$0.lowerBound>=0&&$0.upperBound<=rampMesh.indices&&$0.lowerBound%3==0&&$0.upperBound%3==0},"actual indexed facade draw ranges")
                        let rampCount=selectedRuns.reduce(0){total,run in total+rampWords.filter{run.contains($0)}.count}
                        try require(rampCount<=108&&rampCount%3==0,"actual selected authored deck index ordinals")
                        let visual=actual.chassis.columns+[actual.sceneBearing,actual.verticalBase,actual.frontSpin,actual.rearSpin]
                        if tick>0,let sunrise {
                            let v=sunrise.rows[tick-1].visual,want=v.model+[v.sceneDirection,v.cameraBase,v.frontSpin,v.rearSpin]
                            try require(visual.count==20&&want.count==20,"actual source body/chase ABI")
                            for (a,b) in zip(visual,want){let e=abs(a-b);try require(e<1e-8,"actual accepted source body/chase transform tick \(tick)");sunriseVisualResidual=max(sunriseVisualResidual,e)}
                        }
                        sunriseSource=["selectedRampRuns":selectedRuns.map{[$0.lowerBound,$0.upperBound]},"selectedRampIndices":rampCount,"pose":visual,"airborne":p.source.sourceReadout.snapshot.pose.body.airborne,"groundRampID":p.source.sourceReadout.snapshot.ground.rampID.map{ $0 as Any } ?? NSNull()]
                    }
                    // Actual integrated original Keep source is now an owned
                    // render layer, not a pre-frustum absence workaround.
                    // Each actual accepted scene records its selected source
                    // instances / original opacity / actual shared draw counts.
                    var firstTrace:[String:Any]?,firstCounts:[Int]?,firstDigest:String?,planeNames=[String:[String:String]](),inputNames:[String:String]?,sourceName="",whaleCount=0,coverage=0
                    let modes=semantic ? ["A0","B0","B1","A1"]:["A0"]
                    for mode in modes {
                        gpu.setAggregateWhaleReplay(mode.hasPrefix("B"))
                        let cmd=try need(queue.makeCommandBuffer(),"actual whole-scene command"),full=try target(w,h)
                        if north != nil && northStaleGPU==0{
                            // Actual renderer declines a stale scope before
                            // opening an encoder/committing a command. No
                            // manufactured completion or presentation event.
                            do{_=try gpu.encode(p,authority:authority,run:traffic,command:cmd,color:full.color,depth:full.depth,current:{false});throw GateFailure.message("stale north scene encoded")}
                            catch CityHeliosRenderFailureX43.stale{}
                            try require(cmd.status == .notEnqueued&&current(),"actual stale GPU attempt had no command effect")
                            northStaleGPU+=1
                        }
                        let n=try gpu.encode(p,authority:authority,run:traffic,command:cmd,color:full.color,depth:full.depth,current:current)
                        var trace=try need(gpu.aggregateFaunaTrace(),"actual prepared source matrix/order receipt");let c=counts(n)
                        var keepTrace=try need(gpu.aggregateKeepTrace(),"actual Keep model/source draw receipt")
                        let sites=try need(keepTrace["selectedSites"] as? [[Int]],"actual Keep selected site IDs"),order=try need(keepTrace["opaqueOrder"] as? [Int],"actual Keep source opaque order"),aura=try need(keepTrace["auraVisible"] as? Bool,"actual Keep aura gate")
                        try require(sites.count==6&&Set(order)==Set(sites.indices.filter{!sites[$0].isEmpty})&&n.keepOpaque==order.count&&n.keepInstances==sites.reduce(0,{$0+$1.count})&&n.keepTriangles==order.reduce(0,{$0+CityOriginalKeepSource.counts[$1]*sites[$1].count/3})&&n.keepAuraPoints==(aura ? 60:0),"actual selected original Keep source ownership and real shared draw counts")
                        keepTrace["actualDrawCounts"]=[n.keepOpaque,n.keepInstances,n.keepTriangles,n.keepAuraPoints];trace["keep"]=keepTrace
                        try require(current()&&n.terrain==p.terrain.batches.count&&n.terrain>0&&n.facade==p.facadeRows.count&&n.sky==1&&n.player>=5&&n.reefBoundary==(env.pressureWall ? 1:0)&&n.reefDust==(env.shoalOuter ? 1:0)&&n.reefPlankton==(env.reef ? 1:0),"actual original source layers/counts, no missing draw")
                        if let prior=firstTrace,let old=firstCounts{try require(try json(prior)==json(trace)&&old==c,"actual immutable source draw/matrix repeat")}else{firstTrace=trace;firstCounts=c;whaleCount=trace["whaleCount"] as! Int}
                        if semantic {
                            var targets:[(String,MTLTexture)]=[("color",full.color),("depth",full.depth)]
                            @MainActor func isolated(_ prefix:String,tag:Bool,control:WhaleSemanticCapture.IsolatedControl)throws {
                                let t=try target(w,h,tag:tag),e=try need(cmd.makeRenderCommandEncoder(descriptor:pass(t)),"test-only isolated depth/primitive control")
                                e.setViewport(.init(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1));e.setScissorRect(.init(x:0,y:0,width:w,height:h))
                                try gpu.encodeAggregateWhaleIsolated(e,tag:tag,control:control);e.endEncoding()
                                targets.append((prefix+"Color",t.color));targets.append((prefix+"Depth",t.depth));if let q=t.tag{targets.append((prefix=="isolated" ? "winner":prefix+"Winner",q))}
                            }
                            try isolated("isolated",tag:true,control:.normal);try isolated("indexed",tag:false,control:.normal)
                            if whaleCount>0{try isolated("occluded",tag:true,control:.before);try isolated("after",tag:true,control:.after)}
                            let reads=try blitRead(cmd,targets,width:w,height:h);cmd.commit();cmd.waitUntilCompleted();try require(cmd.status == .completed&&cmd.error==nil&&current(),"actual source terminal+raw readback")
                            for (name,b,pitch) in reads{let bytes=read(b,pitch,w,h);if name=="winner"{coverage=bytes.withUnsafeBytes{Array($0.bindMemory(to:UInt32.self)).filter{$0 != 0}.count}};let file=try write(bytes,"\(spec.name)-\(label)-\(mode)-\(name).bin",semantic:true);planeNames[name,default:[:]][mode]=file}
                            if whaleCount>0 {
                                let q=try need(try gpu.aggregateWhaleReadback(),"actual native semantic raw varying/precise intrinsic")
                                if mode=="A0"{inputNames=["uniform":try write(q.uniform,"\(spec.name)-\(label)-uniform.bin",semantic:true),"matrices":try write(q.instances,"\(spec.name)-\(label)-matrices.bin",semantic:true),"records":try write(q.records,"\(spec.name)-\(label)-records.bin",semantic:true),"preciseTrig":try write(q.trig,"\(spec.name)-\(label)-precise.bin",semantic:true),"precisePaint":try write(q.paint,"\(spec.name)-\(label)-paint.bin",semantic:true)]}
                                else if mode=="A1"{inputNames?["recordsRepeat"]=try write(q.records,"\(spec.name)-\(label)-records-repeat.bin",semantic:true)}
                                else if let inputNames{try require(sha(q.records)==leaves[inputNames["records"]!]&&sha(q.trig)==leaves[inputNames["preciseTrig"]!]&&sha(q.paint)==leaves[inputNames["precisePaint"]!],"same native semantic raw repeat")}
                            }
                        }else{
                            let reads=try blitRead(cmd,[("color",full.color),("depth",full.depth)],width:w,height:h);cmd.commit();cmd.waitUntilCompleted();try require(cmd.status == .completed&&cmd.error==nil&&current(),"actual route frame terminal")
                            let col=read(reads[0].1,reads[0].2,w,h),depth=read(reads[1].1,reads[1].2,w,h);try require(col.contains{$0 != 0}&&depth.withUnsafeBytes{Array($0.bindMemory(to:Float.self)).contains{$0<1}},"actual nonempty City raster")
                            firstDigest=sha(col+depth)
                            if spec.sunrise || spec.keepNamed != nil || north != nil {
                                let colorName=try write(col,"\(spec.name)-\(tick)-color.bin",semantic:false),depthName=try write(depth,"\(spec.name)-\(tick)-depth.bin",semantic:false)
                                sunrisePlanes=["color":colorName,"depth":depthName,"colorSHA":sha(col),"depthSHA":sha(depth),"width":w,"height":h]
                            }
                        }
                        gpuFrames+=1
                    }
                    let trace=try need(firstTrace,"actual source trace"),drawCounts=try need(firstCounts,"actual source draw counts")
                    callbacks.append(motionJSON(motion,draw:true,trace:trace));sourceSamples+=1
                    if env.rawDepth>0{positiveWet+=1}else{positiveDry+=1}
                    if spec.sunrise {
                        let q=try need(sunriseSource,"actual source Sunrise plan"),planes=try need(sunrisePlanes,"actual source Sunrise planes"),packet=try json(frameJSON(p,motion:motion,trace:trace,drawCounts:drawCounts)),packetName=try write(packet,"sunrise-\(tick)-packet.json",semantic:false)
                        sunriseDraws.append(["tick":tick,"owner":env.owner,"source":q,"planes":planes,"packet":packetName,"packetSHA":sha(packet),"drawCounts":drawCounts])
                    }
                    if spec.keepNamed != nil {
                        let planes=try need(sunrisePlanes,"actual Keep shared scene planes"),packet=try json(frameJSON(p,motion:motion,trace:trace,drawCounts:drawCounts)),packetName=try write(packet,"\(spec.name)-\(tick)-packet.json",semantic:false)
                        let keepTrace=try need(trace["keep"] as? [String:Any],"actual Keep source trace"),serials=try need(keepTrace["selectedColliderSerials"] as? [Int],"actual source collider/model identity"),stats=try need(keepTrace["actualDrawCounts"] as? [Int],"actual completed Keep source draws")
                        keepDraws.append(["route":spec.name,"tick":tick,"owner":env.owner,"physics":p.source.sourceReadout.physicsTileIDs,"selectedColliderSerials":serials,"drawCounts":stats,"planes":planes,"packet":packetName,"packetSHA":sha(packet)])
                    }
                    if north != nil {
                        let planes=try need(sunrisePlanes,"actual North144 raw BGRA/depth"),drawTrace=try need(gpu.aggregateNorthDrawTrace(),"actual encoder selected street/terrain/reef/forest populations")
                        let f=p.source,eye=f.camera.view.eye
                        var packet=frameJSON(p,motion:motion,trace:trace,drawCounts:drawCounts)
                        packet["sourceID"]=f.sourceID.uuidString;packet["cameraID"]=f.camera.id.uuidString;packet["eye"]=[eye.x,eye.y,eye.z];packet["planes"]=f.camera.view.planes;packet["reach"]=p.input.reach
                        packet["terrainBins"]=f.terrain.map{bin in ["bin":bin.index,"rows":bin.rows.map{[Int($0.patch),Int($0.owner),Int($0.worldXWord),Int($0.worldZWord),$0.districtFinish ? 1:0]}] as [String:Any]}
                        packet["facadeRows"]=p.facadeRows.map{r -> [String:Any] in
                            let m=r.mesh,lane:String
                            switch m.lane{case .base:lane="base";case .extra:lane="extra";case .asterion:lane="asterion"}
                            return ["owner":m.id,"lane":lane,"vertices":m.vertices,"indices":m.indices,"vertexOffset":m.vertexOffset,"indexOffset":m.indexOffset,"indexStride":m.indexStride,"start":r.start,"count":r.count,"inner":r.inner,"offset":[r.offsetX,r.offsetZ],"clipZ":r.clipZ,"staticRuns":r.runs.map{[$0.lowerBound,$0.upperBound]},"actualDrawRange":[r.start,r.start+r.count]]
                        }
                        packet["actualDrawTrace"]=drawTrace
                        let bytes=try json(packet),packetName=try write(bytes,"\(spec.name)-\(tick)-packet.json",semantic:false)
                        try require(drawTrace["source"] as? String==f.sourceID.uuidString&&drawTrace["camera"] as? String==f.camera.id.uuidString&&drawTrace["tick"] as? Int==tick,"same actual current shared encoder packet")
                        northDraws.append(["route":spec.name,"tick":tick,"owner":env.owner,"physics":f.sourceReadout.physicsTileIDs,"drawCounts":drawCounts,"planes":planes,"packet":packetName,"packetSHA":sha(bytes),"actualTerminal":true])
                    }
                    if semantic {
                        let source=try json(frameJSON(p,motion:motion,trace:trace,drawCounts:drawCounts)),sourceSHA=sha(source);sourceName=try write(source,"\(spec.name)-\(label)-source.json",semantic:true)
                        var c:[String:Any]=["id":"\(spec.name)-\(label)","route":spec.name,"tick":tick,"actualCurrentStage":true,"sourceSHA":sourceSHA,"productReplaySourceSHA":sourceSHA,"semanticReplaySourceSHA":sourceSHA,"sourcePacket":sourceName,"width":w,"height":h,"instances":whaleCount,"primitiveIndexCount":4128,"cull":"none","depth":"lessEqualWrite","blend":"normalStraightAlpha","sampleCount":1,"whaleDraws":whaleCount>0 ? 1:0,"minusFiveOrder":trace["minusFiveOrder"]!,"planes":planeNames,"isolatedWhalePixels":coverage,"expectVisible":coverage>0];if let inputNames{c["inputs"]=inputNames};cases.append(c)
                    }
                    print("AGGREGATE_ACTUAL_SCENE route=\(spec.name) label=\(label) tick=\(tick) owner=\(env.owner) depth=\(env.rawDepth) draws=\(drawCounts) nativeRaw=\(firstDigest ?? "semantic-planes")")
                    return current()
                }
                try require(accepted==true&&session.readout==before && !session.presentationAvailable,"one actual Stage scene attempt without physical/cache/presentation mutation")
                try require(try session.withAsterionScene(f){_,_,_,_ in true}==nil,"duplicate source refused")
                if north != nil{northDuplicate+=1};lastSource=f
            }
            let initial=try need(session.advanceAggregateWet(seconds:0,run:run,raw:neutral),"actual baseline callback");try require(initial.committed==0,"baseline no invented tick")
            try sample(0,render:north==nil,label:"0",semantic:spec.semantic.contains(0))
            for (i,command) in commands.enumerated(){
                let priorReadout=session.readout,before=priorReadout.snapshot,tick=i+1,step=try need(session.advanceAggregateWet(seconds:TickClock.stepSeconds,run:run,raw:command),"actual tape step"),s=step.readout.snapshot,p=s.pose,b=p.body,id=try CityTileGrid.owner(b.x,b.z)
                guard step.committed==1 else{throw GateFailure.message("actual broad refusal \(spec.name) tick \(tick) \(String(describing:session.routeStopEvidence))")}
                if let north{
                    let row=north.rows[i],warp=north.sourceNoTravel ? 0:1
                    try NorthCorridorWitness.checkStep(row,prior:priorReadout,actual:step,session:session,scope:matchedScope,expectedWarp:warp,maxResidual:&residual,words:&northWords,exact:&northExact)
                    try require(session.physicalOwnerForHost==owner && !session.presentationAvailable,"same actual private source owner")
                    if lastCenter != id{
                        if NorthCorridorWitness.scopes.contains(id){northCenters.append([id,tick]);northUnion.insert(id)}
                        lastCenter=id
                    }
                    if before.pose.body.z < -1079 && b.z>1079{
                        try require(northWrap==nil&&step.readout.physicsTileIDs.contains(spec.north=="west" ? 314:315)&&step.readout.physicsTileIDs.contains(spec.north=="west" ? 8:9),"actual north seam exact matched physical owners")
                        northWrap=tick
                    }
                }else if let sunrise {
                    let row=sunrise.rows[i],q=s.tyres.suspension,a=s.controls.assists,expected=checkpoints[i]
                    try require(row.pose.count==37&&step.due==1&&step.discarded==0&&s.ticks==tick&&id==row.owner&&b.airborne==row.airborne&&s.wallHistory.gameHits==row.hits&&s.streetHistory.total==row.streetTotal&&s.trafficHistory?.destroyed==row.trafficDestroyed&&s.recoveryWarp==sunrise.initialWarp&&s.ground.rampID==row.rampID&&s.ground.kind == .terrain&&session.physicalOwnerForHost==owner,"actual original Sunrise source events tick \(tick)")
                    let witness=try need(session.matchedStageCollisionWitness,"actual matched current Sunrise cache")
                    try require(witness.heightIDs==witness.collisionIDs&&witness.heightIDs==step.readout.physicsTileIDs&&witness.heightStoreInternalIDs.isEmpty&&witness.collisionStoreInternalIDs.isEmpty&&Set(witness.heightIDs).isSubset(of:Set([134,135,152,153,170,171,188,189]))&&witness.heightIDs.count<=4,"actual matched ramp cache, no fake support")
                    sunriseHalo.formUnion(witness.heightIDs)
                    let cp=try need(s.checkpointHistory,"actual source checkpoint history")
                    try require(cp.clock==s.pose.time&&abs(cp.clock-expected.clock)<1e-13,"actual source checkpoint clock tick \(tick)")
                    if let target=expected.point{let current=try need(cp.point,"actual source checkpoint point");try require(abs(current.x-target.x)<1e-10&&abs(current.z-target.z)<1e-10&&abs(current.azimuth-target.azimuth)<1e-10&&abs((current.s ?? .nan)-target.s)<1e-10,"exact source checkpoint point tick \(tick)")}
                    else{try require(cp.point==nil,"unexpected actual checkpoint seed")}
                    if row.rampID != nil || row.airborne{try require(cp.point==before.checkpointHistory?.point,"no ramp or airborne checkpoint seed")}
                    let vals=[b.x,b.z,b.altitude,b.azimuth,b.v,p.s,b.mx,b.mz,p.yawRate]
                    for (x,y) in zip(vals,row.pose.prefix(9)){let e=abs(x-y);try require(e<=max(2e-10,abs(y)*2e-12),"actual Sunrise body source residual tick \(tick)");residual=max(residual,e)}
                    let indices=[9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,29,30,31,32,33,34,35,36]
                    let actual=[max(0,b.altitude-b.kerbLift-s.ground.y),p.terrainFlight?.velocity ?? 0,p.grade,p.bank,p.airPitch,p.landAt,q.deflection,q.heaveRate,q.pitchRate,q.rollRate,q.bankRate,q.endRate,b.kerbLift,p.frontWheel,p.rearWheel,q.flightAngle,q.flightRate,q.tumbleRoll,q.tumblePitch,q.frontLoad,q.rearLoad,q.roll,q.pitch,a.wheelAngle,p.heading,p.slip,b.vx]
                    for (j,x) in zip(indices,actual){let y=row.pose[j],e=abs(x-y);try require(e<=max(2e-10,abs(y)*2e-12),"actual Sunrise support source residual tick \(tick)");sunriseSuspensionResidual=max(sunriseSuspensionResidual,e)}
                    for (x,y) in zip([s.ground.y,s.ground.gx,s.ground.gz],[row.groundY,row.groundGX,row.groundGZ]){try require(abs(x-y)<=2e-10,"actual original ramp floor")}
                    if s.ground.rampID==4&&sunriseRamp==0{sunriseRamp=tick}
                    if b.airborne && !before.pose.body.airborne{sunriseLaunch=tick;try require(p.terrainFlight?.origin == .sunrise,"actual source Sunrise launch")}
                    if !b.airborne && before.pose.body.airborne{sunriseLanding=tick;try require(p.terrainFlight?.origin == .sunrise,"actual source Sunrise landing")}
                    if b.airborne{sunriseAir+=1}
                }else {
                    let tape=try need(ordinary,"actual ordinary route tape"),q=tape.rows[i].state
                    if spec.keepNamed != nil {
                        let witness=try need(session.matchedStageCollisionWitness,"actual matched current named Keep cache")
                        // The tape records the original committed centre's mandatory
                        // 9 m support footprint, not native cache residency. The
                        // actual Stage admits the previous committed centre at a
                        // 17 m warm radius and retains compatible old neighbours.
                        // Verify both distinct contracts, never widen residency.
                        let prior=before.pose.body
                        let expectedResident=try CityHeliosAdmission.wanted(x:prior.x,z:prior.z,current:priorReadout.physicsTileIDs,scope:CityHeliosAdmission.Scope(archive:archive))
                        var mandatory=Set<Int>()
                        for dx in [-9.0,9.0]{for dz in [-9.0,9.0]{mandatory.insert(try CityTileGrid.owner(q.x+dx,q.z+dz))}}
                        let resident=step.readout.physicsTileIDs,sourceFootprint=tape.rows[i].sourceFootprint
                        try require(mandatory.sorted()==sourceFootprint&&mandatory.isSubset(of:Set(resident))&&expectedResident==resident&&resident.count<=4&&witness.heightIDs==witness.collisionIDs&&witness.heightIDs==resident&&witness.heightStoreInternalIDs.isEmpty&&witness.collisionStoreInternalIDs.isEmpty&&s.recoveryWarp==tape.initialWarp&&s.ground.kind == .terrain&&s.ground.rampID==nil,"actual named Keep required footprint and exact native warm residency \(spec.name) tick \(tick) expected \(expectedResident) actual \(resident) mandatory \(mandatory.sorted()) source \(sourceFootprint) warp \(String(describing:s.recoveryWarp)) ground \(s.ground.kind) ramp \(String(describing:s.ground.rampID))")
                    }
                    try require(step.due==1&&step.discarded==0&&s.ticks==tick&&id==q.owner&&s.pose.reverse==q.reverse&&s.pose.gear==q.gear&&b.airborne==q.airborne&&s.wallHistory.gameHits==q.hits&&s.streetHistory.total==q.streetTotal&&s.streetHistory.active.map(\.id)==q.streetActive&&s.trafficHistory?.destroyed==q.trafficDestroyed&&s.closePasses==q.closePasses&&session.physicalOwnerForHost==owner&&step.readout.physicsTileIDs.count<=4,"exact original discrete source and actual bounded local Stage tick")
                    for (a,b) in zip([b.x,b.z,b.altitude,b.azimuth,b.mx,b.mz,p.yawRate,p.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){let e=abs(a-b);try require(e.isFinite&&e<=1e-5,"unchanged prior actual Apple physical residual bound \(spec.name) \(tick)");residual=max(residual,e)}
                }
                visited.insert(id);try sample(tick,render:spec.draws.contains(tick),label:"\(tick)",semantic:spec.semantic.contains(tick))
                if spec.name=="north-spine"&&tick==5691 {
                    let previous=run,prior=try need(session.aggregateFaunaWitness(run:run),"actual wet history before pause")
                    try require(session.pause(run:run) && !session.presentationAvailable&&session.activeRun==nil,"explicit pause, no GPU/display permit")
                    run=try session.resume();try require(run != previous&&session.physicalOwnerForHost==owner,"same physical owner new run");try open();_=try need(session.advanceAggregateWet(seconds:0,run:run,raw:neutral),"same physical clock resumed source")
                    try sample(tick,render:true,label:"\(tick)-resume",semantic:false)
                    let resumed=try need(session.aggregateFaunaWitness(run:run),"actual reopened wet motion"),h0=prior.history,h1=resumed.history
                    try require(resumed.tick==prior.tick&&resumed.input.time==prior.input.time&&resumed.presentationIndex==0&&resumed.continuity != prior.continuity&&h0.scatter==h1.scatter&&h0.lastTime==h1.lastTime&&session.advanceAggregateWet(seconds:0,run:previous,raw:neutral)==nil,"original wet history survives a genuine camera rebase, old run refused")
                    oldRun=previous;phaseCuts+=1
                }
            }
            try require(session.readout.snapshot.ticks==spec.ticks && visited.contains(where:{!CityExpandedWorldDomain.extended48.tileIDs.contains($0)}),"actual full route crossed beyond old48")
            if spec.sunrise {
                try require(sunriseRamp==462&&sunriseLaunch==540&&sunriseLanding==996&&sunriseAir==456&&sunriseHalo==Set([134,135,152,153,170,171,188,189])&&sunriseDraws.map{$0["tick"] as! Int}==spec.draws.sorted(),"actual original Sunrise ramp/flight/landing and exact shared scene samples")
                let rampDraws=sunriseDraws.filter{let tick=$0["tick"] as! Int;return (462...539).contains(tick)&&(($0["source"] as! [String:Any])["selectedRampIndices"] as! Int)>0}
                try require(!rampDraws.isEmpty,"actual original kind3 ramp exists in accepted shared scene draw ranges before launch")
                sunriseReceipt=["namedArrival":[6,-189,Double.pi],"namedArrivalSamePhysicalOwner":true,"rampEntry":sunriseRamp,"takeoff":sunriseLaunch,"landing":sunriseLanding,"airborneTicks":sunriseAir,"postLandingTicks":120,"matchedHalo":sunriseHalo.sorted(),"ticks":1116,"maxBodyResidual":residual,"maxSuspensionResidual":sunriseSuspensionResidual,"maxVisualResidual":sunriseVisualResidual,"authoredRampIndices":rampWords.count,"sourceCheckpointSHA":"568d4d57529f394ae14830255151cc368851bad75dc4ad05c667ecea26c43220","actualSharedSceneDraws":sunriseDraws]
                print("AGGREGATE_ACTUAL_SUNRISE_ROUTE_PASS ramp=\(sunriseRamp) launch=\(sunriseLaunch) landing=\(sunriseLanding) air=\(sunriseAir) actualSceneSamples=\(sunriseDraws.count) actualDrawnRampSamples=\(rampDraws.count)")
            }
            if let named=spec.keepNamed {
                let actual=keepDraws.filter{($0["route"] as? String)==spec.name}
                try require(actual.map{$0["tick"] as! Int}==spec.draws.sorted()&&actual.contains{($0["selectedColliderSerials"] as! [Int]).contains(780)&&($0["drawCounts"] as! [Int])[0]>0},"true original model of physical collider780 selected and drawn on actual registered named route")
                if named == .moonchalk {
                    let b=session.readout.snapshot.pose.body,serial=try need(r.keep.source.colliders.first{$0.serial==780},"exact original physical Keep collider780"),d=hypot(b.x-serial.x,b.z-serial.z)
                    try require(try CityTileGrid.owner(b.x,b.z)==266&&d<40&&d>36&&actual.last.map{($0["selectedColliderSerials"] as! [Int]).contains(780)&&($0["drawCounts"] as! [Int])[0]>0}==true,"actual continuous original drive reaches source collider780 near owner266 and draws genuine original mesh")
                    print("AGGREGATE_ACTUAL_KEEP_NEAR_COLLIDER serial=780 owner=266 distance=\(d) actualSharedScene=true")
                }
            }
            if let plan=northPlan{
                let selected=northDraws.filter{($0["route"] as? String)==spec.name}
                let seam=try need(northWrap,"actual torus wrap")
                try require(northCenters==plan.centerEntries&&spec.ticks-seam==plan.postWrapTicks&&selected.map{$0["tick"] as! Int}==plan.frames.map(\.tick)&&northWords==spec.ticks*18&&sourceSamples==spec.ticks+1&&northDuplicate==selected.count&&northStale>0&&northStaleGPU==1,"actual every selected north frame and continuous source body/clock/history")
                let b=session.readout.snapshot.pose.body
                northReceipts.append(["route":spec.name,"typedNamedArrival":spec.north=="west" ? "vault":"orbital-original-start","sourceTicks":spec.ticks,"tapeSHA":spec.digest,"sourceWords":northWords,"exactWords":northExact,"maxResidual":residual,"centerEntries":northCenters,"wrapTick":seam,"postWrapTicks":spec.ticks-seam,"endX":b.x,"endZ":b.z,"distance":session.readout.snapshot.pose.s,"actualDraws":selected.count,"sourceCallbacks":sourceSamples,"duplicateSourceRefusals":northDuplicate,"priorStaleSourceRefusals":northStale,"actualStaleGPURefusals":northStaleGPU])
            }
            if spec.recover {
                let prior=try need(session.aggregateFaunaWitness(run:run),"actual history before Recover"),old=run,before=session.readout.snapshot
                let recovered=try session.recover(run:run);try require(recovered.phase == .paused(.recovered)&&recovered.snapshot.ticks==before.ticks&&recovered.snapshot.pose.time==before.pose.time&&session.physicalOwnerForHost==owner&&session.activeRun==nil,"actual same-session Recover")
                run=try session.resume();try open();_=try need(session.advanceAggregateWet(seconds:0,run:run,raw:neutral),"recover baseline");try sample(before.ticks,render:true,label:"\(before.ticks)-recover",semantic:false)
                let next=try need(session.aggregateFaunaWitness(run:run),"recover actual source history")
                try require(next.tick==prior.tick&&next.input.time==prior.input.time&&next.presentationIndex==0&&next.continuity != prior.continuity&&session.advanceAggregateWet(seconds:0,run:old,raw:neutral)==nil,"actual Recover rebase preserves physical clock; old source cannot reopen");phaseCuts+=1
            }
            _=oldRun
            try require(session.pause(run:run) && !session.presentationAvailable,"no actual display claim")
            if north != nil,let old=lastSource{try require(!session.acceptsAsterionSource(old)&&session.advanceAggregateWet(seconds:0,run:run,raw:neutral)==nil,"actual retired source and run refused")}
            try session.retire();try require(session.readout.physicsHeightBytes==0,"actual cache retirement")
            let traceFile=out.appendingPathComponent("\(spec.name)-source-callbacks.json");try json(callbacks).write(to:traceFile)
            routeReceipts.append(["route":spec.name,"tapeSHA":spec.digest,"ticks":spec.ticks,"sourceCallbacks":sourceSamples,"visited":visited.sorted(),"maxPhysicalResidual":residual,"callbackSHA":sha(try Data(contentsOf:traceFile))]);print("AGGREGATE_ACTUAL_BROAD_ROUTE_PASS \(spec.name) ticks=\(spec.ticks) callbacks=\(sourceSamples) ownerCount=\(visited.count)")
        }
        try require(positiveWet>0&&positiveDry>0&&gpuFrames>0&&phaseCuts>=4&&routeReceipts.count==allRoutes.count&&sourceRoutes.count==8&&northReceipts.count==2&&northDraws.count==146&&northUnion==Set(NorthCorridorWitness.scopes)&&sunriseReceipt != nil&&keepArrivals.count==2&&keepDraws.count==9,"actual broad dry/wet/source lifecycle gate")
        let northReceipt:[String:Any]=["privateScene144":true,"productSelection":136,"sourceArchiveSHA":NorthCorridorWitness.archiveSHA,"recipeSHA":NorthCorridorWitness.recipeSHA,"newCenters":northUnion.sorted(),"productFactoryRefused144":true,"actualOldRefusals":actualOldNegatives,"actualPearlRefusals":actualPearlNegative,"actualRoutes":northReceipts,"actualSharedSceneDraws":northDraws,"actualDrawCount":northDraws.count]
        let receipt:[String:Any]=["schema":1,"sourceGraph":sourceGraph,"actualApple":true,"physicalIPhone":false,"oneExistingSharedPass":true,"compileFlags":["-fno-fast-math"],"productShaderSHA":"0de6f97ff011cc1cd8a10fb8adc39ee4281771b629fab903ac868dc9b2e711c6","semanticShaderSHA":"2d8ddd1c84587877957a790d3e9b0bba0d944b1d4bd6612fd65bd74f949f7a38","assetSHA":"2293bdae0bedc9ac33d2927adf2b2c5a453c08ee29720c097f390df8d312e110","strictCrossAPI":"FAILED","priorStrictArtifactSHA":"240d6df4f5f15eef2b2dd1df0f00799dcc43be8836ae965b1b5ab4435006efc6","device":d.name,"cases":cases,"leaves":leaves,"routes":routeReceipts,"gpuFrames":gpuFrames,"actualDry":positiveDry,"actualWet":positiveWet,"phaseCuts":phaseCuts,"sunrise":sunriseReceipt!,"keep":["namedArrivals":keepArrivals,"actualSharedSceneDraws":keepDraws,"resourceManifestSHA":CityOriginalKeepSource.manifestSHA,"meshSHA":CityOriginalKeepSource.meshSHA,"auraSHA":CityOriginalKeepSource.auraSHA,"actualColliderSerials":r.keep.source.colliders.map(\.serial)],"north":northReceipt,"productActivated":false,"releaseQualified":false]
        try json(receipt).write(to:out.appendingPathComponent("ACTUAL-AGGREGATE-RECEIPT.json"));print("AGGREGATE_WET_APPLE_ACTUAL_SCENE_COMPLETE sourceGraph=\(sourceGraph) routes=\(routeReceipts.count) gpuFrames=\(gpuFrames) noProduct=true")
    }
}
