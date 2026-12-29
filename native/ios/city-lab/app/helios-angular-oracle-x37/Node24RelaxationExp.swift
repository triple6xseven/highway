// Adapted from fdlibm (http://www.netlib.org/fdlibm).
// ====================================================
// Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
// Developed at SunSoft, a Sun Microsystems, Inc. business.
// Permission to use, copy, modify, and distribute this
// software is freely granted, provided that this notice
// is preserved.
// ====================================================
// Modifications: Copyright 2016 the V8 project authors. All rights reserved.
// BSD-3-Clause; see native/ios/core/physics/math/V8-LICENSE.txt.
// Source: Node v24.24.0 deps/v8/src/base/ieee754.cc, exp(double),
// SHA-256 1bf999809d4c4c1d31ad5ff3578d32614796f159e08b9e7782560d017721a0c2.
// This is the finite nonpositive normal-exponent subset, NOT arbitrary
// transcendental support or a claim about Apple/Darwin math.
enum Node24RelaxationExp {
    @inline(__always) static func evaluate(_ value:Double)->Double {
        // Original City stock validation limits |u|,|w| <= 500 and |yawRate|<=100.
        // Wheelbase=2.705, frontWeight=.465, mass=1345. Even the loose
        // bound |projected axle-u|<=2*500+2.705*100 <1271 gives
        // dt*|u|/.3082 <35; the true shortest flex length is >.3082.
        // ±0 is accepted; unsupported arguments fail closed as nonfinite.
        guard value.isFinite,value<=0,value>=(-64) else{return .nan}
        var x=value
        let hx=UInt32(truncatingIfNeeded:x.bitPattern>>32)&0x7fff_ffff
        let lnHi=Double(bitPattern:0x3fe62e42fee00000)
        let lnLo=Double(bitPattern:0x3dea39ef35793c76)
        let inv=Double(bitPattern:0x3ff71547652b82fe)
        var hi=0.0,lo=0.0,k=0
        if hx>0x3fd62e42 {
            if hx<0x3ff0a2b2{hi=x-(-lnHi);lo = -lnLo;k = -1}
            else {
                k=Int(inv*x-0.5)
                let n=Double(k)
                hi=x-n*lnHi;lo=n*lnLo
            }
            x=hi-lo
        }else if hx<0x3e300000 {
            return 1+x
        }
        let p1=Double(bitPattern:0x3fc555555555553e),p2=Double(bitPattern:0xbf66c16c16bebd93)
        let p3=Double(bitPattern:0x3f11566aaf25de2c),p4=Double(bitPattern:0xbebbbd41c5d26bf1),p5=Double(bitPattern:0x3e66376972bea4d0)
        let t=x*x
        let c=x-t*(p1+t*(p2+t*(p3+t*(p4+t*p5))))
        if k==0{return 1-((x*c)/(c-2)-x)}
        let y=1-((lo-(x*c)/(2-c))-hi)
        return y*Double(bitPattern:UInt64(k+1023)<<52)
    }
}
