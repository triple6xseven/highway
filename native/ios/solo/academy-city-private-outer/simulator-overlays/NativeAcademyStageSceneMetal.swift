#if canImport(MetalKit) && canImport(CryptoKit) && HIGHWAY_NATIVE_SWITCHBACK_SOURCE && HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
import Foundation
import MetalKit
import CryptoKit
import QuartzCore
import simd
#if HIGHWAY_NATIVE_ACADEMY_PRODUCT
#error("Current private witness camera is not original Academy product qualification; do not activate public menu")
#endif
#if HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS
    #if !targetEnvironment(simulator) || !HIGHWAY_NATIVE_ACADEMY_UI_WITNESS || !HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS || !HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA || !HIGHWAY_CITY_CLOSE_CHASE_SOURCE
    #error("Actual Academy outer menu witness is simulator-only, never product authority")
    #endif
#endif

/// Genuine packaged source files; no fixture-generated replacement road,
/// unverified static car, menu preview renderer or alternative clock. Exact
/// content must be checked before native Stage preparation.
@MainActor struct NativeAcademyStageResources {
    private struct Wire:Decodable {
        struct Row:Decodable {let id,path,residency,sha256:String;let bytes:Int}
        struct Horizon:Decodable {let id,name,sha256:String;let bytes:Int}
        let schema,sourceTree,catalogSHA256,noiseSHA256:String
        let horizon:[Horizon],active:[Row],additionalBytes:Int,productActivation:Bool
    }
    let showroom,extra,fleet,vehicleBase,vehicleMaterials,sceneLibrary,fleetLibrary:URL
    private init(showroom:URL,extra:URL,fleet:URL,vehicleBase:URL,vehicleMaterials:URL,sceneLibrary:URL,fleetLibrary:URL) {
        self.showroom=showroom;self.extra=extra;self.fleet=fleet;self.vehicleBase=vehicleBase;self.vehicleMaterials=vehicleMaterials;self.sceneLibrary=sceneLibrary;self.fleetLibrary=fleetLibrary
    }
    static func checked(_ url:URL,limit:Int,digest:String)throws->Data {
        guard limit>0,limit<=4*1024*1024 else{throw SwitchbackSceneMetal.Failure.incompatibleResource}
        let a=try FileManager.default.attributesOfItem(atPath:url.path)
        guard a[.type] as? FileAttributeType == .typeRegular,let n=a[.size] as? NSNumber,n.int64Value>0,n.int64Value<=Int64(limit)else{throw SwitchbackSceneMetal.Failure.incompatibleResource}
        let raw=try Data(contentsOf:url,options:.mappedIfSafe)
        guard raw.count==n.intValue,SoloHighwaySceneryFiles.sha256(raw)==digest else{throw SwitchbackSceneMetal.Failure.incompatibleResource}
        return raw
    }
    static func resolve(bundle:Bundle = .main)throws->Self {
        guard let root=bundle.resourceURL,let base=bundle.url(forResource:"ZxcMobile",withExtension:"json"),
              let side=bundle.url(forResource:"ZxcMobile.materials",withExtension:"json"),
              let scene=bundle.url(forResource:"SwitchbackScene",withExtension:"metallib"),
              let legacy=bundle.url(forResource:"OriginalFleetPreview",withExtension:"metallib")else{throw SwitchbackSceneMetal.Failure.incompatibleResource}
        let showroom=root.appendingPathComponent("OriginalShowroomV1",isDirectory:true),extra=root.appendingPathComponent("SwitchbackAdditionalV1",isDirectory:true),fleet=root.appendingPathComponent("FleetStockV1",isDirectory:true)
        let manifest=try checked(extra.appendingPathComponent("switchback-resources.json"),limit:65536,digest:SwitchbackSceneMetal.resourceManifestSHA)
        let w=try JSONDecoder().decode(Wire.self,from:manifest)
        guard w.schema=="switchback-mobile-scene-v1",w.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf",!w.productActivation,w.active.count==22,w.additionalBytes==599468,w.horizon.count==5 else{throw SwitchbackSceneMetal.Failure.incompatibleResource}
        let catalog=try SoloHighwaySceneryCatalog.checked(checked(showroom.appendingPathComponent("scenery.json"),limit:262144,digest:w.catalogSHA256),sha256:SoloHighwaySceneryFiles.sha256)
        var seen=Set<String>()
        for item in w.active {
            let d=try catalog.descriptor(id:item.id)
            guard item.sha256==d.sha256,item.bytes==d.bytes,item.path=="meshes/"+d.sha256+".bin",["existing-original-showroom","additional-original-source-mesh"].contains(item.residency)else{throw SwitchbackSceneMetal.Failure.incompatibleResource}
            let location=item.residency=="existing-original-showroom" ? showroom:extra
            let raw=try checked(location.appendingPathComponent(item.path),limit:item.bytes,digest:item.sha256)
            _=try catalog.validate(bytes:raw,id:item.id,sha256:SoloHighwaySceneryFiles.sha256)
            if item.residency=="additional-original-source-mesh"{seen.insert(item.sha256)}
        }
        guard seen.count==14 else{throw SwitchbackSceneMetal.Failure.incompatibleResource}
        for h in w.horizon{_=try checked(showroom.appendingPathComponent(h.name),limit:h.bytes,digest:h.sha256)}
        _=try checked(showroom.appendingPathComponent("noise.rgba"),limit:1048576,digest:w.noiseSHA256)
        _=try checked(base,limit:4*1024*1024,digest:"3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca")
        _=try checked(side,limit:4*1024*1024,digest:"26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd")
        let stock=try FleetStockCatalog.checked(checked(fleet.appendingPathComponent("fleet.json"),limit:196608,digest:FleetStockCatalog.expectedSHA256),sha256:FleetStockFiles.sha256)
        let kaido=stock.vehicles[1]
        guard kaido.vehicleID==1,kaido.name=="Kaido" else{throw FleetStockError.vehicle}
        for digest in [kaido.body,kaido.closeWheel,kaido.optic] {
            guard let d=stock.assets[digest]else{throw FleetStockError.descriptor}
            _=try checked(fleet.appendingPathComponent("meshes").appendingPathComponent(digest+".bin"),limit:d.byteCount,digest:digest)
        }
        _=try checked(fleet.appendingPathComponent("plate-manifest.json"),limit:4096,digest:"00c5f4583ffaf9ecdc147a80fa591e18f63342b3344d0d1d0d64c35898e698d7")
        _=try checked(fleet.appendingPathComponent("plate-alpha.bin"),limit:196608,digest:"9fd6730e471d57e1214363f6e20cde18e1f672ccc716ddc43c8497589a90c4f2")
        // Real library validity is checked again by the one actual Stage
        // device constructor. No command queue/texture/pipeline allocated
        // in the menu readiness check.
        for url in [scene,legacy]{
            let f=try FileHandle(forReadingFrom:url);defer{try? f.close()}
            guard try f.read(upToCount:4)==Data("MTLB".utf8)else{throw SwitchbackSceneMetal.Failure.incompatibleResource}
        }
        return .init(showroom:showroom,extra:extra,fleet:fleet,vehicleBase:base,vehicleMaterials:side,sceneLibrary:scene,fleetLibrary:legacy)
    }
    /// The current selected graph deliberately does not enable public offers.
    /// Source camera and actual Apple application Stage qualification need a
    /// separate integrated promotion. A standalone Metal pass cannot mint it.
    static func productOfferReady(bundle:Bundle = .main)->Bool {
        #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS
        return witnessQualifiedResources(bundle:bundle)
        #else
        _=bundle
        return false
        #endif
    }
    #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS
    /// The actual outer test exercises a genuine source-resource preflight;
    /// no MTL command queue, texture, pipeline, Stage or private menu bypass.
    /// Every existing actual Stage constructor entry point must be present.
    /// A valid but foreign MTLB header is insufficient.
    private static func witnessQualifiedResources(bundle:Bundle)->Bool {
        guard let r=try? resolve(bundle:bundle),
              let slice=bundle.url(forResource:"ZxcSlice",withExtension:"json"),
              (try? checked(slice,limit:4*1024*1024,digest:"2837cea56363814d3c4a0988c2cc4f059e2c109c5ff3ce3561cc3963c631b467")) != nil,
              let stock=try? SliceAsset.load(from:slice),stock.vehicle.id==31,stock.vehicle.name=="ZXC mobile",stock.sourceRevision==ZxcMaterialResource.sourceRevision,
              let device=MTLCreateSystemDefaultDevice(),let scene=try? device.makeLibrary(URL:r.sceneLibrary),let legacy=try? device.makeLibrary(URL:r.fleetLibrary),
              let standard=try? device.makeDefaultLibrary(bundle:bundle) else{return false}
        let switchback=["switchbackHorizonV","switchbackHorizonF","switchbackRoadV","switchbackRoadF","switchbackPropV","switchbackPropF","switchbackWraithV","switchbackWraithF","switchbackPointV","switchbackPointF"]
        let fleet=["legacyFleetFS","legacyFleetBodyVS","legacyFleetWheelVS"]
        let common=["nativeSkyVertex","nativeSkyFragment","nativeSceneVertex","nativeSceneFragment","zxcMaterialOpaqueVertex","zxcMaterialOpaqueFragment","zxcMaterialOpticalVertex","zxcMaterialOpticalFragment"]
        return switchback.allSatisfy{scene.makeFunction(name:$0) != nil} && fleet.allSatisfy{legacy.makeFunction(name:$0) != nil} && common.allSatisfy{standard.makeFunction(name:$0) != nil}
    }
    #endif
}

