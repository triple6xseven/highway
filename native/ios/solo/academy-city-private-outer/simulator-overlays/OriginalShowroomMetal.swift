#if canImport(UIKit) && canImport(Metal) && HIGHWAY_NATIVE_ORIGINAL_SHOWROOM
import UIKit
import Metal
import QuartzCore
import MetalKit
import ImageIO
import simd

@MainActor final class OriginalShowroomSurface:UIView {
    override class var layerClass:AnyClass {CAMetalLayer.self}
    var metal:CAMetalLayer {layer as! CAMetalLayer}
    override init(frame:CGRect){super.init(frame:frame);isUserInteractionEnabled=false;isAccessibilityElement=false}
    required init?(coder:NSCoder){nil}
    override func layoutSubviews(){
        super.layoutSubviews()
        guard let screen=window?.screen,bounds.width>0,bounds.height>0 else{return}
        metal.contentsScale=screen.scale
        metal.drawableSize=CGSize(width:round(bounds.width*screen.scale),height:round(bounds.height*screen.scale))
    }
}

/// One attached native menu-only presentation surface, no simulation or
/// lower Stage. One actual pending command, no synchronous GPU wait, no
/// fake presentation receipt. Resource owner retained through terminal.
@MainActor final class OriginalShowroomMetal:NSObject {
    enum Failure:Error{case device,library,resource,layout,shader(String),command}
    private struct U{
        var clip:simd_float4x4
        var eye,screen,look,sun,ridges,car,driver,right:SIMD4<Float>
    }
    private let surface:OriginalShowroomSurface,device:MTLDevice,queue:MTLCommandQueue
    private let resources:OriginalShowroomResources,car:ZxcMaterialMetal,driver:MTLTexture
    private let environment,road,props,motes,quad:MTLRenderPipelineState
    private let depthWrite,depthRead:MTLDepthStencilState
    private var depth:MTLTexture?
    private var life=OriginalShowroomLifetime()
    private var link:CADisplayLink?,lastTime:CFTimeInterval?,clockValue=0.0,mips=false,fault=false
    private var drain:[@MainActor ()->Void]=[]
    private(set)var submitted=0,actualPresented=0,completed=0
    private var lastPresentedSerial:UInt64=0
    var onFault:(@MainActor ()->Void)?
    init(surface:OriginalShowroomSurface)throws {
        self.surface=surface
        guard let d=MTLCreateSystemDefaultDevice(),let q=d.makeCommandQueue() else{throw Failure.device}
        device=d;queue=q
        guard let customURL=Bundle.main.url(forResource:"OriginalShowroom",withExtension:"metallib"),
              let standard=d.makeDefaultLibrary(),
              let root=Bundle.main.resourceURL?.appendingPathComponent("OriginalShowroomV1",isDirectory:true),
              let base=Bundle.main.url(forResource:"ZxcMobile",withExtension:"json"),
              let side=Bundle.main.url(forResource:"ZxcMobile.materials",withExtension:"json")else{throw Failure.library}
        let lib=try d.makeLibrary(URL:customURL)
        guard lib.device === d,standard.device === d,MemoryLayout<U>.stride==192 else{throw Failure.layout}
        let prepared=try OriginalShowroomResources(device:d,root:root);resources=prepared
        let mesh=try ZxcMaterialResource.load(baseURL:base,sidecarURL:side,revision:ZxcMaterialResource.sourceRevision,vehicleID:31)
        car=try ZxcMaterialMetal(device:d,library:standard,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1,mesh:mesh)
        guard let source=CGImageSourceCreateWithData(prepared.driverData as CFData,nil),
              CGImageSourceGetCount(source)==1,let bitmap=CGImageSourceCreateImageAtIndex(source,0,nil)
        else{throw Failure.resource}
        driver=try MTKTextureLoader(device:d).newTexture(cgImage:bitmap,options:[.SRGB:NSNumber(value:true),.textureUsage:NSNumber(value:MTLTextureUsage.shaderRead.rawValue)])
        func pipeline(_ vertex:String,_ fragment:String,_ blend:Int=0)throws->MTLRenderPipelineState{
            let p=MTLRenderPipelineDescriptor();p.label=vertex
            guard let v=lib.makeFunction(name:vertex),let f=lib.makeFunction(name:fragment)else{throw Failure.shader(vertex)}
            p.vertexFunction=v;p.fragmentFunction=f;p.depthAttachmentPixelFormat = .depth32Float
            let a=p.colorAttachments[0]!;a.pixelFormat = .bgra8Unorm_srgb
            if blend != 0{
                a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
                a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor=blend==2 ? .one:.oneMinusSourceAlpha
                a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor=blend==2 ? .one:.oneMinusSourceAlpha
            }
            return try d.makeRenderPipelineState(descriptor:p)
        }
        environment=try pipeline("originalShowroomEnvironmentV","originalShowroomEnvironmentF")
        road=try pipeline("originalShowroomRoadV","originalShowroomRoadF")
        props=try pipeline("originalShowroomPropV","originalShowroomPropF")
        motes=try pipeline("originalShowroomMoteV","originalShowroomMoteF",2)
        quad=try pipeline("originalShowroomQuadV","originalShowroomQuadF",1)
        func depth(_ write:Bool)throws->MTLDepthStencilState {
            let desc=MTLDepthStencilDescriptor();desc.depthCompareFunction = .lessEqual;desc.isDepthWriteEnabled=write
            guard let result=d.makeDepthStencilState(descriptor:desc)else{throw Failure.resource};return result
        }
        depthWrite=try depth(true);depthRead=try depth(false)
        super.init()
        let l=surface.metal;l.device=d;l.pixelFormat = .bgra8Unorm_srgb;l.framebufferOnly=true;l.maximumDrawableCount=2;l.allowsNextDrawableTimeout=true
        l.colorspace=CGColorSpace(name:CGColorSpace.sRGB)
    }
    var hasResources:Bool {life.state != .retired}
    func setAnimating(_ active:Bool){
        guard !fault,life.state != .retired,life.state != .retiring else{return}
        life.setRunning(active)
        if active {
            guard link==nil else{return}
            lastTime=nil
            let l=CADisplayLink(target:self,selector:#selector(tick(_:)));l.preferredFramesPerSecond=24;l.add(to:.main,forMode:.common);link=l
        }else{link?.invalidate();link=nil;lastTime=nil}
    }
    /// Stop new frames now; pending actual command settles before callback.
    /// No main-thread wait, elapsed timeout or forged draw receipt.
    func retire(_ done:@escaping @MainActor ()->Void) {
        setAnimating(false)
        if life.retire(){done()}else{drain.append(done)}
    }
    @objc private func tick(_ display:CADisplayLink) {
        guard life.state == .running,life.pending==nil,!fault,surface.window != nil else{return}
        let stamp=display.timestamp
        if let old=lastTime,stamp-old < 1/24-0.001{return}
        let l=surface.metal,w=Int(l.drawableSize.width),h=Int(l.drawableSize.height)
        guard w>h,h>0,w<=8192,h<=8192 else{return}
        guard let drawable=l.nextDrawable(),drawable.texture.device === device,
              drawable.texture.pixelFormat == .bgra8Unorm_srgb,drawable.texture.width==w,drawable.texture.height==h else{return}
        guard let ticket=life.begin()else{return}
        var committed=false
        defer{if !committed{_ = life.terminal(ticket);finishDrainIfRetired()}}
        do{
            if depth?.width != w || depth?.height != h || depth==nil {
                let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:w,height:h,mipmapped:false);td.storageMode = .private;td.usage = [.renderTarget]
                depth=device.makeTexture(descriptor:td)
            }
            guard let z=depth,let command=queue.makeCommandBuffer()else{throw Failure.command}
            let delta=lastTime.map{min(0.085,max(0,stamp-$0))} ?? 0
            let pose=try OriginalShowroomPose.make(width:w,height:h,clock:clockValue+delta,reduced:UIAccessibility.isReduceMotionEnabled)
            let m=pose.viewProjection
            let clip=simd_float4x4(columns:(SIMD4(m[0],m[1],m[2],m[3]),SIMD4(m[4],m[5],m[6],m[7]),SIMD4(m[8],m[9],m[10],m[11]),SIMD4(m[12],m[13],m[14],m[15])))
            func vector(_ p:SIMD3<Double>,_ a:Double=0)->SIMD4<Float>{SIMD4(Float(p.x),Float(p.y),Float(p.z),Float(a))}
            var u=U(clip:clip,eye:vector(pose.eye),screen:SIMD4(Float(w),Float(h),Float(pose.horizon),0.575),
                    look:SIMD4(Float(pose.aspect),Float(pose.scale),Float(pose.clock),Float(OriginalShowroomPose.roadRange)),
                    sun:vector(pose.sun,pose.sunRadius),ridges:SIMD4(Float(pose.ridgeX[0]),Float(pose.ridgeX[1]),0,0),
                    car:vector(OriginalShowroomPose.car),driver:vector(OriginalShowroomPose.driver),right:vector(pose.right))
            if !mips{
                guard let blit=command.makeBlitCommandEncoder()else{throw Failure.command};blit.generateMipmaps(for:resources.noise);blit.endEncoding()
            }
            let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=drawable.texture;pass.colorAttachments[0].loadAction = .clear
            pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,1)
            pass.depthAttachment.texture=z;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
            guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.command}
            func common(){
                e.setCullMode(.none);e.setFrontFacing(.counterClockwise)
                e.setViewport(MTLViewport(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
                e.setScissorRect(MTLScissorRect(x:0,y:0,width:w,height:h))
                e.setVertexBytes(&u,length:MemoryLayout<U>.stride,index:1);e.setFragmentBytes(&u,length:MemoryLayout<U>.stride,index:1);e.setFragmentTexture(resources.noise,index:0)
            }
            common();e.setRenderPipelineState(environment);e.setDepthStencilState(depthWrite)
            // Source far-depth ordering: sky behind sun, ridge silhouettes
            // ahead of sun; sea with actual normal clip and depth.
            for index in [2,3,0,1,4] {
                let item=resources.environment[index];var kind=item.kind
                e.setVertexBuffer(item.vertices,offset:0,index:0);e.setVertexBytes(&kind,length:4,index:2);e.setFragmentBytes(&kind,length:4,index:2)
                if item.kind==4{
                    guard pose.seaStart>=0,pose.seaCount>=0,pose.seaStart+pose.seaCount<=item.indexCount else{e.endEncoding();throw Failure.resource}
                    if pose.seaCount>0{e.drawIndexedPrimitives(type:.triangle,indexCount:pose.seaCount,indexType:.uint16,indexBuffer:item.indices,indexBufferOffset:pose.seaStart*2)}
                }else{e.drawIndexedPrimitives(type:.triangle,indexCount:item.indexCount,indexType:.uint16,indexBuffer:item.indices,indexBufferOffset:0)}
            }
            e.setRenderPipelineState(road);e.setVertexBuffer(resources.road,offset:0,index:0)
            e.drawIndexedPrimitives(type:.triangle,indexCount:resources.roadCount,indexType:.uint16,indexBuffer:resources.roadIndices,indexBufferOffset:0)
            e.setRenderPipelineState(props)
            for item in resources.props where item.kind != 4 {
                guard let indices=item.indices,let instances=item.instances else{e.endEncoding();throw Failure.resource}
                var kind=item.kind;e.setVertexBuffer(item.vertices,offset:0,index:0);e.setVertexBuffer(instances,offset:0,index:2)
                e.setVertexBytes(&kind,length:4,index:3);e.setFragmentBytes(&kind,length:4,index:3)
                e.drawIndexedPrimitives(type:.triangle,indexCount:item.indexCount,indexType:.uint32,indexBuffer:indices,indexBufferOffset:0,instanceCount:item.instanceCount)
            }
            var model=matrix_identity_float4x4;model.columns.3=vector(OriginalShowroomPose.car,1)
            let frame=ZxcMaterialFrame(viewProjection:clip,model:model,eye:SIMD3(Float(pose.eye.x),Float(pose.eye.y),Float(pose.eye.z)),braking:0)
            guard car.encodeOpaque(e,frame:frame)else{e.endEncoding();throw Failure.resource}
            common();e.setDepthStencilState(depthRead);e.setRenderPipelineState(quad);e.setFragmentTexture(driver,index:1)
            for k:UInt32 in [0,1]{var kind=k;e.setVertexBytes(&kind,length:4,index:2);e.setFragmentBytes(&kind,length:4,index:2);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:6)}
            e.setRenderPipelineState(motes)
            guard let points=resources.props.first(where:{$0.kind==4})else{e.endEncoding();throw Failure.resource}
            e.setVertexBuffer(points.vertices,offset:0,index:0);e.drawPrimitives(type:.point,vertexStart:0,vertexCount:points.vertexCount)
            guard car.encodeOptical(e,frame:frame)else{e.endEncoding();throw Failure.resource}
            common();e.setDepthStencilState(depthRead);e.setRenderPipelineState(quad);e.setFragmentTexture(driver,index:1)
            var k:UInt32=2;e.setVertexBytes(&k,length:4,index:2);e.setFragmentBytes(&k,length:4,index:2);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:6)
            e.endEncoding()
            #if !(targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS)
            drawable.addPresentedHandler{[weak self] shown in
                let t=shown.presentedTime
                Task{@MainActor in guard let self,t>0,ticket.serial>self.lastPresentedSerial else{return};self.lastPresentedSerial=ticket.serial;self.actualPresented+=1}
            }
            #endif
            // Simulator private outer witness has no physical presentedTime
            // API. Keep the actual current acquired drawable, actual present
            // command and its genuine GPU completion/drain; no synthetic
            // physical counter, no fallback renderer or timer.
            command.addCompletedHandler{[self] result in
                let good=result.status == .completed
                Task{@MainActor in self.finished(ticket,good:good)}
            }
            command.present(drawable);command.commit()
            committed=true;mips=true;lastTime=stamp;clockValue=pose.clock;submitted+=1
        }catch{
            fault=true;link?.invalidate();link=nil;onFault?()
            // Refuse subsequent work. An uncommitted ticket is discarded by
            // defer; no GPU or displayed-frame event is asserted.
        }
    }
    private func finished(_ ticket:OriginalShowroomLifetime.Ticket,good:Bool){
        guard life.terminal(ticket)else{return}
        if good{completed+=1}else{fault=true;link?.invalidate();link=nil;onFault?()}
        finishDrainIfRetired()
    }
    private func finishDrainIfRetired(){
        if life.state == .retired{let done=drain;drain.removeAll();for f in done{f()}}
    }
}
#endif
