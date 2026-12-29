import Foundation

/// Draw only local City live collectibles. No new map labels, hints or reveal.
/// Reuse one original badge vertex buffer (xyz/rgb interleaved Float32);
/// fill a bounded instance buffer, in original ID order.
struct NativeRelicInstance {
    let id: Int
    let c0, c1, c2, c3: SIMD4<Float>  // column-major; source Three matrix layout
}
enum NativeRelicDrawPlan {
    static let vertexCount = 636
    static let vertexBytes = 636 * 24
    static let maxInstances = 70
    static func visit(x: Double,z: Double,time: Double,reduced: Bool,
                      hunt: NativeRelicHunt,scope: NativeRelicScope,
                      visible: (Double,Double,Double,Double)->Bool,
                      emit: (NativeRelicInstance)->Void) {
        guard scope == .localCity, x.isFinite, z.isFinite, time.isFinite,
              abs(x)<1e9, abs(z)<1e9, abs(time)<1e9, hunt.left>0 else { return }
        for r in NativeRelic.original where !hunt.found.contains(r.id) {
            let dx=NativeRelicHunt.wrap(r.x-x), dz=NativeRelicHunt.wrap(r.z-z)
            let d=dx*dx+dz*dz
            guard d<=22500 else{continue}
            let t=time*2+Double(r.id)
            let sx=x+dx, sy=r.y+1.24+(reduced ? 0 : 0.14*sin(t)), sz=z+dz
            guard visible(sx,sy,sz,1.7) else{continue}
            let s=min(1,(22500-d)/6500)*(r.jump ? 1.32 : 1)
            let angle=reduced ? atan2(-dx,-dz):t
            let c=cos(angle)*s, n=sin(angle)*s
            emit(.init(id:r.id,c0:.init(Float(c),0,Float(-n),0),c1:.init(0,Float(s),0,0),
              c2:.init(Float(n),0,Float(c),0),c3:.init(Float(sx),Float(sy),Float(sz),1)))
        }
    }
}
