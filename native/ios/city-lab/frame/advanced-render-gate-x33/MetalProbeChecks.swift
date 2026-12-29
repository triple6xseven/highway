import Foundation
import Metal

/// Actual Mac offscreen synthetic primitive probe of the REAL X33 shared
/// transaction. This is not a GPU proof of original City geometry/materials,
/// an iPhone launch, a production drawable, or a displayed-frame receipt.
@main @MainActor enum X33MetalProbeChecks {
    struct Vertex {let position,color:SIMD4<Float>}
    struct TestFailure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    enum Control {case good,wrongAlpha,opaqueLess,skyLess,opticsFrontCull,transparentWrite,noDepthRemap,lateClear}
    static func main()throws {
        #if targetEnvironment(simulator)
        throw TestFailure("actual Metal device required, no Simulator substitute")
        #else
        guard CommandLine.arguments.count==2,let gpu=MTLCreateSystemDefaultDevice(),
              let queue=gpu.makeCommandQueue() else{throw TestFailure("actual Metal device unavailable")}
        let name=gpu.name.lowercased()
        #if os(macOS)
        guard gpu.registryID != 0 else{throw TestFailure("Metal registry device unavailable")}
        #endif
        guard !["software","virtual","paravirtual","simulator","swiftshader"].contains(where:{name.contains($0)})
        else{throw TestFailure("software/virtual Metal not qualified")}
        let lib=try gpu.makeLibrary(URL:URL(fileURLWithPath:CommandLine.arguments[1]))
        func pipeline(_ layer:X33ProbeLayer,wrongDepth:Bool)throws->MTLRenderPipelineState {
            let d=MTLRenderPipelineDescriptor()
            guard let vs=lib.makeFunction(name:wrongDepth ? "x33ProbeVertexWrongDepth":"x33ProbeVertexGL"),
                  let fs=lib.makeFunction(name:"x33ProbeFragment") else{throw TestFailure("probe shader missing")}
            d.vertexFunction=vs;d.fragmentFunction=fs
            d.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
            d.depthAttachmentPixelFormat = .depth32Float
            let a:MTLRenderPipelineColorAttachmentDescriptor=d.colorAttachments[0]
            if layer == .streetGlow || layer == .playerOptics {
                a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
                if layer == .streetGlow {
                    // Exact original nonpremultiplied AdditiveBlending.
                    a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .one
                    a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .one
                } else {
                    // Original ZXC custom premultiplied shader output,
                    // including alpha=0 lamp-halo contribution.
                    a.sourceRGBBlendFactor = .one;a.destinationRGBBlendFactor = .oneMinusSourceAlpha
                    a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
                }
            }
            return try gpu.makeRenderPipelineState(descriptor:d)
        }
        let opaque=try pipeline(.terrain,wrongDepth:false)
        let glow=try pipeline(.streetGlow,wrongDepth:false)
        let optics=try pipeline(.playerOptics,wrongDepth:false)
        let brokenOpaque=try pipeline(.terrain,wrongDepth:true)
        let brokenGlow=try pipeline(.streetGlow,wrongDepth:true)
        let brokenOptics=try pipeline(.playerOptics,wrongDepth:true)
        func depth(_ comparison:MTLCompareFunction,_ write:Bool)throws->MTLDepthStencilState {
            let d=MTLDepthStencilDescriptor();d.depthCompareFunction=comparison;d.isDepthWriteEnabled=write
            guard let s=gpu.makeDepthStencilState(descriptor:d)else{throw TestFailure("depth state unavailable")}
            return s
        }
        let write=try depth(.lessEqual,true),read=try depth(.lessEqual,false)
        let strictWrite=try depth(.less,true),strictRead=try depth(.less,false)
        let n=X33RenderProbe.size
        func vertices(_ d:X33ProbeRect)->[Vertex] {
            func x(_ p:Int)->Float {2*Float(p)/Float(n)-1}
            func y(_ p:Int)->Float {1-2*Float(p)/Float(n)}
            let corners:[SIMD4<Float>]=[.init(x(d.x),y(d.y),d.glDepth,1),.init(x(d.x+d.w),y(d.y),d.glDepth,1),
                .init(x(d.x),y(d.y+d.h),d.glDepth,1),.init(x(d.x+d.w),y(d.y+d.h),d.glDepth,1)]
            // GL CCW in clip space; actual Metal viewport winding/cull
            // choice is deliberately measured by the readback controls.
            let order=d.front ? [0,2,1,2,3,1]:[0,1,2,2,1,3]
            return order.map{.init(position:corners[$0],color:d.linearRGBA)}
        }
        func draws(_ layer:X33ProbeLayer,_ encoder:MTLRenderCommandEncoder,_ control:Control)throws->Int {
            encoder.setFrontFacing(.counterClockwise)
            switch layer {
            case .terrain:encoder.setCullMode(.back)
            case .sky:encoder.setCullMode(.front)
            case .playerOptics:encoder.setCullMode(control == .opticsFrontCull ? .front:.back)
            default:encoder.setCullMode(.none)
            }
            let transparent=layer == .streetGlow||layer == .playerOptics
            let wrongDepth=control == .noDepthRemap
            switch layer {
            case .streetGlow:encoder.setRenderPipelineState(wrongDepth ? brokenGlow:glow)
            case .playerOptics:encoder.setRenderPipelineState(wrongDepth ? brokenOptics:optics)
            default:encoder.setRenderPipelineState(wrongDepth ? brokenOpaque:opaque)
            }
            if layer == .sky {encoder.setDepthStencilState(control == .skyLess ? strictRead:read)}
            else if transparent {encoder.setDepthStencilState(control == .transparentWrite ? write:read)}
            else {encoder.setDepthStencilState(control == .opaqueLess ? strictWrite:write)}
            let rects=X33RenderProbe.draws.filter{$0.layer==layer}
            let batches=layer == .playerOpaque ? rects.map{vertices($0)}:[rects.flatMap{vertices($0)}]
            for batch in batches {
                guard !batch.isEmpty else{throw TestFailure("empty probe fixed draw")}
                batch.withUnsafeBytes{encoder.setVertexBytes($0.baseAddress!,length:$0.count,index:0)}
                encoder.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:batch.count)
            }
            return batches.count
        }
        func render(_ expected:CityX33TransparentOrder,_ control:Control)throws->(Data,Int) {
            let target=try X30MetalTestTarget(gpu,width:n,height:n)
            guard let command=queue.makeCommandBuffer()else{throw TestFailure("command allocation")}
            let pass=target.descriptor()
            try target.verifyInitialPass(pass)
            func open(_ d:MTLRenderPassDescriptor)throws->MTLRenderCommandEncoder {
                guard let e=command.makeRenderCommandEncoder(descriptor:d)else{throw TestFailure("encoder allocation")}
                e.setViewport(.init(originX:0,originY:0,width:Double(n),height:Double(n),znear:0,zfar:1))
                e.setScissorRect(.init(x:0,y:0,width:n,height:n));return e
            }
            if control == .lateClear {
                // Deliberate invalid second pass, NOT the root transaction.
                // Its lost foreground demonstrates actual clear sensitivity.
                let first=try open(pass)
                for layer in X33RenderProbe.opaqueOrder.dropLast(){_=try draws(layer,first,control)}
                first.endEncoding()
                let second=try open(target.descriptor())
                let suffix=X33RenderProbe.order(expected).dropFirst(4)
                for layer in suffix {_=try draws(layer,second,control)}
                second.endEncoding()
            } else {
                let effective=control == .wrongAlpha ? (expected == .glowThenOptics ? CityX33TransparentOrder.opticsThenGlow:.glowThenOptics):expected
                let counts=try CityX33SharedPassTransaction.encode(current:{true},preflight:{try target.verifyInitialPass(pass)},transparentOrder:effective,
                    open:{try open(pass)},close:{$0.endEncoding()},terrain:{try draws(.terrain,$0,control)},
                    movingTraffic:{try draws(.movingTraffic,$0,control)},streetOpaque:{try draws(.streetOpaque,$0,control)},
                    playerOpaque:{try draws(.playerOpaque,$0,control)},sky:{try draws(.sky,$0,control)},
                    streetGlow:{try draws(.streetGlow,$0,control)},playerOptics:{try draws(.playerOptics,$0,control)})
                guard counts == .init(terrain:1,movingTraffic:1,streetOpaque:1,playerOpaque:5,sky:1,streetGlow:1,playerOptics:1)
                else{throw TestFailure("actual probe draw counts")}
            }
            let result=try target.submitAndRead(command,current:{true})
            return (result.bytes,result.rowBytes)
        }
        var controls=0
        for alpha in [CityX33TransparentOrder.glowThenOptics,.opticsThenGlow] {
            let (good,row)=try render(alpha,.good)
            try X33RenderProbe.verify(good,rowBytes:row,order:alpha)
            for control in [Control.wrongAlpha,.opaqueLess,.skyLess,.opticsFrontCull,.noDepthRemap,.lateClear] {
                let (bad,stride)=try render(alpha,control)
                do{try X33RenderProbe.verify(bad,rowBytes:stride,order:alpha);throw TestFailure("actual Metal mutant survived \(control)")}
                catch is X33RenderProbe.Fault {controls+=1}
            }
        }
        let (bad,row)=try render(.opticsThenGlow,.transparentWrite)
        do{try X33RenderProbe.verify(bad,rowBytes:row,order:.opticsThenGlow);throw TestFailure("actual transparent depth-write mutant survived")}
        catch is X33RenderProbe.Fault {controls+=1}
        print("X33_ACTUAL_METAL_PROBE_PASS device=\(gpu.name) two actual shared-pass alpha orders controls=\(controls), completed offscreen commands, synthetic geometry only")
        #endif
    }
}
