import Foundation
import CoreFoundation
import CryptoKit
import Metal
import simd

/// Additive private witness, not a player app, product Stage install or
/// actual drawable. Real current GroundedFullSceneProjection and exact
/// extracted actual NativeRenderer scene + vehicle encode on Apple Metal.
@MainActor final class AppleDownhillCamera {
    struct Fault:Error{let detail:String}
    struct Image {let color,depth:Data;let matrix:[UInt32]}
    struct Row:Codable {let key,scenario,label,routeID:String;let tick:Int;let stock,active,fallback:Bool
        let actualCameraWords:[UInt32];let captureSHA256,colorSHA256,depthSHA256,repeatColorSHA256,repeatDepthSHA256:String
        let baseName:String;let colors,covered,aaColor,aaDepth:Int
        let stockColorDelta,stockDepthDelta:Int?}
    let phase:String,out:URL,device:MTLDevice,queue:MTLCommandQueue,defaultLibrary:MTLLibrary,stockAsset:SliceAsset
    let expected:[String:CameraAcceptanceDrive.Capture],expectedDrives:[String:CameraAcceptanceDrive.Summary]
    let encoder:JSONEncoder
    var rows:[Row]=[],stocks:[String:Row]=[:],drives:[CameraAcceptanceDrive.Summary]=[]
    var submitted=0,completed=0,verifiedSourceMatrices=0,nonGPUSourceObservations=0,hostFrames=0,retired=0
    var maxHostResidual=0.0,actualFallbacks=0,actualRecovered=0,actualAlternates=0
    static let width=CameraAcceptanceDrive.width,height=CameraAcceptanceDrive.height
    init(phase:String,out:URL,expectedFrames:URL,drives:URL)throws {
        #if HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA
        guard phase=="B" else{throw Fault(detail:"actual candidate flag requires B")}
        #else
        guard phase=="A1" || phase=="A2" else{throw Fault(detail:"actual old source camera flag absent in A only")}
        #endif
        self.phase=phase;self.out=out
        try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let e=JSONEncoder();e.outputFormatting=[.sortedKeys,.withoutEscapingSlashes];encoder=e
        let frames=try JSONDecoder().decode([CameraAcceptanceDrive.Capture].self,from:Data(contentsOf:expectedFrames))
        expected=Dictionary(uniqueKeysWithValues:frames.map{($0.key,$0)})
        let ds=try JSONDecoder().decode([CameraAcceptanceDrive.Summary].self,from:Data(contentsOf:drives))
        expectedDrives=Dictionary(uniqueKeysWithValues:ds.map{(String($0.scenario.split(separator:"/")[0]),$0)})
        try Self.require(frames.count==24 && expected.count==24 && ds.count==4,"actual selected pinned source packets")
        guard let d=MTLCreateSystemDefaultDevice(),let q=d.makeCommandQueue(),let u=Bundle.main.url(forResource:"default",withExtension:"metallib")else{throw Fault(detail:"actual Metal device + resources")}
        device=d;queue=q;defaultLibrary=try d.makeLibrary(URL:u);stockAsset=try SliceAsset.load(vehicleID:31)
        try Self.require(SaffronRuntimeSceneRenderer.packageResourcesReady() && FoxfireRuntimeSceneRenderer.packageResourcesReady(),"actual authenticated additional scene packages")
        print("ACTUAL_MAC_CAMERA_DEVICE",d.name,phase,Self.width,Self.height)
    }
    static func require(_ yes:Bool,_ what:String)throws{guard yes else{throw Fault(detail:what)}}
    static func sha(_ d:Data)->String {SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
    static func words(_ camera:NativeRendererMath.Camera)->[UInt32] {
        let c=camera.viewProjection.columns,a=camera.axes
        let matrix=[c.0,c.1,c.2,c.3].flatMap{[$0.x,$0.y,$0.z,$0.w]}
        let basis:[Float]=[camera.eye.x,camera.eye.y,camera.eye.z,a.right.x,a.right.y,a.right.z,a.up.x,a.up.y,a.up.z,a.forward.x,a.forward.y,a.forward.z,camera.halfTan.x,camera.halfTan.y]
        return (matrix+basis).map(\.bitPattern)
    }
    static func equal(_ a:simd_float4x4,_ b:simd_float4x4)->Bool{a.columns.0==b.columns.0 && a.columns.1==b.columns.1 && a.columns.2==b.columns.2 && a.columns.3==b.columns.3}
    static func diff(_ a:Data,_ b:Data)->Int {
        guard a.count==b.count else{return Int.max}
        let x=[UInt8](a),y=[UInt8](b);var count=0
        for i in stride(from:0,to:x.count,by:4){if x[i] != y[i] || x[i+1] != y[i+1] || x[i+2] != y[i+2] || x[i+3] != y[i+3]{count+=1}}
        return count
    }
    static func pixels(_ d:Data)->[UInt32]{
        let b=[UInt8](d)
        var result=[UInt32]();result.reserveCapacity(b.count/4)
        for i in stride(from:0,to:b.count,by:4) {
            let lo=UInt32(b[i]);let hi=UInt32(b[i+1]) << 8
            let more=UInt32(b[i+2]) << 16;let top=UInt32(b[i+3]) << 24
            result.append(lo | hi | more | top)
        }
        return result
    }
    func coverage(_ i:Image)throws->(Int,Int) {
        let c=Set(Self.pixels(i.color)),depth=Self.pixels(i.depth).map{Float(bitPattern:$0)},n=Self.width*Self.height
        try Self.require(i.color.count==n*4 && i.depth.count==n*4 && depth.allSatisfy{$0.isFinite && (0...1).contains($0)},"real finite offscreen depth/size")
        let covered=depth.filter{$0<1}.count
        try Self.require(c.count>12 && covered>100,"real nonblank stock/alternate scene")
        return(c.count,covered)
    }
    /// Cross-OS host source comparison only: identities, fields/array shape,
    /// camera active/fallback and booleans exact; numeric pose/physics words
    /// absolute 1e-6, as the existing independent native Downhill fixture.
    /// No tolerance at all for Apple A/A or old/new GPU/Apple SIMD capture.
    func compare(_ a:Any,_ b:Any,_ path:String)throws{
        if let x=a as? [String:Any],let y=b as? [String:Any]{
            try Self.require(Set(x.keys)==Set(y.keys),"host pinned field shape "+path)
            for k in x.keys.sorted(){try compare(x[k]!,y[k]!,path+"/"+k)};return
        }
        if let x=a as? [Any],let y=b as? [Any]{
            try Self.require(x.count==y.count,"host pinned array shape "+path)
            for i in x.indices{try compare(x[i],y[i],path+"/"+String(i))};return
        }
        if let x=a as? NSNumber,let y=b as? NSNumber{
            let xb=CFGetTypeID(x)==CFBooleanGetTypeID(),yb=CFGetTypeID(y)==CFBooleanGetTypeID()
            try Self.require(xb==yb,"host pinned boolean type "+path)
            if xb{try Self.require(x.boolValue==y.boolValue,"host pinned actual source decision "+path);return}
            let d=abs(x.doubleValue-y.doubleValue)
            try Self.require(d.isFinite && d<=0.000001,"host pinned native numeric mismatch "+path+" residual "+String(d));maxHostResidual=max(maxHostResidual,d);return
        }
        if let x=a as? String,let y=b as? String{try Self.require(x==y,"host exact source identity "+path);return}
        try Self.require(a is NSNull && b is NSNull,"host pinned source optional "+path)
    }
    func compareHost(_ current:CameraAcceptanceDrive.Capture)throws->Data{
        guard let pinned=expected[current.key]else{throw Fault(detail:"unexpected actual selected packet "+current.key)}
        let a=try encoder.encode(current),b=try encoder.encode(pinned)
        try compare(JSONSerialization.jsonObject(with:a),JSONSerialization.jsonObject(with:b),current.key)
        hostFrames+=1;return a
    }
    func expectedMatrix(_ o:CameraAcceptanceDrive.Observation)->[UInt32]{
        let p=o.state.pose,position=SIMD3(Float(o.renderWorld.x),Float(o.renderWorld.y),Float(o.renderWorld.z)),yaw=Float(p.yaw)
        let ground=NativeRendererMath.vehicleAxes(yaw:yaw,road:.init(heading:Float(p.roadHeading),grade:Float(p.roadGrade),bank:0))
        var camera=NativeRendererMath.chase(position:position,vehicle:ground,aspect:Float(CameraAcceptanceDrive.aspect))
        #if HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA
        if !o.scenario.stock,let source=o.expected{camera=NativeRendererMath.originalDownhill(source,aspect:CameraAcceptanceDrive.aspect)}
        #endif
        return Self.words(camera)
    }
    /// Actual scoped source projection, no drawable or fake display. The
    /// data-only history views supply exact source rig state between selected
    /// actual Metal captures. Real GPU claims only on encoded/readback rows.
    func project(_ live:ActualProductDownhillEncoding,binding:ZxcSportTouchBinding,o:CameraAcceptanceDrive.Observation,
                 encode:((GroundedFullSceneFrame)throws->Void)?=nil)throws->[UInt32]{
        let before=binding.snapshot
        var captured:[UInt32]?,expired:GroundedFullSceneFrame?
        let admitted=try live.projection.withFrame(drawableWidth:Self.width,drawableHeight:Self.height,presentationTime:o.drawTime){frame -> Bool in
            try Self.require(frame.practiceRoute==binding.practiceRoute && frame.pose.committedTick==before.ride.history.ticks && frame.pose.station==before.pose.s,"actual scoped Stage source frame")
            let want=SIMD3(Float(o.renderWorld.x),Float(o.renderWorld.y),Float(o.renderWorld.z))
            try Self.require(frame.pose.position==want,"actual render world")
            let matrix=Self.words(frame.pose.camera)
            let finite=matrix.allSatisfy{Float(bitPattern:$0).isFinite}
            let wanted=expectedMatrix(o)
            try Self.require(matrix.count==30 && matrix==wanted && finite,"actual Apple SIMD selected source camera matrix/eye/axes/lens")
            captured=matrix
            if let encode {
                let plan=try live.vehicle.plan(frame)
                try Self.require(Self.equal(plan.body.model,frame.pose.sprungModel) && Self.equal(plan.optics.model,frame.pose.sprungModel) && Self.equal(plan.wheels.model,frame.pose.chassisModel),"same actual body/wheel/optics transforms")
                try Self.require(Self.equal(plan.body.viewProjection,frame.pose.camera.viewProjection) && Self.equal(plan.wheels.viewProjection,frame.pose.camera.viewProjection),"same actual vehicle camera")
                try encode(frame);expired=frame
            }
            return true
        }
        try Self.require(admitted==true && binding.snapshot==before,"actual camera presentation consumes no physical state")
        guard let captured else{throw Fault(detail:"actual source camera was not captured")}
        if let expired {
            do{_=try live.vehicle.plan(expired);throw Fault(detail:"expired actual render token accepted")}catch GroundedFullSceneError.staleFrame{}
        }
        verifiedSourceMatrices+=1
        if encode==nil{nonGPUSourceObservations+=1}
        return captured
    }
    func draw(_ live:ActualProductDownhillEncoding,binding:ZxcSportTouchBinding,o:CameraAcceptanceDrive.Observation)throws->Image {
        let w=Self.width,h=Self.height,row=(w*4+255)/256*256,n=row*h
        func texture(_ format:MTLPixelFormat)->MTLTexture?{
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget;return device.makeTexture(descriptor:d)
        }
        guard let c=texture(.bgra8Unorm_srgb),let d=texture(.depth32Float),let cb=queue.makeCommandBuffer(),
              let cr=device.makeBuffer(length:n,options:.storageModeShared),let dr=device.makeBuffer(length:n,options:.storageModeShared)else{throw Fault(detail:"real Metal offscreen attachments")}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=c;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store
        pass.colorAttachments[0].clearColor=MTLClearColor(red:0.035,green:0.014,blue:0.075,alpha:1)
        pass.depthAttachment.texture=d;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
        let matrix=try project(live,binding:binding,o:o,encode:{frame in
            guard let en=cb.makeRenderCommandEncoder(descriptor:pass)else{throw Fault(detail:"real existing product encoding")}
            defer{en.endEncoding()};try live.encode(en,frame:frame,control:.all)
        })
        guard let blit=cb.makeBlitCommandEncoder()else{throw Fault(detail:"actual readback encoder")}
        let origin=MTLOrigin(x:0,y:0,z:0),size=MTLSize(width:w,height:h,depth:1)
        blit.copy(from:c,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:cr,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:n)
        blit.copy(from:d,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:dr,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:n)
        blit.endEncoding();submitted+=1;cb.commit();cb.waitUntilCompleted()
        try Self.require(cb.status == .completed,"actual Metal command not completed "+String(describing:cb.error))
        completed+=1
        func bytes(_ b:MTLBuffer)->Data{var data=Data();data.reserveCapacity(w*h*4);for y in 0..<h{data.append(Data(bytes:b.contents().advanced(by:y*row),count:w*4))};return data}
        return .init(color:bytes(cr),depth:bytes(dr),matrix:matrix)
    }
    func persist()throws {
        try encoder.encode(rows).write(to:out.appendingPathComponent("frames-partial.json"),options:.atomic)
        try encoder.encode(drives).write(to:out.appendingPathComponent("drives-partial.json"),options:.atomic)
    }
    func record(_ first:Image,_ second:Image,labels:[String],o:CameraAcceptanceDrive.Observation)throws{
        let aaColor=Self.diff(first.color,second.color),aaDepth=Self.diff(first.depth,second.depth)
        for label in labels{
            let capture=o.capture(label),raw=try compareHost(capture)
            let baseName=Self.sha(Data((o.scenario.id+"/"+capture.key).utf8))
            let prefix=out.appendingPathComponent(baseName)
            // Preserve all actual raw A/A evidence, including a failed arm.
            for (image,suffix) in [(first,"a"),(second,"b")]{
                try image.color.write(to:URL(fileURLWithPath:prefix.path+"-"+suffix+".bgra"))
                try image.depth.write(to:URL(fileURLWithPath:prefix.path+"-"+suffix+".depth32"))
            }
            try raw.write(to:URL(fileURLWithPath:prefix.path+"-packet.json"))
            try Self.require(aaColor==0 && aaDepth==0 && first.matrix==second.matrix,"actual Apple camera A/A mismatch "+capture.key+" "+o.scenario.id)
            let (colors,covered)=try coverage(first)
            try Self.require(!rows.contains(where:{$0.key==capture.key && $0.scenario==o.scenario.id}),"duplicate actual camera frame evidence")
            let active = !o.scenario.stock && o.expected != nil,fall = !o.scenario.stock && !active
            var stockColorDelta:Int?,stockDepthDelta:Int?
            if !o.scenario.stock {
                guard let baseline=stocks[capture.key]else{throw Fault(detail:"actual current stock reference missing "+capture.key)}
                try Self.require(Self.sha(raw)==baseline.captureSHA256,"actual same Apple Stage packet, no alternate physics")
                let base=out.appendingPathComponent(baseline.baseName)
                let oldColor=try Data(contentsOf:URL(fileURLWithPath:base.path+"-a.bgra")),oldDepth=try Data(contentsOf:URL(fileURLWithPath:base.path+"-a.depth32"))
                let dc=Self.diff(first.color,oldColor),dd=Self.diff(first.depth,oldDepth)
                stockColorDelta=dc;stockDepthDelta=dd
                if fall {
                    try Self.require(label.hasSuffix("-refused") && first.matrix==baseline.actualCameraWords && dc==0 && dd==0,"actual source fallback must be exact current stock camera and pixels")
                    actualFallbacks+=1
                }else {
                    try Self.require(first.matrix != baseline.actualCameraWords && dc>Self.width*Self.height/100 && dd>0,"new real alternate camera rendered distinct actual scene")
                    actualAlternates+=1;if label.hasSuffix("-recovered"){actualRecovered+=1}
                }
            }
            let r=Row(key:capture.key,scenario:o.scenario.id,label:label,routeID:capture.routeID,tick:capture.tick,stock:o.scenario.stock,active:active,fallback:fall,
                      actualCameraWords:first.matrix,captureSHA256:Self.sha(raw),colorSHA256:Self.sha(first.color),depthSHA256:Self.sha(first.depth),
                      repeatColorSHA256:Self.sha(second.color),repeatDepthSHA256:Self.sha(second.depth),baseName:baseName,colors:colors,covered:covered,aaColor:aaColor,aaDepth:aaDepth,stockColorDelta:stockColorDelta,stockDepthDelta:stockDepthDelta)
            rows.append(r);if o.scenario.stock{stocks[capture.key]=r};try persist()
        }
    }
    func run()throws{
        let scenarios=phase=="B" ? CameraAcceptanceDrive.Scenario.stocks+CameraAcceptanceDrive.Scenario.alternates:CameraAcceptanceDrive.Scenario.stocks
        for scenario in scenarios {
            let summary=try CameraAcceptanceDrive.run(scenario,makeObserver:{b,user in
                let selected=user.prefs.downhillCamera.qualified(for:user.route)
                try Self.require(selected==scenario.camera,"actual persisted Settings → actual original camera owner")
                let live=try ActualProductDownhillEncoding(binding:b,asset:stockAsset,device:device,queue:queue,library:defaultLibrary,
                                                           originalCamera:selected,reducedCameraMotion:user.prefs.cameraReducedMotion)
                return .init(observe:{o in
                    let labels=o.labels.filter{scenario.draws($0)}
                    if labels.isEmpty {
                        _=try self.project(live,binding:b,o:o)
                    }else{
                        let first=try self.draw(live,binding:b,o:o),second=try self.draw(live,binding:b,o:o)
                        try self.record(first,second,labels:labels,o:o)
                    }
                },finish:{
                    try Self.require(b.snapshot.phase == .inactive && b.frameLease==nil,"actual retired Stage source")
                    let after:Bool?=try live.projection.withFrame(drawableWidth:Self.width,drawableHeight:Self.height,presentationTime:200){_ in throw Fault(detail:"retired Stage projected actual frame")}
                    try Self.require(after==nil && self.submitted==self.completed,"actual no frame after leave + completed real Metal")
                    self.retired+=1
                })
            })
            guard let pinned=expectedDrives[scenario.routeKey]else{throw Fault(detail:"actual source scenario not pinned")}
            try Self.require(summary.ticks==pinned.ticks && summary.observations==pinned.observations && summary.sourcePackets==pinned.sourcePackets && summary.sourceFallbacks==pinned.sourceFallbacks && summary.selectedLabels==pinned.selectedLabels && abs(summary.station-pinned.station)<=0.000001,"actual shared source drive differs from host")
            drives.append(summary);try persist()
            print("ACTUAL_MAC_CAMERA_SCENARIO",scenario.id,summary.ticks,summary.selectedLabels.count)
        }
        try Self.require(stocks.count==24 && submitted==completed && verifiedSourceMatrices>submitted && retired==scenarios.count,"actual source/Mac Metal termination")
        if phase=="B"{
            try Self.require(rows.count==60 && actualFallbacks==6 && actualRecovered==6 && actualAlternates==30,"actual all three view modes, six clearance refusals/recoveries")
        }else{try Self.require(rows.count==24 && actualAlternates==0 && actualFallbacks==0,"actual old stock-only camera captures")}
        let r:[String:Any]=["schema":"native-downhill-camera-actual-macos-v1","phase":phase,"actualAppleMac":true,"actualMetal":true,
            "actualAppleSIMD":true,"physicalIPhone":false,"actualUIKit":false,"productAppStarted":false,"releaseQualified":false,"productActivation":false,
            "actualMetalDevice":device.name,"frames":rows.count,"stockFrames":stocks.count,"actualCommands":submitted,"completed":completed,
            "verifiedSourceMatrices":verifiedSourceMatrices,"nonGPUSourceObservations":nonGPUSourceObservations,"hostFrames":hostFrames,
            "maxHostResidual":maxHostResidual,"actualAlternates":actualAlternates,"actualFallbacks":actualFallbacks,"actualRecovered":actualRecovered,
            "retired":retired,"sourceStageChecks":CameraAcceptanceDrive.checks,"sourceSettingsEntryChecks":RealCameraEntry.checks]
        let payload=try JSONSerialization.data(withJSONObject:r,options:[.sortedKeys,.prettyPrinted])
        try payload.write(to:out.appendingPathComponent("ACTUAL-CAMERA-RECEIPT.json"))
        try encoder.encode(rows).write(to:out.appendingPathComponent("ACTUAL-CAMERA-FRAMES.json"))
        print("ACTUAL_MAC_CAMERA_PASS",phase,rows.count,submitted,verifiedSourceMatrices,actualFallbacks,actualRecovered)
    }
}

@main @MainActor enum AppleDownhillCameraMain {
    static func main()throws{
        let a=CommandLine.arguments
        try AppleDownhillCamera.require(a.count==5,"actual witness arguments: phase output hostFrames hostDrives")
        let evidence=try AppleDownhillCamera(phase:a[1],out:URL(fileURLWithPath:a[2]),expectedFrames:URL(fileURLWithPath:a[3]),drives:URL(fileURLWithPath:a[4]))
        try evidence.run()
    }
}
