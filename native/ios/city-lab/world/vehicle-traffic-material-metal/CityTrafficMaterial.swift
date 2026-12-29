import Foundation
#if canImport(Metal)
import Metal
#endif

enum TrafficMaterialError:Error {case source, layout, instance, frame, allocation}

/// Immutable, once-per-asset upload; do not bind Swift struct padding to a vertex ABI.
struct CityTrafficMaterialModel {
    let vb,ib:Data
    let indexCount:Int
    init(_ asset:CityTrafficMeshAsset){
        var v=Data();v.reserveCapacity(asset.vertices.count*16)
        for p in asset.vertices {
            for f in [p.x,p.y,p.z] {
                var w=f.bitPattern.littleEndian
                Swift.withUnsafeBytes(of:&w){v.append(contentsOf:$0)}
            }
            v.append(contentsOf:[p.r,p.g,p.b,p.mode])
        }
        vb=v;ib=asset.indexBytes;indexCount=asset.drawCount
    }
}
/// Source preparation only. A matching traffic receipt is not a GPU submission
/// permit: the outer stage still owns the live camera/material/renderer keys.
struct CityTrafficMaterialRows {
    let sedan,truck:[SIMD4<Float>]
    @MainActor init(authority:CityTrafficVisualAuthority,run:CityTrafficVisualGeneration,
                    query:CityTrafficVisualQuery,frame:CityTrafficVisualFrame)throws {
        guard authority.matchesCurrentSource(frame,generation:run,query:query),
              frame.completeSourceCandidates else{throw TrafficMaterialError.frame}
        var s=[SIMD4<Float>](),t=[SIMD4<Float>](),counts=[Int](repeating:0,count:6)
        for row in frame.rows {
            guard case .pose(let p)=row.disposition else{continue}
            guard (0..<288).contains(row.id),row.paint==(row.truck ? 4+row.id%2:row.id%4) else{throw TrafficMaterialError.instance}
            let cols=try Self.columns(p.words,paint:row.paint,brake:row.braking)
            counts[row.paint]+=1;guard counts[row.paint]<=28 else{throw TrafficMaterialError.instance}
            if row.truck {t.append(contentsOf:cols)}else{s.append(contentsOf:cols)}
        }
        sedan=s;truck=t
    }
    static func columns(_ words:[UInt32],paint:Int,brake:Bool)throws->[SIMD4<Float>] {
        guard (0..<6).contains(paint),words.count==16 else{throw TrafficMaterialError.instance}
        let f=words.map(Float.init(bitPattern:))
        guard f.allSatisfy(\.isFinite),f[3]==Float(paint),f[7]==(brake ? 1:0),f[11]==0,f[15]==1 else{throw TrafficMaterialError.instance}
        return stride(from:0,to:16,by:4).map{SIMD4(f[$0],f[$0+1],f[$0+2],f[$0+3])}
    }
}
/// Uniform layout: four Metal clip columns + eye/reach, zenith/storm.z,
/// haze/abyss, accent + 6 raw source palette colors / 255. No frame hashing.
struct CityTrafficMaterialUniforms {
    let vectors:[SIMD4<Float>]
    init(clip:[SIMD4<Float>],eyeReach:SIMD4<Float>,zenithStorm:SIMD4<Float>,
         hazeAbyss:SIMD4<Float>,accent:SIMD4<Float>,archive:CityTrafficMeshArchive)throws {
        var u=clip+[eyeReach,zenithStorm,hazeAbyss,accent]
        guard clip.count==4,(1...2160).contains(eyeReach.w),(0...1).contains(zenithStorm.w),
              (0...1).contains(hazeAbyss.w),u.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite}}) else{throw TrafficMaterialError.layout}
        for c in archive.palette {u.append(SIMD4(Float(c.r)/255,Float(c.g)/255,Float(c.b)/255,0))}
        guard u.count==14,MemoryLayout<SIMD4<Float>>.stride==16 else{throw TrafficMaterialError.layout}
        vectors=u
    }
}

