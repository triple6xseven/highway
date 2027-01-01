import Foundation

/// Host reference of the private native material-only candidate. Source PC
/// atlas and wall UV/thresholds are retained; only stock diffuse is adjusted.
enum FacadeReliefReference {
    static func dot(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->Float{a.x*b.x+a.y*b.y+a.z*b.z}
    static func cross(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->SIMD3<Float>{.init(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
    static func length(_ a:SIMD3<Float>)->Float{sqrt(dot(a,a))}
    static func unit(_ a:SIMD3<Float>)->SIMD3<Float>{a/length(a)}
    static func length(_ a:SIMD2<Float>)->Float{sqrt(a.x*a.x+a.y*a.y)}
    static func clamp(_ a:Float,_ lo:Float,_ hi:Float)->Float{max(lo,min(hi,a))}
    static func smooth(_ a:Float,_ b:Float,_ x:Float)->Float{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
    static func eotf(_ x:Float)->Float{x<=0.04045 ? x*0.0773993808:pow(x*0.9478672986+0.0521327014,2.4)}
    static func inverse(_ x:Float)->Float{x<=0.0031308 ? x/0.0773993808:(pow(x,1/2.4)-0.0521327014)/0.9478672986}
    static func channel(_ x:Float,_ factor:Float)->Float{x<=0||factor==1 ? x:inverse(eotf(x)*factor)}
    static func factor(base:SIMD3<Float>,world:SIMD3<Float>,eye:SIMD3<Float>,dpX:SIMD3<Float>,dpY:SIMD3<Float>,sourceKind:Int,kind:Int,distance dist:Float,amount:Float,twilight:Float=0.34,mapped:SIMD4<Float>)->Float {
        guard amount>0,amount<=1,twilight.isFinite,kind==sourceKind,[0,4,5].contains(kind),dist>0.01,dist<62 else{return 1}
        let face=cross(dpX,dpY),n2=dot(face,face);guard n2>1e-14,n2<1e12 else{return 1}
        var normal=face/sqrt(n2);guard abs(normal.y)<=0.72 else{return 1}
        let z=abs(normal.z)>=abs(normal.x),scale:Float=kind==0 ? 1/6:kind==4 ? 1/4:1/3
        let dx=SIMD2<Float>(z ? dpX.x:dpX.z,dpX.y)*scale,dy=SIMD2<Float>(z ? dpY.x:dpY.z,dpY.y)*scale
        let det=dx.x*dy.y-dx.y*dy.x,footprint=max(length(dx),length(dy))*128
        guard abs(det)>1e-12,abs(det)<1e12,footprint<4 else{return 1}
        let fade=(1-smooth(34,62,dist))*(1-smooth(1,4,footprint))*(1-smooth(0.72,1.12,max(base.x,max(base.y,base.z))))
        guard fade>0.001 else{return 1}
        let sign:Float=det>=0 ? 1:-1
        var tangent=(dpX*dy.y-dpY*dx.y)*sign,bitangent=(dpY*dx.x-dpX*dy.x)*sign
        let t2=dot(tangent,tangent);guard t2>1e-14,t2<1e12 else{return 1};tangent/=sqrt(t2)
        bitangent-=tangent*dot(tangent,bitangent);let b2=dot(bitangent,bitangent);guard b2>1e-14,b2<1e12 else{return 1};bitangent/=sqrt(b2)
        let view=eye-world,v2=dot(view,view);guard v2>1e-8,v2<1e12 else{return 1};normal *= dot(normal,view)>=0 ? 1:-1
        if abs(mapped.x-128/255)<1/1024,abs(mapped.y-128/255)<1/1024,mapped.w>0.999{return 1}
        let strength:Float=kind==0 ? 0.48:kind==4 ? 0.68:0.38
        let xy=SIMD2<Float>(clamp((mapped.x*255-128)/127,-1,1),clamp((mapped.y*255-128)/127,-1,1))*strength
        let perturb=unit(normal*sqrt(max(0.001,1-xy.x*xy.x-xy.y*xy.y))+tangent*xy.x+bitangent*xy.y)
        let sun=unit(.init(-0.171,0.19,-1)),diffuse=clamp(dot(perturb,sun)-dot(normal,sun),-0.5,0.5)
        let visibility:Float=0.58+0.42*clamp(mapped.w,0,1),signed=(1+0.86*diffuse*(1-smooth(0.53,0.94,twilight)))*visibility-1
        let f=1+amount*fade*signed
        return f>0 && f.isFinite ? f:1
    }
    static func shade(_ base:SIMD3<Float>,_ factor:Float)->SIMD3<Float>{.init(channel(base.x,factor),channel(base.y,factor),channel(base.z,factor))}
}
