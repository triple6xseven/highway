import Foundation
import Metal

/// Actual buffers, shader and Apple GPU readbacks. No CPU renderer used to
/// claim pixels or readback. The standalone fixed orthographic witness is
/// intentionally not an interactive City camera or device FPS measurement.
@main enum VehicleDrawMetalChecks {
    struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    static let size=512
    static func require(_ yes:Bool,_ why:String)throws {if !yes{throw Fail(why)}}
    struct Target {
        let color,depth:MTLTexture
        let descriptor:MTLRenderPassDescriptor
        init(device:MTLDevice,colorFormat:MTLPixelFormat = .bgra8Unorm_srgb)throws {
            func texture(_ format:MTLPixelFormat)throws->MTLTexture {
                let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:size,height:size,mipmapped:false)
                d.storageMode = .private;d.usage = .renderTarget
                guard let t=device.makeTexture(descriptor:d)else{throw Fail("actual target allocation")};return t
            }
            color=try texture(colorFormat);depth=try texture(.depth32Float);descriptor=MTLRenderPassDescriptor()
            descriptor.colorAttachments[0].texture=color;descriptor.colorAttachments[0].loadAction = .clear;descriptor.colorAttachments[0].storeAction = .store
            descriptor.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
            descriptor.depthAttachment.texture=depth;descriptor.depthAttachment.loadAction = .clear;descriptor.depthAttachment.storeAction = .store;descriptor.depthAttachment.clearDepth=1
        }
    }
    struct Image {let color,depth:Data;let receipt:NativeCityVehicleDraw.Receipt?}
    @MainActor static func render(_ owner:NativeCityVehicleDraw,_ frame:CityVehiclePoseFrame,device:MTLDevice,queue:MTLCommandQueue,
                                  opaqueOnly:Bool=false,expectAccepted:Bool=true,withScene:Bool=false)throws->Image {
        let target=try Target(device:device),row=size*4,count=row*size
        guard let color=device.makeBuffer(length:count,options:.storageModeShared),let depth=device.makeBuffer(length:count,options:.storageModeShared),
              let command=queue.makeCommandBuffer()else{throw Fail("actual readback buffer")}
        var callbackCount=0
        // Initialize the denied destination before calling the gate. If a
        // stale frame were incorrectly submitted it would alter this clear.
        if !expectAccepted {
            guard let clear=command.makeRenderCommandEncoder(descriptor:target.descriptor)else{throw Fail("actual clear encoder")};clear.endEncoding()
        }
        let receipt:NativeCityVehicleDraw.Receipt?
        if opaqueOnly {receipt=try owner.opaqueControl(command:command,descriptor:target.descriptor,frame:frame,reference:.detailWitness,width:size,height:size)}
        else {
            receipt=try owner.encode(command:command,descriptor:target.descriptor,frame:frame,reference:.detailWitness,width:size,height:size){encoder,view in
                callbackCount+=1;try require(view.reference == .detailWitness&&view.width==size&&view.height==size,"same actual pass view")
                // No substitute geometry. A caller's actual encoder state
                // survives into this pass; the vehicle resets its own scissor.
                if withScene{encoder.setScissorRect(MTLScissorRect(x:0,y:0,width:1,height:1))}
            }
        }
        try require((receipt != nil)==expectAccepted,"actual GPU receipt accepted/stale")
        try require(callbackCount==(expectAccepted && !opaqueOnly ? 1:0),"actual shared-pass closure runs only for admitted frame")
        if let receipt {
            try require(receipt.resource == .stock&&receipt.actualBufferBytes==1_415_328&&receipt.opaqueRanges==[0..<45948,45948..<48660,48660..<51372,51372..<54084,54084..<56796],"actual authenticated four buffers and indexed source range submissions")
            try require(receipt.opaqueDraws==5&&receipt.opticalDraws==(opaqueOnly ? 0:1)&&receipt.uniformBytes==(opaqueOnly ? 880:1056),"actual draw/uniform receipts")
            try require(receipt.opticalRange==(opaqueOnly ? nil:0..<4392),"original contiguous optical group order")
        }
        guard let blit=command.makeBlitCommandEncoder()else{throw Fail("actual blit")}
        for (src,dst) in [(target.color,color),(target.depth,depth)]{
            blit.copy(from:src,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:size,height:size,depth:1),
                      to:dst,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:count)
        }
        blit.endEncoding();command.commit();command.waitUntilCompleted()
        try require(command.status == .completed,"actual Apple GPU submission/readback: \(String(describing:command.error))")
        return .init(color:Data(bytes:color.contents(),count:count),depth:Data(bytes:depth.contents(),count:count),receipt:receipt)
    }
    static func changed(_ a:Data,_ b:Data,threshold:Int=1)->Int {
        precondition(a.count==b.count);var n=0
        for i in stride(from:0,to:a.count,by:4){if (0..<4).contains(where:{abs(Int(a[i+$0])-Int(b[i+$0]))>=threshold}){n+=1}};return n
    }
    static func coverage(_ a:Data)->Int {stride(from:3,to:a.count,by:4).reduce(0){$0+(a[$1]>0 ? 1:0)}}
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        try require(a.count==5,"world archive / authenticated original ZXC pair / actual metallib")
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1]))),base=URL(fileURLWithPath:a[2]),side=URL(fileURLWithPath:a[3])
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Fail("actual Metal device not available")}
        let library=try device.makeLibrary(URL:URL(fileURLWithPath:a[4])),owner=try CityVehicleSession(archive:archive),lease=owner.lease,binding=try CityVehiclePoseBinding(session:owner,lease:lease)
        let frame=try binding.sample(owner.snapshot,lease:lease,displaySeconds:0)
        guard let draw=try NativeCityVehicleDraw(device:device,library:library,baseURL:base,sidecarURL:side,binding:binding,frame:frame)else{throw Fail("actual resource owner")}
        let full=try render(draw,frame,device:device,queue:queue),again=try render(draw,frame,device:device,queue:queue,withScene:true),opaque=try render(draw,frame,device:device,queue:queue,opaqueOnly:true)
        let pixels=coverage(full.color),visibleOptics=changed(full.color,opaque.color,threshold:2)
        try require(pixels>2000&&pixels<size*size/2&&coverage(opaque.color)>2000,"actual nonblank bounded native source car")
        let colors=Set(stride(from:0,to:full.color.count,by:4).filter{full.color[$0+3]>0}.map{UInt32(full.color[$0]) | UInt32(full.color[$0+1])<<8 | UInt32(full.color[$0+2])<<16})
        try require(colors.count>100,"actual authored raw finish/optical material colors, not flat proxy")
        try require(full.color==again.color&&full.depth==again.depth&&full.receipt?.ownerID==again.receipt?.ownerID,"same actual encoder contract, stable buffer owner and deterministic repeated draw")
        try require(visibleOptics>10&&full.depth==opaque.depth,"real windows/covers visibly blend after opaque without depth-writing")
        // Drive actual committed stock City ticks. Then reset only the
        // source view at the SAME physical snapshot: only axle phases change;
        // the fixed witness view, body pose, brake, rack and physics do not.
        var moving=frame
        for i in 0..<90 {
            _=try owner.step(.init(steer:i>=35&&i<80 ? 0.1:0,throttle:0.65,brake:0,handbrake:0,nitro:false),lease:lease)
            moving=try binding.sample(owner.snapshot,lease:lease,displaySeconds:1/120)
        }
        let rolling=try render(draw,moving,device:device,queue:queue),frozen=owner.snapshot,history=try owner.wheelHistory(lease:lease)
        let reset=try binding.sample(frozen,lease:lease,displaySeconds:0,resetView:true)
        try require(moving.sprung==reset.sprung&&moving.chassis==reset.chassis&&moving.rack==reset.rack&&moving.braking==reset.braking &&
                    (abs(moving.frontSpin-reset.frontSpin)>0.01 || abs(moving.rearSpin-reset.rearSpin)>0.01),"source same-tick different real rolling phases")
        let phaseReset=try render(draw,reset,device:device,queue:queue),wheelPixels=changed(rolling.color,phaseReset.color,threshold:2)
        try require(wheelPixels>10&&rolling.receipt?.ownerID==full.receipt?.ownerID&&phaseReset.receipt?.ownerID==full.receipt?.ownerID,"actual four animated source wheel matrices, same immutable GPU resources")
        try require(owner.snapshot==frozen&&history==(try owner.wheelHistory(lease:lease)),"actual readback never feeds physics")
        let stale=try render(draw,moving,device:device,queue:queue,expectAccepted:false)
        try require(stale.color.allSatisfy{$0==0}&&stale.receipt==nil,"stale frame issues no car/scene draw")
        let other=try CityVehicleSession(archive:archive),otherBinding=try CityVehiclePoseBinding(session:other,lease:other.lease),foreign=try otherBinding.sample(other.snapshot,lease:other.lease,displaySeconds:0)
        let rejected=try render(draw,foreign,device:device,queue:queue,expectAccepted:false)
        try require(rejected.color.allSatisfy{$0==0},"foreign pose issues no GPU commands")
        // Actual attachment and resource negative controls. Failure must
        // occur before any scene callback or vehicle allocation on stale.
        let wrong=try Target(device:device,colorFormat:.bgra8Unorm)
        guard let wrongCommand=queue.makeCommandBuffer()else{throw Fail("command")}
        do{_=try draw.encode(command:wrongCommand,descriptor:wrong.descriptor,frame:reset,reference:.detailWitness,width:size,height:size){_,_ in throw Fail("wrong attachment callback invoked")};throw Fail("wrong format admitted")}
        catch CityVehicleDrawError.invalidPass{}
        let dir=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString);try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:false);defer{try? FileManager.default.removeItem(at:dir)}
        let bad=dir.appendingPathComponent("bad.json"),baseData=try Data(contentsOf:base);var altered=baseData;altered[24]^=1;try altered.write(to:bad)
        func rejectedResource(_ reason:String)throws {
            do{_=try NativeCityVehicleDraw(device:device,library:library,baseURL:bad,sidecarURL:side,binding:binding,frame:reset);throw Fail("invalid source resource accepted")}
            catch ZxcMaterialError.incompatible(let r){try require(r==reason,"actual sealed material loader refusal \(r)")}
        }
        try rejectedResource("pinned resource digest");try Data(baseData.dropLast()).write(to:bad);try rejectedResource("resource size")
        try require(try NativeCityVehicleDraw(device:device,library:library,baseURL:bad,sidecarURL:bad,binding:binding,frame:moving)==nil,"stale initialization refused before invalid resource read")
        let target=try Target(device:device);guard let command=queue.makeCommandBuffer()else{throw Fail("command")}
        do{_=try draw.encode(command:command,descriptor:target.descriptor,frame:reset,reference:.detailWitness,width:size,height:size){_,_ in try binding.invalidateFrame()};throw Fail("stale after scene callback admitted")}
        catch CityVehicleDrawError.staleAfterScene{try require(command.status == .notEnqueued,"discarded stale partial scene command is never committed by vehicle owner")}
        let live=try binding.sample(owner.snapshot,lease:lease,displaySeconds:0);_=try owner.retire(lease:lease)
        let retired=try render(draw,live,device:device,queue:queue,expectAccepted:false)
        try require(retired.color.allSatisfy{$0==0},"retired actual physics cannot issue draw")
        print("CITY_VEHICLE_ACTUAL_METAL_PASS opaque=5 optics=1 geometryBytes=1415328 uniforms=1056 covered=\(pixels) materialColors=\(colors.count) actualOpticalChangedPixels=\(visibleOptics) equalOpticalDepth=true actualWheelPhaseChangedPixels=\(wheelPixels) stale=clear; fixed reference dry source ZXC, no City Chase or iPhone FPS claim")
    }
}
