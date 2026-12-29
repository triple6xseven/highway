import Foundation
import CoreGraphics
import Metal

struct BrowserFixture:Decodable {
    struct Mark:Decodable {let l:VinylLayer,pts:[[Int]]}
    struct Probe:Decodable {let p,q:[Float],inked:Float,uv,base:[Float]}
    let samples:[Mark],probes:[Probe]
}
@main struct AppleVinylChecks {
    @MainActor static func main()throws {
        let fixture=try JSONDecoder().decode(BrowserFixture.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var count=0,maxDelta=0
        for record in fixture.samples {
            let rgba=try NativeVinylAtlas.pixels([record.l])
            for point in record.pts {
                let i=(point[1]*512+point[0])*4
                for c in 0..<4 {
                    let delta=abs(Int(rgba[i+c])-point[2+c])
                    guard delta<=1 else{fatalError("Original interior pixel mismatch motif \(record.l.motif) face \(record.l.face) at \(point), RGBA \(rgba[i..<(i+4)].map { $0 })")}
                    maxDelta=max(maxDelta,delta)
                }
                count+=1
            }
        }
        let text=try VinylLayer(16,3,500,500,32,90,0xffffff,"AFTERGLOW")
        let letters=try NativeVinylAtlas.pixels([text]);let coverage=stride(from:3,to:letters.count,by:4).filter{letters[$0]>63}.count
        guard coverage>100 else{fatalError("Missing type")}
        print("VINYL_COREGRAPHICS_SOURCE_PASS canvases=\(fixture.samples.count) flatInteriorSamples=\(count) maxByteError=\(maxDelta) typeCoverage=\(coverage) fullFontPixelParity=false")
        guard let gpu=MTLCreateSystemDefaultDevice(),let queue=gpu.makeCommandQueue() else{throw VinylFault.io}
        let lib=try gpu.makeLibrary(URL:URL(fileURLWithPath:CommandLine.arguments[2]))
        let pipeline=try gpu.makeComputePipelineState(function:lib.makeFunction(name:"verifyVinylProjection")!)
        let values=fixture.probes.flatMap{$0.p + $0.q + [$0.inked]}
        let source=values.withUnsafeBytes {gpu.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}!
        let output=gpu.makeBuffer(length:fixture.probes.count*32,options:.storageModeShared)!
        let command=queue.makeCommandBuffer()!,compute=command.makeComputeCommandEncoder()!
        compute.setComputePipelineState(pipeline);compute.setBuffer(source,offset:0,index:0);compute.setBuffer(output,offset:0,index:1)
        compute.dispatchThreads(MTLSize(width:fixture.probes.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:1,height:1,depth:1))
        compute.endEncoding();command.commit();command.waitUntilCompleted()
        guard command.status == .completed else{throw VinylFault.io}
        let actual=output.contents().bindMemory(to:Float.self,capacity:fixture.probes.count*8)
        var err:Float=0
        for(i,r) in fixture.probes.enumerated() {
            for(j,v) in (r.uv+r.base).enumerated(){
                let delta=abs(actual[8*i+j]-v);guard delta<0.000002 else{fatalError("GLSL/Metal \(i)/\(j): \(actual[i*8+j]) != \(v)")}
                err=max(err,delta)
            }
        }
        let bind=try VinylMetalBinding(vehicleID:31,device:gpu),id=UUID()
        let p=VinylPreview(session:id,vehicleID:31,serial:0,layers:[text])
        try bind.begin(p)
        let old=queue.makeCommandBuffer()!,t0=try bind.encodeSelected(into:old)!
        let changed=VinylPreview(session:id,vehicleID:31,serial:1,layers:[try VinylLayer(13,1,500,500,20,0,0xfa7c35)])
        try bind.select(changed)
        // Simulate encoder lag without busy-waiting: one in flight, newer selection remembered.
        do{_=try bind.encodeSelected(into:queue.makeCommandBuffer()!);fatalError("Unbounded staged upload")}catch VinylFault.scope{}
        old.commit();old.waitUntilCompleted()
        guard try !bind.complete(t0),bind.currentTexture==nil else{fatalError("Stale texture published")}
        let b=queue.makeCommandBuffer()!,ticket=try bind.encodeSelected(into:b)!
        b.commit();b.waitUntilCompleted()
        guard try bind.complete(ticket),let texture=bind.currentTexture,texture.mipmapLevelCount==10,
              texture.pixelFormat == .rgba8Unorm_srgb,texture.storageMode == .private else{throw VinylFault.io}
        for _ in 0..<60{guard try bind.encodeSelected(into:queue.makeCommandBuffer()!)==nil else{throw VinylFault.io}}
        let copy=gpu.makeBuffer(length:512*512*4,options:.storageModeShared)!
        let verify=queue.makeCommandBuffer()!,blit=verify.makeBlitCommandEncoder()!
        blit.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:512,height:512,depth:1),
                  to:copy,destinationOffset:0,destinationBytesPerRow:2048,destinationBytesPerImage:512*512*4)
        blit.endEncoding();verify.commit();verify.waitUntilCompleted()
        guard verify.status == .completed,try Data(bytes:copy.contents(),count:copy.length)==NativeVinylAtlas.pixels(changed.layers) else{throw VinylFault.io}
        let samplePipe=try gpu.makeComputePipelineState(function:lib.makeFunction(name:"verifyVinylAtlas")!)
        let sampleOut=gpu.makeBuffer(length:32,options:.storageModeShared)!,sm=queue.makeCommandBuffer()!,se=sm.makeComputeCommandEncoder()!
        se.setComputePipelineState(samplePipe);se.setTexture(texture,index:0);se.setBuffer(sampleOut,offset:0,index:0)
        se.dispatchThreads(MTLSize(width:1,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:1,height:1,depth:1))
        se.endEncoding();sm.commit();sm.waitUntilCompleted()
        guard sm.status == .completed else{throw VinylFault.io}
        let sampleValues=sampleOut.contents().bindMemory(to:Float.self,capacity:8)
        func decodeSRGB(_ byte:Int)->Float{
            let d=Float(byte)/255;return (d<=0.04045 ? d/12.92 : pow((d+0.055)/1.055,2.4))*0.98
        }
        let target:[Float]=[decodeSRGB(250),decodeSRGB(124),decodeSRGB(53),0,0.1,0.2,0.3,1]
        for j in 0..<8{guard abs(sampleValues[j]-target[j])<(j<3 ? 0.003:0.000002) else{fatalError("sRGB bound projection failed \(j): \(sampleValues[j]) vs \(target[j])")}}
        bind.end()
        guard bind.currentTexture==nil else{throw VinylFault.io}
        print("VINYL_ACTUAL_METAL_PASS device=\(gpu.name) originalWebGL2=\(fixture.probes.count) maxError=\(err) staleUploadsPublished=0 changedUploads=\(bind.uploadCount) repeatedSelectionUploads=0 identicalReadbackBytes=\(copy.length) boundPrintSample=true instancedWheelsExcluded=true liveCity=false physicalPhone=false")
    }
}
