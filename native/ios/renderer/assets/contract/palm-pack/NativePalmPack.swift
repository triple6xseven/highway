import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

enum NativePalmPackError:Error,Equatable {case incompatible(String),integrity,invalidInstance}

/// One original authored vertex layout, not a general GLB importer. The
/// packed data itself is retained immutably for one actual future Metal
/// upload: position .float3 at 0, color .ushort4Normalized at 12, stride
/// 20, .uint16 triangle indices. No generated normal or proxy geometry.
struct NativePalmPack {
    static let headerBytes=128,vertexCount=3356,indexCount=5034,vertexStride=20,indexBytes=2
    static let vertexRange=128..<67248,indexRange=67248..<77316,fileBytes=77316
    static let colorOffset=12
    static let sourceRevision="2bb35b1ea71b80acae63d5effbf8e616adc08274"
    static let sourceGLBSHA="76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51"
    static let packSHA="0346dca7d39af6d426dae872dcea8bd548ac73b3cf08467a009a84626b6b5d19"
    static let artifactID="city.palm.native"
    static let assetID="city.foliage.palm"
    static let materialContract="city.palm.vertex-color"
    let restBounds:NativeAssetBounds
    let pivot:SIMD3<Float>
    private let bytes:Data
    private init(restBounds:NativeAssetBounds,pivot:SIMD3<Float>,bytes:Data){
        self.restBounds=restBounds;self.pivot=pivot;self.bytes=bytes
    }

    /// The caller can synchronously create immutable GPU buffers from these
    /// exact slices. Pointers are valid only inside this closure; no
    /// independent per-frame CPU vertex copy, parsing or transformation.
    func withPayload<T>(_ read:(UnsafeRawBufferPointer,UnsafeRawBufferPointer)throws->T) rethrows->T {
        try bytes.withUnsafeBytes { (raw:UnsafeRawBufferPointer) in
            try read(.init(rebasing:raw[Self.vertexRange]),.init(rebasing:raw[Self.indexRange]))
        }
    }

    // Test/acceptance helpers keep authored bits, including signed zeros,
    // instead of passing through a potentially lossy display format.
    func positionWords(_ i:Int)throws->SIMD3<UInt32> {
        guard (0..<Self.vertexCount).contains(i)else{throw NativePalmPackError.incompatible("vertex ordinal")}
        let at=Self.vertexRange.lowerBound+i*Self.vertexStride
        return SIMD3(u32(bytes,at),u32(bytes,at+4),u32(bytes,at+8))
    }
    func colorWords(_ i:Int)throws->SIMD4<UInt16> {
        guard (0..<Self.vertexCount).contains(i)else{throw NativePalmPackError.incompatible("color ordinal")}
        let at=Self.vertexRange.lowerBound+i*Self.vertexStride+Self.colorOffset
        return SIMD4(u16(bytes,at),u16(bytes,at+2),u16(bytes,at+4),u16(bytes,at+6))
    }
    func index(_ i:Int)throws->UInt16 {
        guard (0..<Self.indexCount).contains(i)else{throw NativePalmPackError.incompatible("index ordinal")}
        return u16(bytes,Self.indexRange.lowerBound+i*2)
    }

