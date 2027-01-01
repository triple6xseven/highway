#if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_WET_WHALE_SOURCE_INTEGRATION_TEST
import Foundation
import Metal

/// Test-only hook for the existing aggregate Apple source scene runner.
/// No product initialization or capability. Use actual current whale plan
/// from the genuine Stage; compute raw native varying records before render
/// pass, then compare the real immutable product draw to replay in a
/// separate same-API source-identical accepted run. No tolerance on pixels.
@MainActor final class WhaleSemanticCapture {
    enum Failure:Error {case source,allocation,stale}
    struct Prepared {
        fileprivate let source,camera:UUID,tick,instances:Int,command:MTLCommandBuffer
        fileprivate let uniform:CityReefWhaleUniform,records,trig,paint:MTLBuffer
        let inputUniform,instanceWords:Data
    }
    struct Readback {let records,trig,paint,uniform,instances:Data}
    private let device:MTLDevice,pos,uv,pigment,indices:MTLBuffer
    private let capture,trigPipeline:MTLComputePipelineState,replay,stock,tag,tagReplay,marker:MTLRenderPipelineState,depth:MTLDepthStencilState
    init(device d:MTLDevice,semanticLibrary:MTLLibrary,asset:CityReefWhaleAsset)throws {
        guard semanticLibrary.device===d,let c=semanticLibrary.makeFunction(name:"reefWhaleSemanticCapture"),let t=semanticLibrary.makeFunction(name:"reefWhaleSemanticPreciseTrig"),let v=semanticLibrary.makeFunction(name:"reefWhaleSemanticReplayVertex"),let f=semanticLibrary.makeFunction(name:"reefWhaleFragment")else{throw Failure.source}
        device=d;capture=try d.makeComputePipelineState(function:c);trigPipeline=try d.makeComputePipelineState(function:t)
        func immutable(_ data:Data)throws->MTLBuffer{guard let x=data.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)})else{throw Failure.allocation};return x}
        pos=try immutable(asset.positions);uv=try immutable(asset.uv);pigment=try immutable(asset.pigment);indices=try immutable(asset.indices)
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=v;p.fragmentFunction=f;p.sampleCount=1;p.inputPrimitiveTopology = .triangle;p.depthAttachmentPixelFormat = .depth32Float
        let a=p.colorAttachments[0]!;a.pixelFormat = .bgra8Unorm_srgb;a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add;a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
        replay=try d.makeRenderPipelineState(descriptor:p)
        guard let stockV=semanticLibrary.makeFunction(name:"reefWhaleVertex"),let tagV=semanticLibrary.makeFunction(name:"reefWhaleSemanticTagVertex"),let tagB=semanticLibrary.makeFunction(name:"reefWhaleSemanticTagReplayVertex"),let tagF=semanticLibrary.makeFunction(name:"reefWhaleSemanticTagFragment"),let markV=semanticLibrary.makeFunction(name:"reefWhaleSemanticControlVertex"),let markF=semanticLibrary.makeFunction(name:"reefWhaleSemanticControlFragment")else{throw Failure.source}
        p.vertexFunction=stockV;stock=try d.makeRenderPipelineState(descriptor:p)
        p.vertexFunction=tagV;p.fragmentFunction=tagF;p.colorAttachments[1].pixelFormat = .r32Uint;p.colorAttachments[1].isBlendingEnabled=false
        tag=try d.makeRenderPipelineState(descriptor:p);p.vertexFunction=tagB;tagReplay=try d.makeRenderPipelineState(descriptor:p)
        p.vertexFunction=markV;p.fragmentFunction=markF;p.colorAttachments[0].isBlendingEnabled=false;p.colorAttachments[1].writeMask=[];marker=try d.makeRenderPipelineState(descriptor:p)
        let ds=MTLDepthStencilDescriptor();ds.depthCompareFunction = .lessEqual;ds.isDepthWriteEnabled=true
        guard let z=d.makeDepthStencilState(descriptor:ds)else{throw Failure.allocation};depth=z
    }
    /// Call before any shared render encoder. The actual command owns all
    /// resources: no CPU/GPU wait, no second submission, no production flags.
    func encodeCapture(_ plan:CityReefWhaleDrawPlan,scene:CityAsterionScenePacket,command:MTLCommandBuffer,current:()->Bool)throws->Prepared? {
        guard current(),plan.sourceID==scene.source.sourceID,plan.cameraID==scene.source.camera.id,plan.tick==scene.source.tick,command.device===device,command.status == .notEnqueued else{throw Failure.stale}
        guard var u=plan.uniform else{guard plan.source.instances==0 else{throw Failure.source};return nil}
        let n=plan.source.instances*CityReefWhaleAsset.vertexCount
        guard (1...6).contains(plan.source.instances),n>0,plan.source.words.count==plan.source.instances*16,MemoryLayout<CityReefWhaleUniform>.stride==144,
              let records=device.makeBuffer(length:n*128,options:.storageModeShared),let trig=device.makeBuffer(length:n*16,options:.storageModeShared),let paint=device.makeBuffer(length:n*4,options:.storageModeShared),let e=command.makeComputeCommandEncoder()else{throw Failure.allocation}
        let inputUniform=withUnsafeBytes(of:&u){Data($0)},instanceWords=plan.source.words.withUnsafeBytes{Data($0)}
        var instanceCount=UInt32(plan.source.instances),count=UInt32(n)
        e.setComputePipelineState(capture);e.setBuffer(pos,offset:0,index:0);e.setBuffer(uv,offset:0,index:1);e.setBuffer(pigment,offset:0,index:2)
        instanceWords.withUnsafeBytes{e.setBytes($0.baseAddress!,length:$0.count,index:3)};e.setBytes(&u,length:144,index:4);e.setBuffer(records,offset:0,index:5);e.setBytes(&instanceCount,length:4,index:6)
        let threads=MTLSize(width:n,height:1,depth:1)
        e.dispatchThreads(threads,threadsPerThreadgroup:.init(width:min(64,capture.maxTotalThreadsPerThreadgroup),height:1,depth:1));e.endEncoding()
        guard let t=command.makeComputeCommandEncoder()else{throw Failure.allocation}
        t.setComputePipelineState(trigPipeline);t.setBuffer(records,offset:0,index:0);t.setBuffer(trig,offset:0,index:1);t.setBuffer(paint,offset:0,index:2);t.setBytes(&count,length:4,index:3);t.dispatchThreads(threads,threadsPerThreadgroup:.init(width:min(64,trigPipeline.maxTotalThreadsPerThreadgroup),height:1,depth:1));t.endEncoding()
        guard current()else{throw Failure.stale};return .init(source:plan.sourceID,camera:plan.cameraID,tick:plan.tick,instances:plan.source.instances,command:command,uniform:u,records:records,trig:trig,paint:paint,inputUniform:inputUniform,instanceWords:instanceWords)
    }
    /// At the exact original -5 draw position and nowhere else, replay the
    /// native varying buffer with the same original index/instance IDs.
    /// This is a separate accepted offscreen source replay, not app product.
    func encodeReplay(_ e:MTLRenderCommandEncoder,prepared p:Prepared,scene:CityAsterionScenePacket,current:()->Bool)throws->Int {
        guard current(),p.source==scene.source.sourceID,p.camera==scene.source.camera.id,p.tick==scene.source.tick,p.command.status == .notEnqueued,e.device===device else{throw Failure.stale}
        var u=p.uniform;e.setRenderPipelineState(replay);e.setDepthStencilState(depth);e.setCullMode(.none);e.setFrontFacing(.counterClockwise);e.setDepthBias(0,slopeScale:0,clamp:0);e.setTriangleFillMode(.fill)
        e.setVertexBuffer(p.records,offset:0,index:5);e.setFragmentBytes(&u,length:144,index:4)
        e.drawIndexedPrimitives(type:.triangle,indexCount:CityReefWhaleAsset.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0,instanceCount:p.instances)
        guard current()else{throw Failure.stale};return 1
    }
    enum IsolatedControl:Equatable {case normal,before,after}
    /// Isolated diagnostic test target only, never the existing product
    /// scene. It consumes same original actual Stage source bytes. Expanded
    /// original index tags are compared to an independent indexed draw.
    func encodeIsolatedTag(_ e:MTLRenderCommandEncoder,prepared p:Prepared,replay useReplay:Bool,control:IsolatedControl)throws {
        guard e.device===device,p.command.status == .notEnqueued else{throw Failure.stale}
        var u=p.uniform
        func drawMarker(_ z:Float){
            var info=SIMD4<Float>(z,0,0,0),ink=SIMD4<Float>(1,0,1,1)
            e.setRenderPipelineState(marker);e.setDepthStencilState(depth);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
            e.setVertexBytes(&info,length:16,index:0);e.setFragmentBytes(&ink,length:16,index:0);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
        }
        if control == .before{drawMarker(0)}
        e.setRenderPipelineState(useReplay ? tagReplay:tag);e.setDepthStencilState(depth);e.setCullMode(.none);e.setFrontFacing(.counterClockwise);e.setDepthBias(0,slopeScale:0,clamp:0);e.setTriangleFillMode(.fill)
        if useReplay{e.setVertexBuffer(p.records,offset:0,index:5)}else{
            e.setVertexBuffer(pos,offset:0,index:0);e.setVertexBuffer(uv,offset:0,index:1);e.setVertexBuffer(pigment,offset:0,index:2);p.instanceWords.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)};e.setVertexBytes(&u,length:144,index:4)
        }
        e.setVertexBuffer(indices,offset:0,index:6);e.setFragmentBytes(&u,length:144,index:4);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:CityReefWhaleAsset.indexCount,instanceCount:p.instances)
        if control == .after{drawMarker(1)}
    }
    func encodeIsolatedIndexed(_ e:MTLRenderCommandEncoder,prepared p:Prepared,replay useReplay:Bool)throws {
        guard e.device===device,p.command.status == .notEnqueued else{throw Failure.stale};var u=p.uniform
        e.setRenderPipelineState(useReplay ? replay:stock);e.setDepthStencilState(depth);e.setCullMode(.none);e.setFrontFacing(.counterClockwise);e.setDepthBias(0,slopeScale:0,clamp:0);e.setTriangleFillMode(.fill)
        if useReplay{e.setVertexBuffer(p.records,offset:0,index:5)}else{
            e.setVertexBuffer(pos,offset:0,index:0);e.setVertexBuffer(uv,offset:0,index:1);e.setVertexBuffer(pigment,offset:0,index:2);p.instanceWords.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)};e.setVertexBytes(&u,length:144,index:4)
        }
        e.setFragmentBytes(&u,length:144,index:4);e.drawIndexedPrimitives(type:.triangle,indexCount:CityReefWhaleAsset.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0,instanceCount:p.instances)
    }
    /// Read only after independent actual terminal event; all raw bytes, not
    /// caller-supplied PASS flags or digests. Native raw product color/depth
    /// planes are exported independently by the aggregate runner.
    func readback(_ p:Prepared)throws->Readback {
        guard p.command.status == .completed,p.command.error==nil else{throw Failure.stale}
        func data(_ x:MTLBuffer)->Data{Data(bytes:x.contents(),count:x.length)}
        return .init(records:data(p.records),trig:data(p.trig),paint:data(p.paint),uniform:p.inputUniform,instances:p.instanceWords)
    }
}
#endif
