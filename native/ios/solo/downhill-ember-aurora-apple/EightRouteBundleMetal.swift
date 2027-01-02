import Foundation
import Metal
import CryptoKit
import simd

/// Fresh private macOS bundle with actual stock car and product draw code.
/// No UIKit, MTKView/currentDrawable/present or physical iPhone claim.
@MainActor final class EightRouteBundleMetal {
    enum Failure:Error {case invalid(String)}
    struct Readback {let color:Data,depth:Data?}
    let device:MTLDevice,queue:MTLCommandQueue,library:MTLLibrary,stock:SliceAsset,out:URL
    let samples:[Int];var live:[Int:ActualProductDownhillEncoding]=[:],rows:[[String:Any]]=[],commands=0
    static let width=448,height=207
    init(out:URL)throws {
        self.out=out;try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        guard let d=MTLCreateSystemDefaultDevice(),let q=d.makeCommandQueue(),let u=Bundle.main.url(forResource:"default",withExtension:"metallib")else{throw Failure.invalid("actual bundle/device")}
        device=d;queue=q;library=try d.makeLibrary(URL:u);stock=try SliceAsset.load(vehicleID:31)
        samples=[1,2,4].filter{d.supportsTextureSampleCount($0)}
    }
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Failure.invalid(message)}}
    static func sha(_ b:Data)->String {SHA256.hash(data:b).map{String(format:"%02x",$0)}.joined()}
    static func diff(_ a:Data,_ b:Data)->Int {
        precondition(a.count==b.count);let x=[UInt8](a),y=[UInt8](b);var count=0
        for i in stride(from:0,to:x.count,by:4) {if x[i] != y[i] || x[i+1] != y[i+1] || x[i+2] != y[i+2] || x[i+3] != y[i+3]{count+=1}}
        return count
    }
    static func words(_ d:Data)->[UInt32] {
        let b=[UInt8](d);precondition(b.count%4==0);var result=[UInt32]();result.reserveCapacity(b.count/4)
        for i in stride(from:0,to:b.count,by:4){let b0=UInt32(b[i]),b1=UInt32(b[i+1])<<8,b2=UInt32(b[i+2])<<16,b3=UInt32(b[i+3])<<24;result.append((b0|b1)|(b2|b3))}
        return result
    }
    func prepare(_ b:ZxcSportTouchBinding)throws {
        for n in samples{live[n]=try ActualProductDownhillEncoding(binding:b,asset:stock,device:device,queue:queue,library:library,sampleCount:n)}
        try Self.require(b.ghostRenderingAvailable,"real ghost Metal pipeline")
    }
    func draw(_ b:ZxcSportTouchBinding,n:Int,_ control:ActualProductDownhillEncoding.Control)throws->Readback {
        guard let owner=live[n]else{throw Failure.invalid("actual pipeline")};let w=Self.width,h=Self.height,row=(w*4+255)/256*256,bytes=row*h
        func texture(_ format:MTLPixelFormat,_ samples:Int)->MTLTexture? {let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget;if samples>1{d.textureType = .type2DMultisample;d.sampleCount=samples};return device.makeTexture(descriptor:d)}
        guard let color=texture(.bgra8Unorm_srgb,1),let depth=texture(.depth32Float,n),let cb=queue.makeCommandBuffer(),let cr=device.makeBuffer(length:bytes,options:.storageModeShared)else{throw Failure.invalid("readback allocation")}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].clearColor=MTLClearColor(red:0.035,green:0.014,blue:0.075,alpha:1)
        if n==1{pass.colorAttachments[0].texture=color;pass.colorAttachments[0].storeAction = .store}else{guard let ms=texture(.bgra8Unorm_srgb,n)else{throw Failure.invalid("MSAA allocation")};pass.colorAttachments[0].texture=ms;pass.colorAttachments[0].resolveTexture=color;pass.colorAttachments[0].storeAction = .multisampleResolve}
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.clearDepth=1;pass.depthAttachment.storeAction = n==1 ? .store:.dontCare
        let before=b.snapshot;var expired:GroundedFullSceneFrame?
        let accepted=try owner.projection.withFrame(drawableWidth:w,drawableHeight:h){frame -> Bool in
            try Self.require(frame.practiceRoute==b.practiceRoute && frame.pose.committedTick==before.ride.history.ticks && frame.pose.station==before.pose.s,"committed source identity")
            if [.orchard,.ember,.aurora].contains(b.practiceRoute),let ghost=frame.ghost,let sample=b.ghostSample(for:before) {
                let offset=SIMD3(before.pose.x,before.pose.y,before.pose.z)-SIMD3(Double(frame.pose.position.x),Double(frame.pose.position.y),Double(frame.pose.position.z))
                let e=sample.position-offset,v=ghost.chassis.columns.3
                try Self.require(abs(Double(v.x)-e.x)<0.001 && abs(Double(v.y)-e.y)<0.001 && abs(Double(v.z)-e.z)<0.001,"actual shared player render origin")
            }
            _=try owner.vehicle.plan(frame);guard let en=cb.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.invalid("actual render encoder")};defer{en.endEncoding()}
            try owner.encode(en,frame:frame,control:control);expired=frame;return true
        }
        try Self.require(accepted==true&&b.snapshot==before,"render cannot change ride")
        guard let expired else{throw Failure.invalid("missing actual render token")};do{_=try owner.vehicle.plan(expired);throw Failure.invalid("retained frame accepted")}catch GroundedFullSceneError.staleFrame{}
        guard let blit=cb.makeBlitCommandEncoder()else{throw Failure.invalid("blit")};let size=MTLSize(width:w,height:h,depth:1),origin=MTLOrigin(x:0,y:0,z:0)
        blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:cr,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:bytes)
        var dr:MTLBuffer?;if n==1 {guard let d=device.makeBuffer(length:bytes,options:.storageModeShared)else{throw Failure.invalid("depth readback")};dr=d;blit.copy(from:depth,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:d,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:bytes)}
        blit.endEncoding();cb.commit();cb.waitUntilCompleted();guard cb.status == .completed else{throw Failure.invalid("GPU failed \(String(describing:cb.error))")};commands+=1
        func raw(_ buf:MTLBuffer)->Data {var result=Data();for y in 0..<h{result.append(Data(bytes:buf.contents().advanced(by:y*row),count:w*4))};return result}
        return .init(color:raw(cr),depth:dr.map(raw))
    }
    func compare(_ b:ZxcSportTouchBinding,label:String,expectVisible:Bool)throws->Bool {
        var positive=false
        for n in samples where n==1 || label=="grid" || expectVisible {
            let a=try draw(b,n:n,.all),off=try draw(b,n:n,.withoutGhost),again=try draw(b,n:n,.all)
            try Self.require(a.color==again.color && a.depth==again.depth,"repeat exact actual frame")
            let diff=Self.diff(a.color,off.color)
            if !expectVisible{try Self.require(diff==0 && a.depth==off.depth,"hidden ghost changed scene")}
            if diff>0{positive=true}
            if let d=a.depth,let d0=off.depth {
                let x=Self.words(d).map{Float(bitPattern:$0)},y=Self.words(d0).map{Float(bitPattern:$0)}
                try Self.require(zip(x,y).allSatisfy{a,b in a.isFinite && b.isFinite && a>=0 && a<=1 && a<=b},"ghost depth may only be closer")
                if diff>0{try Self.require(Self.diff(d,d0)>0,"visible ghost no depth evidence")}
            }
            if [.orchard,.ember,.aurora].contains(b.practiceRoute) && n==1 {
                let noCar=try draw(b,n:n,.withoutCar),carDiff=Self.diff(a.color,noCar.color)
                try Self.require(carDiff>0,"actual stock player renders")
                let prefix="route\(b.practiceRoute.index)-\(label)-aa1"
                try noCar.color.write(to:out.appendingPathComponent(prefix+"-noCar.bgra"))
                if let d=noCar.depth{try d.write(to:out.appendingPathComponent(prefix+"-noCar.depth32"))}
                rows.append(["route":b.practiceRoute.index,"label":label+"-stock","samples":1,"tick":b.snapshot.ride.history.ticks,"pixelDiff":diff,"carDiff":carDiff,"noCarSHA256":Self.sha(noCar.color)])
            }
            if diff>0 || !expectVisible || (n==1 && [.orchard,.ember,.aurora].contains(b.practiceRoute)) {
                let prefix="route\(b.practiceRoute.index)-\(label)-aa\(n)"
                try a.color.write(to:out.appendingPathComponent(prefix+"-on.bgra"));try off.color.write(to:out.appendingPathComponent(prefix+"-off.bgra"))
                if let d=a.depth,let d0=off.depth {try d.write(to:out.appendingPathComponent(prefix+"-on.depth32"));try d0.write(to:out.appendingPathComponent(prefix+"-off.depth32"))}
                rows.append(["route":b.practiceRoute.index,"label":label,"samples":n,"tick":b.snapshot.ride.history.ticks,"pixelDiff":diff,"onSHA256":Self.sha(a.color),"offSHA256":Self.sha(off.color)])
            }
        }
        return positive
    }
    func test(root:URL,orchard:URL,groups:URL,ember:URL,aurora:URL,dual:URL)throws {
        let pad=NativeInputPoint(x:120,y:120),title=CGRect(x:56,y:8,width:214,height:46),viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377),chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)]
        for index in 0..<5{
            let scope=try NativeSoloTougeScope(index:index,direction:.downhill),tape=try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent("route\(index)-attack-clean.attack.json")),scope:scope)
            var replay=try NativeDownhillTrialReplay(tape:tape,captureGhost:true);while try !replay.advance(maximum:512){}
            guard let trace=replay.ghost else{throw Failure.invalid("no verified actual ghost")}
            let route=try NativeDownhillPracticeRoute(index:index,layout:1,direction:1),b=try ZxcSportTouchBinding(foregroundGapPolicy:.interrupt,practiceRoute:route,objective:.attack)
            try prepare(b)
            guard let handlers=b.attachForHostTest()else{throw Failure.invalid("host receipt")}
            b.foregrounded();b.focusGained();try Self.require(b.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"layout")
            try Self.require(b.installAttackGhost(trace,tape:tape),"actual verified trace install")
            _=try compare(b,label:"grid",expectVisible:false)
            try Self.require(b.resume(),"actual resume")
            guard let epoch=b.frameLease else{throw Failure.invalid("input lease")}
            handlers.newPrimary(epoch);guard let gas=handlers.begin(.gas,pad,epoch)else{throw Failure.invalid("gas")}
            handlers.move(gas,.init(x:120,y:83),nil,epoch);_=b.frame(at:0,lease:epoch)
            var shown=false
            for n in 1...1500{
                let next=b.frame(at:Double(n)/120,lease:epoch)
                try Self.require(next.state.phase == .driving && next.committedTicks==1,"actual touch drive")
                if n%60==0,let p=b.ghostSample(for:next.state){
                    let gap=p.station-next.state.pose.s
                    if gap>6 && gap<38 {
                        shown=try compare(b,label:"visible-\(n)",expectVisible:true)
                        if shown{break}
                    }
                }
            }
            try Self.require(shown,"visible authentic ghost GPU on route \(index)")
            b.pause();let paused=b.snapshot
            _=b.frame(at:99,lease:epoch);try Self.require(b.snapshot==paused,"stale frame mutated player")
            try b.reset();try Self.require(b.ghostSample(for:b.snapshot)==nil,"old trace survived fresh retry")
            b.leave();live.removeAll()
            print("ACTUAL_GHOST_GPU_PASS",index)
        }
        // Exact route5 digital pair, independently frozen by original source. Both
        // sides of the target seam are actual committed group-end snapshots.
        let scope=try NativeSoloTougeScope(index:5,direction:.downhill),tape=try NativeSoloAttackTape.decode(Data(contentsOf:orchard.appendingPathComponent("route5-attack-clean-pulse100.attack.json")),scope:scope)
        var replay=try NativeDownhillTrialReplay(tape:tape,captureGhost:true);while try !replay.advance(maximum:512){}
        guard let trace=replay.ghost else{throw Failure.invalid("actual route5 verified record")}
        let b=try ZxcSportTouchBinding(practiceRoute:.orchard,objective:.attack);try prepare(b)
        guard let h=b.attachForHostTest()else{throw Failure.invalid("route5 host receipt")}
        b.foregrounded();b.focusGained();try Self.require(b.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"route5 layout")
        try Self.require(b.installAttackGhost(trace,tape:tape),"actual route5 ghost")
        _=try compare(b,label:"grid",expectVisible:false)
        try Self.require(b.resume(),"route5 resume")
        guard let lease=b.frameLease else{throw Failure.invalid("route5 lease")}
        let bytes=[UInt8](try Data(contentsOf:groups));try Self.require(bytes.count==2754*5,"frozen route5 groups")
        h.newPrimary(lease);guard let gas=h.begin(.gas,pad,lease),let brake=h.begin(.brake,pad,lease)else{throw Failure.invalid("route5 pedals")}
        _=b.frame(at:0,lease:lease);var last=127,steer:NativeTouchReceipt?,count=0,shown=false,seamBefore=false,seamAfter=false
        for k in 0..<2754 {
            let i=k*5,s=Int(bytes[i]);if s != last{if let r=steer{h.end(r,.ended,nil,lease)};steer=s<127 ? h.begin(.left,pad,lease):s>127 ? h.begin(.right,pad,lease):nil};last=s
            h.move(gas,.init(x:120,y:120+60*(Double(bytes[i+1])/255-1)),nil,lease);h.move(brake,.init(x:120,y:120+60*(Double(bytes[i+2])/255-1)),nil,lease)
            let f=b.frame(at:Double((k+1)*4)/120,lease:lease);count+=f.committedTicks
            try Self.require(f.committedTicks==(k==2753 ? 1:4),"actual digital route5 tick")
            if count==6384{try Self.require(f.state.pose.s>1300 && f.state.pose.s<1450,"actual original divergent station");shown=try compare(b,label:"visible-6384",expectVisible:true)}
            if count==10948{try Self.require(f.state.pose.s<2400 && (b.ghostSample(for:f.state)?.station ?? 0)<2400,"pre-seam pair");seamBefore=try compare(b,label:"seam-before",expectVisible:true)}
            if count==10952{try Self.require(f.state.pose.s<2400 && (b.ghostSample(for:f.state)?.station ?? 0)>2400,"cross-seam pair");seamAfter=try compare(b,label:"seam-after",expectVisible:true)}
        }
        try Self.require(count==11013 && shown && (seamBefore || seamAfter) && b.trial?.result?.correctedTicks==11013,"route5 genuine seam and branch GPU")
        _=try compare(b,label:"terminal",expectVisible:false)
        b.leave();live.removeAll();print("ACTUAL_GHOST_ORCHARD_GPU_PASS",count,shown,seamBefore,seamAfter)
        // Original paired digital source frozen before native; the exact shared current product draw is used for both new routes.
        let plan=try EightRouteDigitalPairs.plan(dual),roots=[ember,aurora]
        var newRoutes=[[String:Any]]()
        for (i,p) in plan.routes.enumerated(){
            let target=try EightRouteDigitalPairs.target(p,root:roots[i]);guard let race=p.cases.first(where:{$0.id==(p.index==6 ? "ember-grouped-contact":"aurora-grouped-paced")}) else{throw Failure.invalid("frozen original paired seam case")}
            let result=try EightRouteDigitalPairs.drive(route:p,race:race,tape:target,directory:dual,prepare:{binding in try self.prepare(binding)},observe:{binding,label,expected in try self.compare(binding,label:label,expectVisible:expected)})
            try Self.require(result.visible && (result.seamBefore || result.seamAfter),"actual new route stock and ghost evidence")
            let stockRows=rows.filter{($0["route"] as? Int)==p.index && ($0["carDiff"] as? Int ?? 0)>0};try Self.require(stockRows.count>=4,"new route stock geometry at grid, visible, seam, terminal")
            newRoutes.append(["route":p.index,"actualDigitalTicks":result.count,"visible":result.visible,"seamBefore":result.seamBefore,"seamAfter":result.seamAfter,"stockRows":stockRows.count,"sourceCase":race.id,"actualPhysicalTwin":true])
            live.removeAll();print("ACTUAL_GHOST_DUAL_GPU_PASS",p.index,result.count,result.visible,result.seamBefore,result.seamAfter)
        }
        let receipt:[String:Any]=["actualMetal":true,"physicalIPhone":false,"actualUIKit":false,"actualStage":false,"actualPresentation":false,"commands":commands,"rows":rows,"routes":8,"sourceOnly":true,"orchardActualDigitalTicks":count,"orchardSeamBefore":seamBefore,"orchardSeamAfter":seamAfter,"newRoutes":newRoutes]
        try JSONSerialization.data(withJSONObject:receipt,options:[.sortedKeys]).write(to:out.appendingPathComponent("RECEIPT.json"))
    }
}
@main @MainActor enum Main {
    static func main()throws{
        let witness=try EightRouteBundleMetal(out:URL(fileURLWithPath:CommandLine.arguments[1]))
        try witness.test(root:URL(fileURLWithPath:CommandLine.arguments[2]),orchard:URL(fileURLWithPath:CommandLine.arguments[3]),groups:URL(fileURLWithPath:CommandLine.arguments[4]),ember:URL(fileURLWithPath:CommandLine.arguments[5]),aurora:URL(fileURLWithPath:CommandLine.arguments[6]),dual:URL(fileURLWithPath:CommandLine.arguments[7]))
    }
}
