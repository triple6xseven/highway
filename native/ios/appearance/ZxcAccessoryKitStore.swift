import Foundation
import CryptoKit
import Metal
import simd

/// One bounded store per verified catalog revision. The garage can prepare
/// new looks between frame scopes, then adopt the immutable prepared kit as
/// one operation. No hidden fallback, no package I/O during encode, no
/// mutation of stock geometry or simulation, and no global asset cache.
@MainActor
final class ZxcAccessoryKitStore {
    enum Failure:Error,Equatable {case incompatible, capacity, foreignKit}
    fileprivate final class Identity {}
    struct Prepared {
        let descriptor:NativeBodyAppearanceDescriptor
        let accessoryIDs:[String]
        let suppressFactoryWing:Bool
        let wheelStanceMetres:Double
        fileprivate let identity:Identity
        fileprivate let meshes:[ZxcAccessoryMetal.Uploaded]
        fileprivate init(descriptor:NativeBodyAppearanceDescriptor,accessoryIDs:[String],
                         suppressFactoryWing:Bool,wheelStanceMetres:Double,
                         identity:Identity,meshes:[ZxcAccessoryMetal.Uploaded]) {
            self.descriptor=descriptor;self.accessoryIDs=accessoryIDs
            self.suppressFactoryWing=suppressFactoryWing;self.wheelStanceMetres=wheelStanceMetres
            self.identity=identity;self.meshes=meshes
        }
    }

    private let identity=Identity()
    let catalogSHA256:String
    private let catalog:NativeAssetCatalog
    private let assembly:NativeZxcBodyAssetBinding.VerifiedBase
    private let metal:ZxcAccessoryMetal
    private let device:MTLDevice
    // Current 22 distinct meshes total 432,324 uploaded bytes. A new
    // authoring revision exceeding this capability needs explicit budget
    // qualification; never silently evict or drop an equipped part.
    static let maximumAssets=22,maximumBytes=512*1024
    private var cache=[String:ZxcAccessoryMetal.Uploaded]()
    private(set) var cachedBytes=0
    var cachedCount:Int {cache.count}

    init(manifest:Data,root:URL,device:MTLDevice,library:MTLLibrary,
         color:MTLPixelFormat,depth:MTLPixelFormat,sampleCount:Int)throws {
        catalogSHA256=SHA256.hash(data:manifest).map{String(format:"%02x",$0)}.joined()
        catalog=try NativeAssetCatalog.decode(manifest)
        let verified=try NativeAssetCatalog.loadVerified(manifest,packageRoot:root)
        assembly=try NativeZxcBodyAssetBinding.VerifiedBase(catalog:verified)
        self.device=device
        metal=try ZxcAccessoryMetal(device:device,library:library,color:color,depthFormat:depth,sampleCount:sampleCount)
    }

    /// Cache updates commit only after *every* selected asset is admitted and
    /// uploaded. A failed look leaves all existing prepared snapshots usable.
    /// Stable ids refer to this immutable store's revision, never another
    /// catalog's bytes. No untrusted artifact descriptor crosses the API.
    func prepare(_ descriptor:NativeBodyAppearanceDescriptor,projectedPixels:Double)throws->Prepared {
        let plan=try assembly.plan(descriptor,projectedPixels:projectedPixels)
        let parts=try assembly.nativeParts(descriptor,projectedPixels:projectedPixels,
            meshContracts:[.nativeMesh],materialContracts:["zxc.dry.opaque"])
        let ids=parts.map{$0.asset.id}
        guard ids==plan.parts.map({$0.asset.id}),ids.count<=5,Set(ids).count==ids.count,
              plan.suppressedFactoryWingIndices.isEmpty || plan.suppressedFactoryWingIndices==[12198..<12372,25956..<26130]
        else{throw Failure.incompatible}
        var additions=[String:ZxcAccessoryMetal.Uploaded]()
        var result=[ZxcAccessoryMetal.Uploaded]();result.reserveCapacity(ids.count)
        var size=cachedBytes
        for selected in parts {
            let id=selected.asset.id
            if let existing=cache[id] {result.append(existing);continue}
            // This revision currently has one authored native LOD per ID.
            // Do not collapse distinct LODs into one cache identity if the
            // catalog later grows; qualify a real LOD-keyed store first.
            guard selected.asset.lods.count==1,selected.lod.id=="authored",
                  let payloadID=selected.lod.meshes.first?.artifactIds.first,
                  let artifact=catalog.artifacts.first(where:{$0.id==payloadID})
            else{throw Failure.incompatible}
            let pack=try ZxcAccessoryNativePack.load(selected,artifact:artifact)
            let required=pack.vertices.count*MemoryLayout<ZxcOpaqueVertex>.stride+pack.indices.count*MemoryLayout<UInt16>.stride
            guard cache.count+additions.count<Self.maximumAssets,required<=Self.maximumBytes-size else{throw Failure.capacity}
            let upload=try metal.upload(pack)
            guard upload.vertexBytes+upload.indexBytes==required else{throw Failure.incompatible}
            size+=required;additions[id]=upload;result.append(upload)
        }
        for (id,mesh) in additions {cache[id]=mesh}
        cachedBytes=size
        return Prepared(descriptor:descriptor,accessoryIDs:ids,
            suppressFactoryWing:!plan.suppressedFactoryWingIndices.isEmpty,
            wheelStanceMetres:plan.wheelStanceMetres,identity:identity,meshes:result)
    }

    func owns(_ prepared:Prepared)->Bool {prepared.identity === identity}

    /// No encoding for an alien catalog snapshot or invalid frame values.
    /// The caller can validate before any other scene writes, and supplies
    /// the exact existing sprung matrix/material uniforms.
    func validate(_ prepared:Prepared,uniforms:ZxcMaterialUniforms,encoder:MTLRenderCommandEncoder)throws {
        guard prepared.identity === identity else{throw Failure.foreignKit}
        func finite(_ v:SIMD4<Float>)->Bool {v.x.isFinite && v.y.isFinite && v.z.isFinite && v.w.isFinite}
        func matrix(_ m:simd_float4x4)->Bool {
            finite(m.columns.0)&&finite(m.columns.1)&&finite(m.columns.2)&&finite(m.columns.3)
        }
        guard encoder.device === device,matrix(uniforms.model),matrix(uniforms.viewProjection),
              finite(uniforms.eyeBrake),finite(uniforms.paint),finite(uniforms.rim),
              (0...1).contains(uniforms.eyeBrake.w) else{throw Failure.incompatible}
    }

    func encode(_ encoder:MTLRenderCommandEncoder,prepared:Prepared,uniforms:ZxcMaterialUniforms)throws {
        try validate(prepared,uniforms:uniforms,encoder:encoder)
        for mesh in prepared.meshes {
            guard metal.encode(encoder,mesh:mesh,uniforms:uniforms)else{throw Failure.incompatible}
        }
    }
}
