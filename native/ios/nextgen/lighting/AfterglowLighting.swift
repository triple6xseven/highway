import Foundation

/// Y-up; all RGB values in this ABI are *linear* radiance/reflectance. No Metal
/// object, owning scene, simulation state, per-object allocation, or clock here.
enum AfterglowLighting {
    typealias V = SIMD3<Float>
    static func dot(_ a: V, _ b: V) -> Float { a.x*b.x + a.y*b.y + a.z*b.z }
    static func unit(_ v: V, _ fallback: V = V(0,1,0)) -> V {
        let q = dot(v,v)
        return q.isFinite && q > 1e-10 ? v / sqrt(q) : fallback
    }
    static func sat(_ x: Float) -> Float { min(1,max(0,x)) }
    static func smooth(_ x: Float) -> Float { let k = sat(x); return k*k*(3-2*k) }
    static func mix(_ a: V, _ b: V, _ k: Float) -> V { a + (b-a)*k }
    static func rgb(_ v: SIMD4<Float>) -> V { V(v.x,v.y,v.z) }

    /// Matches the Metal constant block field for field (64 bytes, 16 alignment).
    struct Frame: Equatable {
        var toSunExposure, sun, skyIrradiance, streetBounce: SIMD4<Float>
        static let dusk = Frame(
            toSunExposure: SIMD4<Float>(unit(V(-0.74,0.36,-0.56)),1.18),
            sun: SIMD4<Float>(3.38,1.79,0.86,0),
            skyIrradiance: SIMD4<Float>(0.62,0.86,1.27,0),
            streetBounce: SIMD4<Float>(0.28,0.21,0.20,0))
    }
    /// For authored byte/hex colors or non-sRGB inputs only. Sampling sRGB
    /// textures in Metal already decodes them. Never decode their values twice.
    static func decodeSRGB(_ x: Float) -> Float {
        let a=sat(x); return a <= 0.04045 ? a/12.92 : pow((a+0.055)/1.055,2.4)
    }
    /// Reference readback only: a .bgra8Unorm_srgb attachment performs this once.
    static func encodeSRGB(_ x: Float) -> Float {
        let a=sat(x); return a <= 0.0031308 ? a*12.92 : 1.055*pow(a,1/2.4)-0.055
    }
    static func fresnel(_ f0: V, _ cosine: Float) -> V {
        let v = 1-sat(cosine), v2=v*v
        return f0 + (V(repeating:1)-f0)*(v2*v2*v)
    }
    /// RGB is not displayed gamma. Tone-map once, in linear space. A luminance
    /// shoulder holds chromaticity until gamut exit, then rolls toward white.
    static func displayLinear(_ radiance: V, exposure: Float) -> V {
        let c=V(max(0,radiance.x),max(0,radiance.y),max(0,radiance.z))*max(0,exposure)
        let y=dot(c,V(0.2126,0.7152,0.0722))
        let mapped=c/(1+y)
        let peak=max(mapped.x,max(mapped.y,mapped.z))
        if peak <= 1 { return mapped }
        let l=y/(1+y)
        return mix(V(repeating:l),mapped,(1-l)/max(1e-6,peak-l))
    }
    /// Material AO affects ambient only; sun visibility affects direct only.
    /// No post-process pass: invoke for chosen opaque receivers inside their
    /// existing fragment shader. No assumption that existing palettes are PBR.
    static func shade(_ f: Frame, albedo: V, normal: V, toEye: V,
                      roughness: Float, metalness: Float, ao: Float,
                      sunVisible: Float, emissive: V = .zero) -> V {
        let n=unit(normal), v=unit(toEye,n), l=rgb(f.toSunExposure), h=unit(l+v,n)
        let nv=max(0.001,sat(dot(n,v))), nl=sat(dot(n,l)), nh=sat(dot(n,h)), vh=sat(dot(v,h))
        let base=V(sat(albedo.x),sat(albedo.y),sat(albedo.z)), m=sat(metalness)
        let r=max(0.18,sat(roughness)), a=r*r, a2=a*a
        let d0=nh*nh*(a2-1)+1, d=a2/(Float.pi*d0*d0)
        let vis=0.5/max(0.0001,nl*sqrt(nv*nv*(1-a2)+a2)+nv*sqrt(nl*nl*(1-a2)+a2))
        let f0=mix(V(repeating:0.04),base,m), fr=fresnel(f0,vh)
        let diffuse=(V(repeating:1)-fr)*base*((1-m)/Float.pi)
        let direct=(diffuse+fr*(d*vis))*rgb(f.sun)*(nl*sat(sunVisible))
        let hemi=sat(n.y*0.5+0.5)
        let ambient=mix(rgb(f.streetBounce),rgb(f.skyIrradiance),hemi)
        let reflected=unit(2*dot(n,v)*n-v,n)
        let ambientSpec=mix(rgb(f.streetBounce),rgb(f.skyIrradiance),sat(reflected.y*0.5+0.5))
        // Low-frequency environment only: no cubemap or specular-probe claim.
        let indirect=(base*((1-m)*0.96/Float.pi)*ambient + f0*ambientSpec*(0.30-0.18*r))*sat(ao)
        return displayLinear(direct+indirect+emissive,exposure:f.toSunExposure.w)
    }
    /// Optional per-player contact patch on a near road receiver. Inputs are
    /// signed distance (metres) in the car's local receiver tangent frame,
    /// not world Y. Fade it away when the car leaves the road at a crest.
    static func contactVisibility(_ tangent: SIMD2<Float>, radii: SIMD2<Float>, gap: Float) -> Float {
        guard radii.x>0,radii.y>0,gap >= -0.02 else {return 1}
        let uv=tangent/radii, q=uv.x*uv.x+uv.y*uv.y
        return 1-0.52*(1-smooth(q))*(1-smooth(max(0,gap)/0.70))
    }
}
