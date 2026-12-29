import Foundation
/// Independent host Float32 evaluator, not used by the shipped point
/// pipeline. Compare it to actual original-source GLES transform feedback.
enum GlowProjectionChecks {
    struct Result {let clip,shadeSize:SIMD4<Float>}
    static func project(_ p:CityBuildingGlowPoint,_ u:CityBuildingGlowUniforms)->Result {
        let w=u.words
        func mat(_ start:Int,_ v:SIMD4<Float>)->SIMD4<Float>{
            var result=w[start]*v.x
            result += w[start+1]*v.y;result += w[start+2]*v.z;result += w[start+3]*v.w
            return result
        }
        func smooth(_ lo:Float,_ hi:Float,_ v:Float)->Float{
            let t=min(1,max(0,(v-lo)/(hi-lo)));return t*t*(3-2*t)
        }
        let x=p.x+2160*floor((w[8].x-p.x)/2160+0.5),z=p.z+2160*floor((w[8].z-p.z)/2160+0.5)
        var v=mat(0,.init(x,p.y,z,1))
        let d=sqrt(v.x*v.x+v.y*v.y+v.z*v.z),reach=w[9].x
        let fade=(1-smooth(0.21*reach,0.64*reach,d))*smooth(1,5,d)
        if fade==0 || v.z>=0{return .init(clip:.init(3,3,3,1),shadeSize:.init(0,0,0,1))}
        let scale=w[9].z*w[5].y*0.5/(-v.z),size=min(128,max(1,scale*p.extent))
        v.z+=min(1.13,p.extent*0.2)
        let clip=mat(4,v),t=SIMD3(Float(p.tint.x),Float(p.tint.y),Float(p.tint.z))/255
        let h=t*t*fade
        return .init(clip:clip,shadeSize:.init(h.x,h.y,h.z,size))
    }
}
