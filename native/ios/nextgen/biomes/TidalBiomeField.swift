/// Authored biome field for the Tidal Switchyard native design slice. Coordinates
/// are unwrapped district-local X/Z metres in a single fixed world frame: never
/// tile-relative and never obtained from a camera, tick, save or active tile.
enum TidalBiomeID: UInt16, CaseIterable {
    case waterfront = 0x5101, freightMarket = 0x5102, glasshouse = 0x5103
}

/// Visual uniforms only. RGB values are authored in *linear* light. These
/// values affect neither road grip nor the established Sport simulation.
struct TidalBiomeLook: Equatable {
    let groundTintRoughness: SIMD4<Float>  // RGB multiplier, asphalt roughness
    let skyFillWetness: SIMD4<Float>       // RGB indirect fill, wet layer amount
    let fogTintDensity: SIMD4<Float>       // RGB airlight, density m^-1

    static func authored(_ id: TidalBiomeID) -> Self {
        switch id {
        case .waterfront:
            return .init(groundTintRoughness: .init(0.76, 0.87, 0.92, 0.52),
                         skyFillWetness: .init(0.23, 0.38, 0.48, 0.48),
                         fogTintDensity: .init(0.35, 0.47, 0.53, 0.00160))
        case .freightMarket:
            return .init(groundTintRoughness: .init(0.94, 0.83, 0.75, 0.85),
                         skyFillWetness: .init(0.42, 0.31, 0.29, 0.07),
                         fogTintDensity: .init(0.53, 0.36, 0.31, 0.00055))
        case .glasshouse:
            return .init(groundTintRoughness: .init(0.80, 0.89, 0.79, 0.72),
                         skyFillWetness: .init(0.29, 0.43, 0.35, 0.20),
                         fogTintDensity: .init(0.40, 0.51, 0.43, 0.00105))
        }
    }
}

struct TidalBiomeMask: OptionSet {
    let rawValue: UInt8
    static let waterfront = Self(rawValue: 1)
    static let freightMarket = Self(rawValue: 2)
    static let glasshouse = Self(rawValue: 4)
    func contains(id: TidalBiomeID) -> Bool {
        switch id {
        case .waterfront: return contains(.waterfront)
        case .freightMarket: return contains(.freightMarket)
        case .glasshouse: return contains(.glasshouse)
        }
    }
}

enum TidalBiomeField {
    static let districtID = "tidal-switchyard"
    static let definitionVersion: UInt16 = 1

    struct Sample: Equatable {
        /// XYZ = waterfront, market, glasshouse; do not threshold for rendering.
        let weights: SIMD3<Double>
        let look: TidalBiomeLook
    }

    private struct Gate {
        let center, normal, tangent: SIMD2<Double>
        let halfWidth, bendMetres, lateralSpan: Double

        init(_ center: SIMD2<Double>, _ toward: SIMD2<Double>, _ width: Double,
             _ bend: Double, _ span: Double) {
            let n = toward / (toward.x*toward.x + toward.y*toward.y).squareRoot()
            self.center = center
            normal = n
            tangent = .init(n.y, -n.x)
            halfWidth = width / 2
            bendMetres = bend
            lateralSpan = span
        }

        // Quintic smootherstep: both first and second derivatives vanish at
        // either shoulder. The mirrored polynomial avoids rounding above one.
        static func ease(_ t: Double) -> Double {
            if t <= 0 { return 0 }
            if t >= 1 { return 1 }
            let u = min(t, 1-t)
            let v = u*u*u * (10 + u * (-15 + 6*u))
            return t <= 0.5 ? v : 1-v
        }
        static func dot(_ a: SIMD2<Double>, _ b: SIMD2<Double>) -> Double {
            a.x*b.x + a.y*b.y
        }
        func bend(_ lateral: Double) -> Double {
            bendMetres * (2 * Self.ease((lateral/lateralSpan+1)*0.5) - 1)
        }
        func signed(_ p: SIMD2<Double>) -> Double {
            let d = p-center
            return Self.dot(d,normal) - bend(Self.dot(d,tangent))
        }
        func evaluate(_ p: SIMD2<Double>) -> Double {
            Self.ease((signed(p)/halfWidth+1)*0.5)
        }

