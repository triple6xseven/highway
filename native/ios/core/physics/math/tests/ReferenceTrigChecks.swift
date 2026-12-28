import Foundation

@main
enum ReferenceTrigChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }
    static func main() throws {
        let oracle=try String(contentsOfFile:CommandLine.arguments[1],encoding:.utf8)
        let reference=PassReferenceTrig.node24LinuxX64
        let platform=PassReferenceTrig.platform
        let witness=Double(bitPattern:0x3fc0436531b767c8)
        guard reference.cos(witness).bitPattern == 0x3fefbdf72985d9e2,
              platform.cos(witness).bitPattern == Foundation.cos(witness).bitPattern,
              reference.sin(128.nextUp).isNaN,reference.cos(-128.nextUp).isNaN,
              reference.sin(Double.infinity).isNaN,reference.cos(Double.nan).isNaN else {
            throw Failure("retained first divergence, default, or bounded-domain witness")
        }
        func value(_ word: Substring) -> Double {
            word == "nan" ? .nan : Double(bitPattern:UInt64(word,radix:16)!)
        }
        var counts=[String:Int](),platformDifferences=0
        for line in oracle.split(separator:"\n") {
            let words=line.split(separator:" "),op=String(words[0])
            let x=value(words[1]),y=value(words[2]),expected=value(words[3])
            let actual:Double,baseline:Double
            switch op {
            case "sin":actual=reference.sin(x);baseline=platform.sin(x)
            case "cos":actual=reference.cos(x);baseline=platform.cos(x)
            case "atan":actual=reference.atan(x);baseline=platform.atan(x)
            case "atan2":actual=reference.atan2(x,y);baseline=platform.atan2(x,y)
            default:throw Failure("unknown operation")
            }
            guard actual.bitPattern == expected.bitPattern || (actual.isNaN && expected.isNaN) else {
                throw Failure("\(op) input=\(words[1]),\(words[2]) actual=\(String(actual.bitPattern,radix:16)) expected=\(words[3])")
            }
            if baseline.bitPattern != expected.bitPattern && !(baseline.isNaN && expected.isNaN) { platformDifferences += 1 }
            counts[op,default:0]+=1
        }
        guard counts.values.reduce(0,+)>60000,counts.count==4 else {throw Failure("insufficient direct corpus")}
        print("NATIVE_PINNED_REFERENCE_BITS_PASS",counts.sorted{$0.key<$1.key},"platformDifferences=\(platformDifferences)")
    }
}
