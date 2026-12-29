import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

/// Immutable admission of one reviewed source revision. Not a camera receipt,
/// GPU residency, physical collision data or permission to present a frame.
struct CityTerrainVisualResource {
    enum Failure: Error, Equatable { case layout(String), size(String), digest(String), schema }
    struct Template: Decodable {
        let id: String
        let vertexOffsetBytes, vertexCount, indexOffsetBytes, indexCount: Int
    }
    struct Texture {
        let id: String
        let width, height: Int
        let format, wrap, mag, min: String
        let mipmaps: Bool
        let bytes: Data
    }

    private struct Receipt: Decodable {
        struct Asset: Decodable { let name, sha256: String; let bytes: Int }
        struct Material: Decodable {
            struct Image: Decodable {
                struct Storage: Decodable { let kind, path: String; let packageSourceRevision: String? }
                let id, format, wrap, mag, min, sha256: String
                let mipmaps: Bool
                let width, height, byteCount: Int
                let storage: Storage
            }
            struct Shader: Decodable { let vertexPath, fragmentPath, vertexSHA256, fragmentSHA256: String }
            let shader: Shader
            let textures: [Image]
        }
        let schema, payloadBytes: Int
        let kind, sourceRevision, sourceTree: String
        let files: [Asset]
        let material: Material
        let templates: [Template]
    }
    static let manifestSHA256 = "72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4"
    let selection: CityTerrainVisualContext
    let vertices, indices, heightField: Data
    let templates: [Template]
    let textures: [Texture]
    let vertexGLSL, fragmentGLSL: Data

    // No implicit module-visible memberwise initializer for an admitted owner.
    private init(selection: CityTerrainVisualContext, vertices: Data, indices: Data, height: Data,
                 templates: [Template], textures: [Texture], vertexGLSL: Data, fragmentGLSL: Data) {
        self.selection = selection; self.vertices = vertices; self.indices = indices; heightField = height
        self.templates = templates; self.textures = textures
        self.vertexGLSL = vertexGLSL; self.fragmentGLSL = fragmentGLSL
    }

    /// The two roots are trusted caller-selected bundle locations; a link at
    /// either root, referenced subdirectory or leaf is not a resource owner.
    private static let dirFlags = O_RDONLY | O_CLOEXEC | O_DIRECTORY | O_NOFOLLOW
    private static func openRoot(_ url: URL, _ name: String) throws -> Int32 {
        guard url.isFileURL, url.lastPathComponent == name else { throw Failure.layout(name) }
        let fd = open(url.path, dirFlags)
        guard fd >= 0 else { throw Failure.layout(name) }
        return fd
    }

    // Check exactly five context entries on the same opened directory; don't
    // allocate an array proportional to an incorrectly populated folder.
    private static func checkInventory(_ root: Int32, expected: Set<String>) throws {
        let copy = dup(root)
        guard copy >= 0 else { throw Failure.layout("context inventory") }
        guard let dir = fdopendir(copy) else { _ = close(copy); throw Failure.layout("context inventory") }
        defer { _ = closedir(dir) }
        var missing = expected
        while true {
            errno = 0
            guard let entry = readdir(dir) else {
                guard errno == 0, missing.isEmpty else { throw Failure.layout("context inventory") }
                return
            }
            let name = withUnsafeBytes(of: &entry.pointee.d_name) { raw in
                String(validatingCString: raw.baseAddress!.assumingMemoryBound(to: CChar.self))
            }
            guard let name else { throw Failure.layout("context inventory") }
            if name == "." || name == ".." { continue }
            guard missing.remove(name) != nil else { throw Failure.layout("context inventory") }
        }
    }

    /// Reads exact bounded regular-file contents, never a lazy file mapping.
    /// fstat checks the same descriptor we read. O_NONBLOCK prevents waiting
    /// on malformed special files before that type check.
    private static func bytes(_ parent: Int32, _ name: String, _ count: Int) throws -> Data {
        guard count > 0, count <= 4_194_304, !name.contains("/"), name != ".", name != ".." else { throw Failure.schema }
        let fd = openat(parent, name, O_RDONLY | O_NOFOLLOW | O_CLOEXEC | O_NONBLOCK)
        guard fd >= 0 else { throw Failure.layout(name) }
        defer { _ = close(fd) }
        var status = stat()
        guard fstat(fd, &status) == 0, status.st_mode & mode_t(S_IFMT) == mode_t(S_IFREG) else {
            throw Failure.layout(name)
        }
        guard status.st_size == count else { throw Failure.size(name) }
        var data = Data(count: count)
        try data.withUnsafeMutableBytes { raw in
            var offset = 0
            while offset < count {
                let n = read(fd, raw.baseAddress!.advanced(by: offset), count - offset)
                if n < 0 && errno == EINTR { continue }
                guard n > 0 else { throw Failure.size(name) }
                offset += n
            }
        }
        var tail: UInt8 = 0
        while true {
            let n = read(fd, &tail, 1)
            if n < 0 && errno == EINTR { continue }
            guard n == 0 else { throw Failure.size(name) }
            return data
        }
    }

