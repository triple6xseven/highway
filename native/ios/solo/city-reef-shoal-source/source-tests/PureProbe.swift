import Foundation
enum CityArchiveDigest {
    private static let k:[UInt32]=[
        0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]
    @inline(__always) private static func r(_ x:UInt32,_ n:UInt32)->UInt32{(x>>n)|(x<<(32-n))}
    static func hex(_ data:Data)->String {
        var h:[UInt32]=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]
        var w=[UInt32](repeating:0,count:64)
        func block(_ buf:UnsafeRawBufferPointer,_ off:Int){
            for i in 0..<16{w[i]=UInt32(bigEndian:buf.loadUnaligned(fromByteOffset:off+i*4,as:UInt32.self))}
            for i in 16..<64{
                let a=w[i-15],b=w[i-2]
                let s0=r(a,7)^r(a,18)^(a>>3),s1=r(b,17)^r(b,19)^(b>>10)
                w[i]=w[i-16]&+s0&+w[i-7]&+s1
            }
            var a=h[0],b=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],v=h[7]
            for i in 0..<64{
                let s1=r(e,6)^r(e,11)^r(e,25),ch=(e&f)^((~e)&g)
                let t1=v&+s1&+ch&+k[i]&+w[i]
                let s0=r(a,2)^r(a,13)^r(a,22),maj=(a&b)^(a&c)^(b&c),t2=s0&+maj
                v=g;g=f;f=e;e=d&+t1;d=c;c=b;b=a;a=t1&+t2
            }
            h[0]&+=a;h[1]&+=b;h[2]&+=c;h[3]&+=d;h[4]&+=e;h[5]&+=f;h[6]&+=g;h[7]&+=v
        }
        // Seal the content without copying the complete bounded archive.
        data.withUnsafeBytes{buf in
            let count=buf.count,full=count & ~63,tail=count-full
            for i in stride(from:0,to:full,by:64){block(buf,i)}
            var padding=[UInt8](repeating:0,count:tail<56 ? 64:128)
            for i in 0..<tail{padding[i]=buf[full+i]}
            padding[tail]=0x80
            let bits=UInt64(count)&*8
            for i in 0..<8{padding[padding.count-1-i]=UInt8(truncatingIfNeeded:bits>>UInt64(i*8))}
            padding.withUnsafeBytes{last in for i in stride(from:0,to:last.count,by:64){block(last,i)}}
        }
        return h.map{String(format:"%08x",$0)}.joined()
    }
}