/// Actual scene adapter owned by the existing NativeRenderer's single live
/// scene slot. One upload command is prepared, kept unsubmitted, and then used
/// as the VERY SAME first admitted frame command (blits before encoder).
/// All subsequent frames use the existing renderer's same queue and fence;
/// no asynchronous detached upload or second render pipeline owner.
#if HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS
    #if !targetEnvironment(simulator) || !HIGHWAY_NATIVE_ACADEMY_UI_WITNESS || !HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
    #error("Academy source camera stamp is only for the actual private simulator witness")
    #endif
/// Read-only command-local observation of the exact source pose and actual
/// CameraView passed to the existing scene encoder. This stamp is not a
/// receipt of presentation, not input authority, and never exists on device.
struct NativeAcademyCameraUIStamp:Sendable,Codable {
    let generation,submission:UUID
    let tick,width,height:Int
    let sourceEye,sourceProjection:[Double]
    let fov,screenHorizon,shaderHorizon,sourceSun,sourceScale,sourceDt,flow,noisePhase:Double
    let encodedEye,encodedAxes,encodedHalfTan,encodedClip:[Float]
    let encodedHorizon,encodedSun,encodedScale:Double
    @MainActor init(generation:UUID,tick:Int,source p:NativeAcademySourceCamera.Pose,encoded v:SwitchbackSceneMetal.CameraView) {
        self.generation=generation;submission=UUID();self.tick=tick;width=v.width;height=v.height
        sourceEye=[p.eye.x,p.eye.y,p.eye.z];sourceProjection=p.glProjection
        fov=p.fov;screenHorizon=p.screenHorizon;shaderHorizon=p.shaderHorizon;sourceSun=p.sun;sourceScale=p.scale;sourceDt=p.sourceDt;flow=p.flow;noisePhase=p.sourceNoisePhase
        let c=v.camera,a=c.axes
        encodedEye=[c.eye.x,c.eye.y,c.eye.z];encodedAxes=[a.right.x,a.right.y,a.right.z,a.up.x,a.up.y,a.up.z,a.forward.x,a.forward.y,a.forward.z]
        encodedHalfTan=[c.halfTan.x,c.halfTan.y]
        let cols=c.viewProjection.columns
        encodedClip=[cols.0,cols.1,cols.2,cols.3].flatMap{[$0.x,$0.y,$0.z,$0.w]}
        encodedHorizon=v.horizon;encodedSun=v.sun;encodedScale=v.scale
    }
}
#endif
@MainActor final class NativeAcademyStageSceneMetal {
    let binding:NativeAcademyTouchBinding,vehicle:ZxcLiveVehicleMetal
    private let scene:SwitchbackSceneMetal
    private let stock:FleetStockMetal,pace:FleetStockPrepared<MTLBuffer>,legacy:LegacyFleetStockMetal,wheels:LegacyFleetWheels
    private let upload:MTLCommandBuffer
    private var first=true
    private let opened=CACurrentMediaTime()
    #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
    private var sourceCamera=NativeAcademySourceCamera(),lastCameraClock:Double?
    #endif
    private static let atlasSHA="9fd6730e471d57e1214363f6e20cde18e1f672ccc716ddc43c8497589a90c4f2"
    init(binding:NativeAcademyTouchBinding,resources:NativeAcademyStageResources,stockAsset:SliceAsset,device:MTLDevice,queue:MTLCommandQueue,standard:MTLLibrary,sampleCount:Int,color:MTLPixelFormat,depth:MTLPixelFormat)throws {
        self.binding=binding
        guard binding.snapshot.player.ground.vehicleID==31,binding.snapshot.phase == .paused,binding.frameLease==nil,
              stockAsset.vehicle.id==31,stockAsset.vehicle.name=="ZXC mobile",stockAsset.sourceRevision==ZxcMaterialResource.sourceRevision,
              let upload=queue.makeCommandBuffer(),upload.retainedReferences else{throw SwitchbackSceneMetal.Failure.incompatibleResource}
        self.upload=upload
        let source=try device.makeLibrary(URL:resources.sceneLibrary),legacyLib=try device.makeLibrary(URL:resources.fleetLibrary)
        scene=try SwitchbackSceneMetal(device:device,library:source,sampleCount:sampleCount,color:color,depth:depth,showroomRoot:resources.showroom,extraRoot:resources.extra,uploadCommand:upload)
        vehicle=try ZxcLiveVehicleMetal(academyBinding:binding,asset:stockAsset,baseURL:resources.vehicleBase,sidecarURL:resources.vehicleMaterials,device:device,library:standard,colorPixelFormat:color,depthPixelFormat:depth,sampleCount:sampleCount)
        let fleetOwner=try FleetStockMetal(directory:resources.fleet,device:device),kaido=try fleetOwner.prepare(vehicleID:1,closeWheels:true)
        stock=fleetOwner;pace=kaido
        guard kaido.car.vehicleID==1,kaido.car.name=="Kaido",kaido.closeWheels else{throw FleetStockError.vehicle}
        let manifest=try NativeAcademyStageResources.checked(resources.fleet.appendingPathComponent("plate-manifest.json"),limit:4096,digest:"00c5f4583ffaf9ecdc147a80fa591e18f63342b3344d0d1d0d64c35898e698d7")
        let alpha=try NativeAcademyStageResources.checked(resources.fleet.appendingPathComponent("plate-alpha.bin"),limit:196608,digest:Self.atlasSHA)
        let atlas=try LegacyFleetPlateTexture(device:device,command:upload,manifest:manifest,alpha:alpha,expectedSHA256:Self.atlasSHA)
        legacy=try LegacyFleetStockMetal(device:device,library:legacyLib,atlas:atlas,color:color,depthFormat:depth,samples:sampleCount,garageSRGB:true)
        wheels=try LegacyFleetWheels(kaido.car.restWheelMatrices.map{try LegacyFleetMatrix($0)})
    }
    func command(on queue:MTLCommandQueue)->MTLCommandBuffer? {
        guard queue===upload.commandQueue else{return nil}
        if first{guard upload.status == .notEnqueued else{return nil};first=false;return upload}
        guard [.committed,.scheduled,.completed].contains(upload.status) else{return nil}
        return queue.makeCommandBuffer()
    }
    struct Receipt {
        let time,speed:Double;let frozen:Bool;let generation:UUID,tick:Int
        #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS
        let cameraStamp:NativeAcademyCameraUIStamp
        #endif
    }
    #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
    /// Original Three YXZ axes and off-centre source perspective; only
    /// convert OpenGL depth to Metal [0,1]. Same existing camera uniform.
    private func sourceView(_ p:NativeAcademySourceCamera.Pose,width:Int,height:Int,tick:Int)->SwitchbackSceneMetal.CameraView {
        func f(_ p:SIMD3<Double>)->SIMD3<Float>{.init(Float(p.x),Float(p.y),Float(p.z))}
        let eye=f(p.eye),axes=NativeRendererMath.Axes(right:f(p.right),up:f(p.up),forward:-f(p.back))
        let half=tan(p.fov*Double.pi/360),halfTan=SIMD2(Float(Double(width)/Double(height)*half),Float(half))
        var projection=NativeRendererMath.projection(halfTan:halfTan,near:0.1,far:520)
        projection.columns.2.x=Float(p.glProjection[2]);projection.columns.2.y=Float(p.glProjection[3])
        let camera=NativeRendererMath.Camera(viewProjection:projection*NativeRendererMath.view(eye:eye,axes:axes),eye:eye,axes:axes,halfTan:halfTan)
        return .init(camera:camera,width:width,height:height,horizon:p.shaderHorizon,sun:p.sun,scale:p.scale,screenCenterX:0.5,tick:tick)
    }
    #else
    /// Private real Stage witness uses the existing native chase geometry,
    /// not a fabricated mountain pose or another camera clock. Before public
    /// offer, an exact source Academy camera owner replaces this projection.
    private func view(_ packet:NativeAcademyRenderDomain.Packet,width:Int,height:Int)->SwitchbackSceneMetal.CameraView {
        let q=packet.player,models=SwitchbackSceneMetal.models(q)
        let axes=NativeRendererMath.vehicleAxes(yaw:Float(q.yaw),road:.init(heading:0,grade:0,bank:0))
        let aspect=Double(width)/Double(height)
        let camera=NativeRendererMath.chase(position:models.position,vehicle:axes,aspect:Float(aspect))
        let s=q.station,solar=0.5+(-0.22*SoloAcademy.heading(s)+0.082*sin(s*0.0047)+0.043*sin(s*0.0012))/aspect
        return .init(camera:camera,width:width,height:height,horizon:0.601,sun:solar,scale:max(1.31,aspect*(1+abs(0.5-solar)*2.1)),screenCenterX:0.5,tick:packet.tick)
    }
    #endif
    private func matrix(_ a:simd_float4x4)throws->LegacyFleetMatrix{try .init([a.columns.0,a.columns.1,a.columns.2,a.columns.3].flatMap{[$0.x,$0.y,$0.z,$0.w]})}
    private func glClip(_ a:simd_float4x4)->simd_float4x4 {
        func f(_ c:SIMD4<Float>)->SIMD4<Float>{SIMD4(c.x,c.y,2*c.z-c.w,c.w)}
        return .init(columns:(f(a.columns.0),f(a.columns.1),f(a.columns.2),f(a.columns.3)))
    }
    private func color(_ rgb:UInt32)->SIMD3<Float>{
        func c(_ v:UInt32)->Float{let x=Float(v&255)/255;return x<=0.04045 ? x/12.92:pow((x+0.055)/1.055,2.4)}
        return .init(c(rgb>>16),c(rgb>>8),c(rgb))
    }
    /// No command submission, drawable or physics advance in this method.
    /// Exactly one actual encoder from the application renderer's transaction,
    /// direct current-generation render-domain packet; exact admitted body,
    /// independently simulated actual Kaido Pace, and stage-owned optical pass.
    func encode(width:Int,height:Int,command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor)throws->Receipt {
        guard width>0,height>0,command.commandQueue===upload.commandQueue,command.status == .notEnqueued else{throw SwitchbackSceneMetal.Failure.invalidFrame}
        let current=binding.snapshot
        guard current.phase != .inactive else{throw SwitchbackSceneMetal.Failure.scope}
        let aspect=Double(width)/Double(height)
        let p=NativeAcademyRenderDomain.Presentation(clock:max(0,CACurrentMediaTime()-opened),dream:0,flow:0,detail:1,factor:0.6,aspect:aspect,reverse:false,eco:false,reduced:false,paused:current.phase != .driving)
        return try binding.withRenderFrame(generation:current.generation,presentation:p){domain,packet in
            #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
            guard current.generation==domain.generation,packet.tick==current.player.ground.tick,packet.time==current.player.history.time else{throw SwitchbackSceneMetal.Failure.scope}
            let clock=packet.presentation.clock,dt=packet.frozen ? 0:min(0.1,max(0,lastCameraClock.map{clock-$0} ?? 0))
            var cameraCandidate=sourceCamera
            let exact=try cameraCandidate.advance(NativeAcademyCameraSample(current.player),generation:current.generation,tick:packet.tick,time:packet.time,dt:dt,flow:packet.presentation.flow,view:.chase,width:width,height:height,reduced:packet.presentation.reduced,shake:true)
            let camera=sourceView(exact,width:width,height:height,tick:packet.tick)
            #else
            let camera=view(packet,width:width,height:height)
            #endif
            guard let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw SwitchbackSceneMetal.Failure.upload}
            encoder.label="Actual private Academy one source scene + same live vehicle encoder"
            defer{encoder.endEncoding()}
            let draw=try scene.encode(owner:domain,packet:packet,camera:camera,command:command,encoder:encoder,vehiclesOpaque:{e,p,c in
                try vehicle.drawAcademyOpaque(e,domain:domain,packet:p,camera:c)
                if let lead=p.pace,lead.visible {
                    let models=SwitchbackSceneMetal.models(lead)
                    // Authentic independent Kaido body+separate chassis wheels.
                    // Original echo stripe shader and wheel spin remain a
                    // separate unqualified visual feature; private actual
                    // cyan stock body matches the prior Apple witness.
                    try legacy.encode(e,car:pace,glClip:matrix(glClip(c.camera.viewProjection)),bodyModel:matrix(models.sprung),wheelModel:matrix(models.chassis),eye:c.camera.eye,brake:Float(lead.brake),paint:color(0x1af9ec),rim:color(0x70fffb),plate:LegacyFleetPlate(""),wheelPose:wheels)
                }
            },vehiclesOptical:{e,p,c in try vehicle.drawAcademyOptical(e,domain:domain,packet:p,camera:c)})
            guard draw.tick==packet.tick,draw.roadIndices==SoloHighwayRibbon.indices.count else{throw SwitchbackSceneMetal.Failure.invalidFrame}
            #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
            sourceCamera=cameraCandidate;lastCameraClock=clock
            #endif
            #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS
            // Stamp only the identical view consumed by the actual scene
            // encoder and only AFTER genuine successful bounded encoding.
            let stamp=NativeAcademyCameraUIStamp(generation:current.generation,tick:packet.tick,source:exact,encoded:camera)
            return .init(time:packet.time,speed:packet.player.speed,frozen:packet.frozen,generation:current.generation,tick:packet.tick,cameraStamp:stamp)
            #else
            return .init(time:packet.time,speed:packet.player.speed,frozen:packet.frozen,generation:current.generation,tick:packet.tick)
            #endif
        }
    }
}
#endif
