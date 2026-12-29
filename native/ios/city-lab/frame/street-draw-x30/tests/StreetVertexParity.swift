import Foundation
#if canImport(Metal)
import Metal
#endif
private struct ProbeGroup:Decodable{let batch:String,id:Int,age:Float,eye:[Float],vertices,row,expected:String,count:Int}
private struct VertexOracle:Decodable{let sourceRevision,sourceShaderSHA256:String;let samples:[ProbeGroup]}
private func floats(_ data:Data)->[Float]{data.withUnsafeBytes{p in stride(from:0,to:p.count,by:4).map{Float(bitPattern:UInt32(littleEndian:p.loadUnaligned(fromByteOffset:$0,as:UInt32.self)))}}}
private func dot(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->Float{a.x*b.x+a.y*b.y+a.z*b.z}
private func cross(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->SIMD3<Float>{SIMD3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
private func length(_ a:SIMD3<Float>)->Float{sqrt(dot(a,a))}
private func norm(_ a:SIMD3<Float>)->SIMD3<Float>{a/length(a)}
private func smooth(_ a:Float,_ b:Float,_ x:Float)->Float{let t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
private func noise(_ x:Float)->Float{let s=sin(x*29.12+71.7)*4712.83;return s-floor(s)}
private func roll(_ p:SIMD3<Float>,_ axis:SIMD3<Float>,_ angle:Float)->SIMD3<Float>{let c=cos(angle),s=sin(angle);return p*c+cross(axis,p)*s+axis*dot(axis,p)*(1-c)}
private func host(_ v:Data,_ rr:Data,_ eye:SIMD3<Float>,_ count:Int)->[Float]{
    let r=floats(rr),m=(0..<4).map{i in SIMD4(r[i*4],r[i*4+1],r[i*4+2],r[i*4+3])},age=r[20],ex=r[21],ez=r[22],e=SIMD2(ex,ez),speed=sqrt(ex*ex+ez*ez),col=SIMD3(r[16],r[17],r[18])
    func xyz(_ x:SIMD4<Float>)->SIMD3<Float>{SIMD3(x.x,x.y,x.z)}
    func world(_ p:SIMD3<Float>)->SIMD3<Float>{xyz(m[0]*p.x+m[1]*p.y+m[2]*p.z+m[3])}
    var result=[Float]();result.reserveCapacity(count*12)
    for i in 0..<count {
        let d=v.subdata(in:i*32..<(i+1)*32),w=floats(d.prefix(28)),p=SIMD3(w[0],w[1],w[2]),pivot=SIMD3(w[3],w[4],w[5]),h=w[6];var part=p,delta=SIMD3<Float>.zero
        if age>=0 && h<0 {
            let impact=e/max(1,speed),value=SIMD3(impact.x,0,impact.y),local=SIMD3(dot(xyz(m[0]),value),dot(xyz(m[1]),value),dot(xyz(m[2]),value)),axis=norm(SIMD3(local.z,0.0001,-local.x)),t=age*(1.38+min(0.92,0.018*speed));var swing=1.57*smooth(0,1,t)
            if t>1{swing-=0.27*abs(sin((t-1)*7))*exp(-3.6*(t-1))};part=roll(p-pivot,axis,swing)+pivot
        }else if age>=0{
            let a=noise(h+m[1].w),b=noise(h+7.13),along=e/max(1,speed),drive=min(1,speed*0.033)
            let velocity=along*(0.92+drive*(2+a*7))+SIMD2(-along.y,along.x)*((b-0.5)*(3+6*drive)),axis=norm(SIMD3(a-0.51,b-0.49,0.3)),v0=0.6+(2+drive*6)*b,first=(v0+sqrt(v0*v0+26*max(0.05,pivot.y)))/13,t=max(0,age-first),bounce=max(0,t*(first*2.7-6.5*t)),height=age<first ? pivot.y+age*(v0-6.5*age):bounce,spin=(age-0.68*t)*(3+9*a)
            part=roll(p-pivot,axis,spin)+pivot;let move=velocity*(1-exp(-1.28*age));delta=SIMD3(move.x,height-pivot.y+0.074*smooth(0,0.2,age)+move.x*m[0].w+move.y*m[2].w,move.y)
        }
        let pos=world(part)+delta;var cover=r[23];if age>=0{cover *= smooth(1.7,4.6,length(world(pivot)+delta-eye))}
        var paint=SIMD3(Float(d[28])/255,Float(d[29])/255,Float(d[30])/255);let kind=Float(d[31]);if kind==1{paint=col};if kind>=6{if kind==9{paint=ex==6 ? SIMD3(1,0.13,0.31):ex==7 ? SIMD3(1,0.68,0.11):SIMD3(0.11,1,0.78)};paint *= age<0 && (kind==ex || kind==9) ? 1.63:0.13}
        let corner=i%4;result += [pos.x,pos.y,pos.z,cover,paint.x,paint.y,paint.z,kind,corner==1||corner==2 ? 1:0,corner>1 ? 1:0,pos.z,1]
    };return result
}
#if canImport(Metal)
private final class MetalProbe {
    let d:MTLDevice,q:MTLCommandQueue,p:MTLComputePipelineState
    init(_ url:URL)throws {
        guard let d=MTLCreateSystemDefaultDevice(),let q=d.makeCommandQueue() else{throw NSError(domain:"Metal device unavailable",code:1)}
        let l=try d.makeLibrary(URL:url);guard let f=l.makeFunction(name:"cityX30StreetVertexProbe")else{throw NSError(domain:"Metal shader missing",code:2)};self.d=d;self.q=q;p=try d.makeComputePipelineState(function:f)
    }
    func run(_ v:Data,_ row:Data,_ camera:SIMD3<Float>,_ count:Int)throws->[Float]{
        var records=Data();records.reserveCapacity(count*96);for _ in 0..<count{records.append(row)}
        func bytes(_ a:Data)throws->MTLBuffer{guard let b=a.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)})else{throw NSError(domain:"buffer",code:3)};return b}
        let vb=try bytes(v),rb=try bytes(records),identity:[SIMD4<Float>]=[SIMD4(1,0,0,0),SIMD4(0,1,0,0),SIMD4(0,0,1,0),SIMD4(0,0,0,1)],u=identity+identity+identity+[SIMD4(camera.x,camera.y,camera.z,0),.zero,.zero,.zero,.zero]
        guard let out=d.makeBuffer(length:count*48,options:.storageModeShared),let cb=q.makeCommandBuffer(),let e=cb.makeComputeCommandEncoder()else{throw NSError(domain:"Metal probe encoder",code:4)}
        e.setComputePipelineState(p);e.setBuffer(vb,offset:0,index:0);u.withUnsafeBytes{e.setBytes($0.baseAddress!,length:$0.count,index:1)};e.setBuffer(rb,offset:0,index:2);e.setBuffer(out,offset:0,index:3);var n=UInt32(count);e.setBytes(&n,length:4,index:4);e.dispatchThreads(MTLSize(width:count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(32,p.maxTotalThreadsPerThreadgroup),height:1,depth:1));e.endEncoding();cb.commit();cb.waitUntilCompleted();guard cb.status == .completed else{throw NSError(domain:"Metal probe completion",code:5)}
        return floats(Data(bytes:out.contents(),count:count*48))
    }
}
#endif
@main struct StreetVertexParity {
    static func main()throws {
        let args=CommandLine.arguments,o=try JSONDecoder().decode(VertexOracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[1])));precondition(o.sourceRevision=="9c9b6057e748332cb172de3b7a96a4158debb9c6"&&o.sourceShaderSHA256=="2eccf18dd93df086c892b5325c96a1cf8338b126e17b57d10154b04866b077bb")
        #if canImport(Metal)
        guard args.count==3 else{throw NSError(domain:"Actual Metal library required on Apple",code:6)};let metal=try MetalProbe(URL(fileURLWithPath:args[2]))
        #endif
        var maxStatic:Float=0,maxDamage:Float=0,maxCover:Float=0,maxPaint:Float=0,admitted=0,blocked=0,damageWitnesses=0
        for s in o.samples{let v=Data(base64Encoded:s.vertices)!,row=Data(base64Encoded:s.row)!,expected=floats(Data(base64Encoded:s.expected)!),eye=SIMD3(s.eye[0],s.eye[1],s.eye[2]);precondition(v.count==s.count*32&&row.count==96&&expected.count==s.count*12)
            if s.age>=0 {
                blocked+=s.count
                #if !canImport(Metal)
                // Reproduce WHY this path is fail-closed. Actual original
                // WebGL hash and CPU sin can cross a fractional discontinuity.
                let model=host(v,row,eye,s.count);for i in 0..<s.count{for j in 0..<3{let n=i*12+j,err=abs(model[n]-expected[n]);maxDamage=max(maxDamage,err);if err>0.05{damageWitnesses+=1}}}
                #endif
                continue
            }
            #if canImport(Metal)
            let actual=try metal.run(v,row,eye,s.count)
            #else
            let actual=host(v,row,eye,s.count)
            #endif
            for i in 0..<s.count{for j in 0..<12{let k=i*12+j,d=abs(actual[k]-expected[k]);precondition(d.isFinite)
                switch j {
                case 0,1,2,10:maxStatic=max(maxStatic,d)
                case 3:maxCover=max(maxCover,d)
                case 4,5,6:maxPaint=max(maxPaint,d)
                default:precondition(d==0,"kind/UV/clip W mismatch")
                }
            }};admitted+=s.count
        }
        print("X30 street vertex differential",o.samples.count,"groups admitted vertices",admitted,"blocked damaged vertices",blocked,"maxima admitted static",maxStatic,"blocked CPU damage deviation",maxDamage,"blocked witnesses",damageWitnesses,"cover",maxCover,"paint",maxPaint)
        #if canImport(Metal)
        print("Actual Apple Metal compute shader vs original WebGL2; no pixel/draw proof from this gate alone")
        #else
        print("Actual Linux portable CPU equation reference vs original WebGL2; no native Metal execution")
        #endif
        precondition(o.samples.count>=100&&admitted+blocked>5000&&admitted>500&&blocked>3000&&maxStatic<=0.0005&&maxCover<=0.000001&&maxPaint<=0.000001,"admitted source vertex mismatch")
        #if !canImport(Metal)
        // Negative control: original source has a real precision problem.
        precondition(maxDamage>0.05&&damageWitnesses>0,"missing source hash precision witness")
        #endif
    }
}
