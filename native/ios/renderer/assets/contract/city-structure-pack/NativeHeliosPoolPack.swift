import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

/// Authored City static geometry only; no replacement building shape,
/// terrain, lighting allocation, collider or render pipeline is created.
/// HWNMESH1 layout 2: Float32×3 absolute source position, raw Uint8×4
/// RGB/material mode, Float32×2 corner UV from original vertex-ID lane.
/// A future shader may bind tint as .uchar4Normalized then recover the
/// *integer mode* by round(alpha * 255), not interpret it as opacity.
struct NativeHeliosPoolPack {
    static let artifactID="city.helios-pool-west.native",assetID=NativeHeliosPoolPlacement.assetID
    static let shaderContract="city.facade.tile-tint-mode"
    static let packSHA="c0d4e44a68f4be72b433c9f3cc134b568aeb858c38a290d0d36de0c7c3620d95"
    static let headerBytes=128, vertexCount=276, indexCount=864, vertexStride=24, indexBytes=2
    static let vertexRange=128..<6752,indexRange=6752..<8480,fileBytes=8480,tintOffset=12,uvOffset=16
    let restBounds:NativeAssetBounds
    let placement:NativeHeliosPoolPlacement
    private let bytes:Data
    private init(restBounds:NativeAssetBounds,placement:NativeHeliosPoolPlacement,bytes:Data){self.restBounds=restBounds;self.placement=placement;self.bytes=bytes}

    /// Borrow only renderer-ready bounded payloads; the pointer lifetime is
    /// synchronous and neither a GLB import nor per-draw repacking is needed.
    func withPayload<T>(_ read:(UnsafeRawBufferPointer,UnsafeRawBufferPointer)throws->T) rethrows->T {
        try bytes.withUnsafeBytes { (raw:UnsafeRawBufferPointer) in
            try read(.init(rebasing:raw[Self.vertexRange]),.init(rebasing:raw[Self.indexRange]))
        }
    }
    func positionWords(_ i:Int)throws->SIMD3<UInt32> {
        guard (0..<Self.vertexCount).contains(i)else{throw NativeHeliosPoolError.incompatible("position ordinal")}
        let at=Self.vertexRange.lowerBound+i*Self.vertexStride
        return SIMD3(helios32(bytes,at),helios32(bytes,at+4),helios32(bytes,at+8))
    }
    func tintWords(_ i:Int)throws->SIMD4<UInt8> {
        guard (0..<Self.vertexCount).contains(i)else{throw NativeHeliosPoolError.incompatible("tint ordinal")}
        let at=bytes.startIndex+Self.vertexRange.lowerBound+i*Self.vertexStride+Self.tintOffset
        return SIMD4(bytes[at],bytes[at+1],bytes[at+2],bytes[at+3])
    }
    func cornerWords(_ i:Int)throws->SIMD2<UInt32> {
        guard (0..<Self.vertexCount).contains(i)else{throw NativeHeliosPoolError.incompatible("corner ordinal")}
        let at=Self.vertexRange.lowerBound+i*Self.vertexStride+Self.uvOffset
        return SIMD2(helios32(bytes,at),helios32(bytes,at+4))
    }
    func index(_ i:Int)throws->UInt16 {
        guard (0..<Self.indexCount).contains(i)else{throw NativeHeliosPoolError.incompatible("index ordinal")}
        return helios16(bytes,Self.indexRange.lowerBound+i*2)
    }

