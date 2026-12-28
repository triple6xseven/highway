import Foundation

/// Separate, explicitly requested advanced physical-resource folder.
/// Loading bytes grants no CityVehicleSession, stage, clock, renderer,
/// traffic response or west visual authority; those remain with the owners.
enum CityPracticeAdvancedResourceError: Error, Equatable {
    case unavailableRoot
    case invalidPath(String)
    case wrongSize(String)
    case wrongDigest(String)
}

struct CityPracticeAdvancedResourcesV1 {
    let terrainWest: Data
    let trafficRegistry: Data
    private init(terrainWest:Data,trafficRegistry:Data) {
        self.terrainWest=terrainWest;self.trafficRegistry=trafficRegistry
    }

    static func locate(in bundle: Bundle) throws -> Self {
        guard let root = bundle.resourceURL else { throw CityPracticeAdvancedResourceError.unavailableRoot }
        return try load(root: root.appendingPathComponent("CityPracticeAdvancedAssetsV1",isDirectory:true))
    }

    static func load(root: URL) throws -> Self {
        let fm = FileManager.default
        guard root.isFileURL, root.lastPathComponent=="CityPracticeAdvancedAssetsV1",
              try fm.attributesOfItem(atPath:root.path)[.type] as? FileAttributeType == .typeDirectory else {
            throw CityPracticeAdvancedResourceError.unavailableRoot
        }
        let paths = try fm.contentsOfDirectory(atPath:root.path)
        guard Set(paths)==["terrain-west.json","traffic-registry.json"],paths.count==2 else {
            throw CityPracticeAdvancedResourceError.invalidPath("CityPracticeAdvancedAssetsV1")
        }

        func read(_ name:String,_ count:Int,_ sha:String)throws->Data {
            let url=root.appendingPathComponent(name,isDirectory:false)
            let attr=try fm.attributesOfItem(atPath:url.path)
            guard attr[.type] as? FileAttributeType == .typeRegular else {
                throw CityPracticeAdvancedResourceError.invalidPath(name)
            }
            guard (attr[.size] as? NSNumber)?.intValue==count else {
                throw CityPracticeAdvancedResourceError.wrongSize(name)
            }
            // Small immutable bytes, bounded even if the source changes
            // between metadata and read. Use the existing City owner's SHA,
            // not a duplicate crypto dependency or caller-supplied digest.
            let file=try FileHandle(forReadingFrom:url)
            defer {try? file.close()}
            guard let data=try file.read(upToCount:count+1),data.count==count else {
                throw CityPracticeAdvancedResourceError.wrongSize(name)
            }
            guard CityArchiveDigest.hex(data)==sha else {
                throw CityPracticeAdvancedResourceError.wrongDigest(name)
            }
            return data
        }
        return .init(terrainWest:try read("terrain-west.json",129503,
                                         "f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8"),
                     trafficRegistry:try read("traffic-registry.json",65081,
                                              "913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5"))
    }
}
