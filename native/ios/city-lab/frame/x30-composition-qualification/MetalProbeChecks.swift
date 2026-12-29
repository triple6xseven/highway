import Foundation
import Metal

/// Executes real Metal on a Mac GPU; uses synthetic geometry specifically to
/// isolate same-pass depth/ordering from City shader/asset parity. No app or
/// Simulator launch. Integrates the actual shared-pass transaction closure seam.
@main @MainActor enum X30MetalProbeChecks {
    struct Vertex {
        let position,color:SIMD4<Float>
    }
    enum Control {case good, reversedOpaque,clearAll,clearDepth,writeGlow}
    static func main() throws {
        #if !os(macOS) || targetEnvironment(simulator)
        throw X30MetalQAFault.missingDevice
        #else
        guard CommandLine.arguments.count==2,let gpu=MTLCreateSystemDefaultDevice(),
              let queue=gpu.makeCommandQueue() else {throw X30MetalQAFault.missingDevice}
        let name=gpu.name.lowercased()
        // Refuse obvious software/virtual/simulator devices in this gate. A
        // passing device still proves only this Metal execution environment.
        guard gpu.registryID != 0,
            !["software","virtual","paravirtual","simulator","swiftshader"].contains(where:{name.contains($0)})
        else {throw X30MetalQAFault.unsupportedDevice}
        let lib=try gpu.makeLibrary(URL:URL(fileURLWithPath:CommandLine.arguments[1]))
        func pipeline(glow:Bool)throws->MTLRenderPipelineState {
            let d=MTLRenderPipelineDescriptor()
            d.vertexFunction=lib.makeFunction(name:"x30QAVertex");d.fragmentFunction=lib.makeFunction(name:"x30QAFragment")
            d.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
            d.depthAttachmentPixelFormat = .depth32Float
            let a:MTLRenderPipelineColorAttachmentDescriptor = d.colorAttachments[0]
            if glow {
                a.isBlendingEnabled=true;a.rgbBlendOperation = .add
                a.sourceRGBBlendFactor = .one;a.destinationRGBBlendFactor = .one
                a.sourceAlphaBlendFactor = .zero;a.destinationAlphaBlendFactor = .one
            }
            return try gpu.makeRenderPipelineState(descriptor:d)
        }
        func depth(_ write:Bool)throws->MTLDepthStencilState {
            let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=write
            guard let state=gpu.makeDepthStencilState(descriptor:d) else {throw X30MetalQAFault.allocation}
            return state
        }
        let opaque=try pipeline(glow:false),glow=try pipeline(glow:true),writes=try depth(true),reads=try depth(false)
        let n=X30Probe.size
        func issued(_ layer:X30EvidenceLayer, _ encoder:MTLRenderCommandEncoder, forceGlowWrite:Bool=false)->Int {
            let isGlow=layer == .streetGlow
            encoder.setCullMode(.none)
            encoder.setRenderPipelineState(isGlow ? glow:opaque)
            encoder.setDepthStencilState(isGlow && !forceGlowWrite ? reads:writes)
            let draws=X30Probe.draws.filter{$0.layer==layer}
            for d in draws {
                func x(_ pixel:Int)->Float { 2*Float(pixel)/Float(n)-1 }
                func y(_ pixel:Int)->Float { 1-2*Float(pixel)/Float(n) }
                let corners:[SIMD4<Float>]=[.init(x(d.x),y(d.y),d.z,1),.init(x(d.x+d.w),y(d.y),d.z,1),
                    .init(x(d.x),y(d.y+d.h),d.z,1),.init(x(d.x+d.w),y(d.y+d.h),d.z,1)]
                let vertices=[0,1,2,2,1,3].map{Vertex(position:corners[$0],color:d.rgba)}
                vertices.withUnsafeBytes {encoder.setVertexBytes($0.baseAddress!,length:$0.count,index:0)}
                encoder.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:6)
            }
            return draws.count
        }
        func perform(_ control:Control)throws->(X30MetalTestTarget,Data,Int) {
            let target=try X30MetalTestTarget(gpu,width:n,height:n)
            guard let command=queue.makeCommandBuffer() else {throw X30MetalQAFault.allocation}
            let pass=target.descriptor()
            try target.verifyInitialPass(pass)
            func open(_ d:MTLRenderPassDescriptor)throws->MTLRenderCommandEncoder {
                guard let e=command.makeRenderCommandEncoder(descriptor:d) else {throw X30MetalQAFault.allocation}
                e.setViewport(MTLViewport(originX:0,originY:0,width:Double(n),height:Double(n),znear:0,zfar:1))
                return e
            }
            if control == .clearAll || control == .clearDepth {
                // Deliberate invalid second pass, separate from the real
                // ordered transaction. This is GPU evidence of a bad clear.
                let first=try open(pass);_=issued(.terrain,first);_=issued(.movingTraffic,first);first.endEncoding()
                let second=try open(target.descriptor(clearColor:control == .clearAll,clearDepth:true))
                _=issued(.streetOpaque,second);_=issued(.streetGlow,second);second.endEncoding()
            } else {
                let counts=try CityX30SharedPassTransaction.encode(current:{true},preflight:{try target.verifyInitialPass(pass)},
                    open:{try open(pass)},close:{$0.endEncoding()},
                    terrain:{issued(.terrain,$0)},
                    movingTraffic:{issued(control == .reversedOpaque ? .streetOpaque:.movingTraffic,$0)},
                    streetOpaque:{issued(control == .reversedOpaque ? .movingTraffic:.streetOpaque,$0)},
                    streetGlow:{issued(.streetGlow,$0,forceGlowWrite:control == .writeGlow)})
                if control == .good {guard counts == .init(terrain:1,movingTraffic:1,streetOpaque:2,streetGlow:3)
                    else {throw X30EvidenceFault.countMismatch}}
            }
            let image=try target.submitAndRead(command,current:{true})
            return (target,image.bytes,image.rowBytes)
        }
        let (target,good,stride)=try perform(.good)
        try X30Probe.verifyPixels(good,rowBytes:stride)
        var controls=0
        for control in [Control.reversedOpaque,.clearAll,.clearDepth,.writeGlow] {
            let (_,pixels,row)=try perform(control)
            do { try X30Probe.verifyPixels(pixels,rowBytes:row);fatalError("GPU control survived: \(control)") }
            catch X30EvidenceFault.imageMismatch { controls+=1 }
        }
        // Wrong descriptor/target, not just string tokens. Reject before any
        // encoder; no command or submit can disturb the accepted target.
        let foreign=try X30MetalTestTarget(gpu,width:n,height:n)
        let foreignPass=target.descriptor();foreignPass.depthAttachment.texture=foreign.depth
        guard let command=queue.makeCommandBuffer() else {throw X30MetalQAFault.allocation}
        do {try target.verifyInitialPass(foreignPass);fatalError("foreign depth accepted")}
        catch X30MetalQAFault.wrongAttachment {controls+=1}
        do {try target.verifyInitialPass(foreign.descriptor());fatalError("foreign targets accepted")}
        catch X30MetalQAFault.wrongAttachment {controls+=1}
        // Real transaction opens one encoder and writes commands, then a
        // same-clock cut invalidates it. Entire command buffer must remain
        // unsubmitted; even the already-encoded clear cannot execute.
        guard let cutCommand=queue.makeCommandBuffer() else {throw X30MetalQAFault.allocation}
        var current=true
        let actualPass=target.descriptor()
        do {
            _=try CityX30SharedPassTransaction.encode(current:{current},preflight:{try target.verifyInitialPass(actualPass)},
                open:{
                    guard let encoder=cutCommand.makeRenderCommandEncoder(descriptor:actualPass) else {throw X30MetalQAFault.allocation}
                    encoder.setViewport(MTLViewport(originX:0,originY:0,width:Double(n),height:Double(n),znear:0,zfar:1))
                    return encoder
                },close:{$0.endEncoding()},terrain:{encoder in
                    let count=issued(.terrain,encoder);current=false;return count
                },movingTraffic:{_ in fatalError("stale transaction continued")},
                streetOpaque:{_ in fatalError("stale transaction continued")},streetGlow:{_ in fatalError("stale transaction continued")})
            fatalError("stale command accepted")
        } catch CityX30SharedPassFailure.stale {controls+=1}
        guard cutCommand.status == .notEnqueued else {throw X30MetalQAFault.notPrivateFlight}
        // Actual currentness callback refuses a previously legal frame before
        // submitting its private command buffer. No 'presented' receipt.
        do {_=try target.submitAndRead(command,current:{false});fatalError("stale frame accepted")}
        catch X30MetalQAFault.stale {controls+=1}
        guard command.status == .notEnqueued else {throw X30MetalQAFault.notPrivateFlight}
        guard let unchanged=queue.makeCommandBuffer() else {throw X30MetalQAFault.allocation}
        let after=try target.submitAndRead(unchanged,current:{true})
        guard after.bytes==good else {throw X30EvidenceFault.imageMismatch}
        print("X30_QA_REAL_METAL_PROBE_PASS device=\(gpu.name) registryID=\(gpu.registryID) syntheticQuads=7 controls=\(controls) committedMetalReadback=yes, no City pixel or handset/presentation evidence")
        #endif
    }
}
