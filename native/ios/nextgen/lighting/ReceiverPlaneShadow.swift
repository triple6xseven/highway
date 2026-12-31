import Foundation

/// CPU reference to the receiver-plane comparison gradient used by Metal.
/// A sample's expected depth is shifted along the receiver plane to its
/// own UV tap location, so a sloped road under a low sun does not compare
/// neighbouring plane depths against a single uncorrected center depth.
enum ReceiverPlaneShadow {
    static func slope(page:AfterglowShadowGrid.Page,normal:SIMD3<Float>)->SIMD2<Float>? {
        let u=AfterglowLighting.rgb(page.u),v=AfterglowLighting.rgb(page.v),z=AfterglowLighting.rgb(page.depth)
        func len(_ x:SIMD3<Float>)->Float{sqrt(AfterglowLighting.dot(x,x))}
        let lu=len(u),lv=len(v),lz=len(z)
        guard lu>0,lv>0,lz>0 else{return nil}
        let n=AfterglowLighting.unit(normal),denom=AfterglowLighting.dot(n,z/lz)
        guard abs(denom)>=0.035 else{return nil}
        let s = -lz/denom*SIMD2(AfterglowLighting.dot(n,u/lu)/lu,AfterglowLighting.dot(n,v/lv)/lv)
        guard s.x.isFinite,s.y.isFinite else{return nil};return s
    }
}
