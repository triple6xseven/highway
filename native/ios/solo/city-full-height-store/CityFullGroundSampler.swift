import Foundation
import CryptoKit

/// Ground-only source queries. Address coverage is not admission for a
/// ramp, pool, building, damage, foreground route or visual owner.
final class CityFullGroundSampler {
    enum Failure:Error,Equatable {case coordinate,bends}
    struct Sample {let height,gx,gz,street:Double}
    private let store:CityFullHeightStore,bends:[Float]
    init(store:CityFullHeightStore,bendsURL:URL)throws{
        let file=try FileHandle(forReadingFrom:bendsURL)
        defer {try? file.close()}
        guard let data=try file.read(upToCount:2881),data.count==2880,
              SHA256.hash(data:data).map({String(format:"%02x",$0)}).joined()=="2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8"
        else{throw Failure.bends}
        var decoded:[Float]=[];decoded.reserveCapacity(720)
        for i in 0..<720{
            let p=data.startIndex+i*4
            let word=UInt32(data[p]) | UInt32(data[p+1])<<8 | UInt32(data[p+2])<<16 | UInt32(data[p+3])<<24
            let v=Float(bitPattern:word)
            guard v.isFinite else{throw Failure.bends}
            decoded.append(v)
        }
        self.store=store;bends=decoded
    }
    private func checked(_ x:Double,_ z:Double)throws{
        guard x.isFinite,z.isFinite,abs(x)<=10_000_000,abs(z)<=10_000_000 else{throw Failure.coordinate}
    }
    private func wrap(_ n:Double)->Double{n-2160*floor((n+1080)/2160)}
    private func lattice(_ n:Double)throws->(Int,Double){
        let u=(wrap(n)+1080)/3,i=floor(u)
        guard i>=0,i<720 else{throw Failure.coordinate}
        return (Int(i),u-i)
    }
    private func owner(_ x:Double,_ z:Double)throws->Int{
        let (i,_)=try lattice(x),(j,_)=try lattice(z)
        return i/40+(j/40)*18
    }
    /// The fixed +/-9 m physical halo contains the gradient and four axle
    /// offsets. Preparation is explicit and atomic; sampling never reads disk.
    func prepare(x:Double,z:Double)throws{
        try checked(x,z)
        var ids=Set<Int>()
        for dx in [-9.0,9.0]{for dz in [-9.0,9.0]{ids.insert(try owner(x+dx,z+dz))}}
        try store.install(ids.sorted())
    }
    func elevation(x:Double,z:Double)throws->Double{
        try checked(x,z)
        let (i,a)=try lattice(x),(j,b)=try lattice(z)
        let id=i/40+(j/40)*18,c=i%40,r=j%40
        let rt=Double(try store.height(tileID:id,column:c+1,row:r))
        let lb=Double(try store.height(tileID:id,column:c,row:r+1))
        if a+b<=1{
            let lt=Double(try store.height(tileID:id,column:c,row:r))
            let edge=a*rt+b*lb
            return edge+lt*(1-a-b)
        }
        let rb=Double(try store.height(tileID:id,column:c+1,row:r+1))
        return (1-b)*rt+(1-a)*lb+(a+b-1)*rb
    }
    private func jsRound(_ n:Double)->Double{
        let low=floor(n)
        return n-low<0.5 ? low:low+1
    }
    func street(x:Double,z:Double)throws->Double{
        try checked(x,z)
        let phase=wrap(x+480),dx:Double
        if abs(phase)<180{
            let (j,t)=try lattice(z)
            let a=Double(bends[j]),b=Double(bends[(j+1)%720])
            let bend=a+(b-a)*t
            dx=min(abs(phase-bend),abs(abs(phase)-120))
        }else{dx=abs(x-120*jsRound(x/120))}
        return min(dx,abs(z-120*jsRound(z/120)))
    }
    func sample(x:Double,z:Double)throws->Sample{
        let y=try elevation(x:x,z:z)
        let gx=0.5 * (try elevation(x:x+1,z:z)-elevation(x:x-1,z:z))
        let gz=0.5 * (try elevation(x:x,z:z+1)-elevation(x:x,z:z-1))
        return .init(height:y,gx:gx,gz:gz,street:try street(x:x,z:z))
    }
}
