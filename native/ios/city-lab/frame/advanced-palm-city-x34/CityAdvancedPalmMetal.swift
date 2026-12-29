#if canImport(Metal) && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
import Foundation
import Metal
import simd

/// Reuse original authenticated Palm geometry, instance ABI and actual stock
/// fragment shader. No independent scene, target, clear, command, upload
/// queue, wait, submission, drawable or physics. This opaque layer belongs
/// in caller's same existing encoder before sky/transparent glows.
@MainActor final class CityAdvancedPalmMetal {
    struct Prepared {
        fileprivate let owner,token,receiptID,viewID,materialID:UUID
        fileprivate let packet:CityAdvancedPalmPacket
        fileprivate let color,depth:MTLTexture
        var projectedIDs:[Int]{packet.selection.batch.siteIDs}
        var physicalIDs:[Int]{packet.selection.physicalIDs}
        var contextIDs:[Int]{packet.selection.contextIDs}
        fileprivate init(owner:UUID,token:UUID,stamp:CityStageComposedStamp,packet:CityAdvancedPalmPacket,color:MTLTexture,depth:MTLTexture){
            self.owner=owner;self.token=token;receiptID=stamp.receiptID;viewID=stamp.viewID;materialID=stamp.materialID
            self.packet=packet;self.color=color;self.depth=depth
        }
    }
    private let device:MTLDevice,id=UUID(),catalogue:CityAdvancedPalmCatalogue,palm:NativePalmMetal
    private var preparedToken,lastPreparedReceipt:UUID?
    func isOwned(by other:MTLDevice)->Bool{device === other}

    /// Convenience for the caller's existing sealed package descriptor.
    /// Original parser and digest-checked pack admission; no duplicate
    /// texture/geometry resource, no locally constructed substitute.
    static func loadPack(palmDescriptor:Data,packageRoot:URL)throws->NativePalmPack {
        let parsed=try NativeAssetCatalog.decode(palmDescriptor)
        guard parsed.assets.count==1,let a=parsed.assets.first,a.id==NativePalmPack.assetID,a.lods.count==1,a.lods[0].id=="authored",
              parsed.artifacts.count==1,let artifact=parsed.artifacts.first,artifact.id==NativePalmPack.artifactID,
              artifact.sha256==NativePalmPack.packSHA else{throw CityAdvancedPalmError.invalidCatalogue}
        let verified=try NativeAssetCatalog.loadVerified(palmDescriptor,packageRoot:packageRoot)
        let selected=try verified.nativeLOD(NativePalmPack.assetID,lodID:"authored",meshContracts:[.nativeMesh],materialContracts:[NativePalmPack.materialContract])
        return try NativePalmPack.load(selected,artifact:artifact)
    }
    init(device:MTLDevice,library:MTLLibrary,pack:NativePalmPack,catalogue:CityAdvancedPalmCatalogue)throws {
        guard library.device === device else{throw CityAdvancedPalmError.incompatibleTarget}
        self.device=device;self.catalogue=catalogue
        // Existing immutable 77,188-byte shared geometry, no GPU upload
        // dependency: makeBuffer(bytes:) copies actual pack once at init.
        palm=try NativePalmMetal(device:device,library:library,colorPixelFormat:.bgra8Unorm_srgb,
                depthPixelFormat:.depth32Float,sampleCount:1,pack:pack,enablesPCBlade:false)
    }
    private func target(color:MTLTexture,depth:MTLTexture,width:Int,height:Int)throws {
        guard color.device === device,depth.device === device,color !== depth,
              color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,
              color.textureType == .type2D,depth.textureType == .type2D,color.sampleCount==1,depth.sampleCount==1,
              color.storageMode == .private,depth.storageMode == .private,color.mipmapLevelCount==1,depth.mipmapLevelCount==1,
              color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget),
              color.width==width,color.height==height,depth.width==width,depth.height==height else{throw CityAdvancedPalmError.incompatibleTarget}
    }
    func prepare(accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,color:MTLTexture,depth:MTLTexture)throws->Prepared {
        guard current(),lastPreparedReceipt != accepted.stamp.receiptID else{throw CityAdvancedPalmError.stale}
        preparedToken=nil
        let input=accepted.frame.terrain.input
        try target(color:color,depth:depth,width:input.width,height:input.height)
        let packet=try CityAdvancedPalmPacket.prepare(catalogue:catalogue,accepted:accepted,current:current)
        guard current()else{throw CityAdvancedPalmError.stale}
        let token=UUID();preparedToken=token;lastPreparedReceipt=accepted.stamp.receiptID
        return .init(owner:id,token:token,stamp:accepted.stamp,packet:packet,color:color,depth:depth)
    }
    func validate(_ prepared:Prepared,accepted:CityAdvancedViewAdmission.Candidate,color:MTLTexture,depth:MTLTexture,current:@MainActor ()->Bool)throws {
        let s=accepted.stamp
        guard prepared.owner==id,prepared.token==preparedToken,prepared.receiptID==s.receiptID,
              prepared.viewID==s.viewID,prepared.materialID==s.materialID,current()else{throw CityAdvancedPalmError.stale}
        guard color === prepared.color,depth === prepared.depth else{throw CityAdvancedPalmError.incompatibleTarget}
    }
    @discardableResult func encode(_ prepared:Prepared,accepted:CityAdvancedViewAdmission.Candidate,encoder e:MTLRenderCommandEncoder,color:MTLTexture,depth:MTLTexture,
                                  current:@MainActor ()->Bool)throws->NativePalmDrawReceipt {
        try validate(prepared,accepted:accepted,color:color,depth:depth,current:current)
        preparedToken=nil
        guard e.device === device else{throw CityAdvancedPalmError.incompatibleTarget}
        let p=prepared.packet,c=p.metalClip
        // Shared opaque encoder; explicitly restore viewport/scissor/depth
        // bias/fill state before stock Palm adapter sets its own pipeline,
        // lessEqual write-enabled depth and double-sided no-cull triangles.
        e.setViewport(MTLViewport(originX:0,originY:0,width:Double(p.width),height:Double(p.height),znear:0,zfar:1))
        e.setScissorRect(MTLScissorRect(x:0,y:0,width:p.width,height:p.height))
        e.setDepthBias(0,slopeScale:0,clamp:0);e.setTriangleFillMode(.fill)
        let receipt=try palm.draw(e,projection:simd_float4x4(columns:(c[0],c[1],c[2],c[3])),parameters:p.material,batch:p.selection.batch,mode:.stock)
        guard receipt.siteIDs==p.selection.batch.siteIDs,current()else{throw CityAdvancedPalmError.stale}
        return receipt
    }
}
#endif
