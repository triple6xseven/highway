// Adapted from fdlibm (http://www.netlib.org/fdlibm).
// ====================================================
// Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
// Developed at SunSoft, a Sun Microsystems, Inc. business.
// Permission to use, copy, modify, and distribute this
// software is freely granted, provided that this notice
// is preserved.
// ====================================================
// Modifications: Copyright 2016 the V8 project authors. All rights reserved.
// BSD-3-Clause, see math/V8-LICENSE.txt (preserve in source and binary distributions).
// Exact bounded Swift adaptation of Node v24.24.0's deps/v8/src/base/ieee754.cc,
// SHA256 1bf999809d4c4c1d31ad5ff3578d32614796f159e08b9e7782560d017721a0c2.
// The separately rounded x64 V8 reference is named intentionally. This is
// NOT host-selected Apple/Darwin math, correctly-rounded real-angle math,
// a Safari/WebKit claim, or a new handling model. The default stays platform.
import Foundation

enum PassReferenceTrig: Equatable {
    case platform
    case node24LinuxX64

    @inline(__always) func sin(_ x:Double)->Double {self == .platform ? Foundation.sin(x):PinnedNode24Trig.sin(x)}
    @inline(__always) func cos(_ x:Double)->Double {self == .platform ? Foundation.cos(x):PinnedNode24Trig.cos(x)}
    @inline(__always) func atan(_ x:Double)->Double {self == .platform ? Foundation.atan(x):PinnedNode24Trig.atan(x)}
    @inline(__always) func atan2(_ y:Double,_ x:Double)->Double {self == .platform ? Foundation.atan2(y,x):PinnedNode24Trig.atan2(y,x)}
}

/// The physics call sites are bounded: route phase*13 < 26π, road-body and
/// steering angles within their existing finite validators, and ordinary
/// road-centre integration rotations far smaller than 128 radians. Do not
/// fake large argument reduction by falling back to platform trig. Invalid
/// or unqualified arguments return NaN, which existing candidate guards
/// refuse atomically. No FMA or cross-statement reassociation is introduced.
private enum PinnedNode24Trig {
    private static let pi4 = Double(bitPattern:0x3FE921FB54442D18)
    private static let pi2 = Double(bitPattern:0x3FF921FB54442D18)
    private static let pi = Double(bitPattern:0x400921FB54442D18)
    private static let piLow = Double(bitPattern:0x3CA1A62633145C07)
    private static let invPIO2 = Double(bitPattern:0x3FE45F306DC9C883)
    private static let p1 = Double(bitPattern:0x3FF921FB54400000)
    private static let p1t = Double(bitPattern:0x3DD0B4611A626331)
    private static let p2 = Double(bitPattern:0x3DD0B4611A600000)
    private static let p2t = Double(bitPattern:0x3BA3198A2E037073)
    private static let p3 = Double(bitPattern:0x3BA3198A2E000000)
    private static let p3t = Double(bitPattern:0x397B839A252049C1)
    private static let multiples:[UInt32] = [
        0x3FF921FB,0x400921FB,0x4012D97C,0x401921FB,0x401F6A7A,0x4022D97C,0x4025FDBB,0x402921FB,
        0x402C463A,0x402F6A7A,0x4031475C,0x4032D97C,0x40346B9C,0x4035FDBB,0x40378FDB,0x403921FB,
        0x403AB41B,0x403C463A,0x403DD85A,0x403F6A7A,0x40407E4C,0x4041475C,0x4042106C,0x4042D97C,
        0x4043A28C,0x40446B9C,0x404534AC,0x4045FDBB,0x4046C6CB,0x40478FDB,0x404858EB,0x404921FB
    ]
    @inline(__always) private static func hi(_ x:Double)->UInt32 {UInt32(truncatingIfNeeded:x.bitPattern>>32)&0x7FFF_FFFF}
    @inline(__always) private static func neg(_ x:Double)->Bool {(x.bitPattern>>63) != 0}

