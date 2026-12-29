import Foundation
@main @MainActor enum CityX31ProofPolicyChecks {
    static func main()throws {
        typealias P=CityX31ProofPolicy
        typealias F=CityX31ProofFault
        struct Failure:Error {let message:String}
        var denials=0
        func require(_ yes:Bool,_ what:String)throws {if !yes{throw Failure(message:what)}}
        func rejects(_ code:F,_ action:()throws->Void)throws {
            do {try action();throw Failure(message:"accepted \(code)")}
            catch let f as F {try require(f==code,"wrong denial \(f) expected \(code)");denials+=1}
        }
        // Synthetic policy fixture only, cannot grant actual Metal authority.
        func device(_ physical:Bool=true,_ phone:Bool=true,_ mac:Bool=false,_ family:Bool=true,
                    _ name:String="Apple A17 Pro GPU",_ identity:Bool=true)throws {
            try P.requireDevice(physicalIOSBuild:physical,phone:phone,onMac:mac,appleFamily:family,
                 deviceName:name,defaultIdentity:identity)
        }
        try device()
        try rejects(.unsupportedPlatform){try device(false)}
        try rejects(.notPhone){try device(true,false)}
        try rejects(.macHosted){try device(true,true,true)}
        try rejects(.nonAppleDevice){try device(true,true,false,false)}
        try rejects(.foreignDevice){try device(true,true,false,true,"Apple A17 Pro GPU",false)}
        for name in ["Apple Paravirtualized Graphics Device","Apple GPU Software Renderer",
            "Apple SwiftShader GPU","Apple GPU simulator","Apple GPU virtual","Intel GPU","Apple mock GPU",""] {
            try rejects(.virtualOrForeignDevice){try device(true,true,false,true,name)}
        }
        try P.requireDrawCounts(P.drawCounts)
        for i in 0..<4 {
            var bad=P.drawCounts;bad[i]+=1
            try rejects(.invalidCounts){try P.requireDrawCounts(bad)}
        }
        try rejects(.invalidCounts){try P.requireDrawCounts([3,2,15])}
        try require(try P.requireNegativeChecks(Array(P.requiredNegativeChecks.reversed()))==P.requiredNegativeChecks,"canonical report ordering")
        var duplicate=P.requiredNegativeChecks;duplicate[1]=duplicate[0]
        try rejects(.invalidMilestones){_=try P.requireNegativeChecks(duplicate)}
        try rejects(.invalidMilestones){_=try P.requireNegativeChecks(Array(P.requiredNegativeChecks.dropLast()))}
        try rejects(.invalidMilestones){_=try P.requireNegativeChecks(P.requiredNegativeChecks+["unsupported"])}
        let w=P.width,h=P.height,row=(4*w+255) & ~255
        var image=Data(repeating:0,count:w*h*4)
        for i in 0..<2000 {
            image[i*4]=UInt8(i%256);image[i*4+1]=UInt8((i/2)%256);image[i*4+2]=77;image[i*4+3]=255
        }
        let metrics=try P.metrics(image,width:w,height:h)
        try require(metrics.covered==2000&&metrics.colors>100,"actual sample shape")
        try rejects(.invalidImage){_=try P.metrics(Data(image.dropLast()),width:w,height:h)}
        try rejects(.invalidImage){_=try P.metrics(image,width:w-1,height:h)}
        let blank=Data(repeating:0,count:image.count)
        try rejects(.invalidImage){_=try P.metrics(blank,width:w,height:h)}
        var padded=Data(repeating:83,count:row*h)
        for y in 0..<h {padded.replaceSubrange(y*row..<y*row+4*w,with:image[y*4*w..<(y+1)*4*w])}
        let unchanged=try P.changedPixels(image,padded,rowBytes:row,width:w,height:h)
        try P.requireUnchanged(unchanged)
        try rejects(.invalidImage){_=try P.changedPixels(image,padded,rowBytes:row-1,width:w,height:h)}
        try rejects(.invalidImage){_=try P.changedPixels(image,Data(padded.dropLast()),rowBytes:row,width:w,height:h)}
        for i in 0..<20{padded[i*4+3]^=1}
        let twenty=try P.changedPixels(image,padded,rowBytes:row,width:w,height:h)
        try require(twenty==20,"raw alpha differences preserved")
        try rejects(.nonTerrainMissing){try P.requireNonTerrain(twenty)}
        try rejects(.acceptedTargetChanged){try P.requireUnchanged(twenty)}
        padded[20*4+3]^=1
        let twentyOne=try P.changedPixels(image,padded,rowBytes:row,width:w,height:h)
        try require(twentyOne==21,"21 changed pixels")
        try P.requireNonTerrain(twentyOne)
        try P.requireIdentical(image,image)
        var damaged=image;damaged[17]^=1
        try rejects(.redrawMismatch){try P.requireIdentical(image,damaged)}
        // Actual runner entry on Linux: cannot simulate capability by calling
        // the pure policy with accepting booleans. On macOS host likewise.
        #if !os(iOS) || targetEnvironment(simulator) || targetEnvironment(macCatalyst)
        var progress=[String]()
        do {
            _=try CityX31DeviceProofRunner.run(progress:{progress.append($0)})
            throw Failure(message:"nonphysical runner returned proof")
        } catch let error as CityX31DeviceProofError {
            try require(error.code=="unsupportedPlatform"&&error.phase=="deviceCapability"&&error.completedPhases.isEmpty,
                 "actual runner unsupported platform")
            try require(progress==["deviceCapability"],"no source or GPU side effects")
            denials+=1
        }
        #endif
        print("X31_PROOF_POLICY_PASS denials=\(denials) synthetic policy/image controls; actual unsupported-host runner refused, no Metal evidence")
    }
}
