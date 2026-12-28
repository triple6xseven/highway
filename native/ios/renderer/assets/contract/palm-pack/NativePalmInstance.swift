import Foundation

/// Presentation only for a site already supplied by the actual City world.
/// This never makes sites, hits, collision geometry or streamed neighbours.
struct NativePalmPlacement:Decodable {
    let id:Int
    let x,y,z,angle,scale:Double
}
struct NativePalmVisualHit:Decodable {
    let id:Int;let at,vx,vz:Double
}
struct NativePalmPlayerImage:Decodable {let x,z:Double}
struct NativePalmInstanceMatrix {
    let right,up,back,translation:SIMD4<Float>
    var elements:[Float] { [right.x,right.y,right.z,right.w,up.x,up.y,up.z,up.w,back.x,back.y,back.z,back.w,
                              translation.x,translation.y,translation.z,translation.w] }
}

enum NativePalmInstance {
    static let worldSize=2160.0,halfWorld=1080.0,rootBurial=0.12,regrow=16.0
    private static func wrap(_ n:Double)->Double {n-worldSize*floor((n+halfWorld)/worldSize)}
    private static func smoothstep(_ min:Double,_ max:Double,_ x:Double)->Double {
        if x<=min{return 0};if x>=max{return 1}
        let q=(x-min)/(max-min);return q*q*(3-2*q)
    }
    /// Exact source makePalms instance matrix for one admitted site. nil
    /// is the *visual* hidden fall interval, not deletion or a collider
    /// change. World selection/culling/eco budget/lease remains separate.
    static func matrix(site:NativePalmPlacement,player:NativePalmPlayerImage,time:Double,
                       hit:NativePalmVisualHit?=nil,reduced:Bool=false)throws->NativePalmInstanceMatrix? {
        let v=[site.x,site.y,site.z,site.angle,site.scale,player.x,player.z]
        guard site.id>=0,v.allSatisfy({$0.isFinite && abs($0)<=1_000_000}),site.scale>0,site.scale<=100,
              time.isFinite,time>=0,time<=1_000_000_000 else{throw NativePalmPackError.invalidInstance}
        if let hit {
            guard hit.id==site.id,hit.at.isFinite,hit.at>=0,hit.at<=1_000_000_000,
                  hit.vx.isFinite,hit.vz.isFinite,abs(hit.vx)<=100_000,abs(hit.vz)<=100_000 else{
                throw NativePalmPackError.invalidInstance
            }
        }
        let age=hit.map{time-$0.at} ?? -1
        if age>=0 && age<regrow && (age>1.8 || reduced){return nil}
        let c=cos(site.angle),s=sin(site.angle)
        var r=SIMD3<Double>(c,0,-s),u=SIMD3<Double>(0,1,0),b=SIMD3<Double>(s,0,c),scale=site.scale
        if let hit,age>=0 && age<regrow {
            // Three Vector3.normalize divides by (length || 1), including
            // zero-vector diagnostic control. RotationAxis then follows the
            // original matrix, not a substitute identity or new hit solver.
            let length=sqrt(hit.vz*hit.vz+hit.vx*hit.vx),norm=length==0 ? 1:length
            let x=hit.vz/norm,z = -hit.vx/norm
            let t=min(1,age*(1.2+min(1,hypot(hit.vx,hit.vz)/50))),a=1.54*t*t
            let ac=cos(a),asine=sin(a),one=1-ac,tx=one*x
            let ar=SIMD3(tx*x+ac,asine*z,tx*z)
            let au=SIMD3(-asine*z,ac,asine*x)
            let ab=SIMD3(tx*z,-asine*x,one*z*z+ac)
            func rotate(_ q:SIMD3<Double>)->SIMD3<Double>{ar*q.x+au*q.y+ab*q.z}
            r=rotate(r);u=rotate(u);b=rotate(b)
            scale*=1-smoothstep(1,1.8,age)
        }else if age>=regrow{scale*=smoothstep(regrow,regrow+0.5,age)}
        func f(_ q:SIMD3<Double>)->SIMD4<Float>{SIMD4(Float(q.x*scale),Float(q.y*scale),Float(q.z*scale),0)}
        let x=Float(player.x+wrap(site.x-player.x)),z=Float(player.z+wrap(site.z-player.z))
        return .init(right:f(r),up:f(u),back:f(b),
                     translation:SIMD4(x,Float(site.y-rootBurial*scale),z,1))
    }
}
