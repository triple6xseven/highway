import Foundation

@main enum CityPracticeAdvancedResourceChecks {
    struct Failure: Error { let message:String }
    static func require(_ value:Bool,_ message:String)throws {
        if !value {throw Failure(message:message)}
    }
    static func refuses(_ message:String,_ body:()throws->Void)throws {
        do{try body()}catch{return}
        throw Failure(message:"Accepted negative: "+message)
    }
    static func main()throws {
        let args=CommandLine.arguments
        guard args.count==3 else{throw Failure(message:"required advanced root and original visual archive")}
        let root=URL(fileURLWithPath:args[1],isDirectory:true),legacyURL=URL(fileURLWithPath:args[2])
        let source=try CityPracticeAdvancedResourcesV1.load(root:root)
        let legacyData=try Data(contentsOf:legacyURL)
        // Actual native owners, separately decoding the same sealed bytes.
        // No session creation, wall/traffic policy admission or render owner.
        let west=try CityTileArchive(data:source.terrainWest,scope:.qualifiedWest)
        let legacy=try CityTileArchive(data:legacyData,scope:.legacyFour)
        let traffic=try CityTrafficRegistry(data:source.trafficRegistry)
        try require(west.tileIDs==[169,170,171,187,188,189] && west.staticCount==45 && west.streetCount==236 && west.archiveHeightBytes==40344,"physical scope")
        try require(legacy.tileIDs==[170,171,188,189] && legacyData.count==86421,"distinct visual fixture identity")
        try require(traffic.fleet.count==288 && traffic.parked.count==63 && traffic.slots.count==10,"original traffic registry")
        try refuses("legacy bytes under advanced physical scope") {
            _=try CityTileArchive(data:legacyData,scope:.qualifiedWest)
        }
        try refuses("advanced bytes under legacy visual scope") {
            _=try CityTileArchive(data:source.terrainWest,scope:.legacyFour)
        }
        let fm=FileManager.default
        let temp=fm.temporaryDirectory.appendingPathComponent("advanced-resources-"+UUID().uuidString,isDirectory:true)
        try fm.createDirectory(at:temp,withIntermediateDirectories:false)
        defer {try? fm.removeItem(at:temp)}
        // A genuine Foundation Bundle discovery witness on this host,
        // not an invented UIKit/Apple packaging or launch result.
        let bundleRoot=temp.appendingPathComponent("AdvancedPackageChecks.bundle",isDirectory:true)
        try fm.createDirectory(at:bundleRoot,withIntermediateDirectories:false)
        let info:[String:String]=["CFBundleIdentifier":"city.dev.assetchecks."+UUID().uuidString,"CFBundlePackageType":"BNDL","CFBundleName":"AdvancedPackageChecks"]
        try PropertyListSerialization.data(fromPropertyList:info,format:.xml,options:0).write(to:bundleRoot.appendingPathComponent("Info.plist"))
        guard let bundle=Bundle(path:bundleRoot.path),let resources=bundle.resourceURL else {throw Failure(message:"host Foundation Bundle unavailable")}
        try refuses("bundle missing exact advanced folder"){_=try CityPracticeAdvancedResourcesV1.locate(in:bundle)}
        if !fm.fileExists(atPath:resources.path){try fm.createDirectory(at:resources,withIntermediateDirectories:true)}
        try fm.copyItem(at:root,to:resources.appendingPathComponent("CityPracticeAdvancedAssetsV1",isDirectory:true))
        let located=try CityPracticeAdvancedResourcesV1.locate(in:bundle)
        try require(located.terrainWest==source.terrainWest && located.trafficRegistry==source.trafficRegistry,"bundle locate changed source bytes")
        let candidate=temp.appendingPathComponent("CityPracticeAdvancedAssetsV1",isDirectory:true)
        func mutant(_ name:String,_ edit:(URL)throws->Void)throws {
            try fm.copyItem(at:root,to:candidate)
            defer {try? fm.removeItem(at:candidate)}
            try edit(candidate)
            try refuses(name){_=try CityPracticeAdvancedResourcesV1.load(root:candidate)}
        }
        func flip(_ path:URL)throws {
            var bytes=try Data(contentsOf:path)
            bytes[bytes.count/2] ^= 0x80
            try bytes.write(to:path)
        }
        try mutant("tampered terrain"){try flip($0.appendingPathComponent("terrain-west.json"))}
        try mutant("tampered registry"){try flip($0.appendingPathComponent("traffic-registry.json"))}
        try mutant("missing data"){try fm.removeItem(at:$0.appendingPathComponent("traffic-registry.json"))}
        try mutant("extra hidden entry"){try Data([1]).write(to:$0.appendingPathComponent(".unlisted"))}
        try mutant("legacy substitution"){try legacyData.write(to:$0.appendingPathComponent("terrain-west.json"))}
        try mutant("authentic symlink"){folder in
            let dst=folder.appendingPathComponent("terrain-west.json")
            try fm.removeItem(at:dst)
            try fm.createSymbolicLink(at:dst,withDestinationURL:root.appendingPathComponent("terrain-west.json"))
        }
        try fm.createSymbolicLink(at:candidate,withDestinationURL:root)
        try refuses("root symlink"){_=try CityPracticeAdvancedResourcesV1.load(root:candidate)}
        try refuses("wrong root name"){_=try CityPracticeAdvancedResourcesV1.load(root:temp)}
        print("CITY_ADVANCED_RESOURCE_HOST_PASS original six-tile physical and 288+63 registry owners, distinct four-tile legacy fixture, 11 rejected controls; actual host Foundation Bundle; no session/render/app qualification")
    }
}
