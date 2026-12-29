/// Decode actual rgba16Float readback without the Float16 initializer, which
/// is unavailable on Intel macOS Swift. Preserve signed zero, finite words,
/// infinities and the NaN payload/sign (quieting signaling NaN as Float
/// conversion does). Rendering and comparison limits are unchanged.
@inline(__always) func rasterHalfValue(_ word:UInt16)->Float {
    let x=UInt32(word),sign=(x & 0x8000)<<16,exponent=(x>>10)&31
    var fraction=x&1023
    if exponent==0 {
        if fraction==0{return Float(bitPattern:sign)}
        var e:UInt32=113
        while fraction&1024==0{fraction <<= 1;e -= 1}
        return Float(bitPattern:sign | (e<<23) | ((fraction&1023)<<13))
    }
    if exponent==31{
        return Float(bitPattern:sign | 0x7f800000 | (fraction<<13) | (fraction==0 ? 0:0x00400000))
    }
    return Float(bitPattern:sign | ((exponent+112)<<23) | (fraction<<13))
}
