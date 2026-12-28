import Foundation

/// A narrow connection to the existing asset catalog. The catalog owns
/// payload verification, material/decoder and LOD admission. This binding
/// owns only how an authored body choice maps to one stable logical asset.
/// No save mutation, fallback geometry, physics or resource allocation.
enum NativeZxcFrontAssetBinding {
    enum Failure: Error, Equatable { case unsupportedKey, unexpectedAsset }
    enum Choice: Equatable { case stock, asset(String) }

    static func choice(for key: NativeBodyPartKey) throws -> Choice {
        guard key.vehicleID == 31, key.slot == .front,
              (0...NativeBodySlot.front.maximumPart).contains(key.part)
        else { throw Failure.unsupportedKey }
        if key.part == 0 { return .stock }
        return .asset("vehicle.zxc-mobile.front.part-\(key.part)")
    }

    /// Stock is absence of an additive front part, not an asset lookup.
    /// The base car is independently owned. Missing/invalid choice is an
    /// error, never a request to change the saved kit or silently use Stock.
    static func select(_ key: NativeBodyPartKey, from catalog: NativeAssetCatalog.Verified,
                       projectedPixels: Double) throws -> NativeAssetCatalog.LODSelection? {
        guard case let .asset(id) = try choice(for: key) else { return nil }
        let selection = try catalog.select(id, projectedPixels: projectedPixels)
        guard selection.asset.id == id, selection.asset.assetClass == .vehicle,
              selection.asset.legacyRegistryID == nil,
              selection.asset.collision.mode == .none, selection.asset.collision.reference == nil,
              selection.asset.deformation == .childTransforms,
              selection.asset.pivots.contains(where: { $0.id == "root" && $0.position == [0,0,0] })
        else { throw Failure.unexpectedAsset }
        return selection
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
