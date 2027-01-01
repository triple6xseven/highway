#if canImport(Metal)
import Foundation
import Metal
@main struct AppleContactProbe {
    struct Failure:Error {let message:String}
    typealias V = SIMD3<Float>
    static func main()throws {
        let a=CommandLine.arguments
        guard a.count==2,let gpu=MTLCreateSystemDefaultDevice(),let q=gpu.makeCommandQueue() else{throw Failure(message:"Mac Metal device required")}
        let lib=try gpu.makeLibrary(URL:URL(fileURLWithPath:a[1]))
        guard let fn=lib.makeFunction(name:"contactProbe") else {throw Failure(message:"kernel missing")}
        let pipeline=try gpu.makeComputePipelineState(function:fn)
        func make(_ a:Double,_ h:Double,_ y:Double,_ gx:Double,_ gz:Double,_ terrain:Bool)->CityGroundContact.Uniform {
            CityGroundContact.make(x:120,z:-240,altitude:y+h,azimuth:a,floor:y,gx:gx,gz:gz,isTerrain:terrain)
        }
        let cases=[make(0,0,0,0,0,true),make(.pi/2,0,14,0.3,0.12,true),make(-.pi/4,0.42,4,-0.6,0.8,true),make(0,0,6,0,0,false)]
        var samples=0,local=0;var maxError:Float=0
        for var c in cases {
            var points=[SIMD4<Float>]()
            for x in -18...18 {for z in -18...18{for error:Float in [0,-0.2,0.2,0.8] {
                let dx=Float(x)*0.20,dz=Float(z)*0.20,y=c.origin.z+c.basis.z*dx+c.basis.w*dz
                points.append(.init(120+dx,y+error,-240+dz,0))
            }}}
            guard let source=points.withUnsafeBufferPointer({b in gpu.makeBuffer(bytes:b.baseAddress!,length:b.count*16,options:.storageModeShared)}),
                let dest=gpu.makeBuffer(length:4*points.count,options:.storageModeShared),
                let command=q.makeCommandBuffer(),let e=command.makeComputeCommandEncoder() else{throw Failure(message:"allocation")}
            e.setComputePipelineState(pipeline);e.setBytes(&c,length:32,index:0)
            e.setBuffer(source,offset:0,index:1);e.setBuffer(dest,offset:0,index:2)
            e.dispatchThreads(MTLSize(width:points.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(32,pipeline.maxTotalThreadsPerThreadgroup),height:1,depth:1))
            e.endEncoding();command.commit();command.waitUntilCompleted()
            guard command.status == .completed else{throw Failure(message:"GPU command")}
            let read=dest.contents().bindMemory(to:Float.self,capacity:points.count)
            for i in points.indices {
                let x=points[i],expected=CityGroundContact.visibility(world:V(x.x,x.y,x.z),c),actual=read[i]
                if !actual.isFinite || actual<0.56 || actual>1.00001 {throw Failure(message:"nonfinite/range output")}
                let dx=x.x-c.origin.x,dz=x.z-c.origin.y
                let h=x.y-(c.origin.z+c.basis.z*dx+c.basis.w*dz)
                if (c.origin.w==0 || dx*dx+dz*dz>12.26 || abs(h)>0.46) && actual != 1 {
                    throw Failure(message:"distant/other-surface modified")
                }
                if expected<0.94 {local+=1}
                maxError=max(maxError,abs(expected-actual));samples+=1
            }
        }
        guard maxError<0.00005,local>100 else{throw Failure(message:"CPU-GPU mismatch")}
        print("METAL_CONTACT_PASS \(samples) samples, \(local) darker local receivers, max error \(maxError), GPU \(gpu.name). Not live route/FPS")
    }
}
#endif
