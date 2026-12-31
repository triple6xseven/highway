import Foundation
@main struct Checks {
    static func main()throws {
        var comparisons=0
        for storage in CityDrawableAttachmentPolicy.Storage.allCases {
            for framebuffer in [false,true] {for usage in [false,true] {
                let expected=framebuffer ? storage != .other:storage == .privateGPU && usage
                precondition(CityDrawableAttachmentPolicy.color(storage:storage,framebufferOnly:framebuffer,renderTarget:usage)==expected)
                comparisons+=1
            }}
        }
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        // Reproduces the actual Build49 package mismatch, not a mocked path.
        let fm=FileManager.default
        precondition(!fm.fileExists(atPath:root.appendingPathComponent("CityLandmarks/AssetPack.v1.json").path))
        precondition(!fm.fileExists(atPath:root.appendingPathComponent("CityLandmarks.metallib").path))
        let resolved=try CityLandmarkBundlePaths.resolve(root:root)
        let sourceBytes=try Data(contentsOf:resolved.source);precondition(sourceBytes.count==61462)
        let libraryBytes=try Data(contentsOf:resolved.library);precondition(libraryBytes.count>0)
        let tmp=fm.temporaryDirectory.appendingPathComponent("city-first-frame-"+UUID().uuidString,isDirectory:true)
        try fm.createDirectory(at:tmp,withIntermediateDirectories:false);defer{try? fm.removeItem(at:tmp)}
        do{_=try CityLandmarkBundlePaths.resolve(root:tmp);fatalError("missing path accepted")}catch{}
        try fm.createDirectory(at:tmp.appendingPathComponent("CityAsterionLandmarks"),withIntermediateDirectories:false)
        try fm.createSymbolicLink(at:tmp.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json"),withDestinationURL:resolved.source)
        try fm.copyItem(at:resolved.library,to:tmp.appendingPathComponent("Landmarks.metallib"))
        do{_=try CityLandmarkBundlePaths.resolve(root:tmp);fatalError("symlink accepted")}catch{}
        print("ASHLEY_CITY_FIRST_FRAME_POLICY_PASS rows=\(comparisons) exactBuild49Package=true oldPathsMissing=true newPathsReadable=true ordinarySharedRefused=true memorylessRefused=true negatives=2 actualDrawable=false")
    }
}
