import Foundation

/// CPU-only packet for an opt-in receiver inside the *existing* terrain pass.
/// Construct only from the same immutable committed player/environment
/// snapshot as that pass. No authority to create or alter physical support.
struct CityGroundContact {
    typealias V = SIMD3<Float>
    /// Exact two float4 constant block. Origin: x/z, floor Y, opacity;
    /// basis: normalized chassis right x/z, physical ground slope x/z.
    struct Uniform: Equatable {
        let origin,basis: SIMD4<Float>
        static let disabled = Uniform(origin:.zero,basis:.zero)
    }
    static func smooth(_ lo: Float,_ hi: Float,_ x: Float)->Float {
        let t=max(0,min(1,(x-lo)/(hi-lo))); return t*t*(3-2*t)
    }
    /// Nonterrain support is deliberately omitted: terrain below a bridge or
    /// solid roof is not the receiving surface. Existing support data is enough
    /// to ground the car on original roads without per-frame raycasts.
    static func make(x: Double,z: Double,altitude: Double,azimuth: Double,
                     floor: Double,gx: Double,gz: Double,isTerrain: Bool)->Uniform {
        guard isTerrain,abs(x)<=1_000_000,abs(z)<=1_000_000,
              altitude.isFinite,floor.isFinite,abs(floor)<=100_000,
              azimuth.isFinite,abs(azimuth)<=Double.pi,
              abs(gx)<=1.2,abs(gz)<=1.2 else{return .disabled}
        let gap=altitude-floor
        guard gap >= -0.15 && gap<0.80 else{return .disabled}
        let strength=0.43*(1-smooth(0.06,0.8,Float(gap)))
        guard strength>0 else{return .disabled}
        // Vehicle chassis root YXZ uses yaw=-azimuth; local right becomes
        // (cos(a),0,sin(a)); ground patch stays yaw-relative, not camera-relative.
        return .init(origin:.init(Float(x),Float(z),Float(floor),strength),
            basis:.init(Float(cos(azimuth)),Float(sin(azimuth)),Float(gx),Float(gz)))
    }
    static func visibility(world: V,_ u: Uniform)->Float {
        if u.origin.w<=0{return 1}
        let dx=world.x-u.origin.x,dz=world.z-u.origin.y
        if dx*dx+dz*dz>=12.25{return 1} // 3.5m maximum receiver radius
        let height=world.y-(u.origin.z+dx*u.basis.z+dz*u.basis.w)
        let surface=1-smooth(0.14,0.45,abs(height))
        let s=abs(dx*u.basis.x+dz*u.basis.y),t=abs(-dx*u.basis.y+dz*u.basis.x)
        // Authored body-sized broad occlusion, no fake stretched sun shadow.
        // 1.66m x 3.86m core; rounded transition has a max 0.7m reach.
        let a=max(0,s-0.83),b=max(0,t-1.93)
        let alpha=u.origin.w*surface*(1-smooth(0.0,0.49,a*a+b*b))
        return 1-alpha
    }
}
