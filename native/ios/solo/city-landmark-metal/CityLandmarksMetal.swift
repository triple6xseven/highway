#if canImport(Metal) && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
import Foundation
import Metal

/// Existing shared Stage owner provides the original facade library and
/// textures. No independent pass, capture texture, command, clock or hunt.
@MainActor final class CityLandmarksMetal {
    struct Assets {
        let data:CityLandmarkDrawData,library:MTLLibrary
        /// Explicit read-only qualification snapshot; nil skips relics.
        /// Not a gameplay hunt/collection authority.
        let relicQualification:NativeRelicHunt?
    }
    struct Prepared {
        fileprivate let owner:CityLandmarksMetal,stamp:CityStageComposedStamp,command:MTLCommandBuffer
        fileprivate let rail,relic,uniform:[SIMD4<Float>],height:Int
        let railKey:Double?,railInstances,relicInstances:Int
    }
    private let device:MTLDevice,assets:Assets,shared:CityBuildingsSharedFacadeTextures
    private let railVertex,railIndex,relicVertex:MTLBuffer
    private let railPipeline,relicPipeline:MTLRenderPipelineState,depth:MTLDepthStencilState
    private var sort:CityLandmarkRailSort
    init(device d:MTLDevice,assets:Assets,facadeLibrary:MTLLibrary,shared:CityBuildingsSharedFacadeTextures)throws{
        guard assets.library.device===d,facadeLibrary.device===d,shared.device===d else{throw CityHeliosLandmarkError.source}
        device=d;self.assets=assets;self.shared=shared;sort=try CityLandmarkRailSort(assets.data)
        func buffer(_ bytes:Data)throws->MTLBuffer{
            try bytes.withUnsafeBytes{p in
                guard let start=p.baseAddress,let b=d.makeBuffer(bytes:start,length:p.count,options:.storageModeShared)else{throw CityHeliosLandmarkError.layout};return b
            }
        }
        railVertex=try buffer(assets.data.railVertices);railIndex=try buffer(assets.data.railIndices);relicVertex=try buffer(assets.data.relicVertices)
        func pipeline(_ vertex:String,_ fragment:String,_ library:MTLLibrary)throws->MTLRenderPipelineState{
            let p=MTLRenderPipelineDescriptor()
            guard let v=assets.library.makeFunction(name:vertex),let f=library.makeFunction(name:fragment)else{throw CityHeliosLandmarkError.source}
            p.vertexFunction=v;p.fragmentFunction=f;p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
            p.depthAttachmentPixelFormat = .depth32Float;p.colorAttachments[0].isBlendingEnabled=false
            return try d.makeRenderPipelineState(descriptor:p)
        }
        railPipeline=try pipeline("cityLandmarkRailVertex","cityX34BuildingFragment",facadeLibrary)
        relicPipeline=try pipeline("cityLandmarkRelicVertex","cityLandmarkRelicFragment",assets.library)
        let desc=MTLDepthStencilDescriptor();desc.depthCompareFunction = .lessEqual;desc.isDepthWriteEnabled=true
        guard let state=d.makeDepthStencilState(descriptor:desc)else{throw CityHeliosLandmarkError.layout};depth=state
    }
    func prepare(accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,command:MTLCommandBuffer)throws->Prepared{
        let cam=accepted.materialFrameForPlayer.camera,input=accepted.frame.terrain.input,stamp=accepted.stamp,s=stamp.snapshot
        guard current(),command.device===device,command.status == .notEnqueued,
              cam.id==stamp.viewID,cam.pose.pose.snapshot==s,cam.view.far==915,cam.width==input.width,cam.height==input.height,
              accepted.frame.eco,accepted.frame.reduced,accepted.frame.quiet,let traffic=s.trafficHistory else{throw CityHeliosLandmarkError.invalidView}
        let rail=try CityHeliosSkyRailSelection.sourceRows(assets:assets.data.source,x:input.x,z:input.z,trafficClock:traffic.clock,reach:input.reach,planes:input.planes)
        let relic=try assets.relicQualification.map{try CityLandmarkDrawData.relicRows(x:input.x,z:input.z,time:s.pose.time,planes:input.planes,hunt:$0)} ?? []
        let words=try CityLandmarkDrawData.railWords(rail),badges=try CityLandmarkDrawData.relicWords(relic)
        let clip=accepted.glClipColumns.map{SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))}
        let z=try sort.key(rows:rail,clip:accepted.glClipColumns)
        guard current(),command.status == .notEnqueued else{throw CityHeliosLandmarkError.invalidView}
        return .init(owner:self,stamp:stamp,command:command,rail:words,relic:badges,uniform:clip+accepted.material.vectors,height:input.height,railKey:z,railInstances:rail.count,relicInstances:relic.count)
    }
    func validate(_ p:Prepared,accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,command:MTLCommandBuffer)throws{
        guard p.owner===self,p.stamp==accepted.stamp,p.command===command,command.status == .notEnqueued,
              p.rail.count==p.railInstances*5,p.relic.count==p.relicInstances*4,p.uniform.count==20,
              current() else{throw CityHeliosLandmarkError.invalidView}
    }
    @discardableResult func encodeRail(_ p:Prepared,_ e:MTLRenderCommandEncoder,accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,command:MTLCommandBuffer)throws->Int{
        try validate(p,accepted:accepted,current:current,command:command)
        guard p.railInstances>0 else{return 0}
        guard e.device===device,p.railKey != nil else{throw CityHeliosLandmarkError.invalidView}
        try railDraw(p.rail,uniform:p.uniform,height:p.height,on:e)
        try validate(p,accepted:accepted,current:current,command:command);return p.railInstances
    }
    @discardableResult func encodeRelics(_ p:Prepared,_ e:MTLRenderCommandEncoder,accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,command:MTLCommandBuffer)throws->Int{
        try validate(p,accepted:accepted,current:current,command:command)
        guard p.relicInstances>0 else{return 0}
        guard e.device===device else{throw CityHeliosLandmarkError.invalidView}
        try relicDraw(p.relic,uniform:p.uniform,on:e)
        try validate(p,accepted:accepted,current:current,command:command);return p.relicInstances
    }
    private func railDraw(_ words:[SIMD4<Float>],uniform:[SIMD4<Float>],height:Int,on e:MTLRenderCommandEncoder)throws{
        guard words.count>0,words.count%5==0,words.count<=72*5,uniform.count==20,height>0 else{throw CityHeliosLandmarkError.layout}
        e.setRenderPipelineState(railPipeline);e.setDepthStencilState(depth);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setVertexBuffer(railVertex,offset:0,index:0)
        uniform.withUnsafeBytes{raw in e.setVertexBytes(raw.baseAddress!,length:raw.count,index:1);e.setFragmentBytes(raw.baseAddress!,length:raw.count,index:1)}
        var draw=SIMD4<Float>(0,0,Float(height),0);e.setVertexBytes(&draw,length:16,index:2);e.setFragmentBytes(&draw,length:16,index:2)
        e.setFragmentTexture(shared.rough,index:0);e.setFragmentTexture(shared.adverts.texture,index:1);e.setFragmentTexture(shared.stores,index:2);e.setFragmentTexture(shared.passes,index:3)
        e.setFragmentSamplerState(shared.roughSampler,index:0);e.setFragmentSamplerState(shared.adverts.sampler,index:1);e.setFragmentSamplerState(shared.storeSampler,index:2);e.setFragmentSamplerState(shared.passSampler,index:3)
        // At most 48 * 80 = 3840 bytes per draw; no new per-frame GPU mesh.
        words.withUnsafeBufferPointer{v in
            for start in stride(from:0,to:v.count,by:240){
                let n=min(240,v.count-start)
                e.setVertexBytes(v.baseAddress!.advanced(by:start),length:n*16,index:3)
                e.drawIndexedPrimitives(type:.triangle,indexCount:1008,indexType:.uint16,indexBuffer:railIndex,indexBufferOffset:0,instanceCount:n/5)
            }
        }
    }
    private func relicDraw(_ words:[SIMD4<Float>],uniform:[SIMD4<Float>],on e:MTLRenderCommandEncoder)throws{
        guard words.count>0,words.count%4==0,words.count<=70*4,uniform.count==20 else{throw CityHeliosLandmarkError.layout}
        e.setRenderPipelineState(relicPipeline);e.setDepthStencilState(depth);e.setCullMode(.back);e.setFrontFacing(.counterClockwise);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setVertexBuffer(relicVertex,offset:0,index:0)
        uniform.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:64,index:1)}
        // Original unindexed emblem, front face. At most 60 * 64 bytes.
        words.withUnsafeBufferPointer{v in
            for start in stride(from:0,to:v.count,by:240){
                let n=min(240,v.count-start)
                e.setVertexBytes(v.baseAddress!.advanced(by:start),length:n*16,index:3)
                e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:636,instanceCount:n/4)
            }
        }
    }
    #if HIGHWAY_CITY_LANDMARK_METAL_TEST
    /// Test-only original fixture raster, no Stage/command/presentation authority.
    /// Exactly the same GPU buffers, pipelines and draw helpers used above.
    func encodeOriginalFixture(rail:[CityHeliosRailInstance],relic:[NativeRelicInstance],uniform:[SIMD4<Float>],height:Int,on e:MTLRenderCommandEncoder)throws{
        guard e.device===device else{throw CityHeliosLandmarkError.invalidView}
        if !rail.isEmpty{try railDraw(CityLandmarkDrawData.railWords(rail),uniform:uniform,height:height,on:e)}
        if !relic.isEmpty{try relicDraw(CityLandmarkDrawData.relicWords(relic),uniform:uniform,on:e)}
    }
    #endif
}
#endif
