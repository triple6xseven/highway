import Foundation
import Metal

@main @MainActor enum WideLensGPUChecks {
    struct Fault:Error {let message:String}
    struct Fixture:Decodable {
        struct Image:Decodable {let fov,capture,k:Double;let strength,w,h:Int;let source,expected:Data}
        let images:[Image]
    }
    static func main()throws {
        let args=CommandLine.arguments
        let fixture=try JSONDecoder().decode(Fixture.self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
        guard fixture.images.count==6,let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Fault(message:"real Metal device/queue unavailable")}
        let library=try device.makeLibrary(URL:URL(fileURLWithPath:args[2]))
        var pixels=0,changed=0,worst=0,refusals=0,reused=0
        for image in fixture.images {
            var settings=NativeSoloSettings();settings.wideStrength=image.strength
            let plan=try NativeWideLensPlan.make(settings:settings,width:image.w,height:image.h,baseFOV:image.fov)!
            guard abs(plan.captureFOV-image.capture)<2e-12,abs(plan.coefficient-image.k)<2e-12 else{throw Fault(message:"plan mismatch")}
            let lens=try NativeWideLensMetal(plan:plan,device:device,library:library)
            let row=image.w*4,stride=(row+255)/256*256,length=stride*image.h
            guard image.source.count==row*image.h,image.expected.count==row*image.h,
                  let upload=device.makeBuffer(length:length,options:.storageModeShared),
                  let readback=device.makeBuffer(length:length,options:.storageModeShared)else{throw Fault(message:"buffers")}
            image.source.withUnsafeBytes { source in
                for y in 0..<image.h {memcpy(upload.contents().advanced(by:y*stride),source.baseAddress!.advanced(by:y*row),row)}
            }
            let descriptor=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:image.w,height:image.h,mipmapped:false)
            descriptor.storageMode = .private;descriptor.usage=[.renderTarget]
            guard let output=device.makeTexture(descriptor:descriptor)else{throw Fault(message:"output")}
            var captureID:ObjectIdentifier?
            // Actual command encoder, actual source texture reuse, native sRGB
            // sampling and complete readback. No synthetic GPU receipt.
            for iteration in 0..<2 {
                guard let cmd=queue.makeCommandBuffer()else{throw Fault(message:"command")}
                try lens.encode(command:cmd,target:output) { capture in
                    let id=ObjectIdentifier(capture)
                    if let prior=captureID {guard prior==id else{throw Fault(message:"capture texture replaced")};reused+=1}
                    captureID=id
                    guard capture.width==image.w,capture.height==image.h,lens.allocationBytes==image.w*image.h*4,
                          let blit=cmd.makeBlitCommandEncoder()else{throw Fault(message:"capture")}
                    blit.copy(from:upload,sourceOffset:0,sourceBytesPerRow:stride,sourceBytesPerImage:length,
                              sourceSize:.init(width:image.w,height:image.h,depth:1),to:capture,destinationSlice:0,destinationLevel:0,destinationOrigin:.init(x:0,y:0,z:0));blit.endEncoding()
                }
                guard lens.busy,let second=queue.makeCommandBuffer()else{throw Fault(message:"flight")}
                do {
                    try lens.encode(command:second,target:output){_ in throw Fault(message:"overlap closure called")}
                    throw Fault(message:"concurrent capture admitted")
                } catch NativeWideLensMetal.Failure.busy {refusals+=1}
                guard let blit=cmd.makeBlitCommandEncoder()else{throw Fault(message:"readback")}
                blit.copy(from:output,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),
                          sourceSize:.init(width:image.w,height:image.h,depth:1),to:readback,destinationOffset:0,destinationBytesPerRow:stride,destinationBytesPerImage:length);blit.endEncoding()
                // Explicit synchronous waiting belongs to this offscreen
                // qualification harness only, never the runtime resolver.
                let terminal=DispatchSemaphore(value:0);cmd.addCompletedHandler{_ in terminal.signal()}
                cmd.commit();cmd.waitUntilCompleted()
                guard terminal.wait(timeout:.now()+5) == .success,cmd.status == .completed,!lens.busy else{throw Fault(message:"terminal GPU failure: \(String(describing:cmd.error))")}
                let ptr=readback.contents().assumingMemoryBound(to:UInt8.self)
                var localChanged=0,localWorst=0
                for y in 0..<image.h {for x in 0..<image.w {
                    let i=y*row+x*4,j=y*stride+x*4
                    guard ptr[j+3]==255 else{throw Fault(message:"alpha lost")}
                    var different=false
                    for c in 0..<3 {
                        let error=abs(Int(ptr[j+c])-Int(image.expected[i+c]))
                        localWorst=max(localWorst,error)
                        if error>2{throw Fault(message:"pixel \(x),\(y) channel \(c) actual \(ptr[j+c]) expected \(image.expected[i+c]), fov \(image.fov) strength \(image.strength)")}
                        different = different || ptr[j+c] != image.source[i+c]
                    }
                    if different{localChanged+=1}
                    pixels+=1
                }}
                guard localChanged>0 else{throw Fault(message:"identity-only resolve")}
                changed+=localChanged;worst=max(worst,localWorst)
                print("ASHLEY_WIDE_METAL_FRAME fov=\(image.fov) strength=\(image.strength) frame=\(iteration) changed=\(localChanged) maxLSB=\(localWorst)")
            }
        }
        guard reused==6,refusals==12,changed>0 else{throw Fault(message:"reuse or overlap scope")}
        try WideLensGeometryChecks.run(device:device,queue:queue,library:library)
        print("ASHLEY_WIDE_METAL_PASS device=\(device.name) pixels=\(pixels) changed=\(changed) maxLSB=\(worst) reuses=\(reused) overlapRefusals=\(refusals) actualDisplay=false gameplay=false")
    }
}
