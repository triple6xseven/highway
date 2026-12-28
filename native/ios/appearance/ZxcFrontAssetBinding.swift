import Foundation

/// A narrow connection to the existing asset catalog. The catalog owns
/// payload verification, material/decoder and LOD admission. This binding
/// owns only how an authored body choice maps to one stable logical asset.
/// No save mutation, fallback geometry, physics or resource allocation.
enum NativeZxcFrontAssetBinding {
    typealias Failure = NativeZxcBodyAssetBinding.Failure
    typealias Choice = NativeZxcBodyAssetBinding.Choice

    static func choice(for key: NativeBodyPartKey) throws -> Choice {
        guard key.slot == .front else { throw Failure.unsupportedKey }
        return try NativeZxcBodyAssetBinding.choice(for:key)
    }

    static func select(_ key: NativeBodyPartKey, from catalog: NativeAssetCatalog.Verified,
                       projectedPixels: Double) throws -> NativeAssetCatalog.LODSelection? {
        guard key.slot == .front else { throw Failure.unsupportedKey }
        return try NativeZxcBodyAssetBinding.selectAccessory(key,from:catalog,projectedPixels:projectedPixels)
    }

    static func nativeLOD(_ key: NativeBodyPartKey, from catalog: NativeAssetCatalog.Verified,
                          projectedPixels: Double, meshContracts: Set<NativeAssetCatalog.MeshContract>,
                          materialContracts: Set<String>,
                          textureFormats: Set<NativeAssetCatalog.ArtifactFormat> = []) throws -> NativeAssetCatalog.NativeLOD? {
        guard let selection = try select(key, from: catalog, projectedPixels: projectedPixels) else { return nil }
        return try catalog.nativeLOD(selection.asset.id, lodID: selection.lod.id,
                                     meshContracts: meshContracts, materialContracts: materialContracts,
                                     textureFormats: textureFormats)
    }
}
