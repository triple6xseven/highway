import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

/// Inactive, bounded resource-descriptor contract. No importer, geometry
/// generator, Metal allocation, road/collision query or global mutable cache.
enum NativeAssetCatalogError: Error, Equatable {
    case invalid(String), missing(String), integrity(String), unsupported(String)
}

struct NativeAssetBounds: Decodable, Equatable {
    let min,max:[Double]
    var valid:Bool { vector(min) && vector(max) && (0..<3).allSatisfy{min[$0]<=max[$0]} }
    func contains(_ other:Self)->Bool {
        valid && other.valid && (0..<3).allSatisfy{min[$0]<=other.min[$0] && max[$0]>=other.max[$0]}
    }
}

struct NativeAssetCatalog: Decodable {
    struct Coordinates:Decodable {
        let units,handedness,positiveX,positiveY,forward:String
        var valid:Bool {units=="metres" && handedness=="right" && positiveX=="right" && positiveY=="up" && forward=="-z"}
    }
    enum AssetClass:String,Decodable {case vehicle,foliage,fauna,building,prop,terrain;case roadDetail="road-detail"}
    enum SourceKind:String,Decodable {case gameBake="game-bake",blender,gltf}
    struct SourceFile:Decodable {
        let path,sha256:String;let bytes:UInt64
        var valid:Bool {safePath(path) && digest(sha256,64) && bytes>0}
    }
    struct Source:Decodable {
        let kind:SourceKind;let revision:String;let inputs,receipts:[SourceFile]
    }
    enum ArtifactFormat:String,Decodable,Hashable {
        case zxcBase="zxc-base-json-v1",zxcMaterials="zxc-materials-json-v1"
        case blenderGLB="blender-glb-v2",nativeMesh="native-mesh-v1"
        case texturePNG="texture-png",textureKTX2="texture-ktx2"
        var texture:Bool {self == .texturePNG  ||  self == .textureKTX2}
    }
    struct Artifact:Decodable {
        let id,originPath,packagePath,sha256:String;let format:ArtifactFormat;let bytes:UInt64
    }
    struct Pivot:Decodable {let id:String;let position:[Double]}
    enum Deformation:String,Decodable {case rigid,childTransforms="child-transforms",shaderDeformed="shader-deformed"}
    enum CollisionMode:String,Decodable {case none,external}
    struct Collision:Decodable {let mode:CollisionMode;let reference:String?}

