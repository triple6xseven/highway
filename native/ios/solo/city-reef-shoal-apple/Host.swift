import Foundation
@main @MainActor enum ShoalPortableHost {
    static func main()throws{
        let a=CommandLine.arguments;try need(a.count==3,"exact source capsule and asset")
        let b=try Data(contentsOf:URL(fileURLWithPath:a[1])),asset=try Data(contentsOf:URL(fileURLWithPath:a[2]))
        let cap=try ShoalCapsule.decode(b),pack=try CityReefShoalPack.original(asset),p=try RecordedShoalPlan.prepare(cap,pack)
        let n=try ShoalProbeLedgerChecks.run()
        var tampered=b;tampered[4]^=0x40
        var denied=0;do{_=try ShoalCapsule.decode(tampered)}catch{denied+=1}
        try need(denied==1,"tampered capsule refused")
        for r in p{
            print("SHOAL_COMPACT_NATIVE \(r.sample.key) count=\(r.sample.count) bytes=\(r.nativeRows.count) exact=\(r.exactMatrixWords) cancellation=\(r.nearZeroWords) max=\(r.nearZeroResidual) nativeSHA=\(CityArchiveDigest.hex(r.nativeRows)) sourceSHA=\(CityArchiveDigest.hex(r.sample.originalMatrix)) uniformSHA=\(CityArchiveDigest.hex(r.nativeUniformBytes))")
        }
        print("SHOAL_COMPACT_PORTABLE_PASS prefixes=\(cap.frames.count) samples=\(p.count) exactWords=\(p.reduce(0){$0+$1.exactMatrixWords}) cancellationWords=\(p.reduce(0){$0+$1.nearZeroWords}) pureRingDenials=\(n) tamperDenied=\(denied) actualGPU=false")
    }
}