    #if canImport(CryptoKit)
    static func load(_ selected:NativeAssetCatalog.NativeLOD,artifact:NativeAssetCatalog.Artifact,placement:NativeHeliosPoolPlacement)throws->Self {
        try load(selected,artifact:artifact,placement:placement,hash:{ SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined() })
    }
    #endif
    #if HIGHWAY_HELIOS_POOL_HOST_ONLY
    static func loadForHost(_ selected:NativeAssetCatalog.NativeLOD,artifact:NativeAssetCatalog.Artifact,placement:NativeHeliosPoolPlacement,
                            hash:(Data)throws->String)throws->Self {try load(selected,artifact:artifact,placement:placement,hash:hash)}
    static func decodeForHost(_ data:Data,selected:NativeAssetCatalog.NativeLOD,artifact:NativeAssetCatalog.Artifact,placement:NativeHeliosPoolPlacement,
                              hash:(Data)throws->String)throws->Self {try decode(data,selected:selected,artifact:artifact,placement:placement,hash:hash)}
    #endif
    private static func load(_ selected:NativeAssetCatalog.NativeLOD,artifact:NativeAssetCatalog.Artifact,placement:NativeHeliosPoolPlacement,
                             hash:(Data)throws->String)throws->Self {
        try checkDescriptor(selected,artifact,placement)
        guard let url=selected.verifiedPayloads[artifactID]else{throw NativeHeliosPoolError.integrity}
        let f=try FileHandle(forReadingFrom:url);defer{try? f.close()}
        var raw=Data();raw.reserveCapacity(fileBytes)
        while raw.count<fileBytes {
            let part=try f.read(upToCount:min(65536,fileBytes-raw.count)) ?? Data()
            guard !part.isEmpty else{throw NativeHeliosPoolError.integrity};raw.append(part)
        }
        let tail=try f.read(upToCount:1) ?? Data()
        guard raw.count==fileBytes,tail.isEmpty,try hash(raw)==packSHA else{throw NativeHeliosPoolError.integrity}
        return try decode(raw,selected:selected,artifact:artifact,placement:placement,hash:hash)
    }
    private static func checkDescriptor(_ selected:NativeAssetCatalog.NativeLOD,_ artifact:NativeAssetCatalog.Artifact,_ placement:NativeHeliosPoolPlacement)throws {
        let a=selected.asset,l=selected.lod
        guard artifact.id==artifactID,artifact.format == .nativeMesh,artifact.bytes==fileBytes,artifact.sha256==packSHA,
              selected.verifiedPayloads.count==1,selected.verifiedPayloads[artifactID] != nil,
              a.id==assetID,a.assetClass == .prop,a.deformation == .rigid,a.source.kind == .gameBake,a.source.revision==NativeHeliosPoolPlacement.sourceRevision,
              a.source.inputs.contains(where:{$0.path=="src/city/district-art.js"&&$0.sha256==NativeHeliosPoolPlacement.primarySourceSHA}),
              a.pivots.count==1,a.pivots[0].id=="root",a.pivots[0].position==[-52,0,76],
              placement.id==NativeHeliosPoolPlacement.placementID,placement.tileID==170,
              a.collision.mode == .external,a.collision.reference==placement.collision.reference,
              l.id=="authored",l.meshes.count==1,l.textureIds.isEmpty,l.budget.textureBytes==0,l.budget.geometryBytes==8352,a.materials.count==1,
              let m=a.materials.first,m.id=="facade",m.model == .legacyAnalytic,m.alphaMode == .opaque,m.doubleSided,m.textureBindings.isEmpty,m.shaderContract==shaderContract,
              let geometry=l.meshes.first,geometry.meshContract == .nativeMesh,geometry.selector=="tile-170-pool-0",geometry.artifactIds==[artifactID],
              geometry.materialId==m.id,geometry.estimateBasis == .nativePacked,geometry.vertexCount==vertexCount,geometry.indexCount==indexCount,
              geometry.vertexStrideBytes==vertexStride,geometry.indexBytes==indexBytes,geometry.attributes==[.position3,.color8,.uv],
              a.restBounds==l.restBounds,l.restBounds==geometry.restBounds else{throw NativeHeliosPoolError.incompatible("Helios descriptor/source/layout")}
    }
    private static func decode(_ raw:Data,selected:NativeAssetCatalog.NativeLOD,artifact:NativeAssetCatalog.Artifact,placement:NativeHeliosPoolPlacement,
                               hash:(Data)throws->String)throws->Self {
        try checkDescriptor(selected,artifact,placement)
        guard raw.count==fileBytes,raw.prefix(8)==Data("HWNMESH1".utf8),
              helios16(raw,8)==1,helios16(raw,10)==headerBytes,helios32(raw,12)==2,
              helios32(raw,16)==vertexCount,helios32(raw,20)==indexCount,
              helios16(raw,24)==vertexStride,helios16(raw,26)==indexBytes,
              helios32(raw,28)==vertexRange.lowerBound,helios32(raw,32)==indexRange.lowerBound,helios32(raw,36)==fileBytes,
              helios32(raw,96)==Float(-52).bitPattern,helios32(raw,100)==0,helios32(raw,104)==Float(76).bitPattern,helios32(raw,108)==2,
              raw[raw.startIndex+112..<raw.startIndex+128].allSatisfy({$0==0}),
              raw[raw.startIndex+64..<raw.startIndex+96].map({String(format:"%02x",$0)}).joined()==NativeHeliosPoolPlacement.primarySourceSHA else{
            throw NativeHeliosPoolError.incompatible("Helios packed header")
        }
        let ordinals=placement.sourceGeometry.sourceVertexOrdinals
        var lo=SIMD3<Float>(repeating:.infinity),hi=SIMD3<Float>(repeating:-.infinity)
        var modeSet=Set<UInt8>()
        for i in 0..<vertexCount {
            let at=vertexRange.lowerBound+i*vertexStride
            let x=SIMD3(Float(bitPattern:helios32(raw,at)),Float(bitPattern:helios32(raw,at+4)),Float(bitPattern:helios32(raw,at+8)))
            guard x.x.isFinite,x.y.isFinite,x.z.isFinite else{throw NativeHeliosPoolError.incompatible("nonfinite position")}
            lo=SIMD3(min(lo.x,x.x),min(lo.y,x.y),min(lo.z,x.z));hi=SIMD3(max(hi.x,x.x),max(hi.y,x.y),max(hi.z,x.z))
            let kind=raw[raw.startIndex+at+tintOffset+3];modeSet.insert(kind)
            let lane=ordinals[i]%4,expectedU:UInt32=lane==1||lane==2 ? Float(1).bitPattern:0,expectedV:UInt32=lane>1 ? Float(1).bitPattern:0
            guard [0,2,4,7].contains(kind),helios32(raw,at+uvOffset)==expectedU,helios32(raw,at+uvOffset+4)==expectedV else{throw NativeHeliosPoolError.incompatible("mode/corner lane")}
        }
        let bounds=NativeAssetBounds(min:[Double(lo.x),Double(lo.y),Double(lo.z)],max:[Double(hi.x),Double(hi.y),Double(hi.z)])
        let hMin=(40..<52).filter{$0%4==0}.map{Double(Float(bitPattern:helios32(raw,$0)))}
        let hMax=(52..<64).filter{$0%4==0}.map{Double(Float(bitPattern:helios32(raw,$0)))}
        guard bounds.valid,bounds==selected.lod.restBounds,bounds.min==hMin,bounds.max==hMax,modeSet==Set([0,2,4,7]) else{throw NativeHeliosPoolError.incompatible("visual bounds/modes")}
        var sourceIndices=[UInt32]();sourceIndices.reserveCapacity(indexCount)
        var used=Set<UInt16>()
        for base in stride(from:0,to:indexCount,by:3) {
            var kind:UInt8?
            for i in base..<base+3 {
                let index=helios16(raw,indexRange.lowerBound+i*2)
                guard Int(index)<vertexCount else{throw NativeHeliosPoolError.incompatible("out-of-range triangle index")}
                used.insert(index);sourceIndices.append(ordinals[Int(index)])
                let m=raw[raw.startIndex+vertexRange.lowerBound+Int(index)*vertexStride+tintOffset+3]
                guard kind==nil||kind==m else{throw NativeHeliosPoolError.incompatible("mixed triangle material mode")};kind=m
            }
        }
        guard used.count==vertexCount,try hash(heliosLittleEndianWords(sourceIndices))==NativeHeliosPoolPlacement.sourceIndexSHA else{
            throw NativeHeliosPoolError.incompatible("original triangle order/winding")
        }
        return .init(restBounds:bounds,placement:placement,bytes:raw)
    }
}

private func helios16(_ d:Data,_ i:Int)->UInt16 {
    let k=d.startIndex+i;return UInt16(d[k])|UInt16(d[k+1])<<8
}
private func helios32(_ d:Data,_ i:Int)->UInt32 {
    let k=d.startIndex+i;return UInt32(d[k])|UInt32(d[k+1])<<8|UInt32(d[k+2])<<16|UInt32(d[k+3])<<24
}
