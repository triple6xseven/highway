import Foundation

/// Stable two-band directional shadow layout for one sun. These are caster page
/// coordinates, not simulation coordinates. Any page redraw is asset-owner work.
enum AfterglowShadowGrid {
    typealias V = SIMD3<Float>
    /// Exact 48-byte GPU ABI; never upload the enclosing CPU Page.
    struct GPUPage { let u,v,depth: SIMD4<Float> }
    struct Page: Equatable {
        /// xy/zw convention: dot(world,row.xyz)+row.w = unit-interval UV/depth.
        let u, v, depth: SIMD4<Float>
        let worldTexel: Float
        var gpu: GPUPage {GPUPage(u:u,v:v,depth:depth)}
        func uvz(_ p: V) -> V {
            func projection(_ row: SIMD4<Float>) -> Float {
                AfterglowLighting.dot(AfterglowLighting.rgb(row),p)+row.w
            }
            return V(projection(u),projection(v),projection(depth))
        }
    }
    struct Layout {
        let near, far: Page
        // Per-street tier: two 512² depth16 layers; no MSAA, mipmaps, or color.
        // May be disabled by choosing baked/contact-only receivers.
        static let resolution = 512
        static let rawDepthBytes = 2 * resolution * resolution * 2
        static let nearRadius: Float = 48, farRadius: Float = 144
    }
    static func cross(_ a: V, _ b: V) -> V {
        V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
    }
    static func layout(anchor: V, toSun: V) -> Layout? {
        guard anchor.x.isFinite, anchor.y.isFinite, anchor.z.isFinite,
              abs(anchor.x)<1_000_000,abs(anchor.y)<1_000_000,abs(anchor.z)<1_000_000,
              toSun.x.isFinite,toSun.y.isFinite,toSun.z.isFinite,
              (0.999...1.001).contains(AfterglowLighting.dot(toSun,toSun)) else {return nil}
        // One fixed reference axis throughout the dusk sequence. Unrelated to
        // camera yaw/pitch. No 90° basis flip as the sun moves near world up.
        let right = cross(V(0,0,1),toSun)
        guard AfterglowLighting.dot(right,right)>0.01 else{return nil}
        let x=AfterglowLighting.unit(right), y=AfterglowLighting.unit(cross(toSun,x))
        func page(radius: Float) -> Page {
            let tx=2*radius/Float(Layout.resolution), depthSpan=radius*4
            func row(_ dir: V,_ span: Float) -> SIMD4<Float> {
                let centre=(AfterglowLighting.dot(anchor,dir)/tx).rounded()*tx
                return SIMD4<Float>(dir/span,0.5-centre/span)
            }
            // Native texture V grows down; a sun-facing point has smaller depth.
            return Page(u:row(x,2*radius),v:row(-y,2*radius),depth:row(-toSun,depthSpan),worldTexel:tx)
        }
        return Layout(near:page(radius:Layout.nearRadius),far:page(radius:Layout.farRadius))
    }
    /// radial selection with retreat before the edge; receiver shader verifies
    /// valid UV/depth too. No discontinuity where a tap footprint leaves a map.
    static func farMix(distance: Float) -> Float {AfterglowLighting.smooth((distance-34)/8)}
    static func unshadowedMix(distance: Float) -> Float {AfterglowLighting.smooth((distance-112)/16)}
    /// No more than 8/4 instanced caster batches. Cache *whole* near/far pages
    /// by snapped transform and caster-content revision; never sample stale maps.
    enum Update { case reuse, render, contactOnly }
    struct CacheKey: Equatable {
        let page: Page
        /// Must include *all* caster transforms, topology, and visibility for
        /// this page; design expects static batched casters, moving car uses
        /// analytic contact instead. Also rotate revision on resource replacement.
        let casterRevision: UInt64
    }
    static func update(near: Bool, batchCount: Int, key: CacheKey, previous: CacheKey?) -> Update {
        guard batchCount>0, batchCount <= (near ? 8 : 4) else {return .contactOnly}
        return key == previous ? .reuse : .render
    }
}
