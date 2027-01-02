import Foundation
import CryptoKit
import Metal

/// Same actual R4 native input bytes; independent literal original GLSL
/// translation versus the unchanged hand port on the same Apple device.
/// No physics, Stage, new renderer selection, performance or tolerance claim.
@main enum LiteralMetalDiagnostic {
    enum Fault:Error{case refused(String)}
    struct Native:Decodable {
        struct Frame:Decodable{let id,roadPath:String;let width,height,tick,district,seaStart,seaCount:Int;let sunVisible:Bool;let uniforms:[Float]}
        let sourceRevision,qualifiedParent:String;let frames:[Frame]
    }
    struct Original:Decodable {struct Frame:Decodable{let id,path,sha256:String;let bytes,coverage:Int};let frames:[Frame]}
    struct Previous:Decodable {struct Frame:Decodable{let id,sha256:String};let device:String,frames:[Frame],rejected:[String];let allPredeclaredBoundsPass:Bool}
    struct Geometry:Decodable{struct Mesh:Decodable{let id,path,sha256:String;let vertices,indices,bytes,side:Int;let depthWrite:Bool};let meshes:[Mesh]}
    struct Programs:Decodable {
        struct Program:Decodable {
            struct Stage:Decodable {
                struct Member:Decodable{let name,type:String;let offset:Int;let matrix_stride:Int?}
                struct Block:Decodable{let name:String,size,binding:Int;let members:[Member]}
                struct Attr:Decodable{let name,semantic,type:String;let location:Int}
                struct Binding:Decodable{let name,kind:String;let index:Int}
                let entry:String,uniformBlocks:[Block],attributes:[Attr],bindings:[Binding]
            }
            let id:String,stages:[String:Stage]
        }
        let programs:[Program]
    }
    struct Asset{let desc:Geometry.Mesh,v,i:MTLBuffer}
    struct Pipe{let state:MTLRenderPipelineState,v,f:Programs.Program.Stage}
    struct Metrics {let iou:Double,actualCoverage,sourceCoverage,interior,p50,p95,p99:Int;var passes:Bool{iou>=0.98 && p50<=3 && p95<=16 && p99<=45 && interior>2000};var json:[String:Any]{["iou":iou,"actualCoverage":actualCoverage,"sourceCoverage":sourceCoverage,"interior":interior,"p50":p50,"p95":p95,"p99":p99,"predeclaredBoundPass":passes]}}
    static func require(_ yes:@autoclosure ()throws->Bool,_ context:String)throws{if try !yes(){throw Fault.refused(context)}}
    static func sha(_ b:Data)->String{SHA256.hash(data:b).map{String(format:"%02x",$0)}.joined()}
    static func read(_ p:URL,_ expected:String)throws->Data{let d=try Data(contentsOf:p);try require(sha(d)==expected,p.lastPathComponent+" exact source bytes");return d}
    static func decode<T:Decodable>(_ t:T.Type,_ p:URL)throws->T{try JSONDecoder().decode(t,from:Data(contentsOf:p))}
    static let identity:[Float]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
    static func model(_ p:[Float],_ scale:Float=1)->[Float]{[scale,0,0,0,0,scale,0,0,0,0,scale,0,p[0],p[1],p[2],1]}
    static func packed(_ stage:Programs.Program.Stage,_ values:[String:[Float]])throws->Data? {
        guard let block=stage.uniformBlocks.first else{return nil};try require(stage.uniformBlocks.count==1 && block.binding==0 && block.size>0 && block.size<=576,"actual reflected UBO")
        var data=Data(count:(block.size+15)&(~15));for member in block.members {
            guard let value=values[member.name]else{throw Fault.refused("missing actual native uniform \(member.name)")}
            let count:Int;switch member.type{case "float":count=1;case "vec2":count=2;case "vec3":count=3;case "vec4":count=4;case "mat4":count=16;default:throw Fault.refused("unsupported reflected diagnostic type \(member.type)")}
            try require(value.count==count && value.allSatisfy(\.isFinite) && member.offset>=0 && member.offset+count*4<=data.count && (member.type != "mat4" || member.matrix_stride==16),"actual reflected member \(member.name)")
            value.withUnsafeBytes{b in data.replaceSubrange(member.offset..<(member.offset+count*4),with:b)}
        };return data
    }
    static func compare(_ actual:Data,_ expected:Data,_ w:Int,_ h:Int)throws->Metrics {
        try require(actual.count==expected.count && actual.count==w*h*4,"actual pixel shape");let x=[UInt8](actual),y=[UInt8](expected);var ac=0,sc=0,both=0,union=0,errors=[Int]()
        for i in 0..<w*h{let a=x[4*i+3]>0,b=y[4*i+3]>0;if a{ac+=1};if b{sc+=1};if a&&b{both+=1};if a||b{union+=1}}
        func interior(_ r:Int,_ c:Int)->Bool{for dy in -1...1{for dx in -1...1{let i=4*((r+dy)*w+c+dx)+3;if x[i]==0||y[i]==0{return false}}};return true}
        for r in 1..<(h-1){for c in 1..<(w-1) where interior(r,c){let i=4*(r*w+c);errors.append((0..<3).map{abs(Int(x[i+$0])-Int(y[i+$0]))}.max()!)}}
        errors.sort();func p(_ fraction:Double)->Int{errors.isEmpty ? 255:errors[Int(Double(errors.count-1)*fraction)]};return .init(iou:union==0 ? 0:Double(both)/Double(union),actualCoverage:ac,sourceCoverage:sc,interior:errors.count,p50:p(0.5),p95:p(0.95),p99:p(0.99))
    }
    static func main()throws {
        let a=CommandLine.arguments;try require(a.count==7,"native inputs, original source, repeated hand-port, translated program manifest, actual metallib, output")
        let n=URL(fileURLWithPath:a[1]),s=URL(fileURLWithPath:a[2]),manual=URL(fileURLWithPath:a[3]),manifest=URL(fileURLWithPath:a[4]),libURL=URL(fileURLWithPath:a[5]),out=URL(fileURLWithPath:a[6]);try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let native=try decode(Native.self,n.appendingPathComponent("NATIVE-GPU-ROAD-INPUTS.json")),programs=try decode(Programs.self,manifest);try require(native.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && native.qualifiedParent=="cf9a879c31fdaec40827a9629613a1f6c2b15277" && native.frames.count==15 && programs.programs.map(\.id)==["road","ridge0","ridge1","sky","sun","sea"],"exact prior native and generated programs")
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Fault.refused("actual Apple Metal device required")};try require(device.name=="Apple Paravirtual device","same actual driver as exact prior failure")
        let lib=try device.makeLibrary(URL:libURL);var pipes=[String:Pipe]()
        for p in programs.programs {
            guard let v=p.stages["V"],let f=p.stages["F"],let vf=lib.makeFunction(name:v.entry),let ff=lib.makeFunction(name:f.entry)else{throw Fault.refused("actual translated Metal entry \(p.id)")}
            let desc=MTLVertexDescriptor();func attr(_ i:Int,_ fmt:MTLVertexFormat,_ offset:Int,_ buffer:Int){desc.attributes[i].format=fmt;desc.attributes[i].offset=offset;desc.attributes[i].bufferIndex=buffer}
            attr(0,.float3,0,28);if p.id=="road"{try require(Set(v.attributes.map(\.location))==Set([0,4,6]),"literal road original fetch ABI");attr(4,.float2,12,28);attr(6,.float,0,29);desc.layouts[28].stride=20;desc.layouts[29].stride=4}else{try require(v.attributes.map(\.location)==[0],"literal original horizon fetch ABI");desc.layouts[28].stride=12}
            let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=vf;pd.fragmentFunction=ff;pd.vertexDescriptor=desc;pd.colorAttachments[0].pixelFormat = .rgba8Unorm;pd.colorAttachments[0].isBlendingEnabled=false;pd.depthAttachmentPixelFormat = .depth32Float
            pipes[p.id] = .init(state:try device.makeRenderPipelineState(descriptor:pd),v:v,f:f)
        }
        func buffer(_ d:Data)throws->MTLBuffer{guard let b=d.withUnsafeBytes({q -> MTLBuffer? in guard let p=q.baseAddress,q.count>0 else{return nil};return device.makeBuffer(bytes:p,length:q.count,options:.storageModeShared)})else{throw Fault.refused("actual Metal buffer")};return b}
        func depth(_ write:Bool)throws->MTLDepthStencilState{let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=write;guard let x=device.makeDepthStencilState(descriptor:d)else{throw Fault.refused("actual Metal depth")};return x}
        let write=try depth(true),readDepth=try depth(false),root=s.appendingPathComponent("native-horizon-r1/original-horizon-r1"),geometry=try JSONDecoder().decode(Geometry.self,from:read(root.appendingPathComponent("HORIZON.json"),"414f3c2859cfb862c097f0f97ad11507c9aa62068bf9f909b30ecc01cae04af0"))
        var assets=[String:Asset]();for m in geometry.meshes{let b=try read(root.appendingPathComponent(m.path),m.sha256);try require(b.count==m.bytes && b.count==m.vertices*12+m.indices*2,"original horizon asset bounds");assets[m.id] = .init(desc:m,v:try buffer(Data(b.prefix(m.vertices*12))),i:try buffer(Data(b.suffix(m.indices*2))))}
        let originalNoise=try read(s.appendingPathComponent("native-gpu-r1/source-inputs-r2/original-asphalt.rgba8"),"23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3"),ix=try Data(contentsOf:n.appendingPathComponent("indices.u16")),st=try Data(contentsOf:n.appendingPathComponent("stations.f32"));try require(originalNoise.count==1048576 && ix.count==240*13*6*2 && st.count==3374*4,"actual shared original resource sizes")
        let indices=try buffer(ix),stations=try buffer(st),stagedNoise=try buffer(originalNoise),td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:512,height:512,mipmapped:true);td.storageMode = .private;td.usage=[.shaderRead]
        guard let rough=device.makeTexture(descriptor:td),let upload=queue.makeCommandBuffer(),let blit=upload.makeBlitCommandEncoder()else{throw Fault.refused("same original asphalt texture")}
        blit.copy(from:stagedNoise,sourceOffset:0,sourceBytesPerRow:2048,sourceBytesPerImage:1048576,sourceSize:.init(width:512,height:512,depth:1),to:rough,destinationSlice:0,destinationLevel:0,destinationOrigin:.init(x:0,y:0,z:0));blit.generateMipmaps(for:rough);blit.endEncoding();upload.commit();upload.waitUntilCompleted();try require(upload.status == .completed,"same original mipmap upload completed")
        let samplerDesc=MTLSamplerDescriptor();samplerDesc.normalizedCoordinates=true;samplerDesc.sAddressMode = .repeat;samplerDesc.tAddressMode = .repeat;samplerDesc.minFilter = .linear;samplerDesc.magFilter = .linear;samplerDesc.mipFilter = .linear;samplerDesc.maxAnisotropy=1;guard let sampler=device.makeSamplerState(descriptor:samplerDesc)else{throw Fault.refused("same original texture sampler")}
        // Independent source resource diagnostic: read every actual texture
        // mip level generated by this very Metal device, not a CPU substitute.
        let mipDir=out.appendingPathComponent("actual-asphalt-mips");try FileManager.default.createDirectory(at:mipDir,withIntermediateDirectories:false)
        guard let mipCommand=queue.makeCommandBuffer(),let mipBlit=mipCommand.makeBlitCommandEncoder()else{throw Fault.refused("actual mip diagnostic encoder")};var mipBuffers=[(Int,Int,MTLBuffer)]()
        for level in 0..<rough.mipmapLevelCount {let w=max(1,512>>level),row=(w*4+255)&(~255);guard let b=device.makeBuffer(length:row*w,options:.storageModeShared)else{throw Fault.refused("actual mip diagnostic buffer")};mipBlit.copy(from:rough,sourceSlice:0,sourceLevel:level,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:w,height:w,depth:1),to:b,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*w);mipBuffers.append((w,row,b))}
        mipBlit.endEncoding();mipCommand.commit();mipCommand.waitUntilCompleted();try require(mipCommand.status == .completed,"actual mip readback completed");var mipRows=[[String:Any]]();for (level,value) in mipBuffers.enumerated(){let (w,row,b)=value;var d=Data();for y in 0..<w{d.append(Data(bytes:b.contents().advanced(by:y*row),count:w*4))};if level==0{try require(d==originalNoise,"base texture upload exact")};let name="mip-\(level).rgba8";try d.write(to:mipDir.appendingPathComponent(name));mipRows.append(["level":level,"width":w,"bytes":d.count,"sha256":sha(d),"path":name])}
        func values(_ f:Native.Frame,_ k:String)throws->[String:[Float]] {
            let u=f.uniforms;try require(u.count==76 && u.allSatisfy(\.isFinite) && u[20]==Float(f.width) && u[21]==Float(f.height) && u[35]==1 && (0...1).contains(u[28]) && (0...1).contains(u[29]),"exact native mobile clear wide packet \(f.id)")
            let eye=Array(u[16..<19]);var clip=Array(u.prefix(16));for col in 0..<4{clip[col*4+2]=2*clip[col*4+2]-clip[col*4+3]};let sun=Array(u[44..<47]);var visualSun=[Float](repeating:0,count:3);if f.sunVisible && u[29]<=0.5{let d=zip(sun,eye).map{$0.0-$0.1},l=sqrt(d.reduce(0){$0+$1*$1});try require(l>0 && l.isFinite,"actual native sun direction");visualSun=d.map{$0/l}}
            var m=identity;if k=="ridge0"{m=model([u[48],0,-290])}else if k=="ridge1"{m=model([u[49],0,-243])}else if k=="sky"{m=model(eye)}else if k=="sun"{m=model(sun,u[47])}
            // Same actual combined native clip as old hand port, restored
            // to OpenGL [-w,w] for SPIRV-Cross's documented z-only fixup.
            // This does not read original oracle camera/state as native input.
            return ["modelMatrix":m,"modelViewMatrix":identity,"projectionMatrix":clip,"viewMatrix":identity,"cameraPosition":eye,"hwRenderHeight":[u[21]],"resolution":Array(u[20..<22]),"horizon":[u[22]],"sun":[u[23]],"aspect":[u[24]],"scale":[u[25]],"clock":[u[26]],"dream":[u[27]],"submerged":[u[28]],"magic":[u[29]],"dusk":[u[30]],"nitro":[u[31]],"distanceM":[u[32]],"run":[u[33]],"plaza":[u[34]],"direction":[u[35]],"detail":[u[36]],"roadRange":[u[37]],"flow":[u[39]],"horizonColor":Array(u[40..<43]),"lampOrigin":Array(u[52..<56]),"lampSpread":Array(u[56..<59]),"tail":Array(u[60..<63]),"lift":[u[63]],"wide":[1],"fullMirror":[1],"finishIn":[-200],"storm":[0,0,0,0],"valleyRange":[335],"circuit":[0],"lapPosition":[0],"passRoad":[0],"passPaint":[0],"eclipseStation":[0],"eclipseDirection":[1],"musicPulse":[0],"pcAerialFx":[0],"pcVisualSun":visualSun,"pcCloudTravel":[u[33]]]
        }
        func encode(_ r:MTLRenderCommandEncoder,_ f:Native.Frame,_ k:String)throws {
            let p=pipes[k]!,v=try values(f,k);r.setRenderPipelineState(p.state)
            if let d=try packed(p.v,v){d.withUnsafeBytes{b in r.setVertexBytes(b.baseAddress!,length:b.count,index:0)}}
            if let d=try packed(p.f,v){d.withUnsafeBytes{b in r.setFragmentBytes(b.baseAddress!,length:b.count,index:0)}}
            for b in p.f.bindings where b.kind=="texture"{try require(b.name=="rough" && b.index==0,"original actual texture binding");r.setFragmentTexture(rough,index:b.index)}
            for b in p.f.bindings where b.kind=="sampler"{try require(b.name=="roughSmplr" && b.index==0,"original actual sampler binding");r.setFragmentSamplerState(sampler,index:b.index)}
        }
        func render(_ f:Native.Frame,_ kind:String)throws->Data {
            let row=(f.width*4+255)&(~255),cd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:f.width,height:f.height,mipmapped:false),dd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:f.width,height:f.height,mipmapped:false);cd.storageMode = .private;cd.usage=[.renderTarget];dd.storageMode = .private;dd.usage=[.renderTarget]
            guard let color=device.makeTexture(descriptor:cd),let depthTex=device.makeTexture(descriptor:dd),let result=device.makeBuffer(length:row*f.height,options:.storageModeShared),let command=queue.makeCommandBuffer()else{throw Fault.refused("actual literal Metal render target")}
            let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].clearColor = .init(red:0,green:0,blue:0,alpha:0);pass.colorAttachments[0].storeAction = .store;pass.depthAttachment.texture=depthTex;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.clearDepth=1;pass.depthAttachment.storeAction = .dontCare
            guard let r=command.makeRenderCommandEncoder(descriptor:pass)else{throw Fault.refused("actual literal Metal encoder")};r.setFrontFacing(.counterClockwise)
            if kind=="road"{let b=try Data(contentsOf:n.appendingPathComponent(f.roadPath));try require(b.count==67480,"exact stored real native road");try encode(r,f,"road");r.setDepthStencilState(write);r.setCullMode(.none);r.setVertexBuffer(try buffer(b),offset:0,index:28);r.setVertexBuffer(stations,offset:0,index:29);r.drawIndexedPrimitives(type:.triangle,indexCount:ix.count/2,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0)}else{
                for k in ["ridge0","ridge1","sun","sea","sky"]{if k=="sun" && !f.sunVisible{continue};let m=assets[k]!;try encode(r,f,k);r.setDepthStencilState(m.desc.depthWrite ? write:readDepth);r.setCullMode(m.desc.side==2 ? .none:m.desc.side==1 ? .front:.back);r.setVertexBuffer(m.v,offset:0,index:28);let start=k=="sea" ? f.seaStart:0,count=k=="sea" ? f.seaCount:m.desc.indices;try require(start>=0 && count>=0 && start+count<=m.desc.indices,"exact old native horizon range");if count>0{r.drawIndexedPrimitives(type:.triangle,indexCount:count,indexType:.uint16,indexBuffer:m.i,indexBufferOffset:start*2)}}
            };r.endEncoding();guard let copy=command.makeBlitCommandEncoder()else{throw Fault.refused("actual literal GPU readback")};copy.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:f.width,height:f.height,depth:1),to:result,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*f.height);copy.endEncoding();command.commit();command.waitUntilCompleted();try require(command.status == .completed,"actual literal GPU command \(f.id) \(String(describing:command.error))");var bytes=Data();for y in 0..<f.height{bytes.append(Data(bytes:result.contents().advanced(by:y*row),count:f.width*4))};return bytes
        }
        var rows=[[String:Any]](),rejected=[String]();for kind in ["road","horizon"] {
            let originalRoot=s.appendingPathComponent(kind=="road" ? "native-gpu-r1/source-egl":"native-horizon-r1/source-egl"),originalName=kind=="road" ? "SOURCE-GPU-RECEIPT.json":"SOURCE-HORIZON-GPU-RECEIPT.json",manualRoot=manual.appendingPathComponent(kind+"-readback"),manualName=kind=="road" ? "APPLE-ROAD-RECEIPT.json":"APPLE-HORIZON-RECEIPT.json",original=try decode(Original.self,originalRoot.appendingPathComponent(originalName)),prior=try decode(Previous.self,manualRoot.appendingPathComponent(manualName));try require(prior.device==device.name && !prior.allPredeclaredBoundsPass && prior.frames.count==15,"same-run actual unchanged hand-port remains red")
            let eBy=Dictionary(uniqueKeysWithValues:original.frames.map{($0.id,$0)}),mBy=Dictionary(uniqueKeysWithValues:prior.frames.map{($0.id,$0)}),dir=out.appendingPathComponent(kind);try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:false)
            for f in native.frames {let e=eBy[f.id]!,m=mBy[f.id]!,source=try read(originalRoot.appendingPathComponent(e.path),e.sha256),old=try read(manualRoot.appendingPathComponent(f.id+".rgba8"),m.sha256),x=try render(f,kind),again=try render(f,kind);try x.write(to:dir.appendingPathComponent(f.id+".rgba8"));try require(x==again,"actual generated repeat \(f.id)");let sourceMetrics=try compare(x,source,f.width,f.height),manualMetrics=try compare(x,old,f.width,f.height),manualSource=try compare(old,source,f.width,f.height);let coverageOK=sourceMetrics.sourceCoverage==e.coverage && (kind=="road" ? sourceMetrics.actualCoverage>2000:sourceMetrics.actualCoverage>f.width*f.height*99/100);let pass=sourceMetrics.passes && coverageOK;if !pass{rejected.append(kind+":"+f.id)};rows.append(["kind":kind,"id":f.id,"sha256":sha(x),"source":sourceMetrics.json,"manual":manualMetrics.json,"oldManualVsSource":manualSource.json,"sameManualBytes":x==old,"unchangedBoundPass":pass]);print("LITERAL_ORIGINAL_METAL_DIAGNOSTIC",kind,f.id,"source P50/P95/P99",sourceMetrics.p50,sourceMetrics.p95,sourceMetrics.p99,"same-device manual",manualMetrics.p50,manualMetrics.p95,manualMetrics.p99,"IoU",sourceMetrics.iou,"pass",pass)}
        };let receipt:[String:Any]=["scope":"literal original MSL translation diagnostic only, same actual prior native bytes, same Apple device, no product/Stage, old manual proof remains red","device":device.name,"sourceRevision":native.sourceRevision,"frames":rows,"rejected":rejected,"unchangedBoundsPass":rejected.isEmpty,"actualAsphaltMips":mipRows];try JSONSerialization.data(withJSONObject:receipt,options:[.prettyPrinted,.sortedKeys]).write(to:out.appendingPathComponent("LITERAL-METAL-DIAGNOSTIC.json"));fflush(nil);try require(rejected.isEmpty,"literal translation retains unchanged failed source bounds \(rejected)")
    }
}
