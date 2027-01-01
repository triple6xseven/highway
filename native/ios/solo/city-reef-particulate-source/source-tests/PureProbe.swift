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

@main enum ParticulateProbe {
    struct Source:Decodable {
        struct Order:Decodable{let name:String,order,count:Int,z:Double,sphere:[Double]}
        struct Probe:Decodable{let id:Int,values:[Double]}
        struct Frame:Decodable{
            let real,eco,reduced,visible,beamDraw:Bool
            let route,label:String?,tick:Int?,width,height,pointCount,first,num:Int
            let depth,time,tide,choir:Double
            let eye,sonar:[Double],view,projection,clip:[[Double]]
            let order:[Order],pointProbes,beamProbes:[Probe]
            var input:CityReefParticulateInput{.init(eye:.init(eye),view:view.map{.init($0)},projection:projection.map{.init($0)},clip:clip.map{.init($0)},width:width,height:height,depth:depth,time:time,choir:choir,sonar:.init(sonar),eco:eco,reduced:reduced)}
        }
        struct Fragment:Decodable{let x,y,bubble,alpha:Double}
        let records:[Frame],fragments:[Fragment]
    }
    struct Prior:Decodable{let route:String,tick,owner,width,height:Int,material:[[Double]],view,projection,clip:[[Double]],eye:[Double]}
    static func main()throws{
        let d=URL(fileURLWithPath:CommandLine.arguments[1]),priorURL=URL(fileURLWithPath:CommandLine.arguments[2])
        let bytes=try Data(contentsOf:d.appendingPathComponent("ReefParticulate.assets.bin")),pack=try CityReefParticulatePack.original(bytes)
        let fixture=try Data(contentsOf:d.appendingPathComponent("particulate-source-frames.json"))
        precondition(CityArchiveDigest.hex(fixture)=="48741d9ca3609f3e5b7850e49e8052640412b387ed0efa4caf1e2d03f347e6f6")
        let data=try JSONDecoder().decode(Source.self,from:fixture)
        let priorBytes=try Data(contentsOf:priorURL);precondition(CityArchiveDigest.hex(priorBytes)=="8b5af4bced180dc004a789ca0e2239bae2741f3e9df19cf1a380a118fcd87fc3")
        let prior=Dictionary(uniqueKeysWithValues:try JSONDecoder().decode([Prior].self,from:priorBytes).map{("\($0.route):\($0.tick)",$0)})
        var reals=0,synthetic=0,vis=0,pointRows=0,beamDraws=0,beamIndices=0,pointProbes=0,beamProbes=0,orderRows=0,uniformWords=0,culled=0,pointValues=0,beamValues=0,sortResidual=0.0,pointResidual=0.0,beamResidual=0.0,fragmentResidual=0.0,events=0,signedZeroRestored=0
        var packetOutput=[[String:Any]]()
        for (n,f) in data.records.enumerated(){
            let i=f.input,s=try CityReefParticulateSelection.source(pack,i)
            precondition(i.tideTime==f.tide&&s.visible==f.visible&&s.pointCount==f.pointCount,"source point count frame \(n)")
            precondition((s.shaft != nil)==f.beamDraw&&s.shaft?.first ?? 0==f.first&&s.shaft?.count ?? 0==f.num,"exact source beam range frame \(n)")
            precondition(s.order.count==f.order.count,"original source order")
            for (a,b) in zip(s.order,f.order){
                precondition(a.layer.rawValue==b.name&&a.rank==b.order&&a.count==b.count)
                let residual=max(abs(a.clipZ-b.z),zip([a.sphere.x,a.sphere.y,a.sphere.z,a.sphere.w],b.sphere).map{abs($0.0-$0.1)}.max() ?? 0)
                sortResidual=max(sortResidual,residual);precondition(residual<1e-8,"exact static source bounding sphere")
                orderRows+=1
            }
            if f.real{
                reals+=1
                let old=prior["\(f.route!):\(f.tick!)"]!
                precondition(f.eco&&f.reduced&&s.shaft==nil&&f.sonar==[0,0,0,0]&&f.choir==0&&f.width==old.width&&f.height==old.height)
                precondition(Float(f.depth).bitPattern==Float(old.material[12][3]).bitPattern&&Float(f.tide).bitPattern==Float(old.material[12][1]).bitPattern)
                // JS JSON.stringify discards -0. The source pose values
                // compare numerically; reconstruct the native shader ABI
                // from the authenticated prior actual Stage camera JSON
                // (Swift JSONDecoder preserves sign), not the JS copy.
                precondition(f.eye==old.eye&&f.view==old.view&&f.projection==old.projection&&f.clip==old.clip)
                let m=old.material
                let actual=CityReefParticulateInput(eye:.init(old.eye),view:old.view.map{.init($0)},projection:old.projection.map{.init($0)},clip:old.clip.map{.init($0)},width:old.width,height:old.height,depth:f.depth,time:f.time,choir:m[15][1],sonar:.init(m[8]),eco:true,reduced:true)
                let u=try CityReefParticulateUniform.source(actual)
                if s.visible{
                    let js=try CityReefParticulateUniform.source(i)
                    let expected=(old.view+old.projection)+[[m[0][0],m[0][1],m[0][2],m[12][1]],[Double(old.width),Double(old.height),m[12][3],m[15][1]],m[8]]
                    precondition(u.wordsForHost.count==11&&expected.count==11)
                    for (k,q) in zip(u.wordsForHost,expected).enumerated(){let (a,b)=q;for j in 0..<4{
                        precondition(a[j].bitPattern==Float(b[j]).bitPattern,"uniform \(f.route!) \(f.tick!) row \(k) component \(j)")
                        if a[j].bitPattern != js.wordsForHost[k][j].bitPattern{
                            precondition(a[j]==0&&js.wordsForHost[k][j]==0,"non-zero JS source change");signedZeroRestored+=1
                        }
                        uniformWords+=1
                    }}
                }
                packetOutput.append(["route":old.route,"tick":old.tick,"owner":old.owner,"sourceOnly":true,"pointCount":s.pointCount,"shaft":NSNull(),"order":s.order.map{["name":$0.layer.rawValue,"order":$0.rank,"count":$0.count,"z":$0.clipZ]},"width":i.width,"height":i.height,"depth":i.depth,"tide":i.tideTime,"uniform":s.visible ? u.wordsForHost.map{[$0.x,$0.y,$0.z,$0.w]} as Any:NSNull()])
            }else{synthetic+=1}
            for p in f.pointProbes{
                let a=try CityReefParticulateReference.point(p.id,pack:pack,input:i)
                precondition(a.count==p.values.count)
                for (x,y) in zip(a,p.values){let e=abs(x-y);pointResidual=max(pointResidual,e);precondition(e<4e-9,"source shader reference point \(n) \(p.id) \(x) \(y)");pointValues+=1}
                pointProbes+=1
            }
            for p in f.beamProbes{
                let a=try CityReefParticulateReference.beam(p.id,pack:pack,input:i)
                precondition(a.count==p.values.count)
                for (x,y) in zip(a,p.values){let e=abs(x-y);beamResidual=max(beamResidual,e);precondition(e<4e-9,"source shader reference beam");beamValues+=1}
                beamProbes+=1
            }
            if s.visible && !f.eco{
                for q in 0..<68 where s.shaft==nil || q*6<s.shaft!.first || q*6>=s.shaft!.first+s.shaft!.count{
                    for j in 0..<4{
                        let p=try CityReefParticulateReference.beam(q*4+j,pack:pack,input:i)
                        precondition(p[7]>=147 && p[8]==0,"source omitted quad must have zero contribution")
                    };culled+=1
                }
            }
            vis+=s.visible ? 1:0;pointRows+=s.pointCount;beamDraws+=s.shaft==nil ? 0:1;beamIndices+=s.shaft?.count ?? 0;events+=f.sonar[3]>0 ? 1:0
        }
        for f in data.fragments{
            let residual=abs(CityReefParticulateReference.alpha(f.x,f.y,f.bubble)-f.alpha)
            fragmentResidual=max(fragmentResidual,residual);precondition(residual<1e-12)
        }
        var negatives=0
        for offset in [0,8,64,16_863,16_864,22_303,22_304,23_119]{
            var b=bytes;b[offset]^=0x40
            do{_=try CityReefParticulatePack.original(b);fatalError("tampered source pack accepted")}catch{negatives+=1}
        }
        do{_=try CityReefParticulatePack.original(bytes.dropLast());fatalError("truncated source pack accepted")}catch{negatives+=1}
        let f=data.records.first!.input
        func invalid(eye:SIMD3<Double>?=nil,depth:Double?=nil,time:Double?=nil,width:Int?=nil,projection:[SIMD4<Double>]?=nil)->CityReefParticulateInput{.init(eye:eye ?? f.eye,view:f.view,projection:projection ?? f.projection,clip:f.clip,width:width ?? f.width,height:f.height,depth:depth ?? f.depth,time:time ?? f.time,choir:f.choir,sonar:f.sonar,eco:f.eco,reduced:f.reduced)}
        for b in [invalid(eye:.init(.nan,0,0)),invalid(eye:.init(10_000_001,0,0)),invalid(depth:-0.01),invalid(depth:.nan),invalid(depth:1.01),invalid(time:-1),invalid(time:.infinity),invalid(width:0),invalid(width:8193),invalid(projection:[])]{
            do{_=try CityReefParticulateSelection.source(pack,b);fatalError("invalid input accepted")}catch{negatives+=1}
        }
        precondition(reals==62&&synthetic==77&&vis==107&&pointRows==50960&&beamDraws==33&&beamIndices==6468&&pointProbes==683&&beamProbes==165&&culled==1710&&events==5&&uniformWords==32*44&&negatives==19)
        try JSONSerialization.data(withJSONObject:packetOutput,options:[.sortedKeys]).write(to:d.appendingPathComponent("particulate-prior62-source-plans.json"))
        print("REEF_PARTICULATE_NATIVE_SOURCE_PASS real=\(reals) synthetic=\(synthetic) tideVisible=\(vis) pointRows=\(pointRows) beamDraws=\(beamDraws) beamIndices=\(beamIndices) pointProbes=\(pointProbes) pointValues=\(pointValues) beamProbes=\(beamProbes) beamValues=\(beamValues) orderRows=\(orderRows) orderResidual=\(sortResidual) uniformWords=\(uniformWords) sourceJSONSignZerosRestored=\(signedZeroRestored) culledQuads=\(culled) fragmentProbes=\(data.fragments.count) pointResidual=\(pointResidual) beamResidual=\(beamResidual) fragmentResidual=\(fragmentResidual) events=\(events) negatives=\(negatives) actualNewStage=false actualGPU=false")
    }
}
