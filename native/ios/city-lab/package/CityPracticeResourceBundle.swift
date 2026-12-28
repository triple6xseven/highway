import Foundation

/// Explicit resource layout for the fixed four-tile developer stage.
/// Build-time package verification seals all bytes; the actual world,
/// terrain, Palm and texture owners still independently authenticate their
/// inputs. Loading this folder does not start a stage, create a GPU owner,
/// change the Canyon app or admit an unsupported City mode.
enum CityPracticeResourceError: Error, Equatable {
    case unavailableRoot
    case invalidPath(String)
    case wrongSize(String)
}

struct CityPracticeResourceBundle {
    let stageAssets: CityStageAssets
    let textureFolder: URL

    static func locate(in bundle: Bundle) throws -> Self {
        guard let root = bundle.resourceURL else { throw CityPracticeResourceError.unavailableRoot }
        return try load(root: root.appendingPathComponent("CityPracticeAssets", isDirectory: true))
    }

    static func load(root: URL) throws -> Self {
        guard root.isFileURL, root.lastPathComponent == "CityPracticeAssets" else {
            throw CityPracticeResourceError.unavailableRoot
        }
        let directoryKeys: Set<URLResourceKey> = [.isDirectoryKey, .isSymbolicLinkKey]
        func directory(_ url: URL, name: String) throws {
            let values = try url.resourceValues(forKeys: directoryKeys)
            guard values.isDirectory == true, values.isSymbolicLink != true else {
                throw CityPracticeResourceError.invalidPath(name)
            }
        }
        try directory(root, name: "CityPracticeAssets")
        let world = root.appendingPathComponent("world", isDirectory: true)
        let terrain = root.appendingPathComponent("terrain", isDirectory: true)
        let city = root.appendingPathComponent("city", isDirectory: true)
        let foliage = city.appendingPathComponent("foliage", isDirectory: true)
        let texture = root.appendingPathComponent("textures", isDirectory: true)
        for (dir, name) in [(world,"world"),(terrain,"terrain"),(city,"city"),(foliage,"city/foliage"),(texture,"textures")] {
            try directory(dir, name: name)
        }
        let fileKeys: Set<URLResourceKey> = [.isRegularFileKey, .isSymbolicLinkKey, .fileSizeKey]
        func file(_ dir: URL, _ name: String, _ size: Int) throws -> URL {
            let url = dir.appendingPathComponent(name, isDirectory: false)
            let values = try url.resourceValues(forKeys: fileKeys)
            guard values.isRegularFile == true, values.isSymbolicLink != true else {
                throw CityPracticeResourceError.invalidPath(name)
            }
            guard values.fileSize == size else { throw CityPracticeResourceError.wrongSize(name) }
            return url
        }
        func read(_ dir: URL, _ name: String, _ size: Int) throws -> Data {
            let bytes = try Data(contentsOf: file(dir,name,size), options: .mappedIfSafe)
            guard bytes.count == size else { throw CityPracticeResourceError.wrongSize(name) }
            return bytes
        }
        // Do not load Palm or textures here: their own sealed owners consume
        // their exact named payloads once; this only proves package layout.
        _ = try file(foliage,"palm.native.bin",77316)
        for (name,size) in [("bendField.bin",2880),("gardens.bin",36864),("rough.bin",1048576),("cityInk.bin",4194304),("tideMap.bin",147456)] {
            _ = try file(texture,name,size)
        }
        let assets = CityStageAssets(
            world: try read(world,"HeliosOrbitalTiles.json",86421),
            placement: try read(world,"PalmPlacements.json",12995),
            palmDescriptor: try read(foliage,"palm-catalog.v1.json",4376),
            palmPackageRoot: root,
            terrainManifest: try read(terrain,"TerrainManifest.json",9461),
            terrainVertices: try read(terrain,"TerrainVertices.bin",63696),
            terrainIndices: try read(terrain,"TerrainIndices.bin",4812),
            terrainVertexShader: try read(terrain,"TerrainVertex.glsl",1820),
            terrainFragmentShader: try read(terrain,"TerrainFragment.glsl",28162)
        )
        return .init(stageAssets:assets,textureFolder:texture)
    }
}
