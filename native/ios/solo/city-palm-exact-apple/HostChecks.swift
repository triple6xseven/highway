import Foundation

@main enum PalmClipHostChecks {
    struct Sample:Decodable{let tick,owner:Int;let palmIDs:[Int],palmMatrixBits:[[UInt32]],palmMetalClipBits:[UInt32]}
    struct Witness:Decodable{let graph,routeSHA:String;let ticks:Int;let sourcePoseMaxResidual:Double;let actualDisplay,actualGPU:Bool;let samples:[Sample]}
    static func require(_ cond:Bool,_ what:String){if !cond{fatalError(what)}}
    static func columns(_ words:[UInt32])->[SIMD4<Float>]{require(words.count==16,"matrix cardinality");return (0..<4).map{i in SIMD4(Float(bitPattern:words[4*i]),Float(bitPattern:words[4*i+1]),Float(bitPattern:words[4*i+2]),Float(bitPattern:words[4*i+3]))}}
    static func mul(_ a:[SIMD4<Float>],_ x:SIMD4<Float>,mode:Int)->SIMD4<Float> {
        switch mode {
        case 0:return ((a[0]*x.x+a[1]*x.y)+a[2]*x.z)+a[3]*x.w
        case 1:return a[0]*x.x+(a[1]*x.y+(a[2]*x.z+a[3]*x.w))
        case 2:return (a[0]*x.x+a[2]*x.z)+(a[1]*x.y+a[3]*x.w)
        default:
            func row(_ k:Int)->Float{(a[3][k]*x.w).addingProduct(a[2][k],x.z).addingProduct(a[1][k],x.y).addingProduct(a[0][k],x.x)}
            return SIMD4(row(0),row(1),row(2),row(3))
        }
    }
    static func residual(_ c:SIMD4<Float>,_ p:CityPalmClipCertificate.Plane)->Double {
        switch p {case .left:return Double(c.w)+Double(c.x);case .right:return Double(c.w)-Double(c.x);case .bottom:return Double(c.w)+Double(c.y);case .top:return Double(c.w)-Double(c.y);case .near:return Double(c.z);case .far:return Double(c.w)-Double(c.z)}
    }
    static func main()throws {
        let a=CommandLine.arguments;require(a.count==4,"actual source capture, sealed Palm pack, output JSON")
        let w=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:a[1])))
        require(w.graph=="04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f" && w.routeSHA=="21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad" && w.ticks==4170 && w.sourcePoseMaxResidual==0 && !w.actualGPU && !w.actualDisplay,"actual exact current source route witness")
        let bytes=try Data(contentsOf:URL(fileURLWithPath:a[2]));require(bytes.count==77316,"exact packed vertex payload")
        var pts=[SIMD4<Float>](),lo=SIMD3<Float>(repeating:.infinity),hi=SIMD3<Float>(repeating:-.infinity)
        bytes.withUnsafeBytes{ (raw: UnsafeRawBufferPointer) in
            for i in 0..<3356 {
                func f(_ k:Int)->Float{Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:128+i*20+k*4,as:UInt32.self)))}
                let q=SIMD4(f(0),f(1),f(2),1);pts.append(q)
                for j in 0..<3{require(q[j].isFinite,"source positions finite");lo[j]=min(lo[j],q[j]);hi[j]=max(hi[j],q[j])}
            }
        }
        let b=CityPalmClipCertificate.Bounds(lo:lo,hi:hi)!
        let ident:[SIMD4<Float>]=[.init(1,0,0,0),.init(0,1,0,0),.init(0,0,1,0),.init(0,0,0,1)]
        let unit=CityPalmClipCertificate.Bounds(lo:.init(-1,-1,0),hi:.init(1,1,1))!
        require(CityPalmClipCertificate.reject(bounds:unit,model:ident,clip:ident)==nil,"tangent boundaries retained")
        for (axis,move,plane):(Int,Float,CityPalmClipCertificate.Plane) in [(0,-3,.left),(0,3,.right),(1,-3,.bottom),(1,3,.top),(2,-3,.near),(2,3,.far)] {
            var m=ident;m[3][axis]=move;require(CityPalmClipCertificate.reject(bounds:unit,model:m,clip:ident)?.plane==plane,"six strict plane exclusions")
        }
        var m=ident;m[3].x=0.99999;require(CityPalmClipCertificate.reject(bounds:unit,model:m,clip:ident)==nil,"partial clip retained")
        m[3].x = .nan;require(CityPalmClipCertificate.reject(bounds:unit,model:m,clip:ident)==nil,"nonfinite matrix retained")
        m=ident;m[0].w=0.1;require(CityPalmClipCertificate.reject(bounds:unit,model:m,clip:ident)==nil,"unsupported nonaffine world retained")
        m=ident;m[3].x=Float(2).nextUp;require(CityPalmClipCertificate.reject(bounds:unit,model:m,clip:ident)==nil,"near float cancellation guard")
        require(CityPalmClipCertificate.Bounds(lo:.init(0,0,1),hi:.zero)==nil,"reversed bounds rejected")
        var total=0,removed=0,checks=0,rows=[[String:Any]](),positive=0
        var minCertifiedGap=Double.infinity,maxActual=Double(-1e30)
        for s in w.samples {
            require(s.palmIDs.count==s.palmMatrixBits.count&&s.palmIDs.count<=31&&Set(s.palmIDs).count==s.palmIDs.count,"actual source order and budget")
            let clip=columns(s.palmMetalClipBits);var kept=[Int](),dropped=[[String:Any]]()
            for i in s.palmIDs.indices {
                let model=columns(s.palmMatrixBits[i]);let id=s.palmIDs[i]
                guard let cert=CityPalmClipCertificate.reject(bounds:b,model:model,clip:clip)else{kept.append(id);continue}
                var actualUpper=Double(-1e30)
                for q in pts {for mode in 0..<4 {for n in 0..<4 {
                    let r=residual(mul(clip,mul(model,q,mode:mode),mode:n),cert.plane)
                    require(r.isFinite&&r<0&&r<=cert.upper,"removed vertex must lie strictly outside same plane for every arithmetic order")
                    actualUpper=max(actualUpper,r);checks+=1
                }}}
                maxActual=max(maxActual,actualUpper);minCertifiedGap=min(minCertifiedGap,-cert.upper)
                dropped.append(["id":id,"plane":cert.plane.rawValue,"certifiedUpper":cert.upper,"sampleArithmeticActualUpper":actualUpper])
            }
            require(kept==s.palmIDs.filter{id in !dropped.contains{($0["id"] as! Int)==id}},"retained original ID order")
            total+=s.palmIDs.count;removed+=dropped.count;if !dropped.isEmpty{positive+=1}
            rows.append(["tick":s.tick,"owner":s.owner,"originalIDs":s.palmIDs,"retainedIDs":kept,"removed":dropped,"originalTriangles":s.palmIDs.count*1678,"retainedTriangles":kept.count*1678])
        }
        let data:[String:Any]=["graph":w.graph,"actualStagePackets":w.samples.count,"positiveFrames":positive,"actualGPU":false,"actualDisplay":false,"originalInstances":total,"removedInstances":removed,"originalTriangles":total*1678,"removedTriangles":removed*1678,"sourceAuthoredVertices":pts.count,"arithmeticChecks":checks,"minCertifiedGap":removed>0 ? minCertifiedGap:0,"maxArithmeticActual":removed>0 ? maxActual:0,"samples":rows]
        try JSONSerialization.data(withJSONObject:data,options:[.sortedKeys,.prettyPrinted]).write(to:URL(fileURLWithPath:a[3]))
        print("PALM_CLIP_SOURCE_PASS packets=\(w.samples.count) positive=\(positive) original=\(total) removed=\(removed) triangles=\(removed*1678) exactVertexArithmeticChecks=\(checks) minGap=\(removed>0 ? minCertifiedGap:0) noMetal=true")
    }
}
