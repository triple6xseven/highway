import Foundation

@main enum TidalBiomeChecks {
    struct RNG {
        var value: UInt64 = 0xD01C
        mutating func next() -> Double {
            value = value &* 6364136223846793005 &+ 1442695040888963407
            return Double(value >> 11) * 0x1p-53
        }
    }
    static func main() {
        var assertions = 0
        func check(_ condition: @autoclosure () -> Bool, _ why: String) {
            precondition(condition(), why)
            assertions += 1
        }
        let dock = SIMD2<Double>(-110,-90), market = SIMD2<Double>(5,15), terrace = SIMD2<Double>(95,120)
        typealias Field = TidalBiomeField
        func sample(_ p: SIMD2<Double>) -> Field.Sample { Field.sample(xz:p)! }
        let ids = TidalBiomeID.allCases
        check(ids.map(\.rawValue) == [0x5101,0x5102,0x5103], "unstable asset ID")
        for (i,p) in [dock,market,terrace].enumerated() {
            let s = sample(p)
            check(s.weights[i] == 1, "wrong plateau")
            check(s.look == TidalBiomeLook.authored(ids[i]), "palette mismatch")
            check(Field.requiredLooks(minimum:p-1, maximum:p+1)!.rawValue == 1 << i, "unnecessary resources on plateau")
        }
        // Curves affect location, not the pacing of baked transitions. At an
        // authored gate centre weights are exactly 50:50, not the tile labels.
        func near(_ a: Double, _ b: Double) -> Bool { abs(a-b) < 1e-12 }
        let lower = sample(.init(-50,-45)), upper = sample(.init(46,68))
        check(near(lower.weights.x,0.5) && near(lower.weights.y,0.5), "dock half-way")
        check(near(upper.weights.y,0.5) && near(upper.weights.z,0.5), "terrace half-way")
        let ref = TidalBiomeLook.authored(.waterfront), mid = TidalBiomeLook.authored(.freightMarket)
        check(lower.look.skyFillWetness == (ref.skyFillWetness + mid.skyFillWetness)*0.5, "unexpected color space")
        for (center,v,w,idx) in [(SIMD2<Double>(-50,-45),SIMD2<Double>(0.10,1),66.0,0),
                                   (.init(46,68),.init(-0.15,1),78.0,2)] {
            let n = v/(v.x*v.x+v.y*v.y).squareRoot()
            for sign in [-1.0,1.0] {
                let edge = center + n*(sign*w*0.5)
                let plateau = sample(edge + n*sign).weights[idx]
                // One-sided second difference inside the shoulder is O(h);
                // tighten h and reject linear and cubic smoothstep fades.
                func curvature(_ h: Double) -> Double {
                    let a = sample(edge - n*(sign*h)).weights[idx]
                    let b = sample(edge - n*(sign*2*h)).weights[idx]
                    return abs(b - 2*a + plateau) / (h*h)
                }
                check(curvature(0.125) < 0.56 * curvature(0.25), "not C2 at gate edge")
                check(abs(sample(edge - n*(sign*0.125)).weights[idx] - plateau) < 1e-6, "step at gate edge")
            }
        }

        // Replay the same route as irregular, reverse/paused and regular
        // samples. Check every channel, not just the dominant biome ID.
        var route = [SIMD2<Double>]()
        for (from,to) in [(dock,market),(market,terrace)] {
            for k in 0...256 { route.append(from+(to-from)*(Double(k)/256)) }
        }
        let recorded = route.map(sample)
        var activeLower = 0, activeUpper = 0
        for k in route.indices {
            let s = recorded[k], w = s.weights
            if w.x > 0.01 && w.y > 0.01 { activeLower += 1 }
            if w.y > 0.01 && w.z > 0.01 { activeUpper += 1 }
            if k > 0 {
                let diff = w - recorded[k-1].weights
                check(max(abs(diff.x),max(abs(diff.y),abs(diff.z))) < 0.02, "route pops")
            }
            check(w.min() >= 0 && w.max() <= 1 && near(w.x+w.y+w.z,1),"unnormalized")
        }
        check(activeLower >= 70 && activeUpper >= 70, "transitions too narrow")
        for k in route.indices.reversed() { check(sample(route[k]) == recorded[k], "reverse drift") }

        // Two independent streaming pages reconstruct exactly the same boundary
        // coordinates (including negative tiles). No cross-page seed or cache.
        for tx in -8...8 {
            for iz in -128...128 {
                let west = SIMD2(Double(tx*32)+32, Double(iz))
                let east = SIMD2(Double((tx+1)*32),Double(iz))
                check(sample(west) == sample(east), "tile-edge disagreement")
                let a = sample(west-SIMD2(0.001,0)).weights
                let b = sample(east+SIMD2(0.001,0)).weights
                check(abs(a.x-b.x) + abs(a.y-b.y) + abs(a.z-b.z) < 0.00015, "near-edge divergence")
            }
        }
        var rng = RNG(), inspected = 0
        for _ in 0..<900 {
            let lo = SIMD2(rng.next()*560-280,rng.next()*380-190)
            let hi = lo + SIMD2(rng.next()*150,rng.next()*80)
            let m = Field.requiredLooks(minimum:lo,maximum:hi)!
            for ix in 0...8 { for iz in 0...8 {
                let p = lo+(hi-lo)*SIMD2(Double(ix)/8,Double(iz)/8)
                let s = sample(p), w = s.weights
                check(w.min()>=0 && w.max()<=1 && near(w.x+w.y+w.z,1),"weight")
                for i in 0..<3 where w[i] > 0 { check(m.contains(id:ids[i]),"streaming missed needed material") }
                check(s.look.groundTintRoughness.w >= 0.51999 && s.look.groundTintRoughness.w <= 0.85001 &&
                      s.look.skyFillWetness.w >= 0.06999 && s.look.skyFillWetness.w <= 0.48001 &&
                      s.look.fogTintDensity.w > 0, "invalid interpolation")
                inspected += 1
            } }
        }
        check(Field.requiredLooks(minimum: .init(-300,-180),maximum:.init(300,180))?.rawValue == 7,"world-span residency")
        for x in [Double.nan,.infinity,-.infinity,1_000_001,-1_000_001] {
            check(Field.sample(xz:.init(x,0)) == nil && Field.sample(xz:.init(0,x)) == nil,"bad coordinate accepted")
            check(Field.requiredLooks(minimum: .zero, maximum:.init(0,x)) == nil,"bad bounds accepted")
        }
        check(Field.requiredLooks(minimum: .zero, maximum: .init(-1,1)) == nil,"reversed box")
        check(Field.sample(xz:.init(1_000_000,-1_000_000)) != nil,"finite domain endpoint")
        let iterations = 500_000
        var checkSum: Double = 0
        let start = DispatchTime.now().uptimeNanoseconds
        for i in 0..<iterations {
            let p = route[i % route.count]
            let s = sample(p)
            checkSum += Double(s.look.fogTintDensity.z + s.look.groundTintRoughness.w
                              + s.look.skyFillWetness.x) + s.weights.y
        }
        let ns = DispatchTime.now().uptimeNanoseconds - start
        check(checkSum.isFinite && checkSum > 0, "benchmark dead path")
        print("PASS \(assertions) assertions; \(route.count) route poses, \(activeLower)/\(activeUpper) transition poses; \(inspected) cell coverage probes; 4,369 paired boundary samples")
        print("Optimized host \(iterations) look+weight samples, \(Double(ns)/Double(iterations)) ns/sample, checksum \(checkSum). Not device FPS.")
    }
}
