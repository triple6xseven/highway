import Foundation
@main enum HostChecks {
 static func main()throws {
    let a=CommandLine.arguments
    guard a.count==3 else{fatalError("rough atlas and native relief atlas paths")}
    let rough=[UInt8](try Data(contentsOf:URL(fileURLWithPath:a[1]))),packed=[UInt8](try Data(contentsOf:URL(fileURLWithPath:a[2])))
    precondition(rough.count==512*512*4&&packed.count==128*128*4)
    // Independent Swift translation of exact original JS bake. Float32 storage
    // of the averaged heights, JS Double horizon arithmetic and rounding.
    let n=128,mask=n-1
    var heights=[Float](repeating:0,count:n*n)
    for y in 0..<n{for x in 0..<n{var sum=0;for j in 0..<4{for i in 0..<4{sum+=Int(rough[((4*y+j)*512+4*x+i)*4+1])}};heights[y*n+x]=Float(Double(sum)/(16*255))}}
    func h(_ x:Int,_ y:Int)->Double{Double(heights[(y&mask)*n+(x&mask)])}
    let axes=[(1,0),(0,1),(-1,0),(0,-1),(1,1),(-1,1),(-1,-1),(1,-1)],scale=0.16/(8.0/Double(n))
    func byte(_ x:Double)->UInt8{UInt8(Int(floor(x+0.5)))}
    for y in 0..<n{for x in 0..<n {
        let c=h(x,y),dx=(h(x-1,y)-h(x+1,y))*0.5*scale,dy=(h(x,y-1)-h(x,y+1))*0.5*scale,inv=1/sqrt(dx*dx+dy*dy+1)
        var blocked=0.0
        for (u,v) in axes{let slope=max(0,h(x+u,y+v)-c,(h(x+2*u,y+2*v)-c)*0.5)*scale*(u != 0 && v != 0 ? sqrt(0.5):1);blocked+=slope/sqrt(1+slope*slope)}
        let p=(y*n+x)*4
        let expected=[byte(127.5*(1+dx*inv)),byte(127.5*(1+dy*inv)),byte(255*min(0.92,0.28+0.60*c+0.60*(1-inv))),byte(255*(1-blocked/8))]
        precondition(Array(packed[p..<p+4])==expected,"source map mismatch \(x),\(y)")
    }}
    // Genuine original atlas texels, every source material and four vertical
    // facings. Host arithmetic proof only (not GPU image/performance result).
    let base=SIMD3<Float>(0.31,0.42,0.29),world=SIMD3<Float>.zero
    let frames:[(SIMD3<Float>,SIMD3<Float>,SIMD3<Float>)]=[(.init(0.015,0,0),.init(0,0.015,0),.init(0,0,20)),(.init(0.015,0,0),.init(0,0.015,0),.init(0,0,-20)),(.init(0,0,0.015),.init(0,0.015,0),.init(20,0,0)),(.init(0,0,0.015),.init(0,0.015,0),.init(-20,0,0))]
    var minF:Float=1,maxF:Float=1,minDisplay:Float=0,maxDisplay:Float=0,maxResidual:Float=0,nightMin:Float=1,nightMax:Float=0,total=0,dark=0,light=0
    for p in stride(from:0,to:packed.count,by:4){let tex=SIMD4<Float>(Float(packed[p]),Float(packed[p+1]),Float(packed[p+2]),Float(packed[p+3]))/255
        for k in [0,4,5]{for (dx,dy,eye) in frames{
            func f(_ amount:Float,_ dist:Float,_ source:Int,_ kind:Int,_ twilight:Float=0.34)->Float{FacadeReliefReference.factor(base:base,world:world,eye:eye,dpX:dx,dpY:dy,sourceKind:source,kind:kind,distance:dist,amount:amount,twilight:twilight,mapped:tex)}
            let factor=f(1,20,k,k),out=FacadeReliefReference.shade(base,factor)
            let night=f(1,20,k,k,1);precondition(night<=1 && night>0.89);nightMin=min(nightMin,night);nightMax=max(nightMax,night)
            precondition(factor.isFinite&&factor>=0.58*(1-0.86*0.5)&&factor<=1+0.86*0.5)
            precondition(f(0,20,k,k)==1&&f(1,62,k,k)==1&&f(1,20,200,k)==1&&f(1,20,1,1)==1)
            precondition(FacadeReliefReference.shade(base,f(0,20,k,k))==base)
            for i in 0..<3{let residual=abs(FacadeReliefReference.eotf(out[i])-FacadeReliefReference.eotf(base[i])*factor);maxResidual=max(maxResidual,residual);precondition(residual<2e-6)}
            minF=min(minF,factor);maxF=max(maxF,factor);minDisplay=min(minDisplay,out.y-base.y);maxDisplay=max(maxDisplay,out.y-base.y)
            dark+=factor<1 ? 1:0;light+=factor>1 ? 1:0;total+=1
        }}
    }
    let sample=SIMD4<Float>(0.3,0.7,0.5,0.8),neutral=SIMD4<Float>(128/255,128/255,0.5,1)
    func check(_ dx:SIMD3<Float>,_ dy:SIMD3<Float>,_ dist:Float,_ kind:Int,_ mapped:SIMD4<Float>,_ color:SIMD3<Float>=base)->Float{FacadeReliefReference.factor(base:color,world:world,eye:.init(0,0,dist),dpX:dx,dpY:dy,sourceKind:kind,kind:kind,distance:dist,amount:1,mapped:mapped)}
    precondition(check(.init(0.02,0,0),.init(0,0,0.02),20,4,sample)==1,"horizontal roof")
    precondition(check(.zero,.zero,20,4,sample)==1,"degenerate triangle")
    precondition(check(.init(2,0,0),.init(0,2,0),20,4,sample)==1,"subpixel footprint")
    precondition(check(.init(0.01,0,0),.init(0,0.01,0),20,4,neutral)==1,"neutral map identity")
    precondition(check(.init(0.01,0,0),.init(0,0.01,0),20,4,sample,.init(1.2,0.2,0.3))==1,"bright source excluded")
    precondition(FacadeReliefReference.shade(.init(-0.2,0,0.3),0.8).x == -0.2,"negative authored intermediate preserved")
    print("FACADE_RELIEF_HOST_PASS exactAtlasBytes=65536 sampleCases=\(total) dark=\(dark) light=\(light) factor=\(minF)...\(maxF) displayDelta=\(minDisplay)...\(maxDisplay) nightFactor=\(nightMin)...\(nightMax) maximumLinearResidual=\(maxResidual) noGPU=true")
 }
}