    // A verified, decoder-qualified catalog token plus its trusted artifact
    // declaration is required. Rechecking the small payload digest when
    // decoding prevents silently loading a changed file after verification.
    #if canImport(CryptoKit)
    static func load(_ selected:NativeAssetCatalog.NativeLOD,artifact:NativeAssetCatalog.Artifact)throws->Self {
        try load(selected,artifact:artifact,hash:{ SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined() })
    }
    #endif
    #if HIGHWAY_PALM_PACK_HOST_ONLY
    static func loadForHost(_ selected:NativeAssetCatalog.NativeLOD,artifact:NativeAssetCatalog.Artifact,
                            hash:(Data)throws->String)throws->Self {
        try load(selected,artifact:artifact,hash:hash)
    }
    static func decodeForHost(_ data:Data,selected:NativeAssetCatalog.NativeLOD,artifact:NativeAssetCatalog.Artifact)throws->Self {
        try decode(data,selected: selected,artifact:artifact)
    }
    #endif
    private static func load(_ selected:NativeAssetCatalog.NativeLOD,artifact:NativeAssetCatalog.Artifact,
                             hash:(Data)throws->String)throws->Self {
        try checkDescriptor(selected,artifact)
        guard let url=selected.verifiedPayloads[artifactID]else{throw NativePalmPackError.integrity}
        let f=try FileHandle(forReadingFrom:url);defer{try? f.close()}
        var raw=Data();raw.reserveCapacity(fileBytes)
        while raw.count<fileBytes {
            let part=try f.read(upToCount:min(65536,fileBytes-raw.count)) ?? Data()
            guard !part.isEmpty else{throw NativePalmPackError.integrity}
            raw.append(part)
        }
        let tail=try f.read(upToCount:1) ?? Data()
        guard raw.count==fileBytes,tail.isEmpty,try hash(raw)==artifact.sha256 else{throw NativePalmPackError.integrity}
        return try decode(raw,selected:selected,artifact:artifact)
    }
    private static func checkDescriptor(_ selected:NativeAssetCatalog.NativeLOD,_ artifact:NativeAssetCatalog.Artifact)throws {
        let a=selected.asset,l=selected.lod
        guard artifact.id==artifactID,artifact.format == .nativeMesh,artifact.bytes==fileBytes,artifact.sha256==packSHA,
              selected.verifiedPayloads.count==1,selected.verifiedPayloads[artifactID] != nil,
              a.id==assetID,a.assetClass == .foliage,a.deformation == .rigid,a.source.kind == .blender,a.source.revision==sourceRevision,
              a.source.inputs.contains(where:{$0.path=="public/islands.glb" && $0.sha256==sourceGLBSHA && $0.bytes==183380}),
              a.pivots.count==1,a.pivots[0].id=="root",a.pivots[0].position==[0,0,0],
              l.id=="authored",l.meshes.count==1,l.textureIds.isEmpty,l.budget.textureBytes==0,
              l.budget.geometryBytes==77188,a.materials.count==1,
              let m=a.materials.first,m.id=="vertex-color",m.model == .legacyVertexColor,m.alphaMode == .opaque,
              m.doubleSided,m.textureBindings.isEmpty,m.shaderContract==materialContract,
              a.collision.mode == .external,a.collision.reference=="city.street-plan.palm",
              let geometry=l.meshes.first,geometry.meshContract == .nativeMesh,geometry.selector=="Palm",
              geometry.artifactIds==[artifactID],geometry.materialId==m.id,geometry.estimateBasis == .nativePacked,
              geometry.vertexCount==vertexCount,geometry.indexCount==indexCount,
              geometry.vertexStrideBytes==vertexStride,geometry.indexBytes==indexBytes,
              geometry.attributes==[.position3,.color16],
              a.restBounds==l.restBounds,l.restBounds==geometry.restBounds else{
            throw NativePalmPackError.incompatible("Palm descriptor/source/layout")
        }
    }
    private static func decode(_ raw:Data,selected:NativeAssetCatalog.NativeLOD,artifact:NativeAssetCatalog.Artifact)throws->Self {
        try checkDescriptor(selected,artifact)
        // Every offset checked before access. V1 supports this exact layout
        // only, no truncated/overlapping ranges, oversized counts, flags,
        // undocumented compression/normal generation or endian guessing.
        guard raw.count==fileBytes,raw.prefix(8)==Data("HWNMESH1".utf8),
              u16(raw,8)==1,u16(raw,10)==headerBytes,u32(raw,12)==1,
              u32(raw,16)==vertexCount,u32(raw,20)==indexCount,
              u16(raw,24)==vertexStride,u16(raw,26)==indexBytes,
              u32(raw,28)==vertexRange.lowerBound,u32(raw,32)==indexRange.lowerBound,u32(raw,36)==fileBytes,
              u32(raw,96)==0,u32(raw,100)==0,u32(raw,104)==0,u32(raw,108)==1,
              raw[raw.startIndex+112..<raw.startIndex+128].allSatisfy({$0==0}),
              raw[raw.startIndex+64..<raw.startIndex+96].map({String(format:"%02x",$0)}).joined()==sourceGLBSHA else{
            throw NativePalmPackError.incompatible("Palm packed header")
        }
        func p(_ i:Int)->SIMD3<Float> {
            let at=vertexRange.lowerBound+i*vertexStride
            return SIMD3(Float(bitPattern:u32(raw,at)),Float(bitPattern:u32(raw,at+4)),Float(bitPattern:u32(raw,at+8)))
        }
        var lo=SIMD3<Float>(repeating:.infinity),hi=SIMD3<Float>(repeating:-.infinity)
        for i in 0..<vertexCount{
            let x=p(i);guard x.x.isFinite && x.y.isFinite && x.z.isFinite else{throw NativePalmPackError.incompatible("nonfinite Palm vertex")}
            lo=SIMD3(min(lo.x,x.x),min(lo.y,x.y),min(lo.z,x.z));hi=SIMD3(max(hi.x,x.x),max(hi.y,x.y),max(hi.z,x.z))
        }
        let headerLo=(40..<52).filter{$0%4==0}.map{Double(Float(bitPattern:u32(raw,$0)))}
        let headerHi=(52..<64).filter{$0%4==0}.map{Double(Float(bitPattern:u32(raw,$0)))}
        let bounds=NativeAssetBounds(min:[Double(lo.x),Double(lo.y),Double(lo.z)],max:[Double(hi.x),Double(hi.y),Double(hi.z)])
        guard bounds.valid,bounds==selected.lod.restBounds,bounds.min==headerLo,bounds.max==headerHi else{
            throw NativePalmPackError.incompatible("Palm visual bounds")
        }
        // The source PC leaf mask depends on gl_VertexID and this exact
        // authored 704 trunk vertices + 221 12-vertex frond sections.
        // Match actual supportsPalmBlades topology, not just colors/counts.
        for n in 0..<(vertexCount/4) {
            let start=n*4,off=indexRange.lowerBound+n*12
            for (j,want) in [start,start+1,start+2,start,start+2,start+3].enumerated(){
                guard u16(raw,off+j*2)==want else{throw NativePalmPackError.incompatible("Palm triangle order")}
            }
        }
        for i in stride(from:0,to:704,by:32){
            let h=Double(i/32)*0.35
            for j in stride(from:i,to:i+32,by:4){
                guard abs(Double(p(j).y)-h)<=0.0001,abs(Double(p(j+1).y)-h)<=0.0001,
                      abs(Double(p(j+2).y)-h-0.35)<=0.0001,abs(Double(p(j+3).y)-h-0.35)<=0.0001 else{
                    throw NativePalmPackError.incompatible("Palm trunk ordinals")
                }
            }
        }
        for i in stride(from:704,to:vertexCount,by:12){
            for k in 0..<3 {
                let a=(Double(p(i)[k])+Double(p(i+1)[k]))*0.5
                let b=(Double(p(i+2)[k])+Double(p(i+3)[k]))*0.5
                guard abs(Double(p(i+4)[k])-a)<=0.0001,abs(Double(p(i+8)[k])-a)<=0.0001,
                      abs(Double(p(i+5)[k])-b)<=0.0001,abs(Double(p(i+9)[k])-b)<=0.0001 else{
                    throw NativePalmPackError.incompatible("Palm rachis ordinals")
                }
            }
        }
        return .init(restBounds:bounds,pivot:.zero,bytes:raw)
    }
}

private func u16(_ d:Data,_ i:Int)->UInt16 {
    let k=d.startIndex+i;return UInt16(d[k]) | UInt16(d[k+1])<<8
}
private func u32(_ d:Data,_ i:Int)->UInt32 {
    let k=d.startIndex+i
    return UInt32(d[k]) | UInt32(d[k+1])<<8 | UInt32(d[k+2])<<16 | UInt32(d[k+3])<<24
}
