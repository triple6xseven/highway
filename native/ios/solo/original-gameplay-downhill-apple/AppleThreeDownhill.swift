import Foundation
import CryptoKit
import Metal
import simd

/// Actual macOS Metal offscreen attachments + raw readback. The real product
/// encoding owner is generated from exact source `NativeRenderer`; no
/// alternate car, camera, environment, render shader or pose is constructed.
@MainActor final class DownhillMetalEvidence {
    enum Failure:Error {case invalid(String)}
    struct Image {let color,depth:Data;let renderRoot:SIMD3<Float>;let renderCycle,dashPhase:Int?}
    struct Row:Codable {let routeID:String;let replay:Bool;let label:String;let tick:Int;let station,speed,rigidRoll:Double;let airborne:Bool;let colorSHA256,depthSHA256:String;let uniqueColors,coveredPixels,aaColor,aaDepth:Int;let noCarColor,noCarDepth,noEnvironmentColor,noEnvironmentDepth:Int?;let actualRenderRoot:[Float];let actualRenderCycle,dashPhase,oldBaselineABColor,oldBaselineABDepth:Int?}
    static let width=448,height=207
    let device:MTLDevice,queue:MTLCommandQueue,defaultLibrary:MTLLibrary,stock:SliceAsset,out:URL
    let encoder:JSONEncoder,expectedFrames:[String:CombinedRouteDrive.FrameWitness],expectedDrives:[CombinedRouteDrive.DriveReceipt],baselineOnly:Bool,baselineDirectory:URL?
    var submitted=0,completed=0,resourceNegatives=0,oldFirstLapAB=0,records:[Row]=[],drives:[CombinedRouteDrive.DriveReceipt]=[]
    var oldImages:[String:Image]=[:],firstEnvironment:[String:Image]=[:]
    init(out:URL,hostFrames:URL,hostDrives:URL,baselineOnly:Bool,baselineDirectory:URL?)throws {
        self.baselineOnly=baselineOnly;self.baselineDirectory=baselineDirectory
        self.out=out;try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let pinned=try JSONDecoder().decode([CombinedRouteDrive.FrameWitness].self,from:Data(contentsOf:hostFrames))
        expectedFrames=Dictionary(uniqueKeysWithValues:pinned.map{($0.key,$0)})
        expectedDrives=try JSONDecoder().decode([CombinedRouteDrive.DriveReceipt].self,from:Data(contentsOf:hostDrives))
        try Self.require(pinned.count==(baselineOnly ? 6:36) && expectedDrives.count==(baselineOnly ? 1:4),"exact captured native reference frames")
        guard let d=MTLCreateSystemDefaultDevice(),let q=d.makeCommandQueue(),let u=Bundle.main.url(forResource:"default",withExtension:"metallib")else{throw Failure.invalid("actual Metal device/bundle")}
        device=d;queue=q;defaultLibrary=try d.makeLibrary(URL:u);stock=try SliceAsset.load(vehicleID:31)
        encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys,.prettyPrinted]
        if !baselineOnly {
            guard let baselineDirectory,let previous=try JSONSerialization.jsonObject(with:Data(contentsOf:baselineDirectory.appendingPathComponent("ACTUAL-OLD-CANYON-BASELINE.json"))) as? [String:Any],
                  previous["actualAppleMac"] as? Bool==true,previous["actualMetal"] as? Bool==true,previous["baselineReady"] as? Bool==true,previous["physicalIPhone"] as? Bool==false,
                  previous["actualMetalDevice"] as? String==d.name,previous["frames"] as? Int==6 else{throw Failure.invalid("same-run actual old stock Canyon baseline required")}
        }
        print("ACTUAL_MAC_METAL_DEVICE \(d.name), extent \(Self.width)x\(Self.height), ordinary single sample")
    }
    static func require(_ value:@autoclosure ()throws->Bool,_ reason:String)throws{if try !value(){throw Failure.invalid(reason)}}
    static func equal(_ a:simd_float4x4,_ b:simd_float4x4)->Bool {a.columns.0==b.columns.0 && a.columns.1==b.columns.1 && a.columns.2==b.columns.2 && a.columns.3==b.columns.3}
    static func sha(_ d:Data)->String {SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
    static func difference(_ a:Data,_ b:Data)->Int {
        guard a.count==b.count else{return Int.max};let x=[UInt8](a),y=[UInt8](b);var count=0
        for i in stride(from:0,to:x.count,by:4){if x[i] != y[i] || x[i+1] != y[i+1] || x[i+2] != y[i+2] || x[i+3] != y[i+3]{count+=1}};return count
    }
    static func words(_ d:Data)->[UInt32] {
        let b=[UInt8](d)
        precondition(b.count % 4 == 0)
        var result=[UInt32]();result.reserveCapacity(b.count/4)
        for i in stride(from:0,to:b.count,by:4) {
            let b0=UInt32(b[i]), b1=UInt32(b[i+1]) << 8
            let b2=UInt32(b[i+2]) << 16, b3=UInt32(b[i+3]) << 24
            result.append((b0 | b1) | (b2 | b3))
        }
        return result
    }
    static func coverage(_ i:Image)throws->(Int,Int) {
        let c=Set(words(i.color)),depth=words(i.depth).map{Float(bitPattern:$0)}
        try require(depth.count==width*height && depth.allSatisfy{$0.isFinite && (0...1).contains($0)},"actual depth finite")
        return(c.count,depth.filter{$0<1}.count)
    }
    func save(_ i:Image,_ name:String)throws{try i.color.write(to:out.appendingPathComponent(name+".bgra"));try i.depth.write(to:out.appendingPathComponent(name+".depth32"))}
    func persist()throws {try encoder.encode(records).write(to:out.appendingPathComponent("frames-partial.json"),options:.atomic);try encoder.encode(drives).write(to:out.appendingPathComponent("drives-partial.json"),options:.atomic)}
    func draw(_ live:ActualProductDownhillEncoding,binding:ZxcSportTouchBinding,control:ActualProductDownhillEncoding.Control)throws->Image {
        let w=Self.width,h=Self.height,row=(w*4+255)/256*256,n=row*h
        func texture(_ format:MTLPixelFormat)->MTLTexture? {let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget;return device.makeTexture(descriptor:d)}
        guard let c=texture(.bgra8Unorm_srgb),let d=texture(.depth32Float),let cb=queue.makeCommandBuffer(),let cr=device.makeBuffer(length:n,options:.storageModeShared),let dr=device.makeBuffer(length:n,options:.storageModeShared)else{throw Failure.invalid("actual offscreen attachments")}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=c;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store
        pass.colorAttachments[0].clearColor=MTLClearColor(red:0.035,green:0.014,blue:0.075,alpha:1)
        pass.depthAttachment.texture=d;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
        let before=binding.snapshot
        var expired:GroundedFullSceneFrame?,renderRoot:SIMD3<Float>?,renderCycle:Int?,dashPhase:Int?
        let admitted=try live.projection.withFrame(drawableWidth:w,drawableHeight:h){frame -> Bool in
            try Self.require(frame.practiceRoute==binding.practiceRoute && frame.pose.committedTick==before.ride.history.ticks && frame.pose.station==before.pose.s,"actual trigger and scoped route frame")
            renderRoot=frame.pose.position
            if frame.practiceRoute == .canyon {
                #if HIGHWAY_NATIVE_CANYON_PERIODIC_RENDER
                let domain=try CanyonPeriodicRenderDomain.make(station:before.pose.s),p=before.pose
                let want=SIMD3(Float(p.x-domain.offset.x),Float(p.y-domain.offset.y),Float(p.z-domain.offset.z))
                try Self.require(frame.pose.position==want && frame.pose.station==domain.sourceStation,"actual Canyon projected visual-only local world and unchanged source station")
                renderCycle=domain.cycle;dashPhase=domain.dashPhase
                #else
                let p=before.pose
                try Self.require(frame.pose.position==SIMD3(Float(p.x),Float(p.y),Float(p.z)) && p.s<=2400,"actual old Canyon original visual world")
                renderCycle=0;dashPhase=0
                #endif
            }
            // Same actual native stock geometry, camera and support owner.
            let plan=try live.vehicle.plan(frame)
            try Self.require(Self.equal(plan.body.model,frame.pose.sprungModel) && Self.equal(plan.optics.model,frame.pose.sprungModel) && Self.equal(plan.wheels.model,frame.pose.chassisModel),"exact stock shell/optical/wheel matrices")
            try Self.require(Self.equal(plan.body.viewProjection,frame.pose.camera.viewProjection) && Self.equal(plan.wheels.viewProjection,frame.pose.camera.viewProjection),"same native scoped camera")
            try Self.require((frame.wheelRack != nil)==(frame.practiceRoute != .canyon) && (plan.steeredFront != nil)==(frame.wheelRack.map{$0.angle != 0} ?? false),"actual source neutral/steered front wheels for admitted pure roll routes")
            guard let en=cb.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.invalid("actual render encoder")}
            defer{en.endEncoding()}
            // This full closure was extracted unchanged from the actual
            // product. The two test-only controls omit existing draw calls.
            try live.encode(en,frame:frame,control:control);expired=frame;return true
        }
        try Self.require(admitted==true && binding.snapshot==before,"actual render performed no physics or input mutations")
        guard let expired else{throw Failure.invalid("actual scoped token")}
        do{_=try live.vehicle.plan(expired);throw Failure.invalid("expired render token accepted")}catch GroundedFullSceneError.staleFrame{}
        guard let blit=cb.makeBlitCommandEncoder()else{throw Failure.invalid("real readback encoder")};let origin=MTLOrigin(x:0,y:0,z:0),size=MTLSize(width:w,height:h,depth:1)
        blit.copy(from:c,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:cr,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:n)
        blit.copy(from:d,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:dr,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:n)
        blit.endEncoding();submitted+=1;cb.commit();cb.waitUntilCompleted()
        guard cb.status == .completed else{throw Failure.invalid("actual Metal terminal \(String(describing:cb.error))")};completed+=1
        func bytes(_ b:MTLBuffer)->Data {var data=Data();data.reserveCapacity(w*h*4);for y in 0..<h{data.append(Data(bytes:b.contents().advanced(by:y*row),count:w*4))};return data}
        guard let renderRoot else{throw Failure.invalid("actual scoped render root")};return .init(color:bytes(cr),depth:bytes(dr),renderRoot:renderRoot,renderCycle:renderCycle,dashPhase:dashPhase)
    }
    func capture(_ live:ActualProductDownhillEncoding,binding:ZxcSportTouchBinding,replay:Bool,label:String)throws {
        let state=binding.snapshot,route=binding.practiceRoute,id=route.routeID,name="\(id)\(replay ? "-replay":"")-\(label)-t\(state.ride.history.ticks)"
        let actual=CombinedRouteDrive.FrameWitness(binding:binding,replay:replay,label:label)
        try encoder.encode(actual).write(to:out.appendingPathComponent(name+"-actual-native-frame.json"))
        guard let expected=expectedFrames[actual.key]else{throw Failure.invalid("native host reference missing")}
        try Self.require(actual.tick==expected.tick && actual.airborne==expected.airborne && actual.values.count==expected.values.count && zip(actual.values,expected.values).allSatisfy{abs($0.0-$0.1)<1e-6},"Mac actual committed source frame differs from pinned independently driven native host reference \(name)")
        let a=try draw(live,binding:binding,control:.all),b=try draw(live,binding:binding,control:.all)
        try save(a,name+"-a");try save(b,name+"-aa")
        let (colors,covered)=try Self.coverage(a),aa=Self.difference(a.color,b.color),ad=Self.difference(a.depth,b.depth)
        var oldABColor:Int?,oldABDepth:Int?
        let oldLabels=["tick-1","tick-443","station-500","station-1000","station-1700","last-valid-authored-end"]
        if !baselineOnly && route == .canyon && !replay && oldLabels.contains(label) {
            guard let baselineDirectory else{throw Failure.invalid("missing actual baseline evidence")}
            let oldColor=try Data(contentsOf:baselineDirectory.appendingPathComponent(name+"-a.bgra")),oldDepth=try Data(contentsOf:baselineDirectory.appendingPathComponent(name+"-a.depth32"))
            oldABColor=Self.difference(a.color,oldColor);oldABDepth=Self.difference(a.depth,oldDepth)
        }
        // Persist actual failing raw evidence before strict A/A assertion.
        func row(_ c:Int?,_ d:Int?,_ e:Int?,_ f:Int?)->Row {.init(routeID:id,replay:replay,label:label,tick:state.ride.history.ticks,station:state.pose.s,speed:state.pose.speed,rigidRoll:state.pose.rigidRoll,airborne:state.pose.airborne,colorSHA256:Self.sha(a.color),depthSHA256:Self.sha(a.depth),uniqueColors:colors,coveredPixels:covered,aaColor:aa,aaDepth:ad,noCarColor:c,noCarDepth:d,noEnvironmentColor:e,noEnvironmentDepth:f,actualRenderRoot:[a.renderRoot.x,a.renderRoot.y,a.renderRoot.z],actualRenderCycle:a.renderCycle,dashPhase:a.dashPhase,oldBaselineABColor:oldABColor,oldBaselineABDepth:oldABDepth)}
        records.append(row(nil,nil,nil,nil));try persist()
        print("ACTUAL_THREE_DOWNHILL_AA \(name) colors=\(colors) depthCoverage=\(covered) diff=\(aa)/\(ad)")
        try Self.require(colors>32 && covered>100 && aa==0 && ad==0,"actual nonblank strict same-domain A/A \(name)")
        if let oldABColor,let oldABDepth {print("ACTUAL_OLD_CANYON_FIRST_LAP_AB \(name) color=\(oldABColor) depth=\(oldABDepth)");try Self.require(oldABColor==0 && oldABDepth==0,"actual old/new Canyon first-lap A/B changed pixels/depth \(name)");oldFirstLapAB+=1}
        if (["tick-1","tick-443","first-roll","actual-seam","last-valid-authored-end"].contains(label) || (route == .canyon && (label.hasPrefix("canyon-seam-") || ["station-2500","station-4900","station-7201"].contains(label)))) {
            let noCar=try draw(live,binding:binding,control:.withoutCar),noEnvironment=try draw(live,binding:binding,control:.withoutEnvironment)
            try save(noCar,name+"-no-car");try save(noEnvironment,name+"-no-environment")
            let cc=Self.difference(a.color,noCar.color),cd=Self.difference(a.depth,noCar.depth),ec=Self.difference(a.color,noEnvironment.color),ed=Self.difference(a.depth,noEnvironment.depth)
            records[records.count-1]=row(cc,cd,ec,ed);try persist()
            try Self.require(cc>0 && cd>0 && ec>100 && ed>100,"actual stock/environment draw positive effect \(name)")
            if label=="tick-1" && !replay {firstEnvironment[id]=noCar}
        }
        if route == .canyon && ["tick-1","tick-443"].contains(label) {
            if replay {guard let old=oldImages[label] else{throw Failure.invalid("prior Canyon witness missing")};try Self.require(old.color==a.color && old.depth==a.depth,"Canyon old-domain replay after both new routes \(label)")}
            else {oldImages[label]=a}
        }
    }
    func checkCrossRouteResourceNegatives()throws {
        func data(_ name:String,_ ext:String)throws->Data {guard let u=Bundle.main.url(forResource:name,withExtension:ext)else{throw Failure.invalid("missing actual negative control bundle")};return try Data(contentsOf:u,options:.mappedIfSafe)}
        func lib(_ name:String)throws->MTLLibrary {guard let u=Bundle.main.url(forResource:name,withExtension:"metallib")else{throw Failure.invalid("missing actual shader bundle")};return try device.makeLibrary(URL:u)}
        let sf=try lib("SaffronScene"),ff=try lib("FoxfireScene"),cfg=try GroundedZxcSportLab.configuration(),sr=try SaffronPassRoute(mode:cfg.drivetrainMode),fr=try FoxfirePassRoute(mode:cfg.drivetrainMode)
        let sm=try data("SaffronFullScenery","json"),sb=try data("SaffronFullScenery","bin"),sa=try data("SaffronSourceAppearance","json"),fm=try data("FoxfireFullScenery","json"),fb=try data("FoxfireFullScenery","bin"),fa=try data("FoxfireSourceAppearance","json"),rough=try data("SaffronRough","rgba"),skyX=try data("SaffronSky","xyz"),skyI=try data("SaffronSky","u16")
        for (m,b) in [(fm,sb),(sm,fb)]{do{_=try SaffronRuntimeSceneRenderer(device:device,queue:queue,oldLibrary:defaultLibrary,newLibrary:sf,route:sr,manifest:m,binary:b,appearance:sa,roughBytes:rough,skyXYZ:skyX,skyU16:skyI,sampleCount:1);throw Failure.invalid("Saffron accepted foreign route resource")}catch SaffronRuntimeSceneRenderer.Failure.invalid(_){resourceNegatives+=1}}
        for (m,b) in [(sm,fb),(fm,sb),(fm,Data(fb.dropLast()))]{do{_=try FoxfireRuntimeSceneRenderer(device:device,queue:queue,oldLibrary:defaultLibrary,sharedLibrary:sf,foxfireLibrary:ff,route:fr,manifest:m,binary:b,appearance:fa,roughBytes:rough,skyXYZ:skyX,skyU16:skyI,sampleCount:1);throw Failure.invalid("Foxfire accepted foreign/truncated route resource")}catch FoxfireRuntimeSceneRenderer.Failure.invalid(_){resourceNegatives+=1}}
        try Self.require(resourceNegatives==5,"actual crossroute resource negatives")
        print("ACTUAL_THREE_DOWNHILL_WRONG_OR_TRUNCATED_SCENE_REFUSALS 5")
    }
    func final()throws {
        try Self.require(submitted==completed && completed>0 && drives.count==expectedDrives.count && records.count==expectedFrames.count,"actual GPU terminal and route census")
        for (a,e) in zip(drives,expectedDrives){try Self.require(a.routeID==e.routeID && a.replay==e.replay && a.ticks==e.ticks && a.nitroTicks==e.nitroTicks && a.takeoffs==e.takeoffs && a.landings==e.landings && a.rolledTicks==e.rolledTicks && a.captures==e.captures && abs(a.station-e.station)<1e-6 && abs(a.maxSpeed-e.maxSpeed)<1e-6 && abs(a.meanSpeed-e.meanSpeed)<1e-6,"actual full native route source receipt \(a.routeID)")}
        guard let canyonEnd=records.first(where:{$0.routeID=="canyon" && $0.label=="last-valid-authored-end"})else{throw Failure.invalid("actual last valid old Canyon")}
        try Self.require(canyonEnd.station>=2399.50 && canyonEnd.station<=2400,"original Canyon unmodified visual domain")
        if baselineOnly {
            try Self.require(records.count==6 && drives.count==1 && drives[0].station>2400 && records.allSatisfy{$0.actualRenderCycle==0},"actual old source baseline six frames")
            let summary=Baseline(actualAppleMac:true,actualMetal:true,actualUIKit:false,physicalIPhone:false,baselineReady:true,actualMetalDevice:device.name,frames:records.count,actualCommands:completed,lastValidRenderedStation:canyonEnd.station,separatePhysicalCrossing:drives[0].station,canyonPeriodicRender:false)
            try encoder.encode(summary).write(to:out.appendingPathComponent("ACTUAL-OLD-CANYON-BASELINE.json"),options:.atomic)
            print("ACTUAL_OLD_CANYON_BASELINE_METAL_PASS frames=6 completed=\(completed) oldVisualScope=0...2400")
            return
        }
        try Self.require(oldFirstLapAB==6,"six old-source baseline A/B frames")
        try Self.require(Set(firstEnvironment.keys)==Set(["canyon","ridge1","ridge2"]),"three actual route-specific first environment packets")
        let ids=["canyon","ridge1","ridge2"];var pairDifferences:[String:Int]=[:]
        for (i,key) in ids.enumerated(){for next in ids.dropFirst(i+1){let n=Self.difference(firstEnvironment[key]!.color,firstEnvironment[next]!.color);pairDifferences[key+"/"+next]=n;try Self.require(n>Self.width*Self.height/100,"no route scene/palette alias")}}
        let first=drives[0],saffron=drives[1],fox=drives[2],last=drives[3]
        try Self.require(first.routeID=="canyon" && first.station>=7201 && first.ticks==38053 && saffron.routeID=="ridge1" && saffron.station>=2500 && fox.routeID=="ridge2" && fox.station>=2500 && last.replay && last.ticks==443,"actual native full original route and replay")
        let actualSeams=records.filter{$0.routeID=="canyon" && $0.label.hasPrefix("canyon-seam-")},after=records.filter{$0.routeID=="canyon" && ["station-2500","station-4900","station-7201"].contains($0.label)}
        try Self.require(actualSeams.count==3 && after.count==3 && actualSeams.compactMap(\.actualRenderCycle)==[1,2,3] && actualSeams.compactMap(\.dashPhase)==[1,2,3] && after.compactMap(\.actualRenderCycle)==[1,2,3],"actual rendered post-seam source phase owner")
        try Self.require((actualSeams+after).allSatisfy{$0.aaColor==0 && $0.aaDepth==0 && ($0.noCarColor ?? 0)>0 && ($0.noEnvironmentColor ?? 0)>100},"actual post-seam render positive coverage and repeated frames")
        let summary=Summary(actualAppleMac:true,actualMetal:true,actualUIKit:false,physicalIPhone:false,actualCommands:completed,frames:records.count,resourceNegatives:resourceNegatives,drives:drives,canyonLastValidRenderedStation:canyonEnd.station,canyonSeparatePhysicalCrossing:actualSeams[0].station,canyonPeriodicRender:true,canyonPeriodicRenderedSeams:actualSeams.map(\.station),canyonPeriodicRenderedUntil:after.last!.station,routeEnvironmentPairColorDifferences:pairDifferences,oldCanyonReplayAA:2,oldCanyonFirstLapAB:oldFirstLapAB,hostAttachmentAndCallbackDrainSeam:true)
        try encoder.encode(summary).write(to:out.appendingPathComponent("ACTUAL-THREE-DOWNHILL-RECEIPT.json"),options:.atomic)
        print("ACTUAL_COMBINED_THREE_DOWNHILL_METAL_PASS frames=\(records.count) completed=\(completed) leases=4 oldCanyonFirstLapAB=6 oldCanyonReplayAA=2 canyonPeriodicRender=true actualUIKit=false physicalIPhone=false")
    }
    struct Baseline:Codable {let actualAppleMac,actualMetal,actualUIKit,physicalIPhone,baselineReady:Bool;let actualMetalDevice:String;let frames,actualCommands:Int;let lastValidRenderedStation,separatePhysicalCrossing:Double;let canyonPeriodicRender:Bool}
    struct Summary:Codable {let actualAppleMac,actualMetal,actualUIKit,physicalIPhone:Bool;let actualCommands,frames,resourceNegatives:Int;let drives:[CombinedRouteDrive.DriveReceipt];let canyonLastValidRenderedStation,canyonSeparatePhysicalCrossing:Double;let canyonPeriodicRender:Bool;let canyonPeriodicRenderedSeams:[Double];let canyonPeriodicRenderedUntil:Double;let routeEnvironmentPairColorDifferences:[String:Int];let oldCanyonReplayAA,oldCanyonFirstLapAB:Int;let hostAttachmentAndCallbackDrainSeam:Bool}

}
@MainActor final class ActualDownhillGPU:DownhillAcceptanceRenderer {
    let evidence:DownhillMetalEvidence,binding:ZxcSportTouchBinding,replay:Bool,live:ActualProductDownhillEncoding
    init(_ evidence:DownhillMetalEvidence,_ binding:ZxcSportTouchBinding,_ replay:Bool)throws {
        self.evidence=evidence;self.binding=binding;self.replay=replay
        live=try ActualProductDownhillEncoding(binding:binding,asset:evidence.stock,device:evidence.device,queue:evidence.queue,library:evidence.defaultLibrary)
    }
    func capture(_ label:String)throws{try evidence.capture(live,binding:binding,replay:replay,label:label)}
    func retireAfterActualLeave()throws {
        let none=try live.projection.withFrame(drawableWidth:DownhillMetalEvidence.width,drawableHeight:DownhillMetalEvidence.height){_ in true}
        try DownhillMetalEvidence.require(none == nil && evidence.completed==evidence.submitted,"actual lower owner leave and submitted GPU completion")
    }
}
@main @MainActor enum AppleThreeDownhill {
    static func main()throws {
        let a=CommandLine.arguments;guard a.count==7 else{throw DownhillMetalEvidence.Failure.invalid("actual output path + product source rev + pinned host frames + pinned host drives + mode + baseline path")}
        let baseline=a[5]=="baseline"
        #if HIGHWAY_NATIVE_CANYON_PERIODIC_RENDER
        try DownhillMetalEvidence.require(!baseline && a[5]=="periodic","candidate actual enabled Canyon flag")
        #else
        try DownhillMetalEvidence.require(baseline,"old baseline compiled without periodic flag")
        #endif
        let evidence=try DownhillMetalEvidence(out:URL(fileURLWithPath:a[1],isDirectory:true),hostFrames:URL(fileURLWithPath:a[3]),hostDrives:URL(fileURLWithPath:a[4]),baselineOnly:baseline,baselineDirectory:baseline ? nil:URL(fileURLWithPath:a[6],isDirectory:true))
        try DownhillMetalEvidence.require(SaffronRuntimeSceneRenderer.packageResourcesReady() && FoxfireRuntimeSceneRenderer.packageResourcesReady(),"actual package asset/shader readiness")
        guard let build=NativeEditionBuild(version:"0.1.29",build:"60",canyonSource:a[2],citySource:a[2])else{throw DownhillMetalEvidence.Failure.invalid("actual edition identity")}
        if !baseline {try evidence.checkCrossRouteResourceNegatives()}
        try CombinedRouteDrive.run(build:build,saffronReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireReady:FoxfireRuntimeSceneRenderer.packageResourcesReady(),baselineOnly:baseline,makeRenderer:{b,_,r in try ActualDownhillGPU(evidence,b,r)},record:{evidence.drives.append($0);try evidence.persist()})
        try evidence.final()
    }
}