@main @MainActor enum ShoalPureProbe {
    struct Frame:Decodable {
        struct Range:Decodable{let start,count:Int}
        struct Order:Decodable{let name:String,order,count,variant:Int,z:Double,sphere:[Double]}
        struct History:Decodable{let scatter,lastTime,dt:Double,inner:Bool}
        let real,eco,outer:Bool,route,label,sequence:String?,tick:Int?,count:Int
        let x,z,time,depth,nitro,airY,flow:Double
        let group:[Double],ids:[[Int]],matrix,cameraRaw,uniform:Data,ranges:[Range],history:History,order:[Order]
        let eye:[Double],view,projection,clip:[[Double]],modelView:[Double]
        var input:CityReefShoalInput{
            precondition(cameraRaw.count==384)
            let m=cameraRaw.withUnsafeBytes{q in (0..<48).map{Double(bitPattern:UInt64(littleEndian:q.loadUnaligned(fromByteOffset:$0*8,as:UInt64.self)))}}
            func mat(_ start:Int)->[SIMD4<Double>]{(0..<4).map{let a=start+$0*4;return .init(m[a],m[a+1],m[a+2],m[a+3])}}
            let a=mat(0),b=mat(16),c=mat(32)
            precondition(a.map{[$0.x,$0.y,$0.z,$0.w]}==view&&b.map{[$0.x,$0.y,$0.z,$0.w]}==projection&&c.map{[$0.x,$0.y,$0.z,$0.w]}==clip)
            return .init(x:x,z:z,time:time,depth:depth,nitro:nitro,airY:airY,flow:flow,eco:eco,view:a,projection:b,clip:c)
        }
    }
    struct Prior:Decodable{let route:String,tick,owner,width,height:Int,view,projection,clip,material:[[Double]]}
    static func main()throws{
        let d=URL(fileURLWithPath:CommandLine.arguments[1]),priorURL=URL(fileURLWithPath:CommandLine.arguments[2])
        let bytes=try Data(contentsOf:d.appendingPathComponent("ReefShoal.assets.bin")),pack=try CityReefShoalPack.original(bytes)
        let fixture=try Data(contentsOf:d.appendingPathComponent("shoal-source-frames.json"))
        precondition(CityArchiveDigest.hex(fixture)=="03d11535fe61c84a5551d76f9ef96b39d6ab6064057533a3f3e99115a087b8eb")
        let data=try JSONDecoder().decode([Frame].self,from:fixture)
        let priorBytes=try Data(contentsOf:priorURL);precondition(CityArchiveDigest.hex(priorBytes)=="8b5af4bced180dc004a789ca0e2239bae2741f3e9df19cf1a380a118fcd87fc3")
        let prior=Dictionary(uniqueKeysWithValues:try JSONDecoder().decode([Prior].self,from:priorBytes).map{("\($0.route):\($0.tick)",$0)})
        var selector=try CityReefShoalSelector(pack),previousSequence="",previous:CityReefShoalSelector.Receipt?
        var reals=0,synthetic=0,fish=0,realFish=0,realActive=0,ecoMax=0,highMax=0,matrixWords=0,matrixExact=0,nearZeroWords=0,realNearZero=0,nearZeroResidual=0.0,uniformWords=0,realUniformWords=0,orderRows=0,ids=0,ranges=0,stale=0,historyResidual=0.0,orderResidual=0.0,wake=0,records=[[String:Any]]()
        for (n,f) in data.enumerated(){
            let seq=f.real ? f.route!:f.sequence!
            if seq != previousSequence{selector=try CityReefShoalSelector(pack);previousSequence=seq;previous=nil}
            let i=f.input,r=try selector.prepare(i)
            if let prev=previous{precondition(!selector.accepts(prev)&&selector.idsForHost(prev)==nil);stale+=1}
            previous=r
            precondition(r.count==f.count&&r.outer==f.outer&&[r.group.x,r.group.y,r.group.z]==f.group,"source shape/count/group frame \(n)")
            let h=r.history,ref=f.history
            let residual=abs(h.scatter-ref.scatter);historyResidual=max(historyResidual,residual)
            precondition(residual<1e-13&&h.lastTime==ref.lastTime&&h.dt==ref.dt&&h.inner==ref.inner,"exact source history frame \(n): \(h) vs \(ref)")
            wake+=h.scatter>0 ? 1:0
            let matrix=try selector.withActiveBytes(r){Data($0)} ?? Data()
            precondition(matrix.count==f.matrix.count)
            for k in 0..<matrix.count/4{
                let a=matrix.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:k*4,as:UInt32.self))},b=f.matrix.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:k*4,as:UInt32.self))}
                if a==b{matrixExact+=1}else{
                    let x=Double(Float(bitPattern:a)),y=Double(Float(bitPattern:b))
                    // YXZ with x=0 has exact mathematical c2.y=0; original
                    // V8 and platform sin/cos can differ in tiny quaternion
                    // subtraction terms. Do not snap either matrix or allow
                    // ANY other word or non-near-zero displacement to drift.
                    precondition(k%16==9&&abs(x)<1e-15&&abs(y)<1e-15&&abs(x-y)<1e-15,"non-cancellation source matrix mismatch frame \(n) word \(k%16) actual \(x) original \(y)")
                    nearZeroWords+=1;realNearZero+=f.real ? 1:0;nearZeroResidual=max(nearZeroResidual,abs(x-y))
                }
            }
            matrixWords+=matrix.count/4
            precondition(selector.idsForHost(r)?.map{[$0.n,$0.i,$0.slot]}==f.ids,"exact original n/i/slot order")
            ids+=f.ids.count
            if let p=r.range{precondition(f.ranges.count==1&&f.ranges[0].start==p.start&&f.ranges[0].count==p.count)}
            else{precondition(f.ranges.isEmpty)}
            ranges+=1
            if let order=r.order{
                precondition(f.order.count==1&&order.rank==f.order[0].order&&order.count==f.order[0].count&&order.variant==f.order[0].variant)
                let s=order.sphere,q=f.order[0],err=max(abs(order.clipZ-q.z),zip([s.center.x,s.center.y,s.center.z,s.radius],q.sphere).map{abs($0.0-$0.1)}.max() ?? 0)
                orderResidual=max(orderResidual,err);precondition(err<1e-8,"exact original local source scope cached sphere")
                orderRows+=1
            }else{precondition(f.order.isEmpty)}
            let u=try CityReefShoalUniform.source(i),ud=withUnsafeBytes(of:u){Data($0)}
            if r.count>0{
                if ud != f.uniform{
                    let a=[UInt8](ud),b=[UInt8](f.uniform),j=zip(a,b).enumerated().first(where:{$0.element.0 != $0.element.1})?.offset ?? -1
                    fatalError("source uniform mismatch frame \(n) label \(f.label ?? f.route ?? "?") byte \(j) word \(j/4)")
                }
                uniformWords+=ud.count/4
            }else{precondition(f.uniform.isEmpty)}
            if f.real{
                reals+=1;realFish+=r.count;realActive+=r.count>0 ? 1:0
                let p=prior["\(f.route!):\(f.tick!)"]!
                precondition(f.flow==0&&f.nitro==0&&f.airY==0&&Float(f.depth).bitPattern==Float(p.material[12][3]).bitPattern&&Float(f.time).bitPattern==Float(p.material[12][1]).bitPattern)
                precondition(p.view==f.view&&p.projection==f.projection&&p.clip==f.clip)
                // Independently verify raw camera bits preserve any original
                // native prior source sign-zero; do not launder through JS JSON.
                for (a,b) in zip(i.view+i.projection+i.clip,p.view+p.projection+p.clip){for j in 0..<4{precondition(a[j].bitPattern==b[j].bitPattern)}}
                if r.count>0{realUniformWords+=ud.count/4}
                records.append(["route":p.route,"tick":p.tick,"owner":p.owner,"sourceOnly":true,"count":r.count,"depth":i.depth,"time":i.time,"scatter":r.history.scatter,"width":p.width,"height":p.height,"matrix":matrix.base64EncodedString(),"uniform":r.count>0 ? ud.base64EncodedString():"","order":r.order.map{["rank":$0.rank,"count":$0.count,"variant":$0.variant,"z":$0.clipZ,"sphere":[$0.sphere.center.x,$0.sphere.center.y,$0.sphere.center.z,$0.sphere.radius]] as [String:Any]} as Any? ?? NSNull()])
            }else{synthetic+=1}
            fish+=r.count;if f.eco{ecoMax=max(ecoMax,r.count)}else{highMax=max(highMax,r.count)}
        }
        var negatives=0
        for offset in [0,8,64,1407,1408,1659]{
            var b=bytes;b[offset]^=0x40;do{_=try CityReefShoalPack.original(b);fatalError("tamper accepted")}catch{negatives+=1}
        }
        do{_=try CityReefShoalPack.original(Data(bytes.dropLast()));fatalError("truncation accepted")}catch{negatives+=1}
        let f=data.last!.input,t=try CityReefShoalSelector(pack),other=try CityReefShoalSelector(pack),good=try t.prepare(f)
        precondition(!other.accepts(good)&&other.idsForHost(good)==nil);negatives+=1
        func bad(x:Double?=nil,time:Double?=nil,depth:Double?=nil,nitro:Double?=nil,air:Double?=nil,flow:Double?=nil,view:[SIMD4<Double>]?=nil)->CityReefShoalInput{.init(x:x ?? f.x,z:f.z,time:time ?? f.time,depth:depth ?? f.depth,nitro:nitro ?? f.nitro,airY:air ?? f.airY,flow:flow ?? f.flow,eco:f.eco,view:view ?? f.view,projection:f.projection,clip:f.clip)}
        for b in [bad(x:.nan),bad(x:10_000_001),bad(time:-1),bad(time:.infinity),bad(depth:-0.001),bad(depth:1.01),bad(nitro:-0.01),bad(nitro:1.001),bad(air:-1),bad(air:141),bad(flow:-0.01),bad(flow:1.01),bad(view:[])]{
            do{_=try t.prepare(b);fatalError("invalid accepted")}catch{negatives+=1};precondition(t.accepts(good))
        }
        _=try t.prepare(f);precondition(!t.accepts(good));negatives+=1
        precondition(reals==62&&synthetic==109&&fish==7081&&realFish==559&&realActive==13&&ecoMax==65&&highMax==120&&matrixWords==113296&&matrixExact+nearZeroWords==matrixWords&&nearZeroWords>0&&ids==7081&&orderRows==91&&uniformWords==91*36&&realUniformWords==13*36&&wake==44&&negatives==22)
        try JSONSerialization.data(withJSONObject:records,options:[.sortedKeys]).write(to:d.appendingPathComponent("shoal-prior62-source-plans.json"))
        print("SHOAL_NATIVE_SOURCE_PASS real=\(reals) synthetic=\(synthetic) actualPositive=\(realActive) actualFish=\(realFish) totalFish=\(fish) matrixWords=\(matrixWords) bitExact=\(matrixExact) nearZeroC2Y=\(nearZeroWords) actualNearZero=\(realNearZero) maxNearZeroResidual=\(nearZeroResidual) exactIDs=\(ids) exactRanges=\(ranges) orderRows=\(orderRows) orderResidual=\(orderResidual) uniformWords=\(uniformWords) priorRealUniformWords=\(realUniformWords) historyResidual=\(historyResidual) nonzeroScatter=\(wake) ecoMax=\(ecoMax) highMax=\(highMax) stale=\(stale) negatives=\(negatives) actualNewStage=false actualGPU=false")
    }
}
