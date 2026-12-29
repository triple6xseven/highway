import Foundation
import Metal
import simd

@main struct KaidoLegacyMetalChecks {
    struct Frame {
        let data:Data
        var visible:Int {data.enumerated().reduce(0){$0+($1.offset%4==3 && $1.element==255 ? 1:0)}}
    }
    static func main()throws {
        precondition(CommandLine.arguments.count==5)
        let base=URL(fileURLWithPath:CommandLine.arguments[1]),out=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
        let verified=try KaidoBaseResource.load(base:base,manifest:out.appendingPathComponent("Kaido.base.manifest.json"),
            body:out.appendingPathComponent("Kaido.body.native.bin"),wheel:out.appendingPathComponent("Kaido.wheel.native.bin"),
            revision:KaidoBaseResource.sourceRevision,vehicleID:1,materialProfile:KaidoBaseResource.materialProfile)
        let reference=try KaidoDryOracleFile.read(URL(fileURLWithPath:CommandLine.arguments[3]))
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{fatalError("real Metal device required")}
        let options=MTLCompileOptions();options.fastMathEnabled=false
        let library=try device.makeLibrary(source:String(contentsOfFile:CommandLine.arguments[4],encoding:.utf8),options:options)
        guard let function=library.makeFunction(name:"kaidoLegacyOracle")else{fatalError("missing oracle kernel")}
        let compute=try device.makeComputePipelineState(function:function)
        let inputs=try reference.cases.map{try $0.input()}
        precondition(KaidoDryProbeInput.abiValid && MemoryLayout<KaidoDryProbeOutput>.stride==48)
        func upload<T>(_ rows:[T])->MTLBuffer{
            guard let b=rows.withUnsafeBytes({buf in device.makeBuffer(bytes:buf.baseAddress!,length:buf.count,options:.storageModeShared)})else{fatalError("upload")}
            return b
        }
        let a=upload(inputs)
        guard let output=device.makeBuffer(length:inputs.count*48,options:.storageModeShared),
            let command=queue.makeCommandBuffer(),let encoder=command.makeComputeCommandEncoder()else{fatalError("oracle dispatch")}
        encoder.setComputePipelineState(compute);encoder.setBuffer(a,offset:0,index:0);encoder.setBuffer(output,offset:0,index:1)
        var count=UInt32(inputs.count);encoder.setBytes(&count,length:4,index:2)
        encoder.dispatchThreads(MTLSize(width:inputs.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(compute.threadExecutionWidth,inputs.count),height:1,depth:1))
        encoder.endEncoding();command.commit();command.waitUntilCompleted()
        precondition(command.status == .completed && command.error == nil,"actual GPU oracle failed")
        let outputs=output.contents().bindMemory(to:KaidoDryProbeOutput.self,capacity:inputs.count)
        var coatError:Float=0,panelError:Float=0,colorError:Float=0
        func error(_ actual:SIMD4<Float>,_ expected:[Float])->Float {
            let all=[actual.x,actual.y,actual.z,actual.w]
            precondition(all.allSatisfy(\.isFinite))
            return zip(all,expected).map{abs($0-$1)}.max()!
        }
        for (i,sample) in reference.cases.enumerated(){
            let v=outputs[i],e=error(v.coat,sample.coat),p=error(v.panel,sample.panel),c=error(v.color,sample.color)
            coatError=max(coatError,e);panelError=max(panelError,p);colorError=max(colorError,c)
            precondition(e<=0.00006 && p<=0.00006 && c<=0.00006,
                         "source/Metal numerical mismatch \(sample.name): coat=\(e) panel=\(p) color=\(c)")
        }
        print("KAIDO_ACTUAL_METAL_SOURCE_PASS device=\(device.name) cases=\(inputs.count) coatError=\(coatError) panelError=\(panelError) linearColorError=\(colorError) tolerance=0.00006")

        let pipes=try KaidoLegacyMetal(device:device,library:library,color:.rgba8Unorm,depthFormat:.depth32Float)
        let bodyV=upload(verified.body.vertices),bodyI=upload(verified.body.indices),winglessI=upload(verified.winglessIndices)
        let wheelV=upload(verified.wheel.vertices),wheelI=upload(verified.wheel.indices)
        // One canonical wheel vertex/index stream drawn with four actual
        // instance matrices. Original double-sided shader never uses the
        // front_face flag. Do not copy meshes or recompute them on changes.
        let width=256,height=192,rb=width*4
        func view(eye:SIMD3<Float>,aim:SIMD3<Float>)->simd_float4x4{
            let f=simd_normalize(aim-eye),r=simd_normalize(simd_cross(f,SIMD3<Float>(0,1,0))),up=simd_cross(r,f)
            return simd_float4x4(columns:(SIMD4(r.x,up.x,-f.x,0),SIMD4(r.y,up.y,-f.y,0),SIMD4(r.z,up.z,-f.z,0),
                SIMD4(-simd_dot(r,eye),-simd_dot(up,eye),simd_dot(f,eye),1)))
        }
        func projection()->simd_float4x4{
            let near:Float=0.1,far:Float=40,ys:Float=1.0/0.43,xs=ys*Float(height)/Float(width),z=far/(near-far)
            return simd_float4x4(columns:(SIMD4(xs,0,0,0),SIMD4(0,ys,0,0),SIMD4(0,0,z,-1),SIMD4(0,0,near*z,0)))
        }
        func frame(kit:NativeBodyKitCode = .stock,paint:SIMD3<Float> = KaidoBaseResource.stockPaint,
                   rim:SIMD3<Float> = KaidoBaseResource.stockRims,brake:Float=0,rack:Double=0,front:Double=0,rear:Double=0,
                   camera:Int=0,wheelOnly:Bool=false,bodyOnly:Bool=false)throws->Frame{
            let plan=try verified.plan(vehicleID:1,kit:kit)
            // This witness intentionally draws base only. It never silently
            // discards requested additive accessory geometry as full kit.
            precondition(plan.accessoryIDs.isEmpty, "test scope")
            let pose=try KaidoDryWheelMatrices(verified.wheelMatrices(plan:plan,rack:rack,frontSpin:front,rearSpin:rear))
            let eye=camera==0 ? SIMD3<Float>(5.4,2.1,4.7):SIMD3<Float>(-5,1.9,-4.5)
            let vp=projection()*view(eye:eye,aim:SIMD3(0,0.65,0))
            var u=try KaidoDryUniforms(profile:KaidoDryUniforms.Profile.kaido.rawValue,
                viewProjection:.init(c0:vp.columns.0,c1:vp.columns.1,c2:vp.columns.2,c3:vp.columns.3),
                model:.identity,eye:eye,braking:brake,paint:paint,rim:rim)
            var matrices=pose
            func texture(_ format:MTLPixelFormat)->MTLTexture {
                let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:width,height:height,mipmapped:false)
                d.usage = .renderTarget;d.storageMode = .private
                guard let t=device.makeTexture(descriptor:d)else{fatalError("texture")}
                return t
            }
            let color=texture(.rgba8Unorm),depth=texture(.depth32Float)
            guard let cmd=queue.makeCommandBuffer(),let result=device.makeBuffer(length:rb*height,options:.storageModeShared)else{fatalError("frame allocation")}
            let pass=MTLRenderPassDescriptor()
            pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear
            pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
            pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear
            pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
            guard let enc=cmd.makeRenderCommandEncoder(descriptor:pass)else{fatalError("render encoder")}
            enc.setCullMode(.none);enc.setDepthStencilState(pipes.depth)
            if !wheelOnly {
                enc.setRenderPipelineState(pipes.body);enc.setVertexBuffer(bodyV,offset:0,index:0);enc.setVertexBytes(&u,length:176,index:1)
                let buffer=plan.usesWinglessIndices ? winglessI:bodyI,n=plan.usesWinglessIndices ? verified.winglessIndices.count:verified.body.indices.count
                enc.drawIndexedPrimitives(type:.triangle,indexCount:n,indexType:.uint16,indexBuffer:buffer,indexBufferOffset:0)
            }
            if !bodyOnly {
                enc.setRenderPipelineState(pipes.wheel);enc.setVertexBuffer(wheelV,offset:0,index:0);enc.setVertexBytes(&u,length:176,index:1)
                enc.setVertexBytes(&matrices,length:256,index:2)
                enc.drawIndexedPrimitives(type:.triangle,indexCount:verified.wheel.indices.count,indexType:.uint16,indexBuffer:wheelI,indexBufferOffset:0,instanceCount:4)
            }
            enc.endEncoding()
            guard let blit=cmd.makeBlitCommandEncoder()else{fatalError("blit")}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:width,height:height,depth:1),
                to:result,destinationOffset:0,destinationBytesPerRow:rb,destinationBytesPerImage:rb*height)
            blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
            precondition(cmd.status == .completed && cmd.error == nil,"actual GPU frame failed")
            return Frame(data:Data(bytes:result.contents(),count:rb*height))
        }
        func changed(_ a:Frame,_ b:Frame,geometry:Bool)->Int {
            precondition(a.data.count==b.data.count)
            var pixels=0
            for i in stride(from:0,to:a.data.count,by:4){
                if !geometry {precondition(a.data[i+3]==b.data[i+3],"material-only update changed coverage")}
                if a.data[i..<i+4] != b.data[i..<i+4] {pixels+=1}
            }
            return pixels
        }
        let stock=try frame(),again=try frame()
        precondition(stock.visible>1000&&stock.data==again.data,"same GPU A/A")
        let alternate=try frame(camera:1),alternateAgain=try frame(camera:1)
        precondition(alternate.visible>1000&&alternate.data==alternateAgain.data)
        let paint=try frame(paint:SIMD3(0.82,0.03,0.31)),rim=try frame(rim:SIMD3(0.10,0.04,0.02)),brake=try frame(brake:1)
        let paintPixels=changed(stock,paint,geometry:false),rimPixels=changed(stock,rim,geometry:false),brakePixels=changed(stock,brake,geometry:false)
        precondition(paintPixels>100&&rimPixels>1&&brakePixels>1)
        let wheelOnly=try frame(wheelOnly:true),wheelChange=try frame(rack:0.43,front:1.9,rear:-0.8,wheelOnly:true)
        precondition(wheelOnly.visible>40)
        let spinPixels=changed(wheelOnly,wheelChange,geometry:true)
        precondition(spinPixels>5)
        let bodyOnly=try frame(bodyOnly:true),wingless=try frame(kit:.stock.fitting(1,at:.wing),bodyOnly:true)
        let wingPixels=changed(bodyOnly,wingless,geometry:true)
        precondition(wingPixels>5)
        print("KAIDO_ACTUAL_METAL_FRAME_PASS visible=\(stock.visible) otherCamera=\(alternate.visible) exactAA=0 paintPixels=\(paintPixels) rimPixels=\(rimPixels) brakePixels=\(brakePixels) independentWheelPixels=\(spinPixels) winglessPixels=\(wingPixels) sharedWheelInstances=4 linearRGBA8=true fullBrowserPixelParity=false")
    }
}
