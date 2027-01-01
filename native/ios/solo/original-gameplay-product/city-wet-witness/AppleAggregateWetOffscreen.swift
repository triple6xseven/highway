import Foundation
import Metal
import CryptoKit

private enum GateFailure:Error {case message(String)}
private func require(_ value:Bool,_ what:String)throws{if !value{throw GateFailure.message(what)}}
private func need<T>(_ value:T?,_ what:String)throws->T{guard let x=value else{throw GateFailure.message(what)};return x}
private func sha(_ d:Data)->String{SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
private struct OriginalTape:Decodable {
    struct State:Decodable{let x,z,y,a,mx,mz,yaw,s:Double,owner,gear:Int;let reverse,airborne:Bool;let ground:String;let hits,streetTotal,trafficDestroyed,closePasses:Int;let streetActive:[Int]}
    struct Row:Decodable{let command:PassAssistCommand,state:State;let sourceFootprint:[Int]}
    let label,sourceRevision,sourceTree:String;let sourceNoTravel:Bool;let rows:[Row]
}
@main @MainActor enum AppleAggregateWetOffscreen {
    struct Route {let name,digest:String,ticks:Int;let draws,semantic:Set<Int>;let recover:Bool}
    struct Target {let color,depth:MTLTexture,tag:MTLTexture?}
    struct Resources {
        let legacy:CityStageAssets,physical:CityHeliosProductAssets,composed:CityComposedVisualResources,facades:CityHeliosFacadeSupplement,placements:CityX44StreetPlacements,horizon:CitySkylineVisualResources,obstacles:Data,crest:CityCrestVisualSupport
        let population:CityAsterionPopulationAssets,core:CityAsterionSceneMetal.CoreAssets,libraries:CityAsterionSceneMetal.CoreLibraries,decoration:CityAsterionSceneMetal.DecorationAssets,fauna:CityOriginalReefFaunaResources
    }
    static let sourceRoutes:[Route]=[
        .init(name:"alt223",digest:"c404306eff6dc6103703f73430c8b4934ee5a33599203fd47c10c4a5751228e2",ticks:5935,draws:[0,3801,3891,4500,5000,5087,5935],semantic:[0],recover:false),
        .init(name:"helios-west-152",digest:"bd9291b78cafa41c185f8c765afd9dafbbb824229ea4ddb6de76c7c80bb73788",ticks:2522,draws:[0,2058,2122,2400,2522],semantic:[],recover:true),
        .init(name:"north-spine",digest:"d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914",ticks:12582,draws:[0,3855,3856,5034,5456,5457,5463,5470,5480,5488,5533,5574,5615,5677,5691,10000,12582],semantic:[5691],recover:true),
        .init(name:"west-lateral",digest:"6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb",ticks:12783,draws:[0,3855,3856,5457,5463,5488,5574,5691,9356,9357,12687,12688,12783],semantic:[12783],recover:true),
        .init(name:"west-bridge",digest:"b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4",ticks:14767,draws:[0,7541,7542,12161,12619,12620,12626,12654,12701,12745,12788,12855,12869,14486,14487,14767],semantic:[12869,14767],recover:true)]
    static func main()throws {
        let a=CommandLine.arguments;try require(a.count==6&&a[5].count==64,"usage: aggregate original resources, authentic source tapes, compiled mac metallibs, results, verified product source graph");let sourceGraph=a[5]
        let root=URL(fileURLWithPath:a[1]),tapes=URL(fileURLWithPath:a[2]),libs=URL(fileURLWithPath:a[3]),out=URL(fileURLWithPath:a[4],isDirectory:true)
        try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let d=try need(MTLCreateSystemDefaultDevice(),"actual Apple device"),queue=try need(d.makeCommandQueue(),"one actual command queue")
        let names=["Terrain","Buildings","Traffic","Street","Skyline","Player","Sky","Palm","Parked","Landmarks","BuildingGlow","BiomeAir","default","ReefBoundary","BuildingsReef","CityParkedTrafficReef","CityReefGardenManta","CityReefWraith","CityReefParticulate","CityReefShoal","CityReefWhale","WhaleSemantic"]
        var libraries=[String:MTLLibrary]()
        for n in names{libraries[n]=try d.makeLibrary(URL:libs.appendingPathComponent(n+".metallib"))}
        func lib(_ n:String)throws->MTLLibrary{try need(libraries[n],"authenticated compiled \(n)")}
        let domain=CityExpandedWorldDomain.observed136
        try require(domain.available&&CityExpandedWorldDomain.product != .observed136&&CityTileGrid.asterionSceneIDs==domain.tileIDs,"private test domain only; product flag remains off")
        let rootComposed=root.appendingPathComponent("CityComposedVisualAssetsV1"),composed=try CityComposedVisualResources.load(root:rootComposed),legacy=try CityPracticeResourceBundle.load(root:rootComposed.appendingPathComponent("CityPracticeAssets"))
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        let receipt=try need(physical.matchedCollisionReceipt,"exact actual matched collision"),archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot,matchedCollision:receipt)
        try require(archive.tileIDs==domain.tileIDs&&archive.tileIDs.count==136,"actual physical136 archive")
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings")),facades=try CityHeliosFacadeSupplement.loadProductAsterion(base:base,bundleRoot:root)
        try require(facades.ranges.count==324,"all original facade owners")
        let skyRoot=root.appendingPathComponent("CityAdvancedSkyX33"),sky=try CityAdvancedSkyGeometry.load(positions:Data(contentsOf:skyRoot.appendingPathComponent("SkyPositions.bin")),indices:Data(contentsOf:skyRoot.appendingPathComponent("SkyIndices.bin")))
        let horizon=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline")),palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),archive:archive),parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:try CityTrafficRegistry(data:physical.registry))
        let placement=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements")),palmPack=try CityAdvancedPalmMetal.loadPack(palmDescriptor:legacy.stageAssets.palmDescriptor,packageRoot:legacy.stageAssets.palmPackageRoot)
        let obstacle=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json")),landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json"))),glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let decoration=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let lookRoot=root.appendingPathComponent("ZxcAppearanceStockV1"),folder=lookRoot.appendingPathComponent("vehicles/zxc-mobile"),manifest=try Data(contentsOf:lookRoot.appendingPathComponent("catalog.json"))
        try require(sha(manifest)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81","actual stock appearance catalog")
        let store=try ZxcAccessoryKitStore(manifest:manifest,root:lookRoot,device:d,library:lib("default"),color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1,renderMode:.boundOpaqueOnly),descriptor=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),factory=try NativeVehicleFinish.stock(vehicleID:31),appearance=try ZxcAppearanceSelectionOwner(store:store,initial:descriptor,projectedPixels:512,finish:factory,allowOriginalStripe:true)
        let forest=try CityOriginalForestResources.load(root:root.appendingPathComponent(CityOriginalForestResources.directory),archive:archive),fauna=try CityOriginalReefFaunaResources.load(root:root.appendingPathComponent(CityOriginalReefFaunaResources.directory))
        let crest=try CityCrestVisualSupport.load(base:folder.appendingPathComponent("geometry.json"),sidecar:folder.appendingPathComponent("materials.json"),catalogRoot:lookRoot)
        var population=CityAsterionPopulationAssets(facades:facades,skyline:horizon,palms:palms,parked:parked,appearance:appearance,decoration:decoration);population.forest=forest
        var core=CityAsterionSceneMetal.CoreAssets(sky:sky,palm:palmPack,palmCatalogue:palms,parked:parked,zxcBase:folder.appendingPathComponent("geometry.json"),zxcSidecar:folder.appendingPathComponent("materials.json"));core.forest=forest;core.fullOriginalInk=try CityOriginalInkResource.load(root:root.appendingPathComponent(CityOriginalInkResource.directory));core.reefEffects=try CityOriginalReefEffectsResources.load(root:root.appendingPathComponent(CityOriginalReefEffectsResources.directory));core.reefFauna=fauna
        var coreLibraries=try CityAsterionSceneMetal.CoreLibraries(player:lib("Player"),sky:lib("Sky"),palm:lib("Palm"),parked:lib("Parked"));coreLibraries.reefFacadeLibrary=try lib("BuildingsReef");coreLibraries.reefParkedLibrary=try lib("CityParkedTrafficReef");coreLibraries.reefGardenLibrary=try lib("CityReefGardenManta");coreLibraries.reefWraithLibrary=try lib("CityReefWraith");coreLibraries.reefParticulateLibrary=try lib("CityReefParticulate");coreLibraries.reefShoalLibrary=try lib("CityReefShoal");coreLibraries.reefWhaleLibrary=try lib("CityReefWhale")
        var decor=try CityAsterionSceneMetal.DecorationAssets(data:decoration,landmarkLibrary:lib("Landmarks"),glowLibrary:lib("BuildingGlow"),airLibrary:lib("BiomeAir"));decor.reefBoundaryLibrary=try lib("ReefBoundary")
        let r=Resources(legacy:legacy.stageAssets,physical:physical,composed:composed,facades:facades,placements:placement,horizon:horizon,obstacles:obstacle,crest:crest,population:population,core:core,libraries:coreLibraries,decoration:decor,fauna:fauna)
        func makeGPU()throws->CityAsterionSceneMetal {
            let upload=try need(queue.makeCommandBuffer(),"actual immutable resource upload")
            let gpu=try CityAsterionSceneMetal(queue:queue,upload:upload,resources:r.composed,facades:r.facades,placements:r.placements,distant:r.horizon,terrainLibrary:lib("Terrain"),facadeLibrary:lib("Buildings"),trafficLibrary:lib("Traffic"),streetLibrary:lib("Street"),skylineLibrary:lib("Skyline"),coreAssets:r.core,coreLibraries:r.libraries,decorationAssets:r.decoration)
            try gpu.configureAggregateWhale(resources:r.fauna,library:lib("WhaleSemantic"));upload.commit();upload.waitUntilCompleted();try require(upload.status == .completed&&upload.error==nil,"actual upload terminal");return gpu
        }
        var leaves=[String:String](),cases=[[String:Any]](),routeReceipts=[[String:Any]](),gpuFrames=0,positiveWet=0,positiveDry=0,phaseCuts=0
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
        func counts(_ n:CityAsterionSceneMetal.Counts)->[Int]{[n.terrain,n.facade,n.street,n.traffic,n.skyline,n.streetGlow,n.omittedDynamicIndices,n.player,n.sky,n.palms,n.parked,n.optics,n.rail,n.relic,n.building,n.air,n.dynamicIndices,n.pine,n.reefBoundary,n.reefGarden,n.reefGliders,n.reefWraithFar,n.reefWraithNear,n.reefDust,n.reefPlankton,n.reefWhale,n.reefShoal]}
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
        for spec in sourceRoutes {
            let tapeData=try Data(contentsOf:tapes.appendingPathComponent(spec.name+".json"));try require(sha(tapeData)==spec.digest,"exact original route tape \(spec.name)")
            let tape=try JSONDecoder().decode(OriginalTape.self,from:tapeData);try require(tape.label==spec.name&&tape.sourceRevision==CityTileGrid.sourceRevision&&tape.sourceTree==CityTileGrid.sourceTree&&tape.sourceNoTravel&&tape.rows.count==spec.ticks,"original route identity")
            let session=try CityHeliosProductSession.qualifyAggregateWetOffscreen(r.legacy,physical:r.physical,domain:domain),owner=session.physicalOwnerForHost,gpu=try makeGPU()
            _=try need(session.handlers(),"actual Stage input handlers");try require(session.confirmAttachment(true),"actual host attachment");session.setFocused(true);session.certifyLayout(true)
            var run=try session.resume();try require(!session.presentationAvailable&&session.readout.snapshot.ticks==0,"actual initial physical-only run")
            func open()throws{try require(try session.openAsterionSource(run:run,terrain:r.composed.terrain,obstacles:r.obstacles,population:r.population,crestSupport:r.crest),"actual selected Stage source")}
            try open()
            var callbacks=[[String:Any]](),visited=Set<Int>(),residual=0.0,lastSource:CityAsterionSourceFrame?,oldRun=run,sourceSamples=0
            func sample(_ tick:Int,render:Bool,label:String,semantic:Bool)throws {
                let before=session.readout
                if let old=lastSource{try require(!session.acceptsAsterionSource(old),"retired prior source cannot be accepted")}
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
                    // New route geometry cannot use the original unsupported
                    // Keep family. This conservative source proof is applied
                    // only beyond the previously shipped48 scope; no claim
                    // that old48 has complete Keep parity either.
                    if !CityExpandedWorldDomain.extended48.tileIDs.contains(env.owner){try require(!(try CityOriginalKeepAbsence.requiresVisualOwner(x:p.input.x,z:p.input.z)),"actual new route requires unsupported Keep visual owner")}
                    var firstTrace:[String:Any]?,firstCounts:[Int]?,firstDigest:String?,planeNames=[String:[String:String]](),inputNames:[String:String]?,sourceName="",whaleCount=0,coverage=0
                    let modes=semantic ? ["A0","B0","B1","A1"]:["A0"]
                    for mode in modes {
                        gpu.setAggregateWhaleReplay(mode.hasPrefix("B"))
                        let cmd=try need(queue.makeCommandBuffer(),"actual whole-scene command"),full=try target(w,h)
                        let n=try gpu.encode(p,authority:authority,run:traffic,command:cmd,color:full.color,depth:full.depth,current:current)
                        let trace=try need(gpu.aggregateFaunaTrace(),"actual prepared source matrix/order receipt"),c=counts(n)
                        try require(current()&&n.terrain==p.terrain.batches.count&&n.terrain>0&&n.facade==p.facadeRows.count&&n.sky==1&&n.player>=5&&n.reefBoundary==(env.pressureWall ? 1:0)&&n.reefDust==(env.shoalOuter ? 1:0)&&n.reefPlankton==(env.reef ? 1:0),"actual original source layers/counts, no missing draw")
                        if let prior=firstTrace,let old=firstCounts{try require(try json(prior)==json(trace)&&old==c,"actual immutable source draw/matrix repeat")}else{firstTrace=trace;firstCounts=c;whaleCount=trace["whaleCount"] as! Int}
                        if semantic {
                            var targets:[(String,MTLTexture)]=[("color",full.color),("depth",full.depth)]
                            func isolated(_ prefix:String,tag:Bool,control:WhaleSemanticCapture.IsolatedControl)throws {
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
                        }
                        gpuFrames+=1
                    }
                    let trace=try need(firstTrace,"actual source trace"),drawCounts=try need(firstCounts,"actual source draw counts")
                    callbacks.append(motionJSON(motion,draw:true,trace:trace));sourceSamples+=1
                    if env.rawDepth>0{positiveWet+=1}else{positiveDry+=1}
                    if semantic {
                        let source=try json(frameJSON(p,motion:motion,trace:trace,drawCounts:drawCounts)),sourceSHA=sha(source);sourceName=try write(source,"\(spec.name)-\(label)-source.json",semantic:true)
                        var c:[String:Any]=["id":"\(spec.name)-\(label)","route":spec.name,"tick":tick,"actualCurrentStage":true,"sourceSHA":sourceSHA,"productReplaySourceSHA":sourceSHA,"semanticReplaySourceSHA":sourceSHA,"sourcePacket":sourceName,"width":w,"height":h,"instances":whaleCount,"primitiveIndexCount":4128,"cull":"none","depth":"lessEqualWrite","blend":"normalStraightAlpha","sampleCount":1,"whaleDraws":whaleCount>0 ? 1:0,"minusFiveOrder":trace["minusFiveOrder"]!,"planes":planeNames,"isolatedWhalePixels":coverage,"expectVisible":coverage>0];if let inputNames{c["inputs"]=inputNames};cases.append(c)
                    }
                    print("AGGREGATE_ACTUAL_SCENE route=\(spec.name) label=\(label) tick=\(tick) owner=\(env.owner) depth=\(env.rawDepth) draws=\(drawCounts) nativeRaw=\(firstDigest ?? "semantic-planes")")
                    return current()
                }
                try require(accepted==true&&session.readout==before && !session.presentationAvailable,"one actual Stage scene attempt without physical/cache/presentation mutation")
                try require(try session.withAsterionScene(f){_,_,_,_ in true}==nil,"duplicate source refused");lastSource=f
            }
            let initial=try need(session.advanceAggregateWet(seconds:0,run:run,raw:neutral),"actual baseline callback");try require(initial.committed==0,"baseline no invented tick")
            try sample(0,render:true,label:"0",semantic:spec.semantic.contains(0))
            for (i,row) in tape.rows.enumerated(){
                let tick=i+1,step=try need(session.advanceAggregateWet(seconds:TickClock.stepSeconds,run:run,raw:row.command),"actual tape step"),s=step.readout.snapshot,p=s.pose,b=p.body,q=row.state,id=try CityTileGrid.owner(b.x,b.z)
                guard step.committed==1 else{throw GateFailure.message("actual broad refusal \(spec.name) tick \(tick) \(String(describing:session.routeStopEvidence))")}
                try require(step.due==1&&step.discarded==0&&s.ticks==tick&&id==q.owner&&s.pose.reverse==q.reverse&&s.pose.gear==q.gear&&b.airborne==q.airborne&&s.wallHistory.gameHits==q.hits&&s.streetHistory.total==q.streetTotal&&s.streetHistory.active.map(\.id)==q.streetActive&&s.trafficHistory?.destroyed==q.trafficDestroyed&&s.closePasses==q.closePasses&&session.physicalOwnerForHost==owner&&step.readout.physicsTileIDs.count<=4,"exact original discrete source and actual bounded local Stage tick")
                for (a,b) in zip([b.x,b.z,b.altitude,b.azimuth,b.mx,b.mz,p.yawRate,p.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){let e=abs(a-b);try require(e.isFinite&&e<=1e-5,"unchanged prior actual Apple physical residual bound \(spec.name) \(tick)");residual=max(residual,e)}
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
            if spec.recover {
                let prior=try need(session.aggregateFaunaWitness(run:run),"actual history before Recover"),old=run,before=session.readout.snapshot
                let recovered=try session.recover(run:run);try require(recovered.phase == .paused(.recovered)&&recovered.snapshot.ticks==before.ticks&&recovered.snapshot.pose.time==before.pose.time&&session.physicalOwnerForHost==owner&&session.activeRun==nil,"actual same-session Recover")
                run=try session.resume();try open();_=try need(session.advanceAggregateWet(seconds:0,run:run,raw:neutral),"recover baseline");try sample(before.ticks,render:true,label:"\(before.ticks)-recover",semantic:false)
                let next=try need(session.aggregateFaunaWitness(run:run),"recover actual source history")
                try require(next.tick==prior.tick&&next.input.time==prior.input.time&&next.presentationIndex==0&&next.continuity != prior.continuity&&session.advanceAggregateWet(seconds:0,run:old,raw:neutral)==nil,"actual Recover rebase preserves physical clock; old source cannot reopen");phaseCuts+=1
            }
            _=oldRun
            try require(session.pause(run:run) && !session.presentationAvailable,"no actual display claim");try session.retire();try require(session.readout.physicsHeightBytes==0,"actual cache retirement")
            let traceFile=out.appendingPathComponent("\(spec.name)-source-callbacks.json");try json(callbacks).write(to:traceFile)
            routeReceipts.append(["route":spec.name,"tapeSHA":spec.digest,"ticks":spec.ticks,"sourceCallbacks":sourceSamples,"visited":visited.sorted(),"maxPhysicalResidual":residual,"callbackSHA":sha(try Data(contentsOf:traceFile))]);print("AGGREGATE_ACTUAL_BROAD_ROUTE_PASS \(spec.name) ticks=\(spec.ticks) callbacks=\(sourceSamples) ownerCount=\(visited.count)")
        }
        try require(positiveWet>0&&positiveDry>0&&gpuFrames>0&&phaseCuts>=4&&routeReceipts.count==sourceRoutes.count,"actual broad dry/wet/source lifecycle gate")
        let receipt:[String:Any]=["schema":1,"sourceGraph":sourceGraph,"actualApple":true,"physicalIPhone":false,"oneExistingSharedPass":true,"compileFlags":["-fno-fast-math"],"productShaderSHA":"0de6f97ff011cc1cd8a10fb8adc39ee4281771b629fab903ac868dc9b2e711c6","semanticShaderSHA":"2d8ddd1c84587877957a790d3e9b0bba0d944b1d4bd6612fd65bd74f949f7a38","assetSHA":"2293bdae0bedc9ac33d2927adf2b2c5a453c08ee29720c097f390df8d312e110","strictCrossAPI":"FAILED","priorStrictArtifactSHA":"240d6df4f5f15eef2b2dd1df0f00799dcc43be8836ae965b1b5ab4435006efc6","device":d.name,"cases":cases,"leaves":leaves,"routes":routeReceipts,"gpuFrames":gpuFrames,"actualDry":positiveDry,"actualWet":positiveWet,"phaseCuts":phaseCuts,"productActivated":false,"releaseQualified":false]
        try json(receipt).write(to:out.appendingPathComponent("ACTUAL-AGGREGATE-RECEIPT.json"));print("AGGREGATE_WET_APPLE_ACTUAL_SCENE_COMPLETE sourceGraph=\(sourceGraph) routes=\(routeReceipts.count) gpuFrames=\(gpuFrames) noProduct=true")
    }
}
