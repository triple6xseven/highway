import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

/// Source-era visual context, four-tile street catalogue and moving meshes.
/// These admitted resources do not authorize a live pose, frame or physics
/// expansion. No global cache, stage or GPU resource is created here.
struct CityComposedVisualResources {
    enum Failure: Error, Equatable { case layout(String), size(String), source(String), schema }
    static let sourceManifestSHA256 = "7d325dde1103e5b72e37b896becb0a82f53cac3114fe47bcbbac36a1b778734f"
    static let rootName = "CityComposedVisualAssetsV1"
    static let receiptName = "CityComposedVisualManifest.json"
    private static let receiptBytes = 6927
    let terrain: CityTerrainVisualResource
    let traffic: CityTrafficMeshArchive
    let street: CityStreetMeshPack
    let adverts: CityStreetAdvertAtlas
    let archive: CityTileArchive
    let streetCatalogue: CityStreetVisualCatalogue

    private init(terrain: CityTerrainVisualResource, traffic: CityTrafficMeshArchive,
                 street: CityStreetMeshPack, adverts: CityStreetAdvertAtlas,
                 archive: CityTileArchive, streetCatalogue: CityStreetVisualCatalogue) {
        self.terrain = terrain; self.traffic = traffic; self.street = street
        self.adverts = adverts; self.archive = archive; self.streetCatalogue = streetCatalogue
    }
    private struct Row: Decodable {
        let path, sha256: String
        let bytes: Int
    }
    private struct Receipt: Decodable {
        let schema, terrainPatchCount, worldSpanMetres, payloadBytes: Int
        let kind, sourceRevision, sourceTree, reviewedComponents: String
        let physicsTiles, streetTiles: [Int]
        let trafficMeshKinds: [String]
        let activation: Bool
        let files: [Row]
    }

    /// The caller selects an installed immutable package location. Validate
    /// the exact bounded inventory through opened directory descriptors; do not
    /// map external files or follow links inside the package.
    private final class Folder {
        static let flags = O_RDONLY | O_CLOEXEC | O_DIRECTORY | O_NOFOLLOW
        let fd: Int32
        init(_ url: URL) throws {
            guard url.isFileURL, url.lastPathComponent == CityComposedVisualResources.rootName else {
                throw Failure.layout("root")
            }
            fd = open(url.path, Self.flags)
            guard fd >= 0 else { throw Failure.layout("root") }
        }
        init(_ parent: Folder, _ name: String) throws {
            fd = openat(parent.fd, name, Self.flags)
            guard fd >= 0 else { throw Failure.layout(name) }
        }
        deinit { _ = close(fd) }
        func entries(_ expected: Set<String>) throws {
            let copy = dup(fd)
            guard copy >= 0 else { throw Failure.layout("inventory") }
            guard let dir = fdopendir(copy) else { _ = close(copy); throw Failure.layout("inventory") }
            defer { _ = closedir(dir) }
            var missing = expected
            while true {
                errno = 0
                guard let entry = readdir(dir) else {
                    guard errno == 0, missing.isEmpty else { throw Failure.layout("inventory") }; return
                }
                let s = withUnsafeBytes(of: &entry.pointee.d_name) {
                    String(validatingCString: $0.baseAddress!.assumingMemoryBound(to: CChar.self))
                }
                guard let name = s else { throw Failure.layout("inventory name") }
                if name == "." || name == ".." { continue }
                guard missing.remove(name) != nil else { throw Failure.layout(name) }
            }
        }
        func verify(_ name: String, _ bytes: Int) throws {
            var st = stat()
            guard fstatat(fd, name, &st, AT_SYMLINK_NOFOLLOW) == 0,
                  st.st_mode & mode_t(S_IFMT) == mode_t(S_IFREG) else { throw Failure.layout(name) }
            guard st.st_size == bytes else { throw Failure.size(name) }
        }
        func read(_ name: String, _ count: Int) throws -> Data {
            guard count > 0, count <= 4_194_304 else { throw Failure.schema }
            let f = openat(fd, name, O_RDONLY | O_NONBLOCK | O_CLOEXEC | O_NOFOLLOW)
            guard f >= 0 else { throw Failure.layout(name) }; defer { _ = close(f) }
            var st = stat()
            guard fstat(f, &st) == 0, st.st_mode & mode_t(S_IFMT) == mode_t(S_IFREG) else { throw Failure.layout(name) }
            guard st.st_size == count else { throw Failure.size(name) }
            var value = Data(count: count)
            try value.withUnsafeMutableBytes { raw in
                var offset = 0
                while offset < count {
                    let n = DarwinOrLinuxRead(f, raw.baseAddress!.advanced(by: offset), count - offset)
                    if n < 0 && errno == EINTR { continue }
                    guard n > 0 else { throw Failure.size(name) }
                    offset += n
                }
            }
            var tail: UInt8 = 0
            while true {
                let n = DarwinOrLinuxRead(f, &tail, 1)
                if n < 0 && errno == EINTR { continue }
                guard n == 0 else { throw Failure.size(name) }; return value
            }
        }
    }