    enum MaterialModel:String,Decodable {case legacyAnalytic="legacy-analytic",legacyVertexColor="legacy-vertex-color",metallicRoughness="metallic-roughness"}
    enum AlphaMode:String,Decodable {case opaque,mask,blend}
    enum TextureSemantic:String,Decodable,Hashable {
        case baseColor="base-color",normal,metalRoughness="metal-roughness",occlusion,emissive,opacity,shaderData="shader-data"
        var srgb:Bool {self == .baseColor  ||  self == .emissive}
    }
    struct TextureBinding:Decodable {let semantic:TextureSemantic;let textureID:String}
    struct PBR:Decodable {
        let baseColor:[Double];let metallic,roughness:Double
        var valid:Bool {baseColor.count==4 && baseColor.allSatisfy(unit) && unit(metallic) && unit(roughness)}
    }
    struct Material:Decodable {
        let id:String;let model:MaterialModel;let alphaMode:AlphaMode;let doubleSided:Bool
        let shaderContract:String;let pbr:PBR?;let alphaCutoff:Double?
        let textureBindings:[TextureBinding]
    }
    enum ColorSpace:String,Decodable {case linear,srgb}
    enum GPUFormat:String,Decodable {
        case rgba8,astc4x4,astc6x6,astc8x8
        var block:UInt64 {switch self{case .rgba8:return 1;case .astc4x4:return 4;case .astc6x6:return 6;case .astc8x8:return 8}}
        var blockBytes:UInt64 {self == .rgba8 ? 4:16}
    }
    struct Texture:Decodable {
        let id,artifactID:String;let width,height,mipLevels:UInt64
        let colorSpace:ColorSpace;let gpuFormat:GPUFormat
        let estimatedBytes:UInt64
        /// Tight payload estimate (not Metal alignment, heap or working-set
        /// memory). Include every declared mip, including partial ASTC blocks.
        func payloadBytes()throws->UInt64 {
            try require((1...16384).contains(width) && (1...16384).contains(height) && (1...15).contains(mipLevels),"texture dimensions/mips")
            var w=width,h=height,n:UInt64=0
            let b=gpuFormat.block
            for i in 0..<mipLevels {
                if i>0 {
                    try require(w>1 || h>1,"texture mip exceeds complete chain")
                    w=max(1,w/2);h=max(1,h/2)
                }
                n=try add(n,multiply(multiply((w+b-1)/b,(h+b-1)/b),gpuFormat.blockBytes))
            }
            return n
        }
    }
    enum MeshContract:String,Decodable,Hashable {
        case zxcOpaque="zxc-opaque-v1",zxcOptics="zxc-optics-v1"
        case gltfNodeImport="gltf-node-import-v2",nativeMesh="native-mesh-v1"
        var importOnly:Bool {self == .gltfNodeImport}
    }
    enum EstimateBasis:String,Decodable {case nativePacked="native-packed",sourceDecoded="source-decoded"}
    enum VertexAttribute:String,Decodable,Hashable {
        case position3="position-f32x3",position4="position-f32x4"
        case normal3="normal-f32x3",normal4="normal-f32x4",uv="uv-f32x2",tangent="tangent-f32x4"
        case finish="finish-f32x4",optical="optical-f32x4"
        case color16="color-unorm16x4",color8="color-unorm8x4",color4="color-f32x4"
        var bytes:UInt64 {
            switch self{case .position3,.normal3:return 12;case .uv,.color16:return 8;case .color8:return 4;default:return 16}
        }
    }
    struct Mesh:Decodable {
        let id,selector,materialId:String;let meshContract:MeshContract;let artifactIds:[String]
        let vertexCount,indexCount,vertexStrideBytes,indexBytes:UInt64
        let estimateBasis:EstimateBasis;let attributes:[VertexAttribute];let restBounds:NativeAssetBounds
        func payloadBytes()throws->UInt64 {try add(multiply(vertexCount,vertexStrideBytes),multiply(indexCount,indexBytes))}
    }
    struct Budget:Decodable {
        let geometryBytes,textureBytes:UInt64
    }
    struct LOD:Decodable {
        let id:String;let minProjectedPixels:Double;let restBounds:NativeAssetBounds
        let meshes:[Mesh];let textureIds:[String];let budget:Budget
    }
    struct Asset:Decodable {
        let id:String;let assetClass:AssetClass;let legacyRegistryID:Int?
        let source:Source;let deformation:Deformation;let restBounds:NativeAssetBounds
        let pivots:[Pivot];let collision:Collision;let materials:[Material];let textures:[Texture];let lods:[LOD]
        // Metadata selection only; no proof of a payload or decoder.
        func selectedLOD(projectedPixels:Double)throws->LOD {
            guard projectedPixels.isFinite,projectedPixels>=0 else{throw NativeAssetCatalogError.invalid("projected size")}
            guard let lod=lods.first(where:{$0.minProjectedPixels<=projectedPixels})else{throw NativeAssetCatalogError.missing(id)}
            return lod
        }
    }

    /// Admission limits, not art-direction budgets or a hardware performance
    /// claim. A caller may deliberately configure a different bounded sector
    /// or asset class; do not generate or silently substitute a cheaper mesh.
    struct Limits {
        var manifestBytes=512*1024
        var assets=1024,artifacts=4096,sourceFilesPerAsset=512
        var lodsPerAsset=16,meshesPerLOD=256,materialsPerAsset=256,texturesPerAsset=256,pivotsPerAsset=256
        var artifactBytes:UInt64=256*1024*1024,totalArtifactBytes:UInt64=1024*1024*1024
        var geometryBytesPerLOD:UInt64=128*1024*1024,textureBytesPerLOD:UInt64=256*1024*1024
    }
    let schemaVersion:Int;let coordinates:Coordinates;let artifacts:[Artifact];let assets:[Asset]

    /// Bounded metadata validation only. A decoded descriptor is deliberately
    /// NOT proof that the files exist or the renderer can construct a mesh.
    static func decode(_ data:Data,limits:Limits=Limits()) throws->Self {
        try require(limits.manifestBytes>0 && data.count<=limits.manifestBytes,"manifest byte limit")
        let v=try JSONDecoder().decode(Self.self,from:data)
        try v.validate(limits)
        return v
    }

