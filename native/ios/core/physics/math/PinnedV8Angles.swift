// The following is adapted from fdlibm (http://www.netlib.org/fdlibm).
//
// ====================================================
// Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
//
// Developed at SunSoft, a Sun Microsystems, Inc. business.
// Permission to use, copy, modify, and distribute this
// software is freely granted, provided that this notice
// is preserved.
// ====================================================
//
// The original source code covered by the above license above has been
// modified significantly by Google Inc.
// Copyright 2016 the V8 project authors. All rights reserved.
// See V8-LICENSE in this directory (BSD-3-Clause).
//
// Swift translation of ONLY atan/atan2 in Node v24.24.0's
// deps/v8/src/base/ieee754.cc (V8 13.6.233.17-node.66), SHA256:
// 1bf999809d4c4c1d31ad5ff3578d32614796f159e08b9e7782560d017721a0c2
//
// DEVELOPMENT PROPOSAL, not used by the app or any existing solver.
// This mirrors the arithmetic of the pinned JavaScript reference, not a
// claim of correctly-rounded mathematical atan2 or other browser engines.

/// The exact source binary64 constants and reduction boundaries. The
/// existing public entry points retain the Linux x64 separate-rounding
/// reference. The separately named Mac ARM64 V8 reference below explicitly
/// selects only the observed within-expression contractions. No automatic
/// host/device selection, system atan/atan2, fitted constant or clamp.
/// Round-to-nearest binary64 operations are assumed. C exception flags and
/// NaN payload are not part of JavaScript's Number result contract.
enum PinnedV8Angles {
    private static let atanHigh: [Double] = [
        Double(bitPattern: 0x3FDDAC670561BB4F),
        Double(bitPattern: 0x3FE921FB54442D18),
        Double(bitPattern: 0x3FEF730BD281F69B),
        Double(bitPattern: 0x3FF921FB54442D18)
    ]
    private static let atanLow: [Double] = [
        Double(bitPattern: 0x3C7A2B7F222F65E2),
        Double(bitPattern: 0x3C81A62633145C07),
        Double(bitPattern: 0x3C7007887AF0CBBD),
        Double(bitPattern: 0x3C91A62633145C07)
    ]
    private static let coeff: [Double] = [
        Double(bitPattern: 0x3FD555555555550D),
        Double(bitPattern: 0xBFC999999998EBC4),
        Double(bitPattern: 0x3FC24924920083FF),
        Double(bitPattern: 0xBFBC71C6FE231671),
        Double(bitPattern: 0x3FB745CDC54C206E),
        Double(bitPattern: 0xBFB3B0F2AF749A6D),
        Double(bitPattern: 0x3FB10D66A0D03D51),
        Double(bitPattern: 0xBFADDE2D52DEFD9A),
        Double(bitPattern: 0x3FA97B4B24760DEB),
        Double(bitPattern: 0xBFA2B4442C6A6C2F),
        Double(bitPattern: 0x3F90AD3AE322DA11)
    ]
    private static let pi4 = Double(bitPattern: 0x3FE921FB54442D18)
    private static let pi2 = Double(bitPattern: 0x3FF921FB54442D18)
    private static let pi = Double(bitPattern: 0x400921FB54442D18)
    private static let piLow = Double(bitPattern: 0x3CA1A62633145C07)
    private static let tiny = 1.0e-300

    @inline(__always)
    private static func highMagnitude(_ x: Double) -> UInt32 {
        UInt32(truncatingIfNeeded: x.bitPattern >> 32) & 0x7FFF_FFFF
    }
    @inline(__always)
    private static func negative(_ x: Double) -> Bool {
        (x.bitPattern & 0x8000_0000_0000_0000) != 0
    }

    static func atan(_ value: Double) -> Double { atan(value, contracted: false) }

