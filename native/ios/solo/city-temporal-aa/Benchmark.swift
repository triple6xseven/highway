import Foundation
import Metal
private enum Failure:Error {case message(String)}
private func need(_ ok:Bool,_ what:String)throws{if !ok{throw Failure.message(what)}}
private func nonnil<T>(_ t:T?,_ what:String)throws->T{guard let x=t else{throw Failure.message(what)};return x}
@main enum Benchmark {
    static func main()throws{
        let device=try nonnil(MTLCreateSystemDefaultDevice(),"actual Apple GPU")
        let queue=try nonnil(device.makeCommandQueue(),"queue")
        let lib=try device.makeLibrary(URL:URL(fileURLWithPath:CommandLine.arguments[1]))
        let old=try device.makeComputePipelineState(function:nonnil(lib.makeFunction(name:"oldStripe"),"old helper"))
        let new=try device.makeComputePipelineState(function:nonnil(lib.makeFunction(name:"newStripe"),"new helper"))
        let pairs:[SIMD2<Float>]=[.init(3.2,0.43),.init(6.4,0.74),.init(45,0.33),.init(1.1,0.29),.init(11,2.15),.init(1.3,0.34),.init(0.091,0.014),.init(0.66667,0.014)]
        let close:[Float]=[0.02,0.1,0.25]
        let mix:[Float]=[0.02,0.1,0.25,0.33,0.4,0.5,0.75,1,1.5,2,4,8]
        let count=262_144,repeats=12
        func sample(_ range:[Float],_ label:String)throws->Bool{
            let rows=(0..<count).map{i -> SIMD4<Float> in
                let p=pairs[i%pairs.count],r=range[(i/pairs.count)%range.count]
                return SIMD4(Float((i/(pairs.count*range.count))%256)/256*p.x,p.x,p.y,p.x*r)
            }
            let input=try rows.withUnsafeBytes{try nonnil(device.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared),"fixed input buffer")}
            let x=try nonnil(device.makeBuffer(length:count*4,options:.storageModeShared),"old output buffer")
            let y=try nonnil(device.makeBuffer(length:count*4,options:.storageModeShared),"new output buffer")
            func run(_ p:MTLComputePipelineState,_ out:MTLBuffer)throws->Double{
                let b=try nonnil(queue.makeCommandBuffer(),"compute command")
                for _ in 0..<repeats{
                    let e=try nonnil(b.makeComputeCommandEncoder(),"compute encoder")
                    e.setComputePipelineState(p);e.setBuffer(input,offset:0,index:0);e.setBuffer(out,offset:0,index:1)
                    let n=min(128,p.maxTotalThreadsPerThreadgroup)
                    e.dispatchThreads(MTLSize(width:count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:n,height:1,depth:1))
                    e.endEncoding()
                }
                b.commit();b.waitUntilCompleted()
                try need(b.status == .completed,"GPU compute terminal")
                return (b.gpuEndTime-b.gpuStartTime)*1000
            }
            for _ in 0..<3{_=try run(old,x);_=try run(new,y)}
            var before=[Double](),after=[Double]()
            for i in 0..<11{
                if i%2==0{before.append(try run(old,x));after.append(try run(new,y))}
                else{after.append(try run(new,y));before.append(try run(old,x))}
            }
            let a=x.contents().assumingMemoryBound(to:Float.self),b=y.contents().assumingMemoryBound(to:Float.self)
            var near=0,wide=0
            for i in 0..<count{
                let r=rows[i],u=a[i],v=b[i]
                try need(u.isFinite&&v.isFinite&&(0...1).contains(v),"finite bounded filtered result")
                if r.w<=r.y*0.25{try need(abs(u-v)<=1e-6,"resolved marking differs");near+=1}
                if r.w>=r.y*0.5{try need(abs(v-min(1,2*r.z/r.y))<=1e-6,"broad mean energy loss");wide+=1}
            }
            try need(near>0 && (label=="near" ? wide==0:wide>0),"real sample coverage")
            let timed=(before+after).allSatisfy{$0.isFinite&&$0>0}
            let o=before.sorted(),n=after.sorted()
            let om=o[5],nm=n[5],op=o[10],np=n[10]
            // Relative/noise guard, NOT a full-scene timing proof.
            let pass=timed && nm<=1.1*om+0.05 && np<=1.1*op+0.10
            print("ASHLEY_CITY_TEMPORAL_AA_GPU_SAMPLE load=\(label) device=\(device.name) elements=\(count) dispatches=\(repeats) near=\(near) broad=\(wide) baselineMedianMs=\(om) candidateMedianMs=\(nm) baselineP95Ms=\(op) candidateP95Ms=\(np) timed=\(timed) budget=\(pass)")
            print("ASHLEY_CITY_TEMPORAL_AA_GPU_TIMINGS load=\(label) baseline=\(before) candidate=\(after)")
            fflush(stdout) // Preserve actual timing even when the budget rejects.
            return pass
        }
        let a=try sample(close,"near"),b=try sample(mix,"mixed")
        print("ASHLEY_CITY_TEMPORAL_AA_GPU_COMPLETE microbenchmarkBudget=\(a&&b) fullSceneQualified=false productionActivation=false physicalDevice=false")
        fflush(stdout)
        // Rejection is still a nonzero CI result; do not trap before the
        // receipt is flushed into the runner's pipe.
        if !(a&&b){exit(1)}
    }
}