    private func validate(_ l:Limits)throws {
        try require(schemaVersion==1 && coordinates.valid,"schema/units/axes")
        try require(!assets.isEmpty && assets.count<=l.assets && !artifacts.isEmpty && artifacts.count<=l.artifacts,"catalog count")
        let byArtifact=try unique(artifacts,id:{ $0.id })
        try require(Set(artifacts.map(\.packagePath)).count==artifacts.count && Set(artifacts.map(\.originPath)).count==artifacts.count,"duplicate resource path")
        var total:UInt64=0
        for a in artifacts {
            try require(safePath(a.packagePath) && safePath(a.originPath) && digest(a.sha256,64) && a.bytes>0 && a.bytes<=l.artifactBytes,"artifact identity/budget")
            total=try add(total,a.bytes)
        }
        try require(total<=l.totalArtifactBytes,"catalog file budget")
        _=try unique(assets,id:{$0.id})
        try require(Set(assets.compactMap(\.legacyRegistryID)).count==assets.compactMap(\.legacyRegistryID).count,"duplicate legacy identity")
        var used=Set<String>()
        for a in assets {
            try require(a.id.hasPrefix("vehicle.") == (a.assetClass == .vehicle),"logical vehicle namespace")
            if let legacy=a.legacyRegistryID {try require(a.assetClass == .vehicle && legacy>=0,"legacy identity")}
            try require(digest(a.source.revision,40) && !a.source.inputs.isEmpty && a.source.inputs.count+a.source.receipts.count<=l.sourceFilesPerAsset,"source identity/count")
            let files=a.source.inputs+a.source.receipts
            try require(files.allSatisfy(\.valid) && Set(files.map(\.path)).count==files.count,"source file provenance")
            try require(a.restBounds.valid && !a.pivots.isEmpty && a.pivots.count<=l.pivotsPerAsset,"visual bounds/pivots")
            let pivots=try unique(a.pivots,id:{$0.id})
            try require(pivots["root"] != nil && a.pivots.allSatisfy{vector($0.position)},"root/pivot position")
            // No render-bound-derived hull. A world/physics owner can assign
            // an independent stable contract; decorative assets have none.
            switch a.collision.mode {
            case .none:try require(a.collision.reference==nil,"decorative collision")
            case .external:try require(a.collision.reference.map(identifier)==true,"independent collision reference")
            }
            try require(!a.materials.isEmpty && a.materials.count<=l.materialsPerAsset && a.textures.count<=l.texturesPerAsset,"material/texture count")
            let materials=try unique(a.materials,id:{$0.id}),textures=try unique(a.textures,id:{$0.id})
            for t in a.textures {
                guard let resource=byArtifact[t.artifactID] else{throw NativeAssetCatalogError.missing(t.artifactID)}
                try require(resource.format.texture && t.estimatedBytes == (try t.payloadBytes()),"texture artifact/estimate")
                used.insert(resource.id)
            }
            for m in a.materials {
                try require(identifier(m.shaderContract) && Set(m.textureBindings.map(\.semantic)).count==m.textureBindings.count,"material slot contract")
                if m.model == .metallicRoughness {
                    try require(m.pbr?.valid==true,"PBR factors")
                } else {
                    try require(m.pbr==nil,"legacy material must not invent PBR factors")
                }
                if m.alphaMode == .mask {try require(m.alphaCutoff.map(unit)==true,"alpha cutoff")}
                else {try require(m.alphaCutoff==nil,"unexpected cutoff")}
                for binding in m.textureBindings {
                    guard let texture=textures[binding.textureID]else{throw NativeAssetCatalogError.missing(binding.textureID)}
                    try require((texture.colorSpace == .srgb)==binding.semantic.srgb,"texture color space")
                }
            }
            try require(!a.lods.isEmpty && a.lods.count<=l.lodsPerAsset,"LOD count")
            _=try unique(a.lods,id:{$0.id})
            var prior=Double.infinity,allMaterials=Set<String>(),allTextures=Set<String>()
            for lod in a.lods {
                try require(lod.minProjectedPixels.isFinite && lod.minProjectedPixels>=0 && lod.minProjectedPixels<prior,"LOD thresholds/ordering")
                prior=lod.minProjectedPixels
                try require(a.restBounds.contains(lod.restBounds) && !lod.meshes.isEmpty && lod.meshes.count<=l.meshesPerLOD,"LOD bounds/mesh count")
                _=try unique(lod.meshes,id:{$0.id})
                var g:UInt64=0,t:UInt64=0,expectedTextures=Set<String>()
                for mesh in lod.meshes {
                    try require(lod.restBounds.contains(mesh.restBounds) && !mesh.selector.isEmpty && mesh.selector.utf8.count<=128,"mesh bounds/selector")
                    try require(mesh.vertexCount>=3 && mesh.indexCount>=3 && mesh.indexCount%3==0 && (mesh.indexBytes==2 || mesh.indexBytes==4),"mesh element counts")
                    try require(mesh.vertexCount<=(mesh.indexBytes==2 ? 65536:UInt64(UInt32.max)+1),"index address space")
                    let layout=Set(mesh.attributes)
                    try require(layout.count==mesh.attributes.count && layout.contains(.position3) != layout.contains(.position4),"vertex attribute semantics")
                    let logicalStride=mesh.attributes.reduce(UInt64(0)){$0+$1.bytes}
                    try require(mesh.vertexStrideBytes>=logicalStride && mesh.vertexStrideBytes<=256,"vertex stride")
                    guard let material=materials[mesh.materialId]else{throw NativeAssetCatalogError.missing(mesh.materialId)}
                    allMaterials.insert(material.id)
                    expectedTextures.formUnion(material.textureBindings.map(\.textureID))
                    var formats=Set<ArtifactFormat>()
                    try require(!mesh.artifactIds.isEmpty && Set(mesh.artifactIds).count==mesh.artifactIds.count,"mesh payload refs")
                    for id in mesh.artifactIds {
                        guard let resource=byArtifact[id]else{throw NativeAssetCatalogError.missing(id)}
                        try require(formats.insert(resource.format).inserted,"duplicate mesh payload format")
                        used.insert(id)
                    }
                    // Structural link to known loaders. Imported GLB remains
                    // a descriptor only until converted to packed native mesh.
                    switch mesh.meshContract {
                    case .zxcOpaque:
                        try require(formats==[.zxcBase,.zxcMaterials] && a.id=="vehicle.zxc-mobile" && a.legacyRegistryID==31 &&
                            mesh.selector=="opaque-prefix" && mesh.estimateBasis == .nativePacked &&
                            mesh.vertexCount==23484 && mesh.indexCount==56796 && mesh.vertexStrideBytes==48 && mesh.indexBytes==4 &&
                            layout==[.position4,.normal4,.finish],"ZXC opaque payload contract")
                    case .zxcOptics:
                        let windows=mesh.selector=="windows"
                        try require(formats==[.zxcMaterials] && a.id=="vehicle.zxc-mobile" && a.legacyRegistryID==31 &&
                            (windows || mesh.selector=="headlight-covers") && mesh.estimateBasis == .nativePacked &&
                            mesh.vertexCount==(windows ? 567:336) && mesh.indexCount==(windows ? 2736:1656) &&
                            mesh.vertexStrideBytes==48 && mesh.indexBytes==4 && layout==[.position4,.normal4,.optical],"ZXC optics payload contract")
                    case .gltfNodeImport:
                        try require(formats==[.blenderGLB] && mesh.estimateBasis == .sourceDecoded,"GLB import payload contract")
                    case .nativeMesh:
                        try require(formats==[.nativeMesh] && mesh.estimateBasis == .nativePacked,"native mesh payload contract")
                    }
                    g=try add(g,mesh.payloadBytes())
                }
                let zxc=lod.meshes.filter{$0.meshContract == .zxcOpaque || $0.meshContract == .zxcOptics}
                if !zxc.isEmpty {
                    try require(lod.meshes.count==3 && zxc.count==3 &&
                        Set(zxc.map(\.selector))==["opaque-prefix","windows","headlight-covers"] && g==1415328,
                        "complete existing ZXC material geometry")
                }
                try require(Set(lod.textureIds).count==lod.textureIds.count && Set(lod.textureIds)==expectedTextures,"LOD texture residency contract")
                for id in lod.textureIds {
                    guard let texture=textures[id]else{throw NativeAssetCatalogError.missing(id)}
                    t=try add(t,texture.estimatedBytes);allTextures.insert(id)
                }
                try require(g==lod.budget.geometryBytes && t==lod.budget.textureBytes && g<=l.geometryBytesPerLOD && t<=l.textureBytesPerLOD,"LOD residency estimate/budget")
            }
            try require(prior==0 && allMaterials==Set(materials.keys) && allTextures==Set(textures.keys),"complete explicit LOD/material/texture declarations")
        }
        try require(used==Set(byArtifact.keys),"unreferenced artifact")
    }