        /// Conservative projection bounds for the entire closed AABB. The
        /// bend mapping is monotone, so its extrema occur at lateral extrema.
        func signedBounds(_ lo: SIMD2<Double>, _ hi: SIMD2<Double>) -> SIMD2<Double> {
            let d = (lo+hi)*0.5-center
            let e = (hi-lo)*0.5
            let n = Self.dot(d,normal), t = Self.dot(d,tangent)
            let ne = e.x*abs(normal.x) + e.y*abs(normal.y)
            let te = e.x*abs(tangent.x) + e.y*abs(tangent.y)
            let b0 = bend(t-te), b1 = bend(t+te)
            // Bound regrouping error from projecting the box vs. the point.
            let pad = 32 * Double.ulpOfOne * (1+abs(n)+abs(t)+ne+te+abs(bendMetres))
            return .init(n-ne-max(b0,b1)-pad, n+ne-min(b0,b1)+pad)
        }
    }

    // Broad, differently oriented banks; no discontinuity at a tile border.
    private static let dockBank = Gate(.init(-50,-45), .init(0.10,1), 66, 12, 118)
    private static let terraceBank = Gate(.init(46,68), .init(-0.15,1), 78, -16, 134)
    private static let dock = TidalBiomeLook.authored(.waterfront)
    private static let market = TidalBiomeLook.authored(.freightMarket)
    private static let terrace = TidalBiomeLook.authored(.glasshouse)

    private static func valid(_ p: SIMD2<Double>) -> Bool {
        p.x.isFinite && p.y.isFinite && abs(p.x) <= 1_000_000 && abs(p.y) <= 1_000_000
    }

    static func sample(xz p: SIMD2<Double>) -> Sample? {
        guard valid(p) else { return nil }
        let a = dockBank.evaluate(p), b = terraceBank.evaluate(p)
        // A partition of unity even when the two curved corridors overlap;
        // never divide by a near-zero sum and never pick a "winning" cell.
        let weights = SIMD3(1-a, a*(1-b), a*b)
        let x = Float(weights.x), y = Float(weights.y), z = Float(weights.z)
        func mix(_ l: SIMD4<Float>, _ m: SIMD4<Float>, _ r: SIMD4<Float>) -> SIMD4<Float> {
            l*x + m*y + r*z
        }
        return .init(weights: weights, look: .init(
            groundTintRoughness: mix(dock.groundTintRoughness, market.groundTintRoughness, terrace.groundTintRoughness),
            skyFillWetness: mix(dock.skyFillWetness, market.skyFillWetness, terrace.skyFillWetness),
            fogTintDensity: mix(dock.fogTintDensity, market.fogTintDensity, terrace.fogTintDensity)))
    }

    /// Once when admitting a chunk, ask for all materials that can be needed
    /// on it. Supersets are allowed; missing a positive-weight look is not.
    /// Input bounds include the renderer's border/halo if vertices use one.
    static func requiredLooks(minimum lo: SIMD2<Double>, maximum hi: SIMD2<Double>) -> TidalBiomeMask? {
        guard valid(lo), valid(hi), lo.x <= hi.x, lo.y <= hi.y else { return nil }
        let a = dockBank.signedBounds(lo,hi), b = terraceBank.signedBounds(lo,hi)
        var mask = TidalBiomeMask()
        if a.x <= dockBank.halfWidth { mask.insert(.waterfront) }
        if a.y >= -dockBank.halfWidth && b.x <= terraceBank.halfWidth { mask.insert(.freightMarket) }
        if a.y >= -dockBank.halfWidth && b.y >= -terraceBank.halfWidth { mask.insert(.glasshouse) }
        return mask
    }
}
