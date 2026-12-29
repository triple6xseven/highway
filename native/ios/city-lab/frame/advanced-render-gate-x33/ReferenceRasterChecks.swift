import Foundation
@main enum X33ReferenceRasterChecks {
    struct Fault:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    enum Control {case good,wrongAlpha,opaqueLess,skyLess,opticsFrontCull,transparentWrite,noDepthRemap,lateClear}
    static func main()throws {
        func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fault(what)}}
        var checked=0
        // The GL clip-space range is [-w,+w]; Metal's is [0,w]. The
        // GL->Metal remap must happen to homogeneous z exactly once before
        // perspective divide, including non-unit w. Independent algebra.
        var seed:UInt64=0x75b10221
        func rand()->Double{seed=seed &* 6364136223846793005 &+ 1;return Double(seed>>11)/Double(1<<53)}
        for _ in 0..<4096 {
            let w=0.1+rand()*120,z=(2*rand()-1.0)*w
            let metal=(z+w)*0.5
            try require(metal>=0&&metal<=w&&abs(metal/w-(z/w*0.5+0.5))<2e-15,"homogeneous depth convention")
            blocked: do {
                let outside=(-1.0-rand()-0.01)*w
                if outside < -w && (outside+w)*0.5 < 0 {break blocked}
                throw Fault("negative clip admission")
            }
            checked+=1
        }
        try require((915.0+915.0)*0.5==915.0,"sky z=w remains far")
        for alpha in [CityX33TransparentOrder.glowThenOptics,.opticsThenGlow] {
            let valid=reference(alpha,.good)
            try X33RenderProbe.verify(valid,rowBytes:X33RenderProbe.size*4,order:alpha,tolerance:0)
            for control in [Control.wrongAlpha,.opaqueLess,.skyLess,.opticsFrontCull,.noDepthRemap,.lateClear] {
                do{try X33RenderProbe.verify(reference(alpha,control),rowBytes:X33RenderProbe.size*4,order:alpha,tolerance:0)
                    throw Fault("render reference negative survived \(control)")}
                catch is X33RenderProbe.Fault {checked+=1}
            }
        }
        do {
            try X33RenderProbe.verify(reference(.opticsThenGlow,.transparentWrite),rowBytes:X33RenderProbe.size*4,
                order:.opticsThenGlow,tolerance:0)
            throw Fault("transparent depth write survived")
        } catch is X33RenderProbe.Fault {checked+=1}
        print("X33_RENDER_MATH_REFERENCE_PASS checks=\(checked) two explicit order-dependent analytic sample sheets; synthetic CPU reference, no GPU")
    }
    static func reference(_ alpha:CityX33TransparentOrder,_ control:Control)->Data {
        let n=X33RenderProbe.size
        var rgba=Array(repeating:SIMD4<Double>.zero,count:n*n),depth=Array(repeating:Float(1),count:n*n)
        let effective=control == .wrongAlpha ? (alpha == .glowThenOptics ? CityX33TransparentOrder.opticsThenGlow:.glowThenOptics):alpha
        for layer in X33RenderProbe.order(effective) {
            if control == .lateClear && layer == .sky {
                rgba=Array(repeating:.zero,count:n*n);depth=Array(repeating:1,count:n*n)
            }
            for d in X33RenderProbe.draws where d.layer==layer {
                // Source front/back contract separate from Apple's actual
                // raster winding. This host model is never GPU evidence.
                if layer == .sky && d.front {continue}
                if layer == .terrain && !d.front {continue}
                if layer == .playerOptics && (control == .opticsFrontCull ? d.front:!d.front) {continue}
                let z=control == .noDepthRemap ? d.glDepth:(d.glDepth+1)*0.5
                if z<0||z>1 {continue}
                let c=SIMD4<Double>(Double(d.linearRGBA.x),Double(d.linearRGBA.y),Double(d.linearRGBA.z),Double(d.linearRGBA.w))
                let transparent=layer == .streetGlow || layer == .playerOptics
                let strict=(control == .opaqueLess && !transparent && layer != .sky)||(control == .skyLess && layer == .sky)
                for y in d.y..<d.y+d.h {for x in d.x..<d.x+d.w {
                    let i=y*n+x
                    guard strict ? z<depth[i]:z<=depth[i] else{continue}
                    if layer == .streetGlow {
                        rgba[i]=SIMD4(rgba[i].x+c.x*c.w,rgba[i].y+c.y*c.w,rgba[i].z+c.z*c.w,rgba[i].w+c.w)
                    } else if layer == .playerOptics {
                        rgba[i]=c+rgba[i]*(1-c.w)
                    } else {
                        rgba[i]=c
                    }
                    // Render-target clamps are part of the unorm contract.
                    for k in 0..<4 {rgba[i][k]=max(0,min(1,rgba[i][k]))}
                    if layer != .sky && (!transparent || control == .transparentWrite) {depth[i]=z}
                }}
            }
        }
        var image=Data();image.reserveCapacity(n*n*4)
        for c in rgba {
            let b=X33RenderProbe.bgra(.init(c.x,c.y,c.z),alpha:c.w)
            image.append(contentsOf:[b.x,b.y,b.z,b.w])
        }
        return image
    }
}
