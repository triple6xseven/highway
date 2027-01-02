#if canImport(Metal) && canImport(CryptoKit)
import Foundation
import Metal
import CryptoKit
/// Fixed first actual original frame only. Diagnostic selection is never
/// a product substitute, a successful composite acceptance, or a Stage.
@main enum HighwayFullGPUCommandDiagnostic {
    enum Fault:Error{case refused(String),done}
    struct SourceReceipt:Decodable{struct Frame:Decodable{let id,path,sha256:String;let bytes,coverage:Int;let submitted:[String:Int]};let sourceRevision:String;let frames:[Frame]}
    struct Seal:Decodable{let schema:Int,sourceRevision,sourceFrames,sourceManifest,sourceHorizon,sourceStock,sourceGPUReceipt,disjointMipManifest,staticMSLCatalog:String}
    struct Target {let color,depth:MTLTexture;let w,h,row:Int}
    static func require(_ yes:@autoclosure ()throws->Bool,_ context:String)throws{if try !yes(){throw Fault.refused(context)}}
    static func sha(_ d:Data)->String{SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
    static func checked(_ p:URL,_ digest:String)throws->Data{let d=try Data(contentsOf:p);try require(sha(d)==digest,"exact source bytes "+p.lastPathComponent);return d}
    static func main()throws{
        let a=CommandLine.arguments;try require(a.count==14,"same exact source inputs as prior full Metal")
        let scene=URL(fileURLWithPath:a[1]),stock=URL(fileURLWithPath:a[2]),camera=URL(fileURLWithPath:a[3]),tapes=URL(fileURLWithPath:a[4]),plaza=URL(fileURLWithPath:a[5]),assets=URL(fileURLWithPath:a[6]),horizon=URL(fileURLWithPath:a[7]),mips=URL(fileURLWithPath:a[8]),fleet=URL(fileURLWithPath:a[9]),catalog=URL(fileURLWithPath:a[10]),source=URL(fileURLWithPath:a[11]),libURL=URL(fileURLWithPath:a[12]),out=URL(fileURLWithPath:a[13]);try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let seal=try JSONDecoder().decode(Seal.self,from:checked(source.appendingPathComponent("FULL-SOURCE-SEAL.json"),"d7f2c036247199168130fd692216dfa16b97754aae9c17c2f0564b100a115d51")),receipt=try JSONDecoder().decode(SourceReceipt.self,from:checked(source.appendingPathComponent("SOURCE-FULL-SCENE-GPU-RECEIPT.json"),seal.sourceGPUReceipt));try require(seal.schema==1 && seal.sourceRevision==NativeHighwayLiteralShaderABI.sourceRevision && receipt.sourceRevision==seal.sourceRevision && receipt.frames.count==54 && receipt.frames[0].id=="rigid-fresh-steady-t0-district0" && receipt.frames[0].sha256=="1b0aa49119c962add49e650ebf445f8c0867f8f726b2298ee235e763592af3df","exact failed first frame context")
        _=try checked(scene.appendingPathComponent("FRAMES.json"),seal.sourceFrames);_=try checked(scene.appendingPathComponent("MANIFEST.json"),seal.sourceManifest);_=try checked(stock.appendingPathComponent("CLOSE-STOCK.json"),seal.sourceStock);_=try checked(horizon.appendingPathComponent("HORIZON.json"),seal.sourceHorizon);_=try checked(mips.appendingPathComponent("SOURCE-FULL-TEXTURE-MIPS.json"),seal.disjointMipManifest);let programs=try checked(catalog,seal.staticMSLCatalog),ref=receipt.frames[0],original=try checked(source.appendingPathComponent(ref.path),ref.sha256)
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Fault.refused("actual Metal required")};let library=try device.makeLibrary(URL:libURL),renderer=try NativeHighwayLiteralSceneMetal(device:device,uploadQueue:queue,library:library,shaderReceipt:programs,sceneryDirectory:assets,extraDirectory:assets,sourceTextureDirectory:scene,sourceTextureManifestSHA256:seal.sourceManifest,sourceMipDirectory:mips,sourceMipManifestSHA256:seal.disjointMipManifest,horizonDirectory:horizon,fleetDirectory:fleet,colorFormat:.rgba8Unorm,depthFormat:.depth32Float)
        let abi=try NativeHighwayLiteralShaderABI(shaderCatalog:programs,sceneryCatalog:Data(contentsOf:assets.appendingPathComponent("scenery.json")),extraCatalog:Data(contentsOf:assets.appendingPathComponent("extras.json")),sha256:sha)
        var commands=[[String:Any]](),comparisons=[[String:Any]](),classification="notRun",drawOrder=[String](),originalCounts=[String:Int]()
        func save()throws{
            let info:[String:Any]=["diagnosticOnly":true,"productActivation":false,"actualStage":false,"priorFailedExactRevision":"6d96417f1c5f304f159f24f5b5a2e1e544ba8f94","sourceRevision":seal.sourceRevision,"sourceFrame":ref.id,"sourceRGBA":ref.sha256,"sourceSubmitted":originalCounts,"device":device.name,"drawOrder":drawOrder,"commands":commands,"comparisons":comparisons,"classification":classification]
            try JSONSerialization.data(withJSONObject:info,options:[.prettyPrinted,.sortedKeys]).write(to:out.appendingPathComponent("APPLE-FIRST-FULL-GPU-COMMAND-DIAGNOSTIC.json"),options:.atomic)
        }
        func target(_ w:Int,_ h:Int)throws->Target{
            let cd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:w,height:h,mipmapped:false),dd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:w,height:h,mipmapped:false);cd.storageMode = .private;cd.usage=[.renderTarget];dd.storageMode = .private;dd.usage=[.renderTarget];guard let c=device.makeTexture(descriptor:cd),let d=device.makeTexture(descriptor:dd)else{throw Fault.refused("target")};return .init(color:c,depth:d,w:w,h:h,row:(w*4+255)&(~255))
        }
        func make(_ label:String)throws->MTLCommandBuffer{let desc=MTLCommandBufferDescriptor();desc.errorOptions = .encoderExecutionStatus;guard let x=queue.makeCommandBuffer(descriptor:desc)else{throw Fault.refused("command")};x.label=label;return x}
        func complete(_ cmd:MTLCommandBuffer,ids:[String],kind:String)throws->Bool{
            let label=cmd.label ?? "";commands.append(["label":label,"kind":kind,"ids":ids,"phase":"committing"]);try save();print("GPU_DIAGNOSTIC_BEGIN",label,ids.joined(separator:","));fflush(nil)
            let start=ProcessInfo.processInfo.systemUptime;cmd.commit();cmd.waitUntilCompleted();let end=ProcessInfo.processInfo.systemUptime
            let err=cmd.error as NSError?,ok=cmd.status == .completed;var row:[String:Any]=["label":label,"kind":kind,"ids":ids,"phase":"completed","success":ok,"status":cmd.status.rawValue,"elapsedSeconds":end-start]
            if let err{row["errorDomain"]=err.domain;row["errorCode"]=err.code;row["errorDescription"]=err.localizedDescription;row["encoderExecutionDetail"]=String(describing:err.userInfo)}
            if cmd.gpuStartTime.isFinite && cmd.gpuEndTime.isFinite{row["gpuSeconds"]=max(0,cmd.gpuEndTime-cmd.gpuStartTime)}
            commands[commands.count-1]=row;try save();print("GPU_DIAGNOSTIC_END",label,ok,row["errorDescription"] ?? "",row["elapsedSeconds"] ?? "");fflush(nil);return ok
        }
        func encode(_ cmd:MTLCommandBuffer,_ owner:NativeHighwayVisualDomain,_ frame:NativeHighwayFullVisualFrame,_ t:Target,_ ids:[String],first:Bool,retainDepth:Bool)throws{
            let p=MTLRenderPassDescriptor();p.colorAttachments[0].texture=t.color;p.colorAttachments[0].clearColor = .init(red:0,green:0,blue:0,alpha:0);p.colorAttachments[0].loadAction=first ? .clear:.load;p.colorAttachments[0].storeAction = .store;p.depthAttachment.texture=t.depth;p.depthAttachment.clearDepth=1;p.depthAttachment.loadAction=first ? .clear:.load;p.depthAttachment.storeAction=retainDepth ? .store:.dontCare
            guard let e=cmd.makeRenderCommandEncoder(descriptor:p)else{throw Fault.refused("actual GPU encoder")};e.label=ids.joined(separator:"|")
            let r=try renderer.encodeDiagnosticSelection(owner:owner,frame:frame,encoder:e,selection:Set(ids));e.endEncoding();try require(r.ids==ids && r.submitted==Dictionary(uniqueKeysWithValues:ids.map{($0,ref.submitted[$0]!)}),"exact source identity/order and instance counts")
        }
        func readback(_ t:Target,_ cmd:MTLCommandBuffer)throws->MTLBuffer{
            guard let b=device.makeBuffer(length:t.row*t.h,options:.storageModeShared),let e=cmd.makeBlitCommandEncoder()else{throw Fault.refused("actual GPU blit encoder")};e.label="original full rgba8 blit only";e.copy(from:t.color,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:t.w,height:t.h,depth:1),to:b,destinationOffset:0,destinationBytesPerRow:t.row,destinationBytesPerImage:t.row*t.h);e.endEncoding();return b
        }
        func pixels(_ b:MTLBuffer,_ t:Target)->Data{var d=Data();for y in 0..<t.h{d.append(Data(bytes:b.contents().advanced(by:y*t.row),count:t.w*4))};return d}
        func compare(_ actual:Data,_ t:Target,_ label:String)throws{
            try require(actual.count==original.count && actual.count==t.w*t.h*4,"same original pixels");let x=[UInt8](actual),y=[UInt8](original);var ac=0,sc=0,both=0,union=0,errors=[Int]();let w=t.w,h=t.h
            for i in 0..<w*h{let a=x[4*i+3]>0,b=y[4*i+3]>0;if a{ac+=1};if b{sc+=1};if a&&b{both+=1};if a||b{union+=1}}
            func interior(_ r:Int,_ c:Int)->Bool{for dy in -1...1{for dx in -1...1{let i=4*((r+dy)*w+c+dx)+3;if x[i]==0||y[i]==0{return false}}};return true}
            for r in 1..<(h-1){for c in 1..<(w-1) where interior(r,c){let i=4*(r*w+c);errors.append((0..<3).map{abs(Int(x[i+$0])-Int(y[i+$0]))}.max()!)}};errors.sort();func p(_ a:Double)->Int{errors.isEmpty ? 255:errors[Int(Double(errors.count-1)*a)]};let iou=union==0 ? 0:Double(both)/Double(union),p50=p(0.5),p95=p(0.95),p99=p(0.99),pass=iou>=0.98 && ac>w*h*99/100 && sc>w*h*99/100 && errors.count>2000 && p50<=3 && p95<=16 && p99<=45
            try actual.write(to:out.appendingPathComponent(label+".rgba8"));comparisons.append(["label":label,"sha256":sha(actual),"coverage":ac,"sourceCoverage":sc,"IoU":iou,"interior":errors.count,"p50":p50,"p95":p95,"p99":p99,"unchangedBoundPass":pass]);try save()
        }
        do{try HighwayFullSceneFixtureDriver.run(sceneRoot:scene,stockRoot:stock,cameraFile:camera,source:tapes,plazaFile:plaza,sha256:sha){owner,frame,expected in
            try require(expected.id==ref.id && frame.width==480 && frame.height==270,"actual first source frame")
            let draws=try abi.draws(owner:owner,frame:frame);drawOrder=draws.map(\.id);originalCounts=Dictionary(uniqueKeysWithValues:draws.map{($0.id,$0.instances)});try require(drawOrder.count==32 && originalCounts==ref.submitted,"actual pinned 32 draws");classification="isolating";try save()
            // 32 independently labeled render-only commands. If one fails,
            // stop instead of trusting a possibly poisoned GPU context.
            for id in drawOrder{let t=try target(frame.width,frame.height),cmd=try make("isolate-"+id);try encode(cmd,owner,frame,t,[id],first:true,retainDepth:false);if try !complete(cmd,ids:[id],kind:"single-render-only"){classification="isolatedRenderFailure:"+id;try save();throw Fault.done}}
            // Preserve original draw order and depth/color across six bounded
            // render-only command buffers. Diagnostic, never product renderer.
            classification="chunking";try save();let t=try target(frame.width,frame.height)
            for start in stride(from:0,to:drawOrder.count,by:6){let ids=Array(drawOrder[start..<min(start+6,drawOrder.count)]),cmd=try make("chunk-"+String(start));try encode(cmd,owner,frame,t,ids,first:start==0,retainDepth:true);if try !complete(cmd,ids:ids,kind:"chunk-render-only"){classification="chunkRenderFailure:"+String(start);try save();throw Fault.done}}
            let chunkBlit=try make("chunk-readback"),chunkBuffer=try readback(t,chunkBlit);if try !complete(chunkBlit,ids:drawOrder,kind:"separate-readback"){classification="chunkReadbackFailure";try save();throw Fault.done};try compare(pixels(chunkBuffer,t),t,"chunked")
            // Full original draw order, render and blit split. One actual
            // first-frame command; no 54-frame/presentation acceptance.
            classification="fullRenderOnly";try save();let u=try target(frame.width,frame.height),full=try make("full-render-only");try encode(full,owner,frame,u,drawOrder,first:true,retainDepth:false);if try !complete(full,ids:drawOrder,kind:"full-render-only"){classification="fullRenderOnlyFailureAfterIsolatedAndChunked";try save();throw Fault.done}
            let fullBlit=try make("full-separate-readback"),fullBuffer=try readback(u,fullBlit);if try !complete(fullBlit,ids:drawOrder,kind:"separate-readback"){classification="fullSeparateReadbackFailure";try save();throw Fault.done};try compare(pixels(fullBuffer,u),u,"full-split")
            // Same old combined command, but only after bounded distinctions
            // and with labels / execution status. Old red remains independent.
            classification="originalCombinedFirstFrame";try save();let v=try target(frame.width,frame.height),combined=try make("full-original-combined");try encode(combined,owner,frame,v,drawOrder,first:true,retainDepth:false);let b=try readback(v,combined);if try !complete(combined,ids:drawOrder,kind:"full-render-and-blit"){classification="combinedRenderBlitFailureAfterSplitSuccess";try save();throw Fault.done};try compare(pixels(b,v),v,"full-combined");classification="firstFrameCommandsCompletedDiagnosticOnly";try save();throw Fault.done
        }}catch Fault.done{}
        try require(!drawOrder.isEmpty && !commands.isEmpty && (classification.contains("Failure") || classification=="firstFrameCommandsCompletedDiagnosticOnly" || classification.hasPrefix("isolatedRenderFailure")),"diagnostic reached actual GPU classification")
        print("FREE_RIDE_FIRST_ACTUAL_GPU_COMMAND_DIAGNOSTIC_RECORDED",classification,"commands",commands.count,"unchangedOriginalBounds",comparisons,"actualStage=false productActivation=false diagnosticOnly=true");fflush(nil)
    }
}
#endif
