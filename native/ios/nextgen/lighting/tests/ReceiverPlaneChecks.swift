import Foundation
@main struct ReceiverPlaneChecks {
    static func main() {
        let sun=AfterglowLighting.rgb(AfterglowLighting.Frame.dusk.toSunExposure),layout=AfterglowShadowGrid.layout(anchor:.init(0,8,0),toSun:sun)!
        var maxError:Float=0,count=0
        for page in [layout.near,layout.far] {
            for ix in -5...5 {for iz in -5...5{
                let n=AfterglowLighting.unit(.init(Float(ix)/10,1,Float(iz)/10))
                guard let slope=ReceiverPlaneShadow.slope(page:page,normal:n)else{continue}
                let u=AfterglowLighting.rgb(page.u),v=AfterglowLighting.rgb(page.v),z=AfterglowLighting.rgb(page.depth)
                let lu=sqrt(AfterglowLighting.dot(u,u)),lv=sqrt(AfterglowLighting.dot(v,v)),lz=sqrt(AfterglowLighting.dot(z,z))
                let eu=u/lu,ev=v/lv,ez=z/lz,den=AfterglowLighting.dot(n,ez)
                let origin=SIMD3<Float>(3,5,-12)
                for dx in [-1.0,0.0,1.0] as [Float]{for dy in [-1.0,0.0,1.0] as [Float]{
                    let offset=SIMD2(dx/512,dy/512),horizontal=eu*(offset.x/lu)+ev*(offset.y/lv)
                    let world=origin+horizontal-ez*(AfterglowLighting.dot(horizontal,n)/den)
                    let a=page.uvz(origin),b=page.uvz(world)
                    maxError=max(maxError,abs(b.z-a.z-slope.x*offset.x-slope.y*offset.y))
                    count+=1
                }}
            }}
        }
        precondition(count>1200 && maxError<1e-6)
        // Nearly grazing receiver is explicitly refused, not unbounded.
        precondition(ReceiverPlaneShadow.slope(page:layout.near,normal:AfterglowLighting.unit(AfterglowLighting.rgb(layout.near.u)))==nil)
        print("ASHLEY_NEXTGEN_RECEIVER_PLANE_PASS samples=\(count) maxDepthError=\(maxError) grazingRefused=true hostOnly=true")
    }
}