    static func load(root: URL) throws -> Self {
        let rootDir = try Folder(root)
        let manifest = try rootDir.read(receiptName, receiptBytes)
        guard CityArchiveDigest.hex(manifest) == sourceManifestSHA256 else { throw Failure.source(receiptName) }
        let m = try JSONDecoder().decode(Receipt.self, from: manifest)
        guard m.schema == 1, m.kind == "isolated-original-city-visual-composition",
              m.sourceRevision == CityTileGrid.sourceRevision, m.sourceTree == CityTileGrid.sourceTree,
              m.reviewedComponents == "53ede9d1ff2c5b68dea03ac3bb2bceeda78fd3a7",
              m.physicsTiles == CityTileGrid.scopeIDs, m.streetTiles == CityTileGrid.scopeIDs,
              m.terrainPatchCount == 1296, m.worldSpanMetres == 2160,
              m.trafficMeshKinds == ["sedan", "truck"], !m.activation,
              m.files.count == 27, m.payloadBytes == 11_031_009,
              m.files.reduce(0, { $0 + $1.bytes }) == m.payloadBytes else { throw Failure.schema }

        var rows: [String: Row] = [:]
        var children: [String: Set<String>] = ["": [receiptName]]
        for r in m.files {
            let parts = r.path.split(separator: "/", omittingEmptySubsequences: false).map(String.init)
            guard rows.updateValue(r, forKey: r.path) == nil,
                  r.bytes > 0, r.bytes <= 4_194_304,
                  !parts.isEmpty, parts.count <= 4,
                  parts.allSatisfy({ !$0.isEmpty && $0 != "." && $0 != ".." }) else { throw Failure.schema }
            var parent = ""
            for name in parts {
                children[parent, default: []].insert(name)
                parent += (parent.isEmpty ? "" : "/") + name
            }
        }
        var directories: [String: Folder] = ["": rootDir]
        func inspect(_ parent: String) throws {
            guard let dir = directories[parent], let expected = children[parent] else { throw Failure.schema }
            try dir.entries(expected)
            for name in expected.sorted() {
                let path = (parent.isEmpty ? "" : parent + "/") + name
                if let _ = children[path] {
                    guard rows[path] == nil else { throw Failure.schema }
                    directories[path] = try Folder(dir, name)
                    try inspect(path)
                } else {
                    let n: Int
                    if path == receiptName { n = receiptBytes }
                    else { guard let r = rows[path] else { throw Failure.schema }; n = r.bytes }
                    try dir.verify(name, n)
                }
            }
        }
        try inspect("")
        var consumed = Set<String>()
        func read(_ path: String, expectedSHA: String? = nil, verifyHere: Bool = false) throws -> Data {
            guard let row = rows[path], consumed.insert(path).inserted else { throw Failure.schema }
            if let expectedSHA = expectedSHA, row.sha256 != expectedSHA { throw Failure.source(path) }
            let p = path.split(separator: "/").map(String.init)
            guard let name = p.last, let dir = directories[p.dropLast().joined(separator: "/")] else { throw Failure.schema }
            let data = try dir.read(name, row.bytes)
            if verifyHere && CityArchiveDigest.hex(data) != row.sha256 { throw Failure.source(path) }
            return data
        }
        // X29 authenticates the complete nested context manifest, typed
        // region table, four geometry buffers and all seven legacy material
        // files against its independently pinned source receipt. Consume those
        // owner files here without retaining or hashing a second copy.
        let city = "CityPracticeAssets/"
        let context = "CityTerrainVisualContextV1/"
        let terrain = try CityTerrainVisualResource.load(contextRoot: root.appendingPathComponent(String(context.dropLast())),
                                                         cityAssetsRoot: root.appendingPathComponent(String(city.dropLast())))
        let terrainDependencies = [
            context + "TerrainVisualContextManifest.json", context + "TerrainRegions.bin",
            context + "TerrainLODVertices.bin", context + "TerrainLODIndices.bin", context + "HeightField.r32f",
            city + "textures/bendField.bin", city + "textures/gardens.bin", city + "textures/rough.bin",
            city + "textures/cityInk.bin", city + "textures/tideMap.bin",
            city + "terrain/TerrainVertex.glsl", city + "terrain/TerrainFragment.glsl"
        ]
        for path in terrainDependencies {
            guard rows[path] != nil, consumed.insert(path).inserted else { throw Failure.schema }
        }

        // LegacyFour's physical archive checks structural semantics. Seal its
        // exact reviewed bytes here before parsing, never admit another scope.
        let archive = try CityTileArchive(data: read(city + "world/HeliosOrbitalTiles.json", verifyHere: true), scope: .legacyFour)
        guard archive.tileIDs == m.physicsTiles else { throw Failure.schema }
        let streetCatalogue = try CityStreetVisualCatalogue(archive: archive)
        let traffic = try CityTrafficMeshArchive(data: read("MovingTraffic/moving-mesh.bin", expectedSHA: CityTrafficMeshArchive.sourceSHA256))
        let street = try CityStreetMeshPack(
            manifest: read("StreetMeshes/street-mesh-catalog.v1.json", expectedSHA: CityStreetMeshPack.sourceManifestSHA256),
            geometry: read("StreetMeshes/StreetMeshes.native.bin", expectedSHA: CityStreetMeshPack.geometrySHA256),
            material: read("StreetMeshes/StreetMaterial.source.bin", expectedSHA: CityStreetMeshPack.materialSHA256),
            catalogue: streetCatalogue)
        guard street.manifest.material.shaders.first(where: {$0.name == "streetFragment"})?.sha256 == CityStreetAdvertAtlas.sourceFragment,
              CityStreetAdvertAtlas.sourceRevision == m.sourceRevision else { throw Failure.schema }
        let adverts = try CityStreetAdvertAtlas(
            descriptor: read("StreetAdvertAtlas/street-atlas.v1.json", expectedSHA: CityStreetAdvertAtlas.descriptorSHA256),
            payload: read("StreetAdvertAtlas/StreetAdverts.rgba8", expectedSHA: CityStreetAdvertAtlas.atlasSHA256))
        // Retain original package continuity without loading unused legacy
        // terrain geometry, palm placement/catalogue or notices into another
        // resource owner. These required files are authenticated and released;
        // their presence does not claim that they participate in a draw.
        let unused = Set([
            city + "terrain/TerrainManifest.json", city + "terrain/TerrainVertices.bin", city + "terrain/TerrainIndices.bin",
            city + "city/foliage/palm-catalog.v1.json", city + "city/foliage/palm.native.bin",
            city + "world/PalmPlacements.json", "LICENSE", "V8-LICENSE.txt"
        ])
        guard Set(rows.keys).subtracting(consumed) == unused else { throw Failure.schema }
        for path in unused.sorted() { _ = try read(path, verifyHere: true) }
        return .init(terrain: terrain, traffic: traffic, street: street, adverts: adverts,
                     archive: archive, streetCatalogue: streetCatalogue)
    }
}

/// Keep the descriptor read separate from Folder.read's Swift overload.
private func DarwinOrLinuxRead(_ fd: Int32, _ p: UnsafeMutableRawPointer, _ count: Int) -> Int {
    #if canImport(Darwin)
    return Darwin.read(fd, p, count)
    #else
    return Glibc.read(fd, p, count)
    #endif
}
