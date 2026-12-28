import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

enum HeliosPoolMaterialError:Error,Equatable {case incompatible,texture,unsupported,gpu}

/// The exact shared original stock asphalt/noise texture, not an authored
/// pool-specific replacement. One authenticated field can be shared by all
/// compatible facade/terrain draw adapters; data channels are LINEAR unorm.
struct HeliosPoolRoughField {
    static let sha256="23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3"
    static let width=512,byteCount=1048576
    let bytes:Data
    private init(_ bytes:Data){self.bytes=bytes}
    #if canImport(CryptoKit)
    static func verify(_ data:Data)throws->Self {try verify(data){SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}}
    #endif
    #if HIGHWAY_HELIOS_POOL_MATERIAL_HOST_ONLY
    static func verifyForHost(_ data:Data,hash:(Data)throws->String)throws->Self {try verify(data,hash:hash)}
    #endif
    private static func verify(_ data:Data,hash:(Data)throws->String)throws->Self {
        guard data.count==byteCount,try hash(data)==sha256 else{throw HeliosPoolMaterialError.texture};return .init(data)
    }
    func green(u:Double,v:Double)throws->Double {
        guard u.isFinite,v.isFinite,abs(u)<1_000_000,abs(v)<1_000_000 else{throw HeliosPoolMaterialError.texture}
        let n=Self.width,x=u*Double(n)-0.5,y=v*Double(n)-0.5,i=Int(floor(x)),j=Int(floor(y)),fx=x-floor(x),fy=y-floor(y)
        func wrap(_ x:Int)->Int{(x%n+n)%n}
        func at(_ i:Int,_ j:Int)->Double{Double(bytes[(wrap(j)*n+wrap(i))*4+1])/255}
        return (at(i,j)*(1-fx)+at(i+1,j)*fx)*(1-fy)+(at(i,j+1)*(1-fx)+at(i+1,j+1)*fx)*fy
    }
}

/// Explicit 6 aligned float4 ABI. Only original stock opaque modes of the
/// authenticated pool (0,2,4,7), with source dry/wet/mist/time and no global
/// abyss/squall/outer-dissolve/PC substitution. Opaque shallow water mode7
/// is not transparent, does not require an invented alpha or second pass.
struct HeliosPoolMaterialUniforms {
    static let byteCount=96
    let vectors:[SIMD4<Float>]
    init(_ raw:[[Float]])throws {
        guard raw.count==6,raw.allSatisfy({$0.count==4 && $0.allSatisfy{$0.isFinite}})else{throw HeliosPoolMaterialError.incompatible}
        let v=raw.map{SIMD4<Float>($0)}
        guard abs(v[0].x)<=1_000_000,abs(v[0].y)<=100_000,abs(v[0].z)<=1_000_000,(1...2160).contains(v[0].w),
              (1...3).allSatisfy({i in (0..<3).allSatisfy{(0...1).contains(v[i][$0])} && v[i].w==0}),
              (0...1_000_000).contains(v[4].x),(1...2160).contains(v[4].y),v[4].z==0,v[4].w==0,
              (0..<4).allSatisfy({(0...1).contains(v[5][$0])}) else{throw HeliosPoolMaterialError.unsupported}
        vectors=v
    }
}

struct HeliosPoolDrawPlan {
    let placementID:String,tileID:Int,collision:NativeHeliosPoolPlacement.CollisionReference
    let translation:SIMD3<Float>,clip:[SIMD4<Float>],constants:[SIMD4<Float>],uniform:HeliosPoolMaterialUniforms
    static let meshBytes=8352,indexCount=864,drawConstantBytes=80
    /// The caller provides its existing accepted owner set; no world/cache
    /// owner, physical contact registration or visibility policy is added.
    init?(pack:NativeHeliosPoolPack,ownerTiles:[Int],playerX:Double,playerZ:Double,clip:[[Float]],uniform:HeliosPoolMaterialUniforms)throws {
        guard !ownerTiles.isEmpty,ownerTiles.count<=324,Set(ownerTiles).count==ownerTiles.count,ownerTiles.allSatisfy({(0..<324).contains($0)})else{throw HeliosPoolMaterialError.incompatible}
        guard ownerTiles.contains(pack.placement.tileID)else{return nil}
        guard pack.placement.id==NativeHeliosPoolPlacement.placementID,pack.placement.tileID==170,pack.placement.sourceGeometry.materialModes==[0,2,4,7],
              pack.placement.collision.reference==NativeHeliosPoolPlacement.collisionReference,pack.placement.collision.postSerials==[1242,1243,1244,1245,1246],
              playerX.isFinite,playerZ.isFinite,abs(playerX)<=1_000_000,abs(playerZ)<=1_000_000,
              clip.count==4,clip.allSatisfy({$0.count==4 && $0.allSatisfy{$0.isFinite && abs($0)<=1_000_000}})else{throw HeliosPoolMaterialError.incompatible}
        placementID=pack.placement.id;tileID=pack.placement.tileID;collision=pack.placement.collision
        translation=try pack.placement.translation(playerX:playerX,playerZ:playerZ);self.clip=clip.map{SIMD4<Float>($0)}
        constants=self.clip+[SIMD4(translation.x,translation.y,translation.z,0)];self.uniform=uniform
    }
}

