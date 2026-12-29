import Foundation
import Metal

/// Actual Mac-only GPU test. The additional geometry is intentionally
/// diagnostic; actual composed street/traffic authoring is tested elsewhere.
@main enum CompositionMetalChecks {
    enum Failure:Error {case missingGPU, unexpectedImage(String), acceptedInvalid, staleAccepted}
    static let side=384
    @MainActor static func main() throws {
        let a=CommandLine.arguments
        guard a.count==4,let gpu=MTLCreateSystemDefaultDevice(),let queue=gpu.makeCommandQueue() else {throw Failure.missingGPU}
        let mesh=try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:a[1]),cityAssetsRoot:URL(fileURLWithPath:a[2]))
        let lib=try gpu.makeLibrary(URL:URL(fileURLWithPath:a[3]))
        let terrain=try CityTerrainContextMetal(queue:queue,library:lib,mesh:mesh)
        let n=side,r=450.0,yr=400.0
        // Same controlled, top-down ground view as the X29 readback.
        let clip:[SIMD4<Double>]=[.init(1/r,0,0,0),.init(0,0,-1/yr,0),.init(0,-1/r,0,0),.init(0,0,0,1)]
        let view=CityTerrainVisualInput(x:0,z:0,eye:[0,80,0],planes:[[-1,0,0,r],[1,0,0,r],[0,0,-1,r],[0,0,1,r],[0,1,0,yr],[0,-1,0,yr]],reach:400,width:n,height:n,tick:7)
        guard let epoch=terrain.selectionCache.begin(),let receipt=try terrain.selectionCache.select(view,run:epoch) else {throw Failure.missingGPU}
        var lanes = [[Float]](repeating:[0,0,0,0],count:16)
        lanes[0]=[0,80,0,0];lanes[1]=[0.07,0.1,0.17,0];lanes[2]=[0.3,0.2,0.43,0]
        lanes[3]=[0.8,0.3,0.9,0];lanes[5]=[0.4,0.29,0.55,0];lanes[13]=[400,900,0.45,0]
        let material=try CityStockTerrainUniforms(lanes)

        // Diagnostic markers: one in front of actual ground, one behind it,
        // and one outside terrain reach. No substitute terrain/material.
        let program="""
        #include <metal_stdlib>
        using namespace metal;
        struct Vertex {float4 position [[position]];};
        vertex Vertex coverageMarker(uint id [[vertex_id]],constant float4& rect [[buffer(0)]],constant float& depth [[buffer(1)]]) {
            const float2 bits[6]={float2(0,0),float2(1,0),float2(0,1),float2(0,1),float2(1,0),float2(1,1)};
            Vertex v;v.position=float4(mix(rect.xy,rect.zw,bits[id]),depth,1);
            return v;
        }
        fragment float4 coverageColor(constant float4& rgb [[buffer(0)]]){return rgb;}
        """
        let markerLib=try gpu.makeLibrary(source:program,options:nil)
        let pd=MTLRenderPipelineDescriptor()
        pd.vertexFunction=markerLib.makeFunction(name:"coverageMarker");pd.fragmentFunction=markerLib.makeFunction(name:"coverageColor")
        pd.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;pd.depthAttachmentPixelFormat = .depth32Float
        let pipeline=try gpu.makeRenderPipelineState(descriptor:pd)
        let dd=MTLDepthStencilDescriptor()
        dd.depthCompareFunction = .lessEqual;dd.isDepthWriteEnabled=true
        guard let ds=gpu.makeDepthStencilState(descriptor:dd) else {throw Failure.missingGPU}
        func targets(_ format:MTLPixelFormat,_ width:Int=384)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:width,height:n,mipmapped:false)
            d.storageMode = .private;d.usage = .renderTarget
            guard let t=gpu.makeTexture(descriptor:d) else {throw Failure.missingGPU};return t
        }
        func marker(_ e:MTLRenderCommandEncoder,rect:SIMD4<Float>,z:Float,color:SIMD4<Float>) {
            var r=rect,d=z,c=color
            e.setRenderPipelineState(pipeline);e.setDepthStencilState(ds);e.setCullMode(.none)
            e.setTriangleFillMode(.fill);e.setDepthBias(0,slopeScale:0,clamp:0)
            e.setViewport(MTLViewport(originX:0,originY:0,width:Double(n),height:Double(n),znear:0,zfar:1))
            e.setScissorRect(MTLScissorRect(x:0,y:0,width:n,height:n))
            e.setVertexBytes(&r,length:16,index:0);e.setVertexBytes(&d,length:4,index:1);e.setFragmentBytes(&c,length:16,index:0)
            e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:6)
        }
        func markers(_ e:MTLRenderCommandEncoder) {
            marker(e,rect:.init(-0.2,-0.1,-0.1,0.1),z:0.1,color:.init(1,0,0,1))
            marker(e,rect:.init(0.1,-0.1,0.2,0.1),z:0.9,color:.init(0,1,0,1))
            marker(e,rect:.init(0.91,0.91,0.99,0.99),z:0.1,color:.init(0,0,1,1))
        }
        func poison(_ e:MTLRenderCommandEncoder) {
            e.setViewport(MTLViewport(originX:0,originY:0,width:1,height:1,znear:0.2,zfar:0.8))
            e.setScissorRect(MTLScissorRect(x:0,y:0,width:1,height:1))
            e.setDepthBias(10,slopeScale:10,clamp:10);e.setTriangleFillMode(.lines)
            e.setFrontFacing(.clockwise);e.setCullMode(.front)
        }
        enum Mode {case terrainFirst,markerFirst,splitLoad,splitClearDepth,splitClearColor,groundOnly}
        func render(_ mode:Mode)throws->Data {
            let color=try targets(.bgra8Unorm_srgb),depth=try targets(.depth32Float)
            let packet=try terrain.prepareComposed(color:color,depth:depth,receipt:receipt,glClipColumns:clip,material:material)
            try terrain.validateComposed(packet,color:color,depth:depth)
            guard let cb=queue.makeCommandBuffer(),let read=gpu.makeBuffer(length:n*n*4,options:.storageModeShared) else {throw Failure.missingGPU}
            func encoder(_ colorAction:MTLLoadAction,_ depthAction:MTLLoadAction)throws->MTLRenderCommandEncoder {
                let p=MTLRenderPassDescriptor()
                p.colorAttachments[0].texture=color;p.colorAttachments[0].loadAction=colorAction
                p.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0);p.colorAttachments[0].storeAction = .store
                p.depthAttachment.texture=depth;p.depthAttachment.loadAction=depthAction;p.depthAttachment.clearDepth=1
                p.depthAttachment.storeAction = .store
                guard let e=cb.makeRenderCommandEncoder(descriptor:p) else {throw Failure.missingGPU};return e
            }
            func draw(_ e:MTLRenderCommandEncoder)throws {
                let count=try terrain.encodeComposed(packet,encoder:e,color:color,depth:depth)
                guard count==receipt.bins.filter({!$0.rows.isEmpty}).count else {throw Failure.unexpectedImage("draw count")}
            }
            let e=try encoder(.clear,.clear)
            switch mode {
            case .terrainFirst: try draw(e);markers(e);e.endEncoding()
            case .markerFirst: markers(e);poison(e);try draw(e);e.endEncoding()
            case .groundOnly: try draw(e);e.endEncoding()
            case .splitLoad,.splitClearDepth,.splitClearColor:
                markers(e);e.endEncoding()
                let next=try encoder(mode == .splitClearColor ? .clear:.load,mode == .splitClearDepth ? .clear:.load)
                try draw(next);next.endEncoding()
            }
            guard let b=cb.makeBlitCommandEncoder() else {throw Failure.missingGPU}
            b.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:n,height:n,depth:1),
                   to:read,destinationOffset:0,destinationBytesPerRow:4*n,destinationBytesPerImage:4*n*n)
            b.endEncoding();cb.commit();cb.waitUntilCompleted()
            guard cb.status == .completed else {throw cb.error ?? Failure.missingGPU}
            return Data(bytes:read.contents(),count:n*n*4)
        }
        let ground=try render(.groundOnly)
        // The two actual render orders, and two explicitly load/store passes,
        // must agree for non-coplanar markers and the unchanged source ground.
        let first=try render(.terrainFirst),reverse=try render(.markerFirst),loaded=try render(.splitLoad)
        guard first==reverse && first==loaded else {throw Failure.unexpectedImage("draw order/load changed composite")}
        let noDepth=try render(.splitClearDepth),noColor=try render(.splitClearColor)
        func pixel(_ data:Data,x:Float,y:Float)->[UInt8] {
            let ix=Int((x+1)*Float(n)/2),iy=Int((1-y)*Float(n)/2),i=(iy*n+ix)*4
            return Array(data[i..<(i+4)])
        }
        let near:[UInt8]=[0,0,255,255],far:[UInt8]=[0,255,0,255],sentinel:[UInt8]=[255,0,0,255]
        guard pixel(first,x:-0.15,y:0)==near,
              pixel(ground,x:-0.15,y:0)[3]==255,
              pixel(first,x:0.15,y:0)[3]==255,pixel(first,x:0.15,y:0)==pixel(ground,x:0.15,y:0),
              pixel(first,x:0.15,y:0) != far,
              pixel(first,x:0.95,y:0.95)==sentinel,pixel(ground,x:0.95,y:0.95)[3]==0,
              pixel(noDepth,x:-0.15,y:0)==pixel(ground,x:-0.15,y:0),
              pixel(noDepth,x:-0.15,y:0) != near,
              pixel(noColor,x:0.95,y:0.95)[3]==0
        else {throw Failure.unexpectedImage("near, far or sentinel depth/color controls")}
        func invalid(_ body:()throws->Void)throws {
            do {try body();throw Failure.acceptedInvalid} catch CityTerrainContextDrawError.unsupported {}
        }
        let color=try targets(.bgra8Unorm_srgb),depth=try targets(.depth32Float)
        let packet=try terrain.prepareComposed(color:color,depth:depth,receipt:receipt,glClipColumns:clip,material:material)
        let replacement=try targets(.bgra8Unorm_srgb),wrongFormat=try targets(.bgra8Unorm),wrongSize=try targets(.depth32Float,n-1)
        try invalid {try terrain.validateComposed(packet,color:replacement,depth:depth)}
        try invalid {_=try terrain.prepareComposed(color:wrongFormat,depth:depth,receipt:receipt,glClipColumns:clip,material:material)}
        try invalid {_=try terrain.prepareComposed(color:color,depth:wrongSize,receipt:receipt,glClipColumns:clip,material:material)}
        guard terrain.selectionCache.cut(epoch) != nil else {throw Failure.missingGPU}
        do {try terrain.validateComposed(packet,color:color,depth:depth);throw Failure.staleAccepted}
        catch CityTerrainContextDrawError.stale {}
        print("CONTEXT_COMPOSITION_ACTUAL_MAC_METAL pixels=\(n*n) compared=\(first.count) exactOrders=3 colorClearControl=red depthClearControl=red invalidTargets=3 stale=red")
    }
}
