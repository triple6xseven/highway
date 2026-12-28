import Foundation
import CryptoKit

/// Immutable presentation plan for a single verified base + additive parts.
/// No edits to equipped kit, physical wheel positions, collision or GPU buffers.
struct NativeZxcBodyVisualPlan {
    let descriptor: NativeBodyAppearanceDescriptor
    let parts: [NativeAssetCatalog.LODSelection]
    /// Index offsets in the verified opaque STOCK body, not vertex offsets.
    let suppressedFactoryWingIndices: [Range<Int>]
    /// Existing showroom widening, for the four visual wheel transforms only.
    let wheelStanceMetres: Double
}

enum NativeZxcBodyAssetBinding {
    enum Failure: Error, Equatable { case unsupportedKey, unexpectedAsset, unsupportedBaseRevision }
    enum Choice: Equatable { case stock, suppressFactoryWing, asset(String) }
    private static let slotNames = ["front","skirts","arches","rear","wing"]
    private static let stance = [0.0,0.028,0.067,0.073,0.067]

    static func choice(for key: NativeBodyPartKey) throws -> Choice {
        guard key.vehicleID == 31, (0...key.slot.maximumPart).contains(key.part)
        else { throw Failure.unsupportedKey }
        // Wing None suppresses the factory wing but adds no geometry.
        if key.part == 0 { return .stock }
        if key.slot == .wing && key.part == 1 { return .suppressFactoryWing }
        return .asset("vehicle.zxc-mobile.\(slotNames[key.slot.rawValue]).part-\(key.part)")
    }

    static func selectAccessory(_ key: NativeBodyPartKey, from catalog: NativeAssetCatalog.Verified,
                                projectedPixels: Double) throws -> NativeAssetCatalog.LODSelection? {
        guard case let .asset(id) = try choice(for:key) else { return nil }
        let selection = try catalog.select(id,projectedPixels:projectedPixels)
        guard selection.asset.id == id, selection.asset.assetClass == .vehicle,
              selection.asset.legacyRegistryID == nil,
              selection.asset.collision.mode == .none, selection.asset.collision.reference == nil,
              selection.asset.deformation == .childTransforms,
              selection.asset.pivots.contains(where:{$0.id=="root" && $0.position == [0,0,0]})
        else {throw Failure.unexpectedAsset}
        return selection
    }

    /// The range witness belongs to one exact existing base revision.
    /// A future mesh revision supplies its own authored, qualified mask;
    /// never apply these offsets to new geometry merely because its ID matches.
    private static let verifiedStockBaseSHA = "3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca"
    private static let factoryWingMask = [12198..<12372,25956..<26130]

    struct VerifiedBase {
        fileprivate let catalog: NativeAssetCatalog.Verified
        /// Authenticate once on setup/streaming, not per draw or selection.
        init(catalog: NativeAssetCatalog.Verified) throws {
            let base = try catalog.nativeLOD("vehicle.zxc-mobile",lodID:"authored",
                meshContracts:[.zxcOpaque,.zxcOptics],
                materialContracts:["zxc.dry.opaque","zxc.dry.windows","zxc.dry.headlight-covers"])
            guard base.asset.legacyRegistryID == 31,
                  base.asset.collision.mode == .external,
                  base.asset.collision.reference == "physics.vehicle-registry.31",
                  let url=base.verifiedPayloads["zxc.base"]
            else {throw Failure.unsupportedBaseRevision}
            let file=try FileHandle(forReadingFrom:url)
            defer {try? file.close()}
            var sha=SHA256(),count=0
            while let bytes=try file.read(upToCount:65536),!bytes.isEmpty {
                count+=bytes.count
                guard count<=3034087 else {throw Failure.unsupportedBaseRevision}
                sha.update(data:bytes)
            }
            guard count==3034087,
                  sha.finalize().map({String(format:"%02x",$0)}).joined()==NativeZxcBodyAssetBinding.verifiedStockBaseSHA
            else {throw Failure.unsupportedBaseRevision}
            self.catalog=catalog
        }

        func plan(_ descriptor: NativeBodyAppearanceDescriptor, projectedPixels: Double) throws -> NativeZxcBodyVisualPlan {
            guard descriptor.vehicleID==31 else {throw Failure.unsupportedKey}
            guard projectedPixels.isFinite && projectedPixels>=0 else {throw NativeAssetCatalogError.invalid("projected size")}
            // All choices admitted or none: no silent partial assembly.
            let parts=try descriptor.parts.compactMap{try NativeZxcBodyAssetBinding.selectAccessory($0,from:catalog,projectedPixels:projectedPixels)}
            return .init(descriptor:descriptor,parts:parts,
                suppressedFactoryWingIndices:descriptor.equipped.part(at:.wing)==0 ? [] : NativeZxcBodyAssetBinding.factoryWingMask,
                wheelStanceMetres:NativeZxcBodyAssetBinding.stance[descriptor.equipped.part(at:.arches)])
        }

        /// A catalog may describe import-only resources. A native render plan
        /// requires actual decoder capabilities for EVERY requested accessory.
        func nativeParts(_ descriptor: NativeBodyAppearanceDescriptor, projectedPixels: Double,
                         meshContracts: Set<NativeAssetCatalog.MeshContract>,
                         materialContracts: Set<String>,
                         textureFormats: Set<NativeAssetCatalog.ArtifactFormat> = []) throws -> [NativeAssetCatalog.NativeLOD] {
            let current=try plan(descriptor,projectedPixels:projectedPixels)
            return try current.parts.map {try catalog.nativeLOD($0.asset.id,lodID:$0.lod.id,
                meshContracts:meshContracts,materialContracts:materialContracts,textureFormats:textureFormats)}
        }
    }
}
