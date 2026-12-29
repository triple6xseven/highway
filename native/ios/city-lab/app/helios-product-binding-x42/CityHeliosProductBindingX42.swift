import Foundation

/// A launch diagnostic, not an edition mode, preference, or visual permit.
/// Only the separately-compiled product graph consults these arguments.
/// Reject ambiguous/reserved-prefix input rather than silently starting
/// the ordinary City when an expanded diagnostic was specifically requested.
enum CityHeliosDiagnosticRequestX42:Equatable {
    case none, route(CityHeliosPreviewRoute), rejected
    static func parse(_ arguments:[String])->Self {
        let options=arguments.filter{$0.hasPrefix("--highway-helios-x42")}
        guard !options.isEmpty else{return .none}
        guard options.count==1 else{return .rejected}
        switch options[0] {
        case "--highway-helios-x42-134":return .route(.heliosNorthWest)
        case "--highway-helios-x42-135":return .route(.heliosNorth)
        default:return .rejected
        }
    }
}

/// The explicit private package is separate from unchanged CityPracticeAssets.
/// All three exact bytes are owned and authenticated before construction. NPC
/// ground is *only* a typed traffic sampler, not physical world admission.
enum CityHeliosPhysicalResourcesX42 {
    enum Failure:Error,Equatable {case invalidRoot,invalidLeaf(String),invalidBytes(String)}
    static let directoryName="CityHeliosPhysicalAssetsX42"
    static let leaves:[(name:String,bytes:Int,digest:String)]=[
        ("terrain-helios-13.json",277524,"deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529"),
        ("traffic-registry.json",65081,"913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5"),
        ("traffic-only-elevation.bin",1049904,"b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9")
    ]
    static func load(root:URL)throws->CityHeliosProductAssets {
        guard root.isFileURL,root.lastPathComponent==directoryName else{throw Failure.invalidRoot}
        let info=try root.resourceValues(forKeys:[.isDirectoryKey,.isSymbolicLinkKey])
        guard info.isDirectory==true,info.isSymbolicLink==false else{throw Failure.invalidRoot}
        var payloads:[Data]=[]
        for leaf in leaves {
            let path=root.appendingPathComponent(leaf.name,isDirectory:false)
            let i=try path.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
            guard i.isRegularFile==true,i.isSymbolicLink==false,i.fileSize==leaf.bytes else{throw Failure.invalidLeaf(leaf.name)}
            // No retainable mmap; also bound the actual read if the file
            // changes after its metadata was checked. Real app bundle files
            // are immutable, the test path is not a trusted package root.
            let handle=try FileHandle(forReadingFrom:path)
            defer{try? handle.close()}
            var data=Data();data.reserveCapacity(leaf.bytes)
            while data.count<=leaf.bytes {
                let readCount=min(32768,leaf.bytes+1-data.count)
                guard let part=try handle.read(upToCount:readCount),!part.isEmpty else{break}
                data.append(part)
            }
            guard data.count==leaf.bytes,CityArchiveDigest.hex(data)==leaf.digest else{throw Failure.invalidBytes(leaf.name)}
            payloads.append(data)
        }
        let npc=try CityTrafficOnlyTerrain(data:payloads[2])
        return .init(terrain:payloads[0],registry:payloads[1],npcGround:npc)
    }
}

/// One private X41 owner for the shell. No duplicate simulation timer, no
/// renderer, physical state injection or preview allocator is supplied.
/// Keep all authorization and lifecycle decisions in that actual owner.
@MainActor final class CityHeliosProductBindingX42 {
    typealias Failure=CityHeliosProductSession.Failure
    private let session:CityHeliosProductSession
    // A shell observation of its actual one-time physical attachment,
    // never a lease grant. The X41 session still owns all eligibility.
    private(set) var attachmentConfirmed=false
    private init(_ session:CityHeliosProductSession){self.session=session}
    #if canImport(CryptoKit)
    static func open(bundle:Bundle,route:CityHeliosPreviewRoute)throws->CityHeliosProductBindingX42 {
        guard let root=bundle.resourceURL else{throw CityHeliosPhysicalResourcesX42.Failure.invalidRoot}
        let physical=try CityHeliosPhysicalResourcesX42.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX42.directoryName,isDirectory:true))
        let legacy=try CityPracticeResourceBundle.locate(in:bundle)
        let actual=try CityHeliosProductSession.open(legacy.stageAssets,physical:physical,route:route)
        guard actual.gate == .expandedRendererUnavailable,!actual.presentationAvailable,actual.activeRun==nil,actual.readout.phase == .paused(.initial) else{
            try? actual.retire();throw Failure.invalidStage
        }
        return .init(actual)
    }
    #endif
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    static func qualificationForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute,
        streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductBindingX42{
        try .init(CityHeliosProductSession.qualificationForHost(a,physical:physical,route:route,streamDigest:streamDigest,digest:digest))
    }
    static func blockedProductForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute,
        streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductBindingX42{
        try .init(CityHeliosProductSession.blockedProductForHost(a,physical:physical,route:route,streamDigest:streamDigest,digest:digest))
    }
    static func boundaryForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,
        streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductBindingX42{
        try .init(CityHeliosProductSession.boundaryForHost(a,physical:physical,streamDigest:streamDigest,digest:digest))
    }
    var physicalOwnerForHost:ObjectIdentifier{session.physicalOwnerForHost}
    #endif
    var readout:CityStageReadout{session.readout}
    var gate:CityHeliosProductSession.Gate{session.gate}
    var presentationAvailable:Bool{session.presentationAvailable}
    var activeRun:CityStageRun?{session.activeRun}
    var inputStatus:CityHeliosProductSession.InputStatus{session.inputStatus}
    var resourcesRetired:Bool{
        readout.phase == .retired && readout.physicsHeightBytes==0 && readout.visualHeightBytes==0 &&
        activeRun==nil && !attachmentConfirmed && !inputStatus.accepting && inputStatus.liveContacts==0 && !inputStatus.gasLocked
    }
    func handlers()->NativeArrowSurfaceHandlers<CityStageRun>?{
        guard let h=session.handlers() else{return nil}
        // Retain every original owner callback/receipt. Interruption
        // forwarding is synchronous; only record actual terminal detach.
        return .init(currentLease:h.currentLease,newPrimary:h.newPrimary,begin:h.begin,move:h.move,end:h.end,
            allEnded:h.allEnded,layoutChanged:h.layoutChanged,interrupted:{[weak self] reason in
                h.interrupted(reason)
                if reason == .detached{self?.attachmentConfirmed=false}
            })
    }
    @discardableResult func confirmAttachment(_ actual:Bool)->Bool{
        let accepted=session.confirmAttachment(actual)
        if accepted{attachmentConfirmed=true}
        return accepted
    }
    func setFocused(_ value:Bool){session.setFocused(value)}
    func certifyLayout(_ actual:Bool){session.certifyLayout(actual)}
    func resume()throws->CityStageRun{try session.resume()}
    @discardableResult func pause(run captured:CityStageRun)->Bool{session.pause(run:captured)}
    func advance(at timestamp:Double,run captured:CityStageRun)->CityStageAdvance?{session.advance(at:timestamp,run:captured)}
    @discardableResult func recover(run captured:CityStageRun)throws->CityStageReadout{try session.recover(run:captured)}
    func restart()throws{try session.restart()}
    func retire()throws{
        try session.retire()
        attachmentConfirmed=false
        guard resourcesRetired else{throw Failure.invalidStage}
    }
}
