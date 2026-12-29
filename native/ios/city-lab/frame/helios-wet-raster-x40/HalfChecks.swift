// Actual Linux Swift Float16 conversion is the independent all-bit reference.
// This test is intentionally not compiled on Intel macOS.
@main enum HalfChecks {
    static func main() {
        var n=0
        for x in UInt16.min...UInt16.max {
            let expected=Float(Float16(bitPattern:x)),actual=rasterHalfValue(x)
            precondition(actual.bitPattern==expected.bitPattern,"half bit pattern \(x) differs: \(actual.bitPattern) vs \(expected.bitPattern)")
            n+=1
        }
        precondition(n==65536)
        print("X40_HALF_REFERENCE_PASS all \(n) exact Float32 bit patterns including signed zero, subnormals, infinities and NaNs")
    }
}
