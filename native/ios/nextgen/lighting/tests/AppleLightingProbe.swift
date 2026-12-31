#if canImport(Metal)
import Foundation
import Metal
@main struct AppleLightingProbe {
    struct Failure: Error,CustomStringConvertible { let description:String; init(_ s:String){description=s} }
    typealias V = SIMD3<Float>
    struct In {let a,n,v,e:SIMD4<Float>}
    static func main() throws {
        guard CommandLine.arguments.count==2,let device=MTLCreateSystemDefaultDevice(),let q=device.makeCommandQueue() else {throw Failure("Metal device or compiled probe library unavailable")}
        let lib=try device.makeLibrary(URL:URL(fileURLWithPath:CommandLine.arguments[1]))
        func fn(_ name:String)throws ->MTLFunction {guard let f=lib.makeFunction(name:name) else{throw Failure(name)};return f}
        let state=try device.makeComputePipelineState(function:fn("afterglowProbe"))
        var f=AfterglowLighting.Frame.dusk
        let sun=AfterglowLighting.rgb(f.toSunExposure)
        var inputs:[In]=[],expected:[V]=[]
        for n in [V(0,1,0),V(1,0,0),V(0,0,1),-sun,sun,V.zero] {for r:Float in [0,.init(0.33),1] {for m:Float in [0,1] {for vis:Float in [0,0.5,1] {
            let a=V(0.09,0.30,0.48), v=V(0.9,0.25,0), emission=V(0,0,0.01)
            inputs.append(.init(a:.init(a,r),n:.init(n,m),v:.init(v,0.76),e:.init(emission,vis)))
            expected.append(AfterglowLighting.shade(f,albedo:a,normal:n,toEye:v,roughness:r,metalness:m,ao:0.76,sunVisible:vis,emissive:emission))
        }}}}
        let inLen=inputs.count*MemoryLayout<In>.stride
        guard let source=inputs.withUnsafeBufferPointer({b in device.makeBuffer(bytes:b.baseAddress!,length:inLen,options:.storageModeShared)}),
              let dest=device.makeBuffer(length:inputs.count*16,options:.storageModeShared),
              let command=q.makeCommandBuffer(),let e=command.makeComputeCommandEncoder() else{throw Failure("allocation")}
        e.setComputePipelineState(state);e.setBytes(&f,length:64,index:0)
        e.setBuffer(source,offset:0,index:1);e.setBuffer(dest,offset:0,index:2)
        e.dispatchThreads(MTLSize(width:inputs.count,height:1,depth:1),
                          threadsPerThreadgroup:MTLSize(width:min(32,state.maxTotalThreadsPerThreadgroup),height:1,depth:1))
        e.endEncoding()
        let sd=MTLTextureDescriptor();sd.textureType = .type2DArray;sd.pixelFormat = .depth16Unorm
        sd.width=16;sd.height=16;sd.arrayLength=2;sd.usage=[.renderTarget,.shaderRead];sd.storageMode = .private
        guard let shadow=device.makeTexture(descriptor:sd) else{throw Failure("depth16 array unsupported")}
        for layer in 0..<2 {
            let pass=MTLRenderPassDescriptor();pass.depthAttachment.texture=shadow;pass.depthAttachment.slice=layer
            pass.depthAttachment.clearDepth=layer==0 ? 0.1 : 0.9;pass.depthAttachment.loadAction = .clear
            pass.depthAttachment.storeAction = .store
            guard let enc=command.makeRenderCommandEncoder(descriptor:pass) else{throw Failure("shadow clear")};enc.endEncoding()
        }
        let outD=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:4,height:1,mipmapped:false)
        outD.storageMode = .private;outD.usage = .renderTarget
        guard let output=device.makeTexture(descriptor:outD),let read=device.makeBuffer(length:256,options:.storageModeShared) else{throw Failure("read allocation")}
        let d=MTLRenderPipelineDescriptor();d.colorAttachments[0].pixelFormat = .rgba8Unorm
        d.vertexFunction=try fn("afterglowProbeVertex");d.fragmentFunction=try fn("afterglowProbeShadow")
        let ps=try device.makeRenderPipelineState(descriptor:d),p=MTLRenderPassDescriptor()
        p.colorAttachments[0].texture=output;p.colorAttachments[0].loadAction = .clear;p.colorAttachments[0].storeAction = .store
        guard let render=command.makeRenderCommandEncoder(descriptor:p),let layout=AfterglowShadowGrid.layout(anchor:.zero,toSun:sun) else{throw Failure("shadow encoder")}
        render.setRenderPipelineState(ps);let pages=[layout.near.gpu,layout.far.gpu]
        pages.withUnsafeBufferPointer{b in render.setFragmentBytes(b.baseAddress!,length:96,index:0)}
        render.setFragmentTexture(shadow,index:0);render.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
        render.endEncoding()
        guard let blit=command.makeBlitCommandEncoder() else{throw Failure("read encoder")}
        blit.copy(from:output,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:4,height:1,depth:1),
                  to:read,destinationOffset:0,destinationBytesPerRow:256,destinationBytesPerImage:256)
        blit.endEncoding();command.commit();command.waitUntilCompleted()
        guard command.status == .completed else{throw Failure("command: "+String(describing:command.error))}
        let rgba=dest.contents().bindMemory(to:SIMD4<Float>.self,capacity:inputs.count)
        var maximum:Float=0
        for i in expected.indices {
            let v=rgba[i]
            guard v.x.isFinite && v.y.isFinite && v.z.isFinite && v.w==1 else{throw Failure("nonfinite GPU output")}
            maximum=max(maximum,abs(v.x-expected[i].x),abs(v.y-expected[i].y),abs(v.z-expected[i].z))
        }
        let bytes=read.contents().bindMemory(to:UInt8.self,capacity:16)
        let values=(0..<4).map{Int(bytes[$0*4])}
        guard maximum < 0.0007 && values[0]==0 && abs(values[1]-128)<=1 && values[2]==255 && values[3]==255 else {
            throw Failure("GPU mismatch \(maximum), shadow bytes \(values)")
        }
        print("PASS \(expected.count) GPU material probes vs Swift, max error \(maximum); depth-array shadow readback \(values), GPU \(device.name). Not device FPS.")
    }
}
#endif
