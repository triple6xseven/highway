import Foundation
import CryptoKit
import simd

/// Candidate ZXC extension to the existing HWNMESH1 v1 envelope. The
/// namespaced layout ID is reserved by this isolated lane pending integration.
/// Disk stride 40; actual stock shader ABI 48. Expand once during admission.
struct ZxcAccessoryNativePack {
    enum Failure: Error, Equatable {case descriptor, integrity, payload}
    static let layoutID: UInt32 = 0x5a584301
    static let headerBytes=128, diskStride=40, indexBytes=2
    let assetID:String
    let vertices:[ZxcOpaqueVertex]
    let indices:[UInt16]

    private init(assetID:String,vertices:[ZxcOpaqueVertex],indices:[UInt16]) {
        self.assetID=assetID;self.vertices=vertices;self.indices=indices
    }

    /// Uses an exact selection from the existing verified catalog plus its
    /// trusted descriptor; no runtime transcoding or guessed fallback.
    static func load(_ selected:NativeAssetCatalog.NativeLOD, artifact:NativeAssetCatalog.Artifact)throws->Self {
        let asset=selected.asset,lod=selected.lod
        guard asset.id.hasPrefix("vehicle.zxc-mobile."),asset.assetClass == .vehicle,
              asset.legacyRegistryID==nil,asset.collision.mode == .none,asset.collision.reference==nil,
              asset.deformation == .childTransforms,
              asset.pivots.count==1,asset.pivots[0].id=="root",asset.pivots[0].position==[0,0,0],
              lod.meshes.count==1,lod.textureIds.isEmpty,lod.budget.textureBytes==0,asset.materials.count==1,
              let mesh=lod.meshes.first,let material=asset.materials.first,
              mesh.meshContract == .nativeMesh,mesh.estimateBasis == .nativePacked,
              mesh.attributes == [.position3,.normal3,.finish],mesh.artifactIds==[artifact.id],
              mesh.vertexStrideBytes==UInt64(diskStride),mesh.indexBytes==UInt64(indexBytes),
              mesh.materialId==material.id,material.model == .legacyAnalytic,
              material.alphaMode == .opaque,material.doubleSided,material.shaderContract=="zxc.dry.opaque",
              material.textureBindings.isEmpty,artifact.format == .nativeMesh,
              selected.verifiedPayloads.count==1,let url=selected.verifiedPayloads[artifact.id],
              let receipt=asset.source.receipts.first(where:{$0.path==artifact.originPath.replacingOccurrences(of:".native.bin",with:".glb")}),
              let v=Int(exactly:mesh.vertexCount),v>=3,v<=65536,
              let i=Int(exactly:mesh.indexCount),i>=3,i<=300000,i%3==0,
              artifact.bytes==UInt64(headerBytes+v*diskStride+i*indexBytes),
              lod.budget.geometryBytes==UInt64(v*diskStride+i*indexBytes),
              lod.restBounds==mesh.restBounds
        else {throw Failure.descriptor}
        let count=Int(artifact.bytes),file=try FileHandle(forReadingFrom:url)
        defer {try? file.close()}
        var raw=Data();raw.reserveCapacity(count)
        while raw.count<count {
            let chunk=try file.read(upToCount:min(65536,count-raw.count)) ?? Data()
            guard !chunk.isEmpty else {throw Failure.integrity}
            raw.append(chunk)
        }
        let tail=try file.read(upToCount:1) ?? Data()
        guard tail.isEmpty,hash(raw)==artifact.sha256 else {throw Failure.integrity}
        return try decode(raw,assetID:asset.id,vertexCount:v,indexCount:i,bounds:mesh.restBounds,sourceSHA:receipt.sha256)
    }

    private static func hash(_ bytes:Data)->String {SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()}
    private static func u16(_ bytes:Data,_ i:Int)->UInt16 {
        UInt16(bytes[i]) | UInt16(bytes[i+1])<<8
    }
    private static func u32(_ bytes:Data,_ i:Int)->UInt32 {
        UInt32(u16(bytes,i)) | UInt32(u16(bytes,i+2))<<16
    }
    private static func decode(_ raw:Data,assetID:String,vertexCount:Int,indexCount:Int,bounds:NativeAssetBounds,sourceSHA:String)throws->Self {
        let indexOffset=headerBytes+vertexCount*diskStride
        let expectedBytes=indexOffset+indexCount*indexBytes
        guard raw.count==expectedBytes,raw.prefix(8)==Data("HWNMESH1".utf8),
              u16(raw,8)==1,u16(raw,10)==UInt16(headerBytes),u32(raw,12)==4,
              u32(raw,16)==UInt32(vertexCount),u32(raw,20)==UInt32(indexCount),
              u16(raw,24)==UInt16(diskStride),u16(raw,26)==UInt16(indexBytes),
              u32(raw,28)==UInt32(headerBytes),u32(raw,32)==UInt32(indexOffset),u32(raw,36)==UInt32(expectedBytes),
              raw[64..<96].map({String(format:"%02x",$0)}).joined()==sourceSHA,
              u32(raw,96)==0,u32(raw,100)==0,u32(raw,104)==0,u32(raw,108)==layoutID,
              raw[112..<128].allSatisfy({$0==0}),bounds.valid
        else {throw Failure.payload}
        let declared=(0..<6).map{Double(Float(bitPattern:u32(raw,40+$0*4)))}
        guard declared==bounds.min+bounds.max else{throw Failure.payload}
        // Directly use the existing production ZxcOpaqueVertex type rather
        // than a second near-identical struct that could drift from Metal.
        guard MemoryLayout<ZxcOpaqueVertex>.stride==48,
              MemoryLayout<ZxcOpaqueVertex>.offset(of:\.position)==0,
              MemoryLayout<ZxcOpaqueVertex>.offset(of:\.normal)==16,
              MemoryLayout<ZxcOpaqueVertex>.offset(of:\.finish)==32
        else {throw Failure.descriptor}
        var vertices=[ZxcOpaqueVertex]();vertices.reserveCapacity(vertexCount)
        var minimum=SIMD3<Float>(repeating:.infinity),maximum=SIMD3<Float>(repeating:-.infinity)
        for i in 0..<vertexCount {
            let at=headerBytes+i*diskStride
            let x=(0..<10).map{Float(bitPattern:u32(raw,at+$0*4))}
            guard x.allSatisfy(\.isFinite),x[0...2].allSatisfy({abs($0)<20}),
                  x[6...8].allSatisfy({(0...2).contains($0)}),
                  (-2...3).contains(x[9]) || x[9]==6
            else {throw Failure.payload}
            let p=SIMD3<Float>(x[0],x[1],x[2]),n=SIMD3<Float>(x[3],x[4],x[5])
            guard (0.8...1.2).contains(simd_length_squared(n)) else {throw Failure.payload}
            minimum=simd_min(minimum,p);maximum=simd_max(maximum,p)
            vertices.append(.init(position:SIMD4(p.x,p.y,p.z,1),normal:SIMD4(n.x,n.y,n.z,0),
                                  finish:SIMD4(x[6],x[7],x[8],x[9])))
        }
        guard [minimum.x,minimum.y,minimum.z,maximum.x,maximum.y,maximum.z].map({Double($0)})==declared
        else {throw Failure.payload}
        let indices=(0..<indexCount).map{u16(raw,indexOffset+$0*indexBytes)}
        guard indices.allSatisfy({Int($0)<vertexCount}) else {throw Failure.payload}
        return .init(assetID:assetID,vertices:vertices,indices:indices)
    }
}
