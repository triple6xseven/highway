import Foundation
import Metal

/// Test-only actual Apple compute path. No application, typed runtime
/// uniform, scene encoder, display loop or release build imported here.
@main enum AppleWetProbeChecks {
    static func main()throws{
        let a=CommandLine.arguments
        guard a.count==5 else{throw WetProbeFailure.layout}
        let proof=try WetProbeReference.load(probeURL:URL(fileURLWithPath:a[1]),proofURL:URL(fileURLWithPath:a[2]),roughURL:URL(fileURLWithPath:a[3]))
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else{throw WetProbeFailure.gpu}
        let lib=try device.makeLibrary(URL:URL(fileURLWithPath:a[4]))
        guard let function=lib.makeFunction(name:"cityX38WetTerrainProbe") else{throw WetProbeFailure.gpu}
        let pipeline=try device.makeComputePipelineState(function:function)
        let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:512,height:512,mipmapped:false)
        d.storageMode=device.hasUnifiedMemory ? .shared:.managed
        d.usage = .shaderRead
        guard let texture=device.makeTexture(descriptor:d),MemoryLayout<SIMD4<Float>>.stride==16 else{throw WetProbeFailure.gpu}
        proof.rough.withUnsafeBytes{ptr in texture.replace(region:MTLRegionMake2D(0,0,512,512),mipmapLevel:0,withBytes:ptr.baseAddress!,bytesPerRow:2048)}
        var results=[[[Float]]]()
        // Keep each independently allocated constant packet < 64KiB. No
        // live ring, frame stall, renderer texture duplication or FPS claim.
        for start in stride(from:0,to:proof.probes.count,by:128){
            let rows=Array(proof.probes[start..<min(start+128,proof.probes.count)])
            let world=rows.map(\.position),uniforms=rows.flatMap(\.uniform)
            guard uniforms.count==16*rows.count,
                  let wb=world.withUnsafeBytes({device.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}),
                  let ub=uniforms.withUnsafeBytes({device.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}),
                  let rb=device.makeBuffer(length:rows.count*48,options:.storageModeShared),
                  let command=queue.makeCommandBuffer(),let compute=command.makeComputeCommandEncoder() else{throw WetProbeFailure.gpu}
            compute.setComputePipelineState(pipeline);compute.setBuffer(wb,offset:0,index:0);compute.setBuffer(rb,offset:0,index:1);compute.setBuffer(ub,offset:0,index:2)
            var count=UInt32(rows.count);compute.setBytes(&count,length:4,index:3);compute.setTexture(texture,index:0)
            compute.dispatchThreads(MTLSize(width:rows.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(rows.count,pipeline.threadExecutionWidth),height:1,depth:1))
            compute.endEncoding();command.commit();command.waitUntilCompleted()
            guard command.status == .completed else{throw WetProbeFailure.gpu}
            let values=rb.contents().bindMemory(to:SIMD4<Float>.self,capacity:3*rows.count)
            for i in rows.indices{results.append((0..<3).map{j->[Float] in let v=values[3*i+j];return [v.x,v.y,v.z,v.w]})}
        }
        let s=try proof.check(results)
        print("X38_APPLE_COMPUTE device=\(device.name) points=\(results.count) originalActive=\(s.originalActive) sampleMax=\(s.sampleMax) arithmeticMax=\(s.arithmeticMax)")
        // Same texture/sampler inputs but bounded precision rather than
        // Mesa bit identity. GPU draw/pixel/derivative gate still separate.
    }
}