// Explicit opt-in offscreen qualification only. No path from live gameplay,
// no new submission owner, no stored/reusable command buffer or frame.
#if canImport(Metal) && HIGHWAY_CITY_TRAFFIC_MATERIAL_LAB
final class CityTrafficMaterialLabGPU {
    private let pipeline:MTLRenderPipelineState, depth:MTLDepthStencilState
    private let vb:[MTLBuffer],ib:[MTLBuffer],indexCount:[Int]
    init(device:MTLDevice,library:MTLLibrary,archive:CityTrafficMeshArchive)throws {
        let pd=MTLRenderPipelineDescriptor()
        guard let vertex=library.makeFunction(name:"highwayCityTrafficVertex"),
              let fragment=library.makeFunction(name:"highwayCityTrafficFragment") else{throw TrafficMaterialError.source}
        pd.vertexFunction=vertex;pd.fragmentFunction=fragment
        pd.colorAttachments[0].pixelFormat = .rgba8Unorm
        pd.colorAttachments[0].isBlendingEnabled=false
        pd.depthAttachmentPixelFormat = .depth32Float
        pipeline=try device.makeRenderPipelineState(descriptor:pd)
        let dd=MTLDepthStencilDescriptor();dd.isDepthWriteEnabled=true;dd.depthCompareFunction = .lessEqual
        guard let ds=device.makeDepthStencilState(descriptor:dd)else{throw TrafficMaterialError.allocation}
        depth=ds
        func buffer(_ bytes:Data)throws->MTLBuffer {try bytes.withUnsafeBytes{
            guard let p=$0.baseAddress,let b=device.makeBuffer(bytes:p,length:$0.count,options:.storageModeShared)else{throw TrafficMaterialError.allocation}
            return b
        }}
        let m=CityTrafficMeshKind.allCases.map{CityTrafficMaterialModel(archive.asset($0))}
        vb=try m.map{try buffer($0.vb)};ib=try m.map{try buffer($0.ib)};indexCount=m.map(\.indexCount)
    }
    // Called by qualification only. Each <= 3072-byte setVertexBytes copies
    // constants for this draw, so an earlier command never borrows a reused
    // mutable matrix buffer. Preserve source compacted order per model batch.
    func encodeSample(_ e:MTLRenderCommandEncoder,kind:CityTrafficMeshKind,columns:[SIMD4<Float>],uniform:CityTrafficMaterialUniforms)throws {
        let k=Int(kind.rawValue),capacity=(kind == .truck ? 56:112)
        guard columns.count%4==0,columns.count<=4*capacity else{throw TrafficMaterialError.instance}
        for j in stride(from:0,to:columns.count,by:4) {
            let paint=columns[j].w,brake=columns[j+1].w
            guard paint.isFinite,paint.rounded()==paint,(kind == .truck ? Float(4)...5:Float(0)...3).contains(paint),
                  brake==0 || brake==1,columns[j+2].w==0,columns[j+3].w==1,
                  (j..<j+4).allSatisfy({v in (0..<4).allSatisfy{columns[v][$0].isFinite}}) else{throw TrafficMaterialError.instance}
        }
        if columns.isEmpty{return}
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depth);e.setCullMode(.none)
        e.setVertexBuffer(vb[k],offset:0,index:0)
        uniform.vectors.withUnsafeBufferPointer{u in
            e.setVertexBytes(u.baseAddress!,length:224,index:2);e.setFragmentBytes(u.baseAddress!,length:224,index:2)
        }
        columns.withUnsafeBufferPointer{c in
            for start in stride(from:0,to:c.count,by:192){
                let n=min(192,c.count-start)
                e.setVertexBytes(c.baseAddress!.advanced(by:start),length:n*16,index:1)
                e.drawIndexedPrimitives(type:.triangle,indexCount:indexCount[k],indexType:.uint16,indexBuffer:ib[k],indexBufferOffset:0,instanceCount:n/4)
            }
        }
    }
}
#endif
