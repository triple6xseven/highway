import Foundation
@main enum WetHostReferenceChecks{
    static func main()throws{
        let a=CommandLine.arguments;guard a.count==4 else{throw WetProbeFailure.layout}
        let p=try WetProbeReference.load(probeURL:URL(fileURLWithPath:a[1]),proofURL:URL(fileURLWithPath:a[2]),roughURL:URL(fileURLWithPath:a[3]))
        let result=try p.check(p.reference)
        print("X38_SWIFT_REFERENCE points=\(p.probes.count) sourceActive=\(result.originalActive) sampleMax=\(result.sampleMax) arithmeticMax=\(result.arithmeticMax)")
    }
}