    private static func sealed(_ parent: Int32, _ name: String, _ count: Int, _ sha: String) throws -> Data {
        let data = try bytes(parent, name, count)
        guard CityArchiveDigest.hex(data) == sha else { throw Failure.digest(name) }
        return data
    }

    static func load(contextRoot: URL, cityAssetsRoot: URL) throws -> Self {
        let ctx = try openRoot(contextRoot, "CityTerrainVisualContextV1")
        defer { _ = close(ctx) }
        let city = try openRoot(cityAssetsRoot, "CityPracticeAssets")
        defer { _ = close(city) }
        let manifest = "TerrainVisualContextManifest.json"
        let paths = ["TerrainRegions.bin", "TerrainLODVertices.bin", "TerrainLODIndices.bin", "HeightField.r32f"]
        let counts = [41_472, 9_048, 7_536, 2_073_600]
        try checkInventory(ctx, expected: Set(paths + [manifest]))
        // Authenticate before parsing or trusting any offsets, path or budget.
        // Changes to reviewed metadata require an explicit new source revision.
        let receipt = try JSONDecoder().decode(Receipt.self, from: sealed(ctx, manifest, 14_286, manifestSHA256))
        guard receipt.schema == 1, receipt.kind == "city-terrain-visual-context-v1-source-only",
              receipt.sourceRevision == CityTerrainVisualContext.sourceRevision,
              receipt.sourceTree == CityTerrainVisualContext.sourceTree,
              receipt.files.map(\.name) == paths, receipt.files.map(\.bytes) == counts,
              receipt.files[0].sha256 == CityTerrainVisualContext.regionSHA256,
              receipt.payloadBytes == counts.reduce(0, +) else { throw Failure.schema }
        // X28 selection already checks the region digest and decodes each
        // typed region once. Do not retain or hash a second region table.
        let selection = try CityTerrainVisualContext(bytes(ctx, paths[0], counts[0]))
        let v = try sealed(ctx, paths[1], counts[1], receipt.files[1].sha256)
        let i = try sealed(ctx, paths[2], counts[2], receipt.files[2].sha256)
        let h = try sealed(ctx, paths[3], counts[3], receipt.files[3].sha256)
        var vEnd = 0, iEnd = 0
        guard receipt.templates.map(\.id) == ["flat", "full", "step2", "step4"] else { throw Failure.schema }
        for t in receipt.templates {
            guard t.vertexOffsetBytes == vEnd, t.indexOffsetBytes == iEnd,
                  t.vertexCount > 0, t.vertexCount <= (v.count - vEnd) / 12,
                  t.indexCount > 0, t.indexCount % 3 == 0, t.indexCount <= (i.count - iEnd) / 2 else { throw Failure.schema }
            vEnd += 12 * t.vertexCount; iEnd += 2 * t.indexCount
        }
        guard vEnd == v.count, iEnd == i.count else { throw Failure.schema }

        let image = receipt.material.textures
        guard image.map(\.id) == ["heightField", "bendField", "gardens", "rough", "cityInk", "tideMap"],
              image[0].storage.kind == "payload", image[0].storage.path == paths[3],
              image[0].sha256 == receipt.files[3].sha256, image[0].byteCount == h.count,
              image[0].width == 720, image[0].height == 720, image[0].format == "r32float-le",
              image[0].wrap == "repeat", image[0].mag == "nearest", image[0].min == "nearest", !image[0].mipmaps else {
            throw Failure.schema
        }
        // Only these original source materials are admitted; no substitute
        // roughness map, terrain fragment, folder alias or caller digest.
        let td = openat(city, "textures", dirFlags)
        guard td >= 0 else { throw Failure.layout("textures") }
        defer { _ = close(td) }
        let textures = try image.dropFirst().map { t -> Texture in
            let file = t.id + ".bin"
            guard t.storage.kind == "existing-source-resource", t.storage.packageSourceRevision == receipt.sourceRevision,
                  t.storage.path == "textures/" + file, t.byteCount == t.width * t.height * 4 else { throw Failure.schema }
            return Texture(id: t.id, width: t.width, height: t.height, format: t.format,
                           wrap: t.wrap, mag: t.mag, min: t.min, mipmaps: t.mipmaps,
                           bytes: try sealed(td, file, t.byteCount, t.sha256))
        }
        let sd = openat(city, "terrain", dirFlags)
        guard sd >= 0 else { throw Failure.layout("terrain") }
        defer { _ = close(sd) }
        let shader = receipt.material.shader
        guard shader.vertexPath == "terrain/TerrainVertex.glsl",
              shader.fragmentPath == "terrain/TerrainFragment.glsl" else { throw Failure.schema }
        return try Self(selection: selection, vertices: v, indices: i, height: h,
                        templates: receipt.templates, textures: textures,
                        vertexGLSL: sealed(sd, "TerrainVertex.glsl", 1_820, shader.vertexSHA256),
                        fragmentGLSL: sealed(sd, "TerrainFragment.glsl", 28_162, shader.fragmentSHA256))
    }
}