    /// Immutable receipt of verified package bytes; no vertex allocation.
    /// Callers must still use the corresponding authenticated mesh decoder.
    struct Verified {
        fileprivate let catalog:NativeAssetCatalog
        fileprivate let files:[String:URL]
        func select(_ id:String,projectedPixels:Double)throws->LODSelection {
            guard let a=catalog.assets.first(where:{$0.id==id})else{throw NativeAssetCatalogError.missing(id)}
            return .init(asset:a,lod:try a.selectedLOD(projectedPixels:projectedPixels))
        }
        /// Exactly the selected ID/LOD; never fall back to another LOD or a
        /// square proxy when a material, payload or decoder is unavailable.
        func nativeLOD(_ assetID:String,lodID:String,meshContracts:Set<MeshContract>,
                       materialContracts:Set<String>,textureFormats:Set<ArtifactFormat>=[])throws->NativeLOD {
            guard let asset=catalog.assets.first(where:{$0.id==assetID}),
                  let lod=asset.lods.first(where:{$0.id==lodID})else{throw NativeAssetCatalogError.missing(assetID+"/"+lodID)}
            var payloads=[String:URL]()
            for mesh in lod.meshes {
                guard !mesh.meshContract.importOnly,meshContracts.contains(mesh.meshContract) else{
                    throw NativeAssetCatalogError.unsupported(mesh.meshContract.rawValue)
                }
                guard let material=asset.materials.first(where:{$0.id==mesh.materialId}) else{
                    throw NativeAssetCatalogError.missing(mesh.materialId)
                }
                guard materialContracts.contains(material.shaderContract)else{
                    throw NativeAssetCatalogError.unsupported(material.shaderContract)
                }
                for id in mesh.artifactIds {
                    guard let url=files[id]else{throw NativeAssetCatalogError.missing(id)}
                    payloads[id]=url
                }
            }
            for id in lod.textureIds {
                guard let tex=asset.textures.first(where:{$0.id==id}),
                      let artifact=catalog.artifacts.first(where:{$0.id==tex.artifactID}),let url=files[artifact.id]else{
                    throw NativeAssetCatalogError.missing(id)
                }
                guard textureFormats.contains(artifact.format)else{throw NativeAssetCatalogError.unsupported(artifact.format.rawValue)}
                payloads[artifact.id]=url
            }
            return .init(asset:asset,lod:lod,verifiedPayloads:payloads)
        }
    }
    struct LODSelection {let asset:Asset;let lod:LOD}
    struct NativeLOD {
        let asset:Asset;let lod:LOD;let verifiedPayloads:[String:URL]
        // Rest bounds cannot certify moving child/animated culling envelopes.
        var requiresRuntimeDeformationEnvelope:Bool {asset.deformation != .rigid}
    }