/// Portable independent material arithmetic witness at actual source
/// triangle samples with LOD0 texture sampling. Not a rasterizer/fallback.
enum HeliosPoolMaterialProbe {
    static func evaluate(_ raw:[[Float]],uniform:HeliosPoolMaterialUniforms,rough:HeliosPoolRoughField)throws->[Float] {
        guard raw.count==4,raw.allSatisfy({$0.count==4 && $0.allSatisfy{$0.isFinite}}),[0,2,4,7].contains(raw[0][3])else{throw HeliosPoolMaterialError.incompatible}
        let kind=raw[0][3],v=raw.map{SIMD4<Double>($0.map(Double.init))},u=uniform.vectors.map{SIMD4<Double>(Double($0.x),Double($0.y),Double($0.z),Double($0.w))}
        func xyz(_ v:SIMD4<Double>)->SIMD3<Double>{SIMD3(v.x,v.y,v.z)}
        func length(_ p:SIMD3<Double>)->Double{hypot(hypot(p.x,p.y),p.z)}
        func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
        func smooth(_ a:Double,_ b:Double,_ x:Double)->Double{let t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
        func mix(_ a:SIMD3<Double>,_ b:SIMD3<Double>,_ t:Double)->SIMD3<Double>{a+(b-a)*t}
        func linear(_ x:Double)->Double{x<=0.04045 ? x*0.0773993808:pow(x*0.9478672986+0.0521327014,2.4)}
        let world=xyz(v[0]),n=xyz(v[2]),paint=xyz(v[3]),eye=xyz(u[0]),haze=xyz(u[1]),zenith=xyz(u[2]),accent=xyz(u[3]),delta=eye-world,d=length(delta),reach=u[0].w,horizon=u[4].y,clock=u[4].x,storm=u[5].z
        guard abs(length(n)-1)<0.0001 else{throw HeliosPoolMaterialError.incompatible}
        let solid=kind==0 || kind==4,cutoff=solid ? reach:0.88*reach,light=0.54+0.3*n.y+0.18*n.z-0.12*n.x,rim=1-abs(dot(n,delta))/max(0.001,d)
        var c=paint
        switch kind {
        case 0:c *= light
        case 2:c *= 1.22
        case 4:c *= light+0.19*(try rough.green(u:(abs(n.z)>0.5 ? v[1].x:v[1].y)/24,v:world.y/24))
        default:c *= 0.65+0.54*rim+0.22*abs(n.x)+0.14*sin(2.7*clock+0.31*world.y);c += SIMD3<Double>(0.22,0.2,0.26)*(rim*rim)
        }
        let facing=0.48+0.14*n.z-0.1*n.x+0.16*n.y,base=zenith*0.62+SIMD3<Double>(0.023,0.011,0.078)+accent*0.065
        let silhouette=solid ? mix(base,haze,facing+(1-facing)*smooth(0.59*reach,horizon,d)):haze
        var lit=mix(c,silhouette,smooth(0.22*reach,0.94*cutoff,d))
        if storm>0.001 {
            let bright=smooth(0.64,1.07,max(lit.x,max(lit.y,lit.z)));lit=mix(lit,haze,storm*smooth(26,0.55*reach,d)*(0.87-0.39*bright))
            if storm>=0.002 && d>6 {
                let above=world.y-eye.y>=33,distant=d>=0.82*reach
                var current=0.0,bank=0.0
                if !above || !distant {
                    let x=world.x*0.002908882,z=world.z*0.002908882
                    current=sin(x*19+z*11+clock*0.081)
                    if !above {let eddy=sin(z*33-x*8-clock*0.063),layer=1-smooth(1,26,world.y-eye.y+current*4+eddy*3);bank=layer*(0.62+0.23*current+0.15*eddy)}
                }
                let thick=storm*(0.25+0.75*storm)*smooth(6,66,d)*(0.26+0.54*bank),hot=smooth(0.57,1.18,max(lit.x,max(lit.y,lit.z)))
                var cloud=haze
                if !distant{cloud=mix(mix(haze,mix(SIMD3<Double>(0.21,0.49,0.59),SIMD3<Double>(0.53,0.19,0.53),0.5+0.5*current),0.48+0.27*bank),haze,smooth(0.44*reach,0.82*reach,d))}
                lit=mix(lit,cloud,thick*(1-0.55*hot))
            }
        }
        return [Float(linear(lit.x)),Float(linear(lit.y)),Float(linear(lit.z)),1]
    }
}