    /// Original __ieee754_rem_pio2 small and medium argument reduction.
    /// No large-argument branch is needed in this explicitly bounded solver.
    private static func reduced(_ x:Double)->(n:Int,head:Double,tail:Double) {
        let ix=hi(x),negative=neg(x)
        if ix<=0x3FE921FB {return (0,x,0)}
        if ix<0x4002D97C {
            var z=negative ? x+p1:x-p1
            if ix != 0x3FF921FB {
                let a=negative ? z+p1t:z-p1t
                return (negative ? -1:1,a,negative ? (z-a)+p1t:(z-a)-p1t)
            }
            z=negative ? z+p2:z-p2
            let a=negative ? z+p2t:z-p2t
            return (negative ? -1:1,a,negative ? (z-a)+p2t:(z-a)-p2t)
        }
        var t=abs(x)
        let n=Int(t*invPIO2+0.5),fn=Double(n)
        var r=t-fn*p1,w=fn*p1t,a=r-w
        if !(n<32 && ix != multiples[n-1]) {
            let j=Int(ix>>20)
            if j-Int((hi(a)>>20)&0x7FF)>16 {
                t=r;w=fn*p2;r=t-w;w=fn*p2t-((t-r)-w);a=r-w
                if j-Int((hi(a)>>20)&0x7FF)>49 {
                    t=r;w=fn*p3;r=t-w;w=fn*p3t-((t-r)-w);a=r-w
                }
            }
        }
        let tail=(r-a)-w
        return negative ? (-n,-a,-tail):(n,a,tail)
    }

    private static func kernelCos(_ x:Double,_ y:Double)->Double {
        let ix=hi(x)
        if ix<0x3E400000 {return 1}
        let c1=Double(bitPattern:0x3FA555555555554C),c2=Double(bitPattern:0xBF56C16C16C15177)
        let c3=Double(bitPattern:0x3EFA01A019CB1590),c4=Double(bitPattern:0xBE927E4F809C52AD)
        let c5=Double(bitPattern:0x3E21EE9EBDB4B1C4),c6=Double(bitPattern:0xBDA8FAE9BE8838D4)
        let z=x*x,r=z*(c1+z*(c2+z*(c3+z*(c4+z*(c5+z*c6)))))
        if ix<0x3FD33333 {return 1-(0.5*z-(z*r-x*y))}
        let qx=ix>0x3FE90000 ? 0.28125:Double(bitPattern:UInt64(ix-0x00200000)<<32)
        let iz=0.5*z-qx,a=1-qx
        return a-(iz-(z*r-x*y))
    }

    private static func kernelSin(_ x:Double,_ y:Double,_ tail:Bool)->Double {
        if hi(x)<0x3E400000 {return x}
        let s1=Double(bitPattern:0xBFC5555555555549),s2=Double(bitPattern:0x3F8111111110F8A6)
        let s3=Double(bitPattern:0xBF2A01A019C161D5),s4=Double(bitPattern:0x3EC71DE357B1FE7D)
        let s5=Double(bitPattern:0xBE5AE5E68A2B9CEB),s6=Double(bitPattern:0x3DE5D93A5ACFD57C)
        let z=x*x,v=z*x,r=s2+z*(s3+z*(s4+z*(s5+z*s6)))
        return tail ? x-((z*(0.5*y-v*r)-y)-v*s1):x+v*(s1+z*r)
    }

    static func sin(_ x:Double)->Double {
        guard x.isFinite,abs(x)<=128 else {return .nan}
        if hi(x)<=0x3FE921FB {return kernelSin(x,0,false)}
        let (n,a,b)=reduced(x)
        switch n&3 {case 0:return kernelSin(a,b,true);case 1:return kernelCos(a,b);case 2:return -kernelSin(a,b,true);default:return -kernelCos(a,b)}
    }
    static func cos(_ x:Double)->Double {
        guard x.isFinite,abs(x)<=128 else {return .nan}
        if hi(x)<=0x3FE921FB {return kernelCos(x,0)}
        let (n,a,b)=reduced(x)
        switch n&3 {case 0:return kernelCos(a,b);case 1:return -kernelSin(a,b,true);case 2:return -kernelCos(a,b);default:return kernelSin(a,b,true)}
    }

