import Foundation
import Metal

private enum ProbeFailure:Error {case message(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw ProbeFailure.message(what)}}
private func nonnil<T>(_ x:T?,_ what:String)throws->T {guard let x else{throw ProbeFailure.message(what)};return x}

/// Pure isolated actual Metal shader/material/depth test on compact
/// authentic source packets. No Stage renderer, drawable or permit.
@MainActor private final class ProbeMarkerOwner {
    private let opaque,transparent:MTLRenderPipelineState
    private let noDepth,writeDepth,readDepth:MTLDepthStencilState
    init(_ d:MTLDevice,_ l:MTLLibrary,_ format:MTLPixelFormat)throws{
        func pipeline(_ blend:Bool)throws->MTLRenderPipelineState{
            let p=MTLRenderPipelineDescriptor()
            p.vertexFunction=l.makeFunction(name:"reefWhaleControlVertex")
            p.fragmentFunction=l.makeFunction(name:"reefWhaleControlFragment")
            p.colorAttachments[0].pixelFormat=format
            p.depthAttachmentPixelFormat = .depth32Float
            let a=p.colorAttachments[0]!
            a.isBlendingEnabled=blend
            if blend {
                a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
                a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha
                a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
            }
            return try d.makeRenderPipelineState(descriptor:p)
        }
        func depth(_ compare:MTLCompareFunction,_ write:Bool)throws->MTLDepthStencilState{
            let q=MTLDepthStencilDescriptor();q.depthCompareFunction=compare;q.isDepthWriteEnabled=write
            return try nonnil(d.makeDepthStencilState(descriptor:q),"actual marker depth")
        }
        opaque=try pipeline(false);transparent=try pipeline(true)
        noDepth=try depth(.always,false);writeDepth=try depth(.lessEqual,true);readDepth=try depth(.lessEqual,false)
    }
    func fixed(_ e:MTLRenderCommandEncoder,x:Int,width:Int,ink:SIMD4<Float>,blend:Bool){
        e.setRenderPipelineState(blend ? transparent:opaque);e.setDepthStencilState(noDepth)
        e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setScissorRect(.init(x:x,y:0,width:width,height:1))
        var color=ink,info=SIMD4<Float>(1,0,0,0)
        e.setVertexBytes(&info,length:16,index:0);e.setFragmentBytes(&color,length:16,index:0)
        e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
    }
    func draw(_ e:MTLRenderCommandEncoder,_ s:ReefWhaleRecordedSample,strip:Bool,
              ink:SIMD4<Float>,z:Float,write:Bool?,blend:Bool){
        e.setRenderPipelineState(blend ? transparent:opaque)
        e.setDepthStencilState(write.map{$0 ? writeDepth:readDepth} ?? noDepth)
        e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setScissorRect(.init(x:strip ? s.marker.left:0,y:0,width:strip ? s.marker.width:s.width,height:s.height))
        var color=ink,info=SIMD4<Float>(z,0,0,0)
        e.setVertexBytes(&info,length:16,index:0);e.setFragmentBytes(&color,length:16,index:0)
        e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
        e.setScissorRect(.init(x:0,y:0,width:s.width,height:s.height))
    }
}
@MainActor private final class WhaleDiagnosticOwner {
    private let p,u,c,ix:MTLBuffer
    private let render:MTLRenderPipelineState,arithmetic:MTLComputePipelineState,ds:MTLDepthStencilState
    init(_ d:MTLDevice,_ l:MTLLibrary,_ a:CityReefWhaleAsset)throws {
        func buffer(_ bytes:Data)throws->MTLBuffer{try bytes.withUnsafeBytes{try nonnil(d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared),"exact immutable source geometry")}}
        p=try buffer(a.positions);u=try buffer(a.uv);c=try buffer(a.pigment);ix=try buffer(a.indices)
        let v=try nonnil(l.makeFunction(name:"reefWhaleDiagnosticVertex"),"private diagnostic vertex")
        let f=try nonnil(l.makeFunction(name:"reefWhaleDiagnosticFragment"),"private diagnostic fragment")
        let dsc=MTLRenderPipelineDescriptor();dsc.vertexFunction=v;dsc.fragmentFunction=f;dsc.inputPrimitiveTopology = .triangle;dsc.sampleCount=1
        for i in [0,2,3]{dsc.colorAttachments[i].pixelFormat = .rgba32Float;dsc.colorAttachments[i].isBlendingEnabled=false}
        dsc.colorAttachments[1].pixelFormat = .r32Uint;dsc.colorAttachments[1].isBlendingEnabled=false;dsc.depthAttachmentPixelFormat = .depth32Float
        render=try d.makeRenderPipelineState(descriptor:dsc)
        arithmetic=try d.makeComputePipelineState(function:nonnil(l.makeFunction(name:"reefWhaleDiagnosticVertexArithmetic"),"private arithmetic diagnostic"))
        let dd=MTLDepthStencilDescriptor();dd.depthCompareFunction = .lessEqual;dd.isDepthWriteEnabled=true;ds=try nonnil(d.makeDepthStencilState(descriptor:dd),"same original depth state")
    }
    func draw(_ e:MTLRenderCommandEncoder,_ plan:RecordedWhalePlan)throws {
        var uniform=try nonnil(plan.uniform,"actual active source")
        try need(plan.source.instances==1&&plan.source.shoalVisible,"actual compact source")
        e.setRenderPipelineState(render);e.setDepthStencilState(ds);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        for (i,b) in [p,u,c].enumerated(){e.setVertexBuffer(b,offset:0,index:i)}
        plan.source.words.withUnsafeBytes {e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)}
        e.setVertexBytes(&uniform,length:CityReefWhaleUniform.byteCount,index:4);e.setFragmentBytes(&uniform,length:CityReefWhaleUniform.byteCount,index:4)
        e.setVertexBuffer(ix,offset:0,index:5)
        // Exact original 4,128 index references consumed in original order.
        // Shader diagnostic fetches original vertexID from this immutable
        // index stream; expandedID only supplies the separate flat marker.
        e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:CityReefWhaleAsset.indexCount,instanceCount:plan.source.instances)
    }
    func vertexArithmetic(_ q:MTLCommandQueue,_ device:MTLDevice,_ plan:RecordedWhalePlan)throws->Data {
        var uniform=try nonnil(plan.uniform,"actual active source"),count=UInt32(plan.source.instances)
        try need(count==1,"actual compact one instance")
        let buffer=try nonnil(device.makeBuffer(length:Int(count)*890*5*16,options:.storageModeShared),"actual arithmetic output")
        let command=try nonnil(q.makeCommandBuffer(),"actual compute command"),e=try nonnil(command.makeComputeCommandEncoder(),"actual compute encoder")
        e.setComputePipelineState(arithmetic);for (i,b) in [p,u,c].enumerated(){e.setBuffer(b,offset:0,index:i)}
        plan.source.words.withUnsafeBytes{e.setBytes($0.baseAddress!,length:$0.count,index:3)}
        e.setBytes(&uniform,length:CityReefWhaleUniform.byteCount,index:4);e.setBuffer(buffer,offset:0,index:5);e.setBytes(&count,length:4,index:6)
        e.dispatchThreads(.init(width:Int(count)*890,height:1,depth:1),threadsPerThreadgroup:.init(width:min(64,arithmetic.maxTotalThreadsPerThreadgroup),height:1,depth:1));e.endEncoding();command.commit();command.waitUntilCompleted()
        try need(command.status == .completed,"actual vertex arithmetic command terminal")
        return Data(bytes:buffer.contents(),count:buffer.length)
    }
}
private struct BlendInput:Decodable {
    struct Sample:Decodable{let shadeBits:[UInt32]}
    let sourceDiagnosticReceiptSHA:String,sourceOnlyFixedInput:Bool,samples:[Sample]
}
@main @MainActor enum AppleWhaleCrossDiagnostic {
    static func main()throws {
        let a=CommandLine.arguments;try need(a.count==8,"compact, exact asset, original lib, private diagnostic lib, original markers lib, fixed blend input, output")
        let cap=try ReefWhaleRecordedCapsule.decode(Data(contentsOf:URL(fileURLWithPath:a[1]))),asset=try CityReefWhaleAsset.decode(Data(contentsOf:URL(fileURLWithPath:a[2])))
        let d=try nonnil(MTLCreateSystemDefaultDevice(),"actual Apple Metal"),q=try nonnil(d.makeCommandQueue(),"actual command queue")
        let original=try d.makeLibrary(URL:URL(fileURLWithPath:a[3])),diagLib=try d.makeLibrary(URL:URL(fileURLWithPath:a[4])),marks=try d.makeLibrary(URL:URL(fileURLWithPath:a[5]))
        let linear=try WhaleLinearMetal(device:d,library:original,asset:asset),srgb=try CityReefWhaleMetal(device:d,library:original,asset:asset),diag=try WhaleDiagnosticOwner(d,diagLib,asset)
        let root=URL(fileURLWithPath:a[7],isDirectory:true);try FileManager.default.createDirectory(at:root,withIntermediateDirectories:false)
        let w=986,h=455
        @MainActor func texture(_ format:MTLPixelFormat)throws->MTLTexture {
            let t=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);t.storageMode = .private;t.usage = .renderTarget
            return try nonnil(d.makeTexture(descriptor:t),"actual private diagnostic target")
        }
        @MainActor func pass(_ colors:[MTLTexture],_ z:MTLTexture)->MTLRenderPassDescriptor {
            let p=MTLRenderPassDescriptor();for (i,t) in colors.enumerated(){p.colorAttachments[i].texture=t;p.colorAttachments[i].loadAction = .clear;p.colorAttachments[i].clearColor = .init(red:0,green:0,blue:0,alpha:0);p.colorAttachments[i].storeAction = .store}
            p.depthAttachment.texture=z;p.depthAttachment.loadAction = .clear;p.depthAttachment.clearDepth=1;p.depthAttachment.storeAction = .store;return p
        }
        @MainActor func begin(_ command:MTLCommandBuffer,_ p:MTLRenderPassDescriptor)throws->MTLRenderCommandEncoder {
            let e=try nonnil(command.makeRenderCommandEncoder(descriptor:p),"actual render encoder");e.setViewport(.init(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1));e.setScissorRect(.init(x:0,y:0,width:w,height:h));return e
        }
        @MainActor func read(_ command:MTLCommandBuffer,_ textures:[(String,MTLTexture,Int)])throws->[String:Data] {
            var reads=[(String,MTLBuffer,Int,Int)]()
            let b=try nonnil(command.makeBlitCommandEncoder(),"actual blit readback")
            for (name,t,pixelBytes) in textures {
                let pitch=((w*pixelBytes+255)/256)*256,r=try nonnil(d.makeBuffer(length:pitch*h,options:.storageModeShared),"bounded readback buffer")
                b.copy(from:t,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),to:r,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*h)
                reads.append((name,r,pitch,pixelBytes))
            }
            b.endEncoding();command.commit();command.waitUntilCompleted();try need(command.status == .completed,"actual completed raw diagnostic command")
            var output=[String:Data]()
            for (name,r,pitch,pixelBytes) in reads {
                var bytes=Data();bytes.reserveCapacity(w*h*pixelBytes);for y in 0..<h{bytes.append(r.contents().advanced(by:y*pitch).assumingMemoryBound(to:UInt8.self),count:w*pixelBytes)}
                output[name]=bytes
            }
            return output
        }
        var rows=[[String:Any]](),sources=[[String:Any]]()
        let actual=cap.samples.filter{["north-spine-0","north-spine-5691","west-lateral-12783"].contains($0.key)}
        try need(actual.count==3,"two real active packets plus actual dormant baseline")
        for s in actual {
            let plan=try RecordedWhalePlan.prepare(s),dir=root.appendingPathComponent(s.key,isDirectory:true)
            try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:false)
            sources.append(["key":s.key,"sourceWords":plan.source.words,"view":plan.nativeViewWords,"projection":plan.nativeProjectionWords,"count":plan.source.instances])
            @MainActor func save(_ mode:String,_ planes:[String:Data])throws{
                let hashes=planes.mapValues{CityArchiveDigest.hex($0)}
                for (n,data) in planes{try data.write(to:dir.appendingPathComponent(mode+"-"+n+".raw"))}
                rows.append(["key":s.key,"mode":mode,"hashes":hashes]);print("WHALE_MRT_APPLE_CAPTURE key=\(s.key) mode=\(mode) planes=\(hashes)")
            }
            for fmt in ["linear","srgb"] {
                let nonlinear=fmt=="srgb",col=try texture(nonlinear ? .bgra8Unorm_srgb:.rgba8Unorm),dep=try texture(.depth32Float),marker=try ProbeMarkerOwner(d,marks,col.pixelFormat)
                for mode in s.count==0 ? ["A"]:["A","B"] {
                    let cmd=try nonnil(q.makeCommandBuffer(),"actual original source command"),e=try begin(cmd,pass([col],dep))
                    marker.draw(e,s,strip:false,ink:SIMD4(0.018,0.038,0.075,0.4),z:1,write:nil,blend:false)
                    let draws=try nonlinear ? srgb.encode(e,plan:plan,color:col,depth:dep):linear.encode(e,plan:plan,color:col,depth:dep)
                    try need(draws==s.count,"actual original owner draw count");e.endEncoding()
                    var data=try read(cmd,[("color",col,4),("depth",dep,4)])
                    if nonlinear{var raw=try nonnil(data["color"],"raw color storage");raw.withUnsafeMutableBytes{(r:UnsafeMutableRawBufferPointer) in for i in stride(from:0,to:r.count,by:4){let b=r[i];r[i]=r[i+2];r[i+2]=b}};data["color"]=raw}
                    try save(fmt+"-"+mode,data)
                }
            }
            guard s.count>0 else{continue}
            let shade=try texture(.rgba32Float),ids=try texture(.r32Uint),local=try texture(.rgba32Float),pattern=try texture(.rgba32Float),dep=try texture(.depth32Float)
            for mode in ["A","B"] {
                let cmd=try nonnil(q.makeCommandBuffer(),"actual private diagnostic command"),e=try begin(cmd,pass([shade,ids,local,pattern],dep))
                try diag.draw(e,plan);e.endEncoding()
                try save("mrt-"+mode,try read(cmd,[("shade",shade,16),("primitive",ids,4),("local",local,16),("pattern",pattern,16),("depth",dep,4)]))
            }
            try save("arithmetic",["vertex":try diag.vertexArithmetic(q,d,plan)])
        }
        let blendBytes=try Data(contentsOf:URL(fileURLWithPath:a[6])),blend=try JSONDecoder().decode(BlendInput.self,from:blendBytes)
        try need(CityArchiveDigest.hex(blendBytes)=="ccddfbe7f40ba7cf27ce4df8e9749f988a3c6cce7240bf06280fad6b3e56cff7"&&blend.sourceDiagnosticReceiptSHA=="51eadad2c936d400c22eb463a8f32c9dd4033f0dc1d12dd6e98774a67f4b8684"&&blend.sourceOnlyFixedInput&&blend.samples.count==11,"exact original raw shader Float32 fixed values")
        let count=blend.samples.count
        var blendRows=[[String:Any]]()
        for fmt in ["linear","srgb"] {
            let nonlinear=fmt=="srgb"
            @MainActor func small(_ format:MTLPixelFormat)throws->MTLTexture {
                let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:count,height:1,mipmapped:false);desc.storageMode = .private;desc.usage = .renderTarget
                return try nonnil(d.makeTexture(descriptor:desc),"tiny actual blend target")
            }
            let target=try small(nonlinear ? .bgra8Unorm_srgb:.rgba8Unorm),z=try small(.depth32Float),marker=try ProbeMarkerOwner(d,marks,target.pixelFormat)
            let cmd=try nonnil(q.makeCommandBuffer(),"actual fixed blend command"),before=try nonnil(d.makeBuffer(length:256,options:.storageModeShared),"tiny before readback"),after=try nonnil(d.makeBuffer(length:256,options:.storageModeShared),"tiny after readback")
            @MainActor func phase(_ load:Bool)throws->MTLRenderCommandEncoder {
                let desc=MTLRenderPassDescriptor();desc.colorAttachments[0].texture=target;desc.colorAttachments[0].loadAction=load ? .load:.clear;desc.colorAttachments[0].storeAction = .store;desc.depthAttachment.texture=z;desc.depthAttachment.loadAction=load ? .load:.clear;desc.depthAttachment.clearDepth=1;desc.depthAttachment.storeAction = .store
                let e=try nonnil(cmd.makeRenderCommandEncoder(descriptor:desc),"actual tiny render encoder");e.setViewport(.init(originX:0,originY:0,width:Double(count),height:1,znear:0,zfar:1));return e
            }
            @MainActor func copy(_ r:MTLBuffer)throws {
                let b=try nonnil(cmd.makeBlitCommandEncoder(),"actual tiny blend blit");b.copy(from:target,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:count,height:1,depth:1),to:r,destinationOffset:0,destinationBytesPerRow:256,destinationBytesPerImage:256);b.endEncoding()
            }
            let e0=try phase(false);marker.fixed(e0,x:0,width:count,ink:SIMD4(0.018,0.038,0.075,0.4),blend:false);e0.endEncoding();try copy(before)
            let e1=try phase(true)
            for (i,s) in blend.samples.enumerated(){try need(s.shadeBits.count==4,"exact raw source Float32 bits");let f=s.shadeBits.map(Float.init(bitPattern:));try need(f.allSatisfy{ $0.isFinite },"finite captured source shade");marker.fixed(e1,x:i,width:1,ink:SIMD4(f[0],f[1],f[2],f[3]),blend:true)}
            e1.endEncoding();try copy(after);cmd.commit();cmd.waitUntilCompleted();try need(cmd.status == .completed,"actual tiny blend command terminal")
            func raw(_ r:MTLBuffer)->[UInt8]{var a=Array(UnsafeBufferPointer(start:r.contents().assumingMemoryBound(to:UInt8.self),count:count*4));if nonlinear{for i in stride(from:0,to:a.count,by:4){a.swapAt(i,i+2)}};return a}
            blendRows.append(["fmt":fmt,"background":raw(before).map(Int.init),"blended":raw(after).map(Int.init)])
        }
        let blendReceipt:[String:Any]=["inputSHA":CityArchiveDigest.hex(blendBytes),"actualAppleMetal":true,"physicalDevice":false,"rows":blendRows]
        try JSONSerialization.data(withJSONObject:blendReceipt,options:[.sortedKeys]).write(to:root.appendingPathComponent("blend-metal.json"))
        let receipt:[String:Any]=["compactSHA":ReefWhaleRecordedCapsule.sha,"actualAppleMetal":true,"actualOffscreen":true,"actualStageRenderAuthority":false,"physicalDevice":false,"productQualified":false,"device":d.name,"sources":sources,"rows":rows]
        try need(rows.count==16&&sources.count==3,"two targeted source packets with controls; no broad 90-capture rerun")
        try JSONSerialization.data(withJSONObject:receipt,options:[.sortedKeys]).write(to:root.appendingPathComponent("metal-diag-receipt.json"))
        print("WHALE_MRT_APPLE_COMPLETE renderCaptures=14 vertexArithmeticCaptures=2 actualDisplay=false productQualified=false")
    }
}
