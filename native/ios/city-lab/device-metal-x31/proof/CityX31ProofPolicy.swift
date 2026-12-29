import Foundation

/// A pure fail-closed policy used by the actual device entry and by portable
/// negative controls. Booleans are obtained from compile-time/OS/Metal checks
/// in the runner, never provided by UI or an external caller.
enum CityX31ProofFault: String, Error {
    case unsupportedPlatform, notPhone, macHosted, nonAppleDevice, virtualOrForeignDevice
    case deviceUnavailable, foreignDevice, runAlreadyActive, invalidFixture, sourceMismatch
    case invalidLibrary, invalidCounts, invalidImage, nonTerrainMissing, acceptedTargetChanged
    case rejectedCaseAccepted, wrongRejection, redrawMismatch, invalidMilestones, resourceFailure
}
struct CityX31DeviceProofError: LocalizedError {
    let phase,code:String
    let completedPhases:[String]
    let elapsedSeconds:Double
    var errorDescription:String? {
        "iPhone offscreen qualification stopped at \(phase): \(code)."
    }
}

enum CityX31ProofPolicy {
    static let sourceSHA256="a16f757d7bfdbaee0a0af9cce89b4776088702bb046d54fc77705f5fa1d7c257"
    static let fixtureSHA256="f84440e70c689cfe6663e40ac87b90209ec6845b8ba862dee63e529dc3279405"
    static let archiveSHA256="e322cd058eba99da77efa2544ba5ca86b6b200b4bc2af0525072359c23895725"
    static let sourceRevision="5d41369275626990abbf399d1ba007d9dbe117d7"
    static let sourceTree="88faaf8dede27e13b230ab3d91099f5150956c21"
    static let width=852,height=393
    static let drawCounts=[3,2,15,1]
    static let requiredNegativeChecks=["staleEncodedTicket","staleFrame","foreignFrame",
        "wrongDepthDimensions","unchangedAcceptedPixels","identicalRedraw"]
    static func requireDevice(physicalIOSBuild:Bool,phone:Bool,onMac:Bool,
                              appleFamily:Bool,deviceName:String,defaultIdentity:Bool)throws {
        guard physicalIOSBuild else{throw CityX31ProofFault.unsupportedPlatform}
        guard phone else{throw CityX31ProofFault.notPhone}
        guard !onMac else{throw CityX31ProofFault.macHosted}
        guard defaultIdentity else{throw CityX31ProofFault.foreignDevice}
        guard appleFamily else{throw CityX31ProofFault.nonAppleDevice}
        let name=deviceName.trimmingCharacters(in:.whitespacesAndNewlines).lowercased()
        // Device name alone is not hardware evidence. Refuse obvious
        // virtual/software strings and foreign vendor names; require actual
        // device-family and iPhone OS checks independently.
        guard (7...96).contains(name.utf8.count),
            name.hasPrefix("apple"),name.contains("gpu"),
            !["software","virtual","paravirtual","simulator","swiftshader","emulator","mock","remote"].contains(where:{name.contains($0)})
        else{throw CityX31ProofFault.virtualOrForeignDevice}
    }
    static func requireDrawCounts(_ counts:[Int])throws {
        guard counts==drawCounts else{throw CityX31ProofFault.invalidCounts}
    }
    static func requireNegativeChecks(_ checks:[String])throws->[String] {
        guard checks.count==requiredNegativeChecks.count,Set(checks)==Set(requiredNegativeChecks)
        else{throw CityX31ProofFault.invalidMilestones}
        return requiredNegativeChecks
    }
    struct ImageMetrics:Equatable {let covered,colors:Int}
    static func metrics(_ bgra:Data,width w:Int,height h:Int)throws->ImageMetrics {
        guard w==width,h==height,bgra.count==w*h*4 else{throw CityX31ProofFault.invalidImage}
        var covered=0,colors=Set<UInt32>()
        bgra.withUnsafeBytes { bytes in
            let raw=bytes.bindMemory(to:UInt8.self)
            for i in stride(from:0,to:raw.count,by:4) where raw[i+3]>0 {
                covered+=1
                colors.insert(UInt32(raw[i]) | (UInt32(raw[i+1])<<8) | (UInt32(raw[i+2])<<16))
            }
        }
        guard covered>1000,colors.count>100 else{throw CityX31ProofFault.invalidImage}
        return .init(covered:covered,colors:colors.count)
    }
    /// Compare the coordinator's tightly packed BGRA with the independent
    /// Metal readback's 256-byte-aligned row buffer. Actual alpha bytes,
    /// including transparent/uncovered pixels, are included and never changed.
    static func changedPixels(_ accepted:Data, _ reference:Data,rowBytes:Int,width w:Int,height h:Int)throws->Int {
        guard w==width,h==height,accepted.count==w*h*4,
            rowBytes>=4*w,rowBytes <= (4*w+255),rowBytes%256==0,
            reference.count==rowBytes*h else{throw CityX31ProofFault.invalidImage}
        var changed=0
        accepted.withUnsafeBytes { aa in
            reference.withUnsafeBytes { bb in
                let a=aa.bindMemory(to:UInt8.self),b=bb.bindMemory(to:UInt8.self)
                for y in 0..<h {for x in 0..<w {
                    let i=4*(y*w+x),j=y*rowBytes+4*x
                    if a[i] != b[j] || a[i+1] != b[j+1] || a[i+2] != b[j+2] || a[i+3] != b[j+3] {changed+=1}
                }}
            }
        }
        return changed
    }
    static func requireNonTerrain(_ changed:Int)throws {
        guard changed>20,changed<=width*height else{throw CityX31ProofFault.nonTerrainMissing}
    }
    static func requireUnchanged(_ changed:Int)throws {
        guard changed==0 else{throw CityX31ProofFault.acceptedTargetChanged}
    }
    static func requireIdentical(_ old:Data,_ new:Data)throws {
        guard old.count==width*height*4,new==old else{throw CityX31ProofFault.redrawMismatch}
    }
}

/// A result is constructed only at the end of the actual iPhone proof path.
/// No direct public setters, FPS, presentation receipt, or session authority.
struct CityX31DeviceProofResult {
    let report:String
    let bgra:Data
    let width,height:Int
    let pixelSHA256:String
    let elapsedSeconds:Double
    let terrainDraws,movingTrafficDraws,streetOpaqueDraws,streetGlowDraws:Int
    let coveredPixels,distinctColors,nonTerrainPixels:Int
    let negativeChecks:[String]
}
