import Foundation
import CryptoKit
import Metal
import simd

// BEGIN PORTABLE ORIGINAL ORDER
fileprivate enum ZxcOriginalAccessoryOrder {
    struct Span {let mesh:Int,indices:Range<Int>}
    enum Failure:Error {case incompatible}
    // Derived/verified against every ordered corner of all 5,400 original
    // tailoredBody combinations. Offsets in the UInt16 index arrays, NOT
    // bytes or vertex counts. Asymmetric ZXC side-exit skirts differ.
    static let leftIndexCounts=[[120,120,144],[150,150,168],[696,696,756],[192,228,276]]
    static func ordered(_ kit:NativeBodyKitCode,_ counts:[Int])throws->[Span] {
        var meshForSlot=[Int](repeating:-1,count:5),next=0,result=[Span]()
        result.reserveCapacity(9)
        for s in NativeBodySlot.allCases {
            let p=kit.part(at:s)
            if p != 0 && !(s == .wing && p == 1) { meshForSlot[s.rawValue]=next;next+=1 }
        }
        guard next==counts.count else{throw Failure.incompatible}
        func append(_ s:NativeBodySlot,_ side:Int?=nil)throws {
            let m=meshForSlot[s.rawValue]
            guard counts.indices.contains(m)else{throw Failure.incompatible}
            let count=counts[m]
            guard count>0,count%3==0 else{throw Failure.incompatible}
            let r:Range<Int>
            if let side=side {
                let p=kit.part(at:s)
                guard (0..<4).contains(s.rawValue),(1...3).contains(p)else{throw Failure.incompatible}
                let cut=leftIndexCounts[s.rawValue][p-1]
                guard cut>0,cut<count,cut%6==0 else{throw Failure.incompatible}
                r=side==0 ? 0..<cut : cut..<count
            }else{r=0..<count}
            if let last=result.last,last.mesh==m,last.indices.upperBound==r.lowerBound {
                result[result.count-1] = .init(mesh:m,indices:last.indices.lowerBound..<r.upperBound)
            }else{result.append(.init(mesh:m,indices:r))}
        }
        for s in NativeBodySlot.allCases where kit.part(at:s)==s.signaturePart {try append(s)}
        for s in [NativeBodySlot.front,.rear] where kit.part(at:s)==5 {try append(s)}
        for side in 0...1 {
            for s in NativeBodySlot.allCases where s != .wing && (1...3).contains(kit.part(at:s)) {try append(s,side)}
        }
        if (2...4).contains(kit.part(at:.wing)){try append(.wing)}
        guard result.count<=9,result.reduce(0,{$0+$1.indices.count})==counts.reduce(0,+) else{throw Failure.incompatible}
        return result
    }
}
// END PORTABLE ORIGINAL ORDER

/// One bounded store per verified catalog revision. The garage can prepare
/// new looks between frame scopes, then adopt the immutable prepared kit as
/// one operation. No hidden fallback, no package I/O during encode, no
/// mutation of stock geometry or simulation, and no global asset cache.
@MainActor
final class ZxcAccessoryKitStore {
    enum Failure:Error,Equatable {case incompatible, capacity, foreignKit}
    fileprivate final class Identity {}
    struct Prepared {
        /// Diagnostic identity of a fully admitted geometry preparation.
        /// It is not render authorization and never regenerated per frame.
        let preparationID=UUID()
        let descriptor:NativeBodyAppearanceDescriptor
        let accessoryIDs:[String]
        let suppressFactoryWing:Bool
        let wheelStanceMetres:Double
        fileprivate let identity:Identity
        fileprivate let meshes:[ZxcAccessoryMetal.Uploaded]
        fileprivate typealias Span=ZxcOriginalAccessoryOrder.Span
        fileprivate let sourceSpans:[Span]
        var accessoryDraws:Int {sourceSpans.count}
        /// Receipts refer to actual authenticated GPU mesh handles in source
        /// slot order; no raw buffers or writable mesh arrays escape the store.
        var accessoryIndices:Int { meshes.reduce(0){$0+$1.indexCount} }
        var equippedBufferBytes:Int { meshes.reduce(0){$0+$1.vertexBytes+$1.indexBytes} }
        func supportsBoundOpaque(on device:MTLDevice)->Bool {
            guard meshes.count==accessoryIDs.count,meshes.count<=5 else{return false}
            for i in meshes.indices where meshes[i].assetID != accessoryIDs[i] || !meshes[i].supportsBoundOpaque(on:device) {return false}
            return true
        }
        /// Scoped caller has preflighted the whole kit on this device and
        /// bound the correct opaque source material/uniform before this call.
        func emitBoundOpaqueParts(_ encoder:MTLRenderCommandEncoder)throws->Int {
            guard supportsBoundOpaque(on:encoder.device) else{throw Failure.incompatible}
            for span in sourceSpans {try meshes[span.mesh].emitBoundOpaque(encoder,range:span.indices)}
            return sourceSpans.count
        }
        fileprivate init(descriptor:NativeBodyAppearanceDescriptor,accessoryIDs:[String],
                         suppressFactoryWing:Bool,wheelStanceMetres:Double,
                         identity:Identity,meshes:[ZxcAccessoryMetal.Uploaded],spans:[Span]) {
            self.sourceSpans=spans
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
    var standalonePipelineCount:Int {metal.standalonePipelineCount}

    init(manifest:Data,root:URL,device:MTLDevice,library:MTLLibrary,
         color:MTLPixelFormat,depth:MTLPixelFormat,sampleCount:Int,
         renderMode:ZxcAccessoryMetal.RenderMode = .standalone)throws {
        catalogSHA256=SHA256.hash(data:manifest).map{String(format:"%02x",$0)}.joined()
        catalog=try NativeAssetCatalog.decode(manifest)
        let verified=try NativeAssetCatalog.loadVerified(manifest,packageRoot:root)
        assembly=try NativeZxcBodyAssetBinding.VerifiedBase(catalog:verified)
        self.device=device
        metal=try ZxcAccessoryMetal(device:device,library:library,color:color,depthFormat:depth,sampleCount:sampleCount,renderMode:renderMode)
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
        let spans=try ZxcOriginalAccessoryOrder.ordered(descriptor.equipped,result.map{$0.indexCount})
        for (id,mesh) in additions {cache[id]=mesh}
        cachedBytes=size
        return Prepared(descriptor:descriptor,accessoryIDs:ids,
            suppressFactoryWing:!plan.suppressedFactoryWingIndices.isEmpty,
            wheelStanceMetres:plan.wheelStanceMetres,identity:identity,meshes:result,spans:spans)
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
        guard standalonePipelineCount==1 else{throw Failure.incompatible}
        try validate(prepared,uniforms:uniforms,encoder:encoder)
        for mesh in prepared.meshes {
            guard metal.encode(encoder,mesh:mesh,uniforms:uniforms)else{throw Failure.incompatible}
        }
    }
}
