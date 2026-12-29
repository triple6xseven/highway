import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

/// Exact original source proof inputs. Loading the package does not create
/// GPU objects, enter a scene, advance physics or claim device qualification.
struct CityX31DeviceFixture {
    enum Failure: Error, Equatable { case layout(String), size(String), source(String), schema }
    static let rootName = "Generated"
    static let manifestSHA256 = "f84440e70c689cfe6663e40ac87b90209ec6845b8ba862dee63e529dc3279405"
    static let perspectiveSHA256 = "a16f757d7bfdbaee0a0af9cce89b4776088702bb046d54fc77705f5fa1d7c257"
    let root: URL
    let visual: CityComposedVisualResources
    let legacy: CityPracticeResourceBundle
    let advanced: CityPracticeAdvancedResourcesV1
    let perspective: Data

    private init(root: URL, visual: CityComposedVisualResources, legacy: CityPracticeResourceBundle,
                 advanced: CityPracticeAdvancedResourcesV1, perspective: Data) {
        self.root = root; self.visual = visual; self.legacy = legacy
        self.advanced = advanced; self.perspective = perspective
    }

    private struct Receipt: Decodable {
        struct Row: Decodable { let bytes: Int; let sha256: String }
        let source, tree, kind, qualification: String
        let files: [String: Row]
    }

    static func load(in bundle: Bundle = .main) throws -> Self {
        guard let resource = bundle.resourceURL else { throw Failure.layout(rootName) }
        return try load(root: resource.appendingPathComponent(rootName, isDirectory: true))
    }

    static func load(root: URL) throws -> Self {
        guard root.isFileURL, root.lastPathComponent == rootName else { throw Failure.layout(rootName) }
        let fd = open(root.path, O_RDONLY | O_CLOEXEC | O_DIRECTORY | O_NOFOLLOW)
        guard fd >= 0 else { throw Failure.layout(rootName) }
        defer { _ = close(fd) }
        let copy = dup(fd)
        guard copy >= 0 else { throw Failure.layout("inventory") }
        guard let dir = fdopendir(copy) else { _ = close(copy); throw Failure.layout("inventory") }
        defer { _ = closedir(dir) }
        let composedName = "CityComposedVisualAssetsV1", advancedName = "CityPracticeAdvancedAssetsV1"
        var missing: Set<String> = [composedName, advancedName, "fixture-manifest.json", "perspective.json"]
        while true {
            errno = 0
            guard let entry = readdir(dir) else {
                guard errno == 0, missing.isEmpty else { throw Failure.layout("inventory") }
                break
            }
            guard let name = withUnsafeBytes(of: &entry.pointee.d_name, { raw in
                String(validatingCString: raw.baseAddress!.assumingMemoryBound(to: CChar.self))
            }) else { throw Failure.layout("inventory") }
            if name == "." || name == ".." { continue }
            guard missing.remove(name) != nil else { throw Failure.layout(name) }
        }
        // Check the two outer files from the same directory descriptor,
        // never trust a fixture-provided filename or digest.
        func sealed(_ name: String, _ count: Int, _ sha: String) throws -> Data {
            let f = openat(fd, name, O_RDONLY | O_CLOEXEC | O_NONBLOCK | O_NOFOLLOW)
            guard f >= 0 else { throw Failure.layout(name) }
            defer { _ = close(f) }
            var st = stat()
            guard fstat(f, &st) == 0, st.st_mode & mode_t(S_IFMT) == mode_t(S_IFREG) else {
                throw Failure.layout(name)
            }
            guard st.st_size == count else { throw Failure.size(name) }
            var data = Data(count: count)
            try data.withUnsafeMutableBytes { raw in
                var offset = 0
                while offset < count {
                    let n = read(f, raw.baseAddress!.advanced(by: offset), count - offset)
                    if n < 0 && errno == EINTR { continue }
                    guard n > 0 else { throw Failure.size(name) }
                    offset += n
                }
            }
            var tail: UInt8 = 0
            while true {
                let n = read(f, &tail, 1)
                if n < 0 && errno == EINTR { continue }
                guard n == 0 else { throw Failure.size(name) }
                break
            }
            guard CityArchiveDigest.hex(data) == sha else { throw Failure.source(name) }
            return data
        }
        let receipt = try JSONDecoder().decode(Receipt.self,
                    from: sealed("fixture-manifest.json", 6032, manifestSHA256))
        let files = receipt.files
        guard receipt.source == "5d41369275626990abbf399d1ba007d9dbe117d7",
              receipt.tree == "88faaf8dede27e13b230ab3d91099f5150956c21",
              receipt.kind == "original-source-isolated-offscreen-qualification-input",
              receipt.qualification == "host only; no GPU or app or IPA",
              files.count == 31, files.values.reduce(0, { $0 + $1.bytes }) == 11_271_174,
              files[composedName + "/CityComposedVisualManifest.json"]?.sha256 == CityComposedVisualResources.sourceManifestSHA256,
              files[advancedName + "/terrain-west.json"]?.sha256 == "f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8",
              files[advancedName + "/traffic-registry.json"]?.sha256 == "913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5",
              files["perspective.json"]?.sha256 == perspectiveSHA256,
              files["perspective.json"]?.bytes == 38654 else { throw Failure.schema }
        let perspective = try sealed("perspective.json", 38654, perspectiveSHA256)
        let composedRoot = root.appendingPathComponent(composedName, isDirectory: true)
        let visual = try CityComposedVisualResources.load(root: composedRoot)
        let advanced = try CityPracticeAdvancedResourcesV1.load(root: root.appendingPathComponent(advancedName, isDirectory: true))
        let previous = try CityPracticeResourceBundle.load(root: composedRoot.appendingPathComponent("CityPracticeAssets", isDirectory: true))
        let a = previous.stageAssets
        // The small legacy logical inputs are separate from the full
        // terrain visual geometry. Reuse the already owned shader bytes,
        // never retain another copy of the large five material textures.
        // Confirm and snapshot the small legacy data actually retained by
        // the logical owner rather than relying on a previous path read.
        func exact(_ name: String, _ input: Data) throws -> Data {
            let copy = input.withUnsafeBytes { Data($0) }
            guard let row = files[composedName + "/CityPracticeAssets/" + name],
                  copy.count == row.bytes, CityArchiveDigest.hex(copy) == row.sha256 else {
                throw Failure.source(name)
            }
            return copy
        }
        guard a.terrainVertexShader == visual.terrain.vertexGLSL,
              a.terrainFragmentShader == visual.terrain.fragmentGLSL else { throw Failure.source("legacy shaders") }
        let legacy = try CityPracticeResourceBundle(stageAssets: CityStageAssets(
            world: exact("world/HeliosOrbitalTiles.json", a.world),
            placement: exact("world/PalmPlacements.json", a.placement),
            palmDescriptor: exact("city/foliage/palm-catalog.v1.json", a.palmDescriptor),
            palmPackageRoot: a.palmPackageRoot,
            terrainManifest: exact("terrain/TerrainManifest.json", a.terrainManifest),
            terrainVertices: exact("terrain/TerrainVertices.bin", a.terrainVertices),
            terrainIndices: exact("terrain/TerrainIndices.bin", a.terrainIndices),
            terrainVertexShader: visual.terrain.vertexGLSL, terrainFragmentShader: visual.terrain.fragmentGLSL),
            textureFolder: previous.textureFolder)
        return .init(root: root, visual: visual, legacy: legacy, advanced: advanced, perspective: perspective)
    }
}