    fileprivate static func atan(_ value: Double, contracted: Bool) -> Double {
        let hi = highMagnitude(value), neg = negative(value)
        if hi >= 0x4410_0000 {
            if value.isNaN { return value + value }
            // V8's volatile atanlo addition preserves this operation.
            return neg ? -atanHigh[3] - atanLow[3] : atanHigh[3] + atanLow[3]
        }
        var x = value
        let id: Int
        if hi < 0x3FDC_0000 {
            // The original huge+x comparison only raises an inexact flag;
            // this branch is always true for these finite tiny inputs.
            if hi < 0x3E40_0000 { return x }
            id = -1
        } else {
            x = abs(x)
            if hi < 0x3FF3_0000 {
                if hi < 0x3FE6_0000 {
                    id = 0
                    x = (2 * x - 1) / (2 + x)
                } else {
                    id = 1
                    x = (x - 1) / (x + 1)
                }
            } else if hi < 0x4003_8000 {
                id = 2
                x = (x - 1.5) / (1 + 1.5 * x)
            } else {
                id = 3
                x = -1 / x
            }
        }
        let z = x * x
        let w = z * z
        let a = coeff
        let s1, s2: Double
        if contracted {
            // Mac ARM64 Node 24.24.0's observed per-expression FMA
            // profile: the nested Horner multiply-add pairs contract, but
            // the two final multiplications and their sum round separately.
            // Deliberately do not contract across those source statements.
            let even8 = a[8].addingProduct(w, a[10])
            let even6 = a[6].addingProduct(w, even8)
            let even4 = a[4].addingProduct(w, even6)
            let even2 = a[2].addingProduct(w, even4)
            let even0 = a[0].addingProduct(w, even2)
            let odd7 = a[7].addingProduct(w, a[9])
            let odd5 = a[5].addingProduct(w, odd7)
            let odd3 = a[3].addingProduct(w, odd5)
            let odd1 = a[1].addingProduct(w, odd3)
            s1 = z * even0
            s2 = w * odd1
        } else {
            // Existing separately-rounded fdlibm grouping, unchanged.
            s1 = z * (a[0] + w * (a[2] + w * (a[4] + w * (a[6] + w * (a[8] + w * a[10])))))
            s2 = w * (a[1] + w * (a[3] + w * (a[5] + w * (a[7] + w * a[9]))))
        }
        let sum = s1 + s2
        if id < 0 { return contracted ? x.addingProduct(-x, sum) : x - x * sum }
        let correction = contracted ? (-atanLow[id]).addingProduct(x, sum) : x * sum - atanLow[id]
        let result = atanHigh[id] - (correction - x)
        return neg ? -result : result
    }

    static func atan2(_ y: Double, _ x: Double) -> Double { atan2(y, x, contracted: false) }

    fileprivate static func atan2(_ y: Double, _ x: Double, contracted: Bool) -> Double {
        let ix = highMagnitude(x), iy = highMagnitude(y)
        let xNeg = negative(x), yNeg = negative(y)
        if x.isNaN || y.isNaN { return x + y }
        if x.bitPattern == 0x3FF0_0000_0000_0000 { return atan(y, contracted: contracted) }
        var quadrant = (xNeg ? 2 : 0) | (yNeg ? 1 : 0)
        // Classify signed zeros before infinities, matching the source.
        if y == 0 {
            switch quadrant {
            case 0, 1: return y
            case 2: return pi + tiny
            default: return -pi - tiny
            }
        }
        if x == 0 { return yNeg ? -pi2 - tiny : pi2 + tiny }
        if x.isInfinite {
            if y.isInfinite {
                switch quadrant {
                case 0: return pi4 + tiny
                case 1: return -pi4 - tiny
                case 2: return 3 * pi4 + tiny
                default: return -3 * pi4 - tiny
                }
            }
            switch quadrant {
            case 0: return 0
            case 1: return -0.0
            case 2: return pi + tiny
            default: return -pi - tiny
            }
        }
        if y.isInfinite { return yNeg ? -pi2 - tiny : pi2 + tiny }

        // Signed arithmetic shift of the difference of the STRIPPED high
        // words is essential. It is not simply exponent(y)-exponent(x).
        let k = (Int(iy) - Int(ix)) >> 20
        let z: Double
        if k > 60 {
            z = pi2 + 0.5 * piLow
            quadrant &= 1
        } else if xNeg && k < -60 {
            z = 0
        } else {
            z = atan(abs(y / x), contracted: contracted)
        }
        switch quadrant {
        case 0: return z
        case 1: return -z
        case 2: return pi - (z - piLow)
        default: return (z - piLow) - pi
        }
    }
}

/// Explicit observed reference for the pinned macOS arm64 Node/V8 build.
/// It is not a general Darwin, iOS, Swift, or JavaScriptCore math mode.
/// The host executing this function does not choose its semantics: callers
/// must intentionally choose the named reference under qualification.
/// Never silently route another browser or native game here.
enum PinnedV8MacARM64Angles {
    static func atan(_ value: Double) -> Double { PinnedV8Angles.atan(value, contracted: true) }
    static func atan2(_ y: Double, _ x: Double) -> Double { PinnedV8Angles.atan2(y, x, contracted: true) }
}
