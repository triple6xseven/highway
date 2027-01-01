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

enum CityTileGrid {
    static let world=2160.0,half=1080.0,maxCoordinate=10_000_000.0
    static func wrap(_ x:Double)->Double{x-world*floor((x+half)/world)}
    static func owner(_ x:Double,_ z:Double)throws->Int{Int(floor((wrap(x)+half)/120))+18*Int(floor((wrap(z)+half)/120))}
}
@main @MainActor enum PureGardenProbe {
    struct Frame:Decodable {
        struct Range:Decodable,Equatable {let start,count:Int}
        struct Garden:Decodable{let count:Int,ids:[Int],matrix:Data,ranges:[Range]}
        struct Manta:Decodable{let count:Int,matrix:Data,ranges:[Range]}
        struct Order:Decodable{let name:String,z:Double,sphere:[Double],count:Int}
        let real:Bool,route:String?,tick:Int?,label:String?,x,z,depth,time:Double,eye:[Double],planes,clip:[[Double]],eco,visible:Bool
        let gardens:[Garden],manta:Manta,order:[Order]
    }
    static func main()throws{
        let d=URL(fileURLWithPath:CommandLine.arguments[1]),pack=try CityReefGardenMantaPack.original(Data(contentsOf:d.appendingPathComponent("ReefGardenManta.assets.bin")))
        let rows=try JSONDecoder().decode([Frame].self,from:Data(contentsOf:d.appendingPathComponent("garden-manta-source-frames.json")))
        // Whole immutable pack SHA and hostile input controls. No mutable
        // source cache advances on rejection; cross-owner and stale denied.
        var negatives=0
        let packBytes=try Data(contentsOf:d.appendingPathComponent("ReefGardenManta.assets.bin"))
        for offset in [0,8,64,20799,380615,380616,660070]{
            var b=packBytes;b[offset] ^= 0x40
            do{_=try CityReefGardenMantaPack.original(b);fatalError("tampered immutable pack accepted")}
            catch{negatives+=1}
        }
        do{_=try CityReefGardenMantaPack.original(Data(packBytes.dropLast()));fatalError("truncation accepted")}catch{negatives+=1}
        let t=try CityReefGardenMantaSelector(pack),other=try CityReefGardenMantaSelector(pack),f=rows.first!
        func input(_ x:Double,_ depth:Double,_ v:Double,_ planes:[[Double]])->CityReefGardenMantaInput{
            .init(x:x,z:f.z,depth:depth,committedSeconds:v,eye:.init(f.eye),planes:planes,clip:f.clip.map{SIMD4($0)},eco:f.eco)
        }
        let good=try t.prepare(input(f.x,f.depth,f.time,f.planes))
        precondition(!other.accepts(good)&&other.idsForHost(good,batch:0)==nil);negatives+=1
        for bad in [input(.nan,f.depth,f.time,f.planes),input(10_000_001,f.depth,f.time,f.planes),input(f.x,-0.01,f.time,f.planes),input(f.x,1.01,f.time,f.planes),input(f.x,.nan,f.time,f.planes),input(f.x,f.depth,-1,f.planes),input(f.x,f.depth,.infinity,f.planes),input(f.x,f.depth,f.time,[])]{
            do{_=try t.prepare(bad);fatalError("invalid input accepted")}catch{negatives+=1}
            precondition(t.accepts(good),"failed input changed cache generation")
        }
        _=try t.prepare(input(f.x,f.depth,f.time,f.planes))
        let denied=try t.withActiveBytes(good,batch:0){_ in true}
        precondition(denied==nil && !t.consumeForHost(good));negatives+=1
        precondition(negatives==18)
        print("GARDEN_MANTA_PURE_NEGATIVES tamper/coordinate/cross-owner/stale=\(negatives)")

        var owner=try CityReefGardenMantaSelector(pack),previousRoute:String?="NO",reals=0,synthetic=0,visible=0,gardenRows=0,mantaRows=0,words=0,ids=0,orderRows=0,rangeCount=0,caps=0,repeatUnchanged=0,sortResidual=0.0
        for (n,f) in rows.enumerated(){
            let route=f.real ? (f.route ?? "none"):"synthetic"
            if route != previousRoute{owner=try CityReefGardenMantaSelector(pack);previousRoute=route}
            let input=CityReefGardenMantaInput(x:f.x,z:f.z,depth:f.depth,committedSeconds:f.time,eye:.init(f.eye),planes:f.planes,clip:f.clip.map{SIMD4($0)},eco:f.eco)
            let r=try owner.prepare(input)
            if f.real{reals+=1}else{synthetic+=1};visible+=r.visible ? 1:0
            let counts=f.gardens.map(\.count)+[f.manta.count]
            precondition(r.counts==counts&&r.visible==f.visible,"counts frame \(n) \(r.counts) vs \(counts)")
            var expected=f.gardens.map(\.matrix)+[f.manta.matrix]
            let ranges=f.gardens.map(\.ranges)+[f.manta.ranges]
            for i in 0..<7{
                let got=try owner.withActiveBytes(r,batch:i){Data($0)} ?? Data()
                if got != expected[i]{
                    let a=[UInt8](got),b=[UInt8](expected[i])
                    let j=zip(a,b).enumerated().first(where:{$0.element.0 != $0.element.1})?.offset ?? -1
                    fatalError("matrix mismatch frame \(n) \(route) tick \(String(describing:f.tick)) batch \(i) byte \(j)")
                }
                words+=got.count/4
                if i<6{
                    let a=owner.idsForHost(r,batch:i)
                    precondition(a==f.gardens[i].ids,"exact bed source order")
                    ids+=counts[i];gardenRows+=counts[i];if counts[i]==130{caps+=1}
                }else{mantaRows+=counts[i]}
                if let p=r.ranges[i]{
                    precondition(ranges[i].count==1&&ranges[i][0].start==p.start&&ranges[i][0].count==p.count,"dirty range \(n) \(i)")
                }else{precondition(ranges[i].isEmpty,"no dirty range \(n) \(i)")}
                rangeCount+=1
            }
            precondition(r.order.count==f.order.count,"original local order count")
            for (a,b) in zip(r.order,f.order){
                let name=a.id==6 ? "gliders":"garden."+String(a.id)
                precondition(name==b.name&&a.count==b.count,"original local sort \(n) \(name) vs \(b.name)")
                let v=[a.sphere.center.x,a.sphere.center.y,a.sphere.center.z,a.sphere.radius]
                let r0=abs(a.z-b.z),r1=zip(v,b.sphere).map{abs($0.0-$0.1)}.max() ?? 0
                sortResidual=max(sortResidual,max(r0,r1));precondition(r0<1e-8&&r1<1e-8,"source first-active cached sphere/projection")
                orderRows+=1
            }
            precondition(owner.consumeForHost(r))
            if f.visible&&f.gardens.reduce(0,{$0+$1.count})>0&&repeatUnchanged<8{
                let next=try owner.prepare(input)
                precondition(!owner.accepts(r)&&next.ranges.prefix(6).allSatisfy{$0==nil},"same frame unchanged dirty garden rows")
                precondition(owner.consumeForHost(next));repeatUnchanged+=1
            }
        }
        print("GARDEN_MANTA_PURE_PASS real=\(reals) synthetic=\(synthetic) tideVisible=\(visible) gardenRows=\(gardenRows) mantaRows=\(mantaRows) exactMatrixWords=\(words) exactBedIDs=\(ids) cachedLocalOrderRows=\(orderRows) exactRanges=\(rangeCount) caps=\(caps) repeats=\(repeatUnchanged) sortResidual=\(sortResidual) noStage=true")
        precondition(reals==62&&synthetic==74&&gardenRows==6812&&mantaRows==63&&words==110000&&ids==6812&&caps==2&&repeatUnchanged==8)
    }
}
