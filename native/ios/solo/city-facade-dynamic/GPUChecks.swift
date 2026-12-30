import Foundation
import Metal
private enum Fail:Error{case bad(String)}
private func need(_ ok:Bool,_ what:String)throws{if !ok{throw Fail.bad(what)}}
@main enum GPUChecks{
    static func main()throws{
        let a=CommandLine.arguments;try need(a.count==3,"arguments")
        guard let d=MTLCreateSystemDefaultDevice(),let queue=d.makeCommandQueue() else{throw Fail.bad("actual GPU unavailable")}
        let lib=try d.makeLibrary(URL:URL(fileURLWithPath:a[1]))
        guard let fn=lib.makeFunction(name:"ashleyFacadeDynamicProbe"),lib.makeFunction(name:"cityAshleyDynamicFacadeVertex") != nil,lib.makeFunction(name:"cityX34BuildingFragment") != nil else{throw Fail.bad("actual compiled functions")}
        let pipe=try d.makeComputePipelineState(function:fn)
        let root=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:a[2]))) as! [String:Any]
        let shapes=root["shapes"] as! [[String:Any]],arch=root["archCases"] as! [[String:Any]],shelters=root["shelterCases"] as! [[String:Any]]
        let vertices=shapes.flatMap{$0["vertices"] as! [[String:Any]]}
        let input=vertices.map{v -> SIMD4<Float> in let p=v["position"] as! [Double];return .init(Float(p[0]),Float(p[1]),Float(p[2]),Float(v["tag"] as! Int))}
        let stride=MemoryLayout<SIMD4<Float>>.stride
        try need(input.count==1408&&stride==16,"source vertex inventory")
        guard let inputBuffer=input.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}),let resultBuffer=d.makeBuffer(length:input.count*stride,options:.storageModeShared)else{throw Fail.bad("probe buffers")}
        var maxResidual:Float=0,comparisons=0,changed=0
        let identity=[1.0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
        for k in 0..<24{
            var matrices=Array(repeating:identity,count:31)
            if k>0{
                let b=arch[(k*17)%arch.count]["matrices"] as! [[Double]]
                matrices.replaceSubrange(0..<3,with:b)
                for id in 0..<7{
                    let options=shelters.filter{($0["id"] as! Int)==id}
                    let m=options[(k*23+id*17)%options.count]["matrices"] as! [[Double]]
                    matrices.replaceSubrange((3+4*id)..<(7+4*id),with:m)
                }
            }
            let packed=matrices.flatMap{$0.map(Float.init)};try need(packed.count==496,"uniform ABI")
            guard let c=queue.makeCommandBuffer(),let e=c.makeComputeCommandEncoder()else{throw Fail.bad("command")}
            e.setComputePipelineState(pipe);e.setBuffer(inputBuffer,offset:0,index:0)
            packed.withUnsafeBytes{e.setBytes($0.baseAddress!,length:$0.count,index:1)}
            e.setBuffer(resultBuffer,offset:0,index:2);var count=UInt32(input.count);e.setBytes(&count,length:4,index:3)
            e.dispatchThreads(MTLSize(width:input.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(64,pipe.maxTotalThreadsPerThreadgroup),height:1,depth:1))
            e.endEncoding();c.commit();c.waitUntilCompleted();try need(c.status == .completed,"GPU command")
            let got=resultBuffer.contents().bindMemory(to:SIMD4<Float>.self,capacity:input.count)
            for i in input.indices{
                let p=input[i],tag=Int(p.w),slot=tag>=200 ? 3+tag-200:(tag-160)/8,material=tag>=200 ? 4:(tag-160)%8
                let m=matrices[slot].map(Float.init)
                let want=SIMD3(m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12],m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13],m[2]*p.x+m[6]*p.y+m[10]*p.z+m[14])
                let q=got[i];try need(q.w==Float(material),"source material")
                for j in 0..<3{let r=abs(q[j]-want[j]);maxResidual=max(maxResidual,r);try need(r<0.0006,"actual GPU pose");comparisons+=1}
                if abs(q.x-p.x)+abs(q.y-p.y)+abs(q.z-p.z)>0.001{changed+=1}
            }
        }
        try need(changed>0&&comparisons==1408*24*3,"real moving GPU vertices")
        print("ASHLEY_FACADE_DYNAMIC_GPU_PASS device=\(d.name) vertices=1408 cases=24 comparisons=\(comparisons) changed=\(changed) maxResidual=\(maxResidual) actualDisplay=false physicalDevice=false")
    }
}