    private static let atanHigh:[Double] = ([0x3FDDAC670561BB4F,0x3FE921FB54442D18,0x3FEF730BD281F69B,0x3FF921FB54442D18] as [UInt64]).map{Double(bitPattern:$0)}
    private static let atanLow:[Double] = ([0x3C7A2B7F222F65E2,0x3C81A62633145C07,0x3C7007887AF0CBBD,0x3C91A62633145C07] as [UInt64]).map{Double(bitPattern:$0)}
    private static let atanCoefficients:[Double] = ([
        0x3FD555555555550D,0xBFC999999998EBC4,0x3FC24924920083FF,0xBFBC71C6FE231671,
        0x3FB745CDC54C206E,0xBFB3B0F2AF749A6D,0x3FB10D66A0D03D51,0xBFADDE2D52DEFD9A,
        0x3FA97B4B24760DEB,0xBFA2B4442C6A6C2F,0x3F90AD3AE322DA11] as [UInt64]).map{Double(bitPattern:$0)}

    /// Same separately-rounded atan/atan2 source algorithm as the prior
    /// isolated pinned-angle investigation. No contracted ARM variant is
    /// selected by the host; Apple qualification must compare actual JS.
    static func atan(_ value:Double)->Double {
        let ix=hi(value),negative=neg(value)
        if ix>=0x44100000 {
            if value.isNaN {return value+value}
            return negative ? -atanHigh[3]-atanLow[3]:atanHigh[3]+atanLow[3]
        }
        var x=value
        let id:Int
        if ix<0x3FDC0000 {
            if ix<0x3E400000 {return x}
            id = -1
        }else{
            x=abs(x)
            if ix<0x3FF30000 {
                if ix<0x3FE60000 {id=0;x=(2*x-1)/(2+x)}
                else {id=1;x=(x-1)/(x+1)}
            }else if ix<0x40038000 {id=2;x=(x-1.5)/(1+1.5*x)}
            else {id=3;x = -1/x}
        }
        let z=x*x,w=z*z,a=atanCoefficients
        let s1=z*(a[0]+w*(a[2]+w*(a[4]+w*(a[6]+w*(a[8]+w*a[10])))))
        let s2=w*(a[1]+w*(a[3]+w*(a[5]+w*(a[7]+w*a[9]))))
        if id<0 {return x-x*(s1+s2)}
        let result=atanHigh[id]-((x*(s1+s2)-atanLow[id])-x)
        return negative ? -result:result
    }
    static func atan2(_ y:Double,_ x:Double)->Double {
        if x.isNaN||y.isNaN {return x+y}
        if x.bitPattern==0x3FF0000000000000 {return atan(y)}
        let tiny=1.0e-300,yn=neg(y),xn=neg(x)
        var m=(xn ? 2:0)|(yn ? 1:0)
        if y==0 {switch m {case 0,1:return y;case 2:return pi+tiny;default:return -pi-tiny}}
        if x==0 {return yn ? -pi2-tiny:pi2+tiny}
        if x.isInfinite {
            if y.isInfinite {switch m {case 0:return pi4+tiny;case 1:return -pi4-tiny;case 2:return 3*pi4+tiny;default:return -3*pi4-tiny}}
            switch m {case 0:return 0;case 1:return -0.0;case 2:return pi+tiny;default:return -pi-tiny}
        }
        if y.isInfinite {return yn ? -pi2-tiny:pi2+tiny}
        let k=(Int(hi(y))-Int(hi(x)))>>20,z:Double
        if k>60 {z=pi2+0.5*piLow;m &= 1}
        else if xn&&k < -60 {z=0}
        else {z=atan(abs(y/x))}
        switch m {case 0:return z;case 1:return -z;case 2:return pi-(z-piLow);default:return (z-piLow)-pi}
    }
}
