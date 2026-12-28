import Foundation

private struct Failure: Error {
    let message: String
}
private func require(_ value: Bool, _ message: String) throws {
    if !value { throw Failure(message: message) }
}
private func refuse(_ label: String, _ expected: CityTerrainError, _ operation: () throws -> Void) throws {
    do { try operation() }
    catch let error as CityTerrainError {
        try require(error == expected, "\(label): got \(error)")
        return
    }
    throw Failure(message: "\(label): unexpected admission")
}

private struct SourceBytes {
    let manifest: Data, vertices: Data, indices: Data, vertexShader: Data, fragmentShader: Data
    init(_ path: String) throws {
        let directory = URL(fileURLWithPath: path)
        func read(_ name: String) throws -> Data {
            try Data(contentsOf: directory.appendingPathComponent(name))
        }
        manifest = try read("TerrainManifest.json")
        vertices = try read("TerrainVertices.bin")
        indices = try read("TerrainIndices.bin")
        vertexShader = try read("TerrainVertex.glsl")
        fragmentShader = try read("TerrainFragment.glsl")
    }
    func validateIdentity() throws -> CityTerrainManifest {
        let m = try JSONDecoder().decode(CityTerrainManifest.self, from: manifest)
        try require(vertices.count == m.vertexBytes && indices.count == m.indexBytes, "exact payload sizes")
        try require(CityArchiveDigest.hex(vertices) == m.vertexSHA256, "source vertex hash")
        try require(CityArchiveDigest.hex(indices) == m.indexSHA256, "source index hash")
        try require(CityArchiveDigest.hex(vertexShader) == m.material.vertexShaderSHA256, "source vertex GLSL hash")
        try require(CityArchiveDigest.hex(fragmentShader) == m.material.fragmentShaderSHA256, "source fragment GLSL hash")
        return m
    }
    func decode() throws -> CityTerrainPack {
        try CityTerrainPack.decodeForHost(
            manifest: manifest, vertices: vertices, indices: indices,
            vertexShader: vertexShader, fragmentShader: fragmentShader,
            digest: CityArchiveDigest.hex)
    }
}

@main struct CityTerrainNegativeChecks {
    static func main() throws {
        let args = CommandLine.arguments
        try require(args.count == 3, "expected existing four-tile fixture and real six-source negative fixture")
        let old = try SourceBytes(args[1]), six = try SourceBytes(args[2])
        let oldManifest = try old.validateIdentity(), sixManifest = try six.validateIdentity()
        try require(oldManifest.patches.count == 16 && oldManifest.vertexBytes == 63696, "old source identity")
        try require(sixManifest.patches.count == 24 && sixManifest.vertexBytes == 106032, "six source identity")
        try require(sixManifest.vertexSHA256 == "9189a21ebc8105ae92515eda06a9a2f172eeed8e59f1cf9b21982a372838ad23", "reviewed six-source vertex hash")
        let sixOwners = Dictionary(grouping: sixManifest.patches, by: \.owner)
        try require(sixOwners.keys.sorted() == [169,170,171,187,188,189], "six real source owners")
        try require(sixOwners.values.allSatisfy { $0.count == 4 }, "four actual subpatches per owner")
        try require(six.indices == old.indices && six.vertexShader == old.vertexShader && six.fragmentShader == old.fragmentShader, "unchanged shared index and exact source GLSL")
        for p in oldManifest.patches {
            guard let q = sixManifest.patches.first(where: { $0.id == p.id }) else { throw Failure(message: "missing old source patch") }
            try require(old.vertices.subdata(in: p.vertexRange) == six.vertices.subdata(in: q.vertexRange), "legacy source vertex bytes changed")
        }
        let admitted = try old.decode()
        for owner in [170,171,188,189] {
            let patches = try admitted.patches(owner: owner)
            try require(patches.count == 4, "legacy positive admission")
        }
        for owner in [169,187] {
            try refuse("legacy decoder owner \(owner)", .unavailablePatch) {
                _ = try admitted.patches(owner: owner)
            }
        }
        try refuse("actual six-source vertex payload (not corrupt)", .invalidPayload) {
            _ = try six.decode()
        }
        print("CITY_ADVANCED_STATIC_NATIVE_BOUNDARY_PASS old=16 genuineSix=24 westUnavailable=2 sixRefused=invalidPayload activation=false")
    }
}
