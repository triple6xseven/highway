import Foundation
private enum Failure:Error{case mismatch}
@main private enum Checks {
    static func main()throws{
        let lines=try String(contentsOfFile:CommandLine.arguments[1],encoding:.utf8).split(separator:"\n")
        var count=0,systemMismatch=0,actualMismatch=0
        for line in lines{
            let v=line.split(separator:" ")
            let words=v.prefix(3).map{UInt64($0,radix:16)!}
            let x=Double(bitPattern:words[0]),y=Node24RelaxationExp.evaluate(x)
            let k=1-y
            guard y.bitPattern==words[1],k.bitPattern==words[2] else{
                print("X37_EXP_MISMATCH",line,String(y.bitPattern,radix:16),String(k.bitPattern,radix:16));throw Failure.mismatch
            }
            if exp(x).bitPattern != words[1]{
                systemMismatch+=1
                if v[3]=="actual"{actualMismatch+=1}
            }
            count+=1
        }
        for x in [Double.nan,.infinity,-.infinity,Double.leastNonzeroMagnitude,1,-64.000001,-100000]{
            guard Node24RelaxationExp.evaluate(x).isNaN else{throw Failure.mismatch}
        }
        print("X37_EXP_PASS cases=\(count) systemExpMismatch=\(systemMismatch) actualUniqueSystemMismatch=\(actualMismatch) invalid=7")
    }
}