    // Feed exactly the declared file bytes in bounded chunks. No whole
    // texture/mesh Data allocation merely to authenticate its digest.
    typealias ChunkReader = (_ consume:(Data)throws->Void)throws->Void
    typealias StreamDigest = (_ read:ChunkReader)throws->String
    #if canImport(CryptoKit)
    static func loadVerified(_ data:Data,packageRoot:URL,limits:Limits=Limits())throws->Verified {
        try verify(data,packageRoot:packageRoot,limits:limits){read in
            var hasher=SHA256()
            try read{hasher.update(data:$0)}
            return hasher.finalize().map{String(format:"%02x",$0)}.joined()
        }
    }
    #endif
    #if HIGHWAY_ASSET_CONTRACT_HOST_ONLY
    // Explicit test-only seam: Linux hosts use the real OS SHA-256 on the
    // exact bounded bytes; the Apple path above uses system CryptoKit.
    static func verifyForHost(_ data:Data,packageRoot:URL,limits:Limits=Limits(),hash:StreamDigest)throws->Verified {
        try verify(data,packageRoot:packageRoot,limits:limits,hash:hash)
    }
    #endif
    private static func verify(_ data:Data,packageRoot:URL,limits:Limits,hash:StreamDigest)throws->Verified {
        let descriptor=try decode(data,limits:limits)
        try require(packageRoot.isFileURL,"package root URL")
        let root=packageRoot.standardizedFileURL.resolvingSymlinksInPath(),prefix=root.path+"/"
        var files=[String:URL]()
        for a in descriptor.artifacts {
            let url=root.appendingPathComponent(a.packagePath).standardizedFileURL
            // Trusted immutable app bundle or staging directory only. Reject
            // external paths, escaping or substituted symlinks, and devices.
            try require(url.path.hasPrefix(prefix) && url.resolvingSymlinksInPath().path==url.path,"artifact path escape")
            guard FileManager.default.fileExists(atPath:url.path) else{throw NativeAssetCatalogError.missing(a.id)}
            let attrs=try FileManager.default.attributesOfItem(atPath:url.path)
            guard attrs[.type] as? FileAttributeType == .typeRegular,
                  let size=attrs[.size] as? NSNumber,size.uint64Value==a.bytes,
                  let count=Int(exactly:a.bytes),count<Int.max else{throw NativeAssetCatalogError.integrity(a.id)}
            let file=try FileHandle(forReadingFrom:url);defer{try? file.close()}
            let actual=try hash{consume in
                var remaining=count
                while remaining>0 {
                    let part=try file.read(upToCount:min(65536,remaining)) ?? Data()
                    guard !part.isEmpty && part.count<=remaining else{throw NativeAssetCatalogError.integrity(a.id)}
                    try consume(part);remaining-=part.count
                }
                let tail=try file.read(upToCount:1) ?? Data()
                guard tail.isEmpty else{throw NativeAssetCatalogError.integrity(a.id)}
            }
            guard actual==a.sha256 else{throw NativeAssetCatalogError.integrity(a.id)}
            files[a.id]=url
        }
        return .init(catalog:descriptor,files:files)
    }
}
private func require(_ value:Bool,_ reason:String)throws {if !value{throw NativeAssetCatalogError.invalid(reason)}}
private func unit(_ x:Double)->Bool{x.isFinite && (0...1).contains(x)}
private func vector(_ x:[Double])->Bool{x.count==3 && x.allSatisfy{$0.isFinite && abs($0)<=1_000_000}}
private func digest(_ s:String,_ n:Int)->Bool{s.utf8.count==n && s.utf8.allSatisfy{(48...57).contains($0) || (97...102).contains($0)}}
private func identifier(_ s:String)->Bool {
    let allowed=s.utf8.count
    guard (1...128).contains(allowed),let first=s.utf8.first,(97...122).contains(first)else{return false}
    let parts=s.split(omittingEmptySubsequences:false,whereSeparator:{$0=="." || $0=="-"})
    return parts.allSatisfy{!$0.isEmpty && $0.utf8.allSatisfy{(97...122).contains($0) || (48...57).contains($0)}}
}
private func safePath(_ s:String)->Bool {
    let parts=s.split(separator:"/",omittingEmptySubsequences:false)
    return (1...512).contains(s.utf8.count) && parts.allSatisfy{part in
        !part.isEmpty && part != "." && part != ".." && part.utf8.allSatisfy{(65...90).contains($0) || (97...122).contains($0) || (48...57).contains($0) || [45,46,95].contains($0)}
    }
}
private func unique<T>(_ rows:[T],id:(T)->String)throws->[String:T] {
    var map=[String:T]()
    for row in rows {let key=id(row);try require(identifier(key) && map.updateValue(row,forKey:key)==nil,"invalid/duplicate identifier")}
    return map
}
private func add(_ a:UInt64,_ b:UInt64)throws->UInt64 {
    let(r,o)=a.addingReportingOverflow(b);try require(!o,"byte count overflow");return r
}
private func multiply(_ a:UInt64,_ b:UInt64)throws->UInt64 {
    let(r,o)=a.multipliedReportingOverflow(by:b);try require(!o,"byte count overflow");return r
}
