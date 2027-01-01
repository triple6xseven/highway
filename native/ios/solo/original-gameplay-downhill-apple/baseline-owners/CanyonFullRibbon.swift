import Foundation
import Metal
import simd

// New, inactive candidate. The existing NativeRoadProfile.buildMesh and
// qualified replay renderer are unchanged. This reuses the exact qualified
// native road sample/paint/normal primitives while extending both translated
// laps and partitioning only index submission, not the shared geometry.
struct CanyonFullRibbonData {
    struct Section {
        let firstStation: Double
        let indices: Range<Int>
        let bounds: CanyonBounds
    }
    let mesh: NativeMeshData
    let sections: [Section]
    static let rowCount = 3601
    static let vertexCount = 27_774
    static let indexCount = 74_052
    static let sectionCount = 60
    static let firstStation = -2400.0
    static let lastStation = 4800.0

    static func build(profile: NativeRoadProfile) throws -> CanyonFullRibbonData {
        let source=profile.stations, w=profile.halfWidth
        guard source.count==1201, w==Float(6.4),
              source.enumerated().allSatisfy({ pair in pair.element.s == Double(pair.offset*2) && pair.element.bank==0}),
              let first=source.first, let last=source.last, first.position == .zero,
              last.position == SIMD3<Float>(67.418697,-139.2,-1605.705968),
              abs(sin(last.heading-first.heading))<0.001, cos(last.heading-first.heading)>0.999 else {
            throw CanyonSceneryError.invalid("full ribbon source profile")
        }
        let lap=last.position-first.position
        var rows: [NativeRoadProfile.Station] = []
        rows.reserveCapacity(Self.rowCount)
        // One contiguous vertex row at each seam, no duplicate surface.
        for cycle in -1...1 {
            for i in 0..<(source.count-(cycle<1 ? 1:0)) {
                let a=source[i]
                rows.append(.init(s:a.s+Double(cycle)*2400,position:cycle==0 ? a.position : a.position+lap*Float(cycle),
                                  heading:a.heading,bank:a.bank))
            }
        }
        guard rows.count==Self.rowCount, rows[0].s==Self.firstStation, rows.last?.s==Self.lastStation else {
            throw CanyonSceneryError.invalid("full ribbon row coverage")
        }
        let asphalt=SIMD4<Float>(0.065,0.055,0.081,1), lavender=SIMD4<Float>(0.50,0.36,0.43,2), amber=SIMD4<Float>(0.8,0.47,0.15,2)
        var data=NativeMeshData()
        data.vertices.reserveCapacity(Self.vertexCount); data.indices.reserveCapacity(Self.indexCount)
        var runs = Array(repeating:[Range<Int>](),count:Self.sectionCount)
        func strip(_ a: Float,_ b: Float,_ ay: Float,_ by: Float,_ color: SIMD4<Float>) {
            let base=UInt32(data.vertices.count), firstIndex=data.indices.count
            // Identical corner order and shared rows to NativeRoadProfile.
            for i in rows.indices {
                data.vertices.append(NativeVertex(rows[i].point(offset:a,lift:ay),color))
                data.vertices.append(NativeVertex(rows[i].point(offset:b,lift:by),color))
                if i>0 {
                    let k=base+UInt32((i-1)*2)
                    data.indices.append(contentsOf:[k,k+1,k+2,k+1,k+3,k+2])
                }
            }
            for section in runs.indices {
                let start=firstIndex+section*60*6
                runs[section].append(start..<(start+60*6))
            }
        }
        strip(-w,w,0,0,asphalt)
        for side in [-Float(1),Float(1)] {
            let edge=side*(w-0.22)
            strip(edge-0.045,edge+0.045,0.014,0.014,lavender)
        }
        var dashStart=data.indices.count, dashQuads=0
        // The dash phase is computed from ACTUAL absolute station for each
        // segment even across lap seams (2400 is not divisible by 14).
        for i in 1..<rows.count {
            let a=rows[i-1], b=rows[i]
            let first=Int(floor(a.s/14)),last=Int(floor(b.s/14))
            for dash in first...last {
                let begin=max(a.s,Double(dash)*14),end=min(b.s,Double(dash)*14+6)
                if end-begin<0.001 { continue }
                let lo=Float((begin-a.s)/(b.s-a.s)),hi=Float((end-a.s)/(b.s-a.s))
                let l0=a.point(offset:-0.072,lift:0.018),l1=b.point(offset:-0.072,lift:0.018)
                let r0=a.point(offset:0.072,lift:0.018),r1=b.point(offset:0.072,lift:0.018)
                data.quad(l0+(l1-l0)*lo,r0+(r1-r0)*lo,l0+(l1-l0)*hi,r0+(r1-r0)*hi,color:amber)
                dashQuads+=1
            }
            if i%60==0 { runs[i/60-1].append(dashStart..<data.indices.count);dashStart=data.indices.count }
        }
        guard data.vertices.count==Self.vertexCount,data.indices.count==Self.indexCount,dashQuads==1542 else {
            throw CanyonSceneryError.invalid("full ribbon geometry receipt")
        }
        // Preserve the original strip/dash normal accumulation order and
        // shared seam vertices. Only then group immutable index ranges by
        // section; no face reinterpretation, re-normalization or duplicates.
        data.finishNormals()
        let original=data.indices
        var order: [UInt32] = [];order.reserveCapacity(original.count)
        var sections: [Section] = [];sections.reserveCapacity(Self.sectionCount)
        for s in runs.indices {
            let start=order.count
            var lo=SIMD3<Float>(repeating:.infinity), hi=SIMD3<Float>(repeating:-.infinity)
            for run in runs[s] {
                for i in run {
                    let index=original[i]; let p=data.vertices[Int(index)].xyz
                    lo=simd_min(lo,p); hi=simd_max(hi,p);order.append(index)
                }
            }
            let bounds=CanyonBounds(min:lo,max:hi)
            guard bounds.valid,order.count>start,(order.count-start)%3==0 else {
                throw CanyonSceneryError.invalid("full ribbon section")
            }
            sections.append(.init(firstStation:Self.firstStation+Double(s)*120,indices:start..<order.count,bounds:bounds))
        }
        guard order.count==original.count, sections.count==Self.sectionCount else {
            throw CanyonSceneryError.invalid("full ribbon submission ranges")
        }
        data.indices=order
        return CanyonFullRibbonData(mesh:data,sections:sections)
    }
}

// Road visibility differs from valley's 335m radial dissolve; keep the
// actual camera clip volume (far=720), no distance budget/quality reduction.
struct CanyonFullRibbonFrustum {
    private let a,b,c,d,e,f: SIMD4<Float>
    init(camera: NativeRendererMath.Camera) {
        let m=camera.viewProjection.columns
        let x=SIMD4(m.0.x,m.1.x,m.2.x,m.3.x),y=SIMD4(m.0.y,m.1.y,m.2.y,m.3.y)
        let z=SIMD4(m.0.z,m.1.z,m.2.z,m.3.z),w=SIMD4(m.0.w,m.1.w,m.2.w,m.3.w)
        a=w+x;b=w-x;c=w+y;d=w-y;e=z;f=w-z
    }
    private func hit(_ b: CanyonBounds,_ p: SIMD4<Float>) -> Bool {
        simd_dot(p,SIMD4(p.x>=0 ? b.max.x:b.min.x,p.y>=0 ? b.max.y:b.min.y,p.z>=0 ? b.max.z:b.min.z,1))>=0
    }
    func visible(_ bound: CanyonBounds) -> Bool {
        let box=bound.translated(.zero,pad:CanyonFrustum.pad)
        return hit(box,a)&&hit(box,b)&&hit(box,c)&&hit(box,d)&&hit(box,e)&&hit(box,f)
    }
}

/// One static native vertex/index buffer pair. The existing scene renderer
/// sets scene pipeline, depth, camera and identity model; this merely submits
/// original section ranges. This class does not own activation, a drawable,
/// mutable geometry, uniforms, render timing or a physics/world state.
final class CanyonFullRibbonMetal {
    private let vertices: MTLBuffer
    private let indices: MTLBuffer
    private let sections: [CanyonFullRibbonData.Section]
    init(device: MTLDevice, profile: NativeRoadProfile) throws {
        let data=try CanyonFullRibbonData.build(profile:profile)
        guard MemoryLayout<NativeVertex>.stride == 48,
              let v=data.mesh.vertices.withUnsafeBufferPointer({ p -> MTLBuffer? in
                  guard let base=p.baseAddress else { return nil }
                  return device.makeBuffer(bytes:base,length:p.count*MemoryLayout<NativeVertex>.stride,options:.storageModeShared)
              }), let i=data.mesh.indices.withUnsafeBufferPointer({ p -> MTLBuffer? in
                  guard let base=p.baseAddress else { return nil }
                  return device.makeBuffer(bytes:base,length:p.count*MemoryLayout<UInt32>.stride,options:.storageModeShared)
              }) else { throw CanyonSceneryError.invalid("full ribbon GPU allocation") }
        v.label="Canyon three-lap ribbon shared row vertices";i.label="Canyon sixty bounded ribbon section ranges"
        vertices=v;indices=i;sections=data.sections
    }
    func draw(_ encoder: MTLRenderCommandEncoder,camera: NativeRendererMath.Camera) {
        let view=CanyonFullRibbonFrustum(camera:camera)
        encoder.setVertexBuffer(vertices,offset:0,index:0)
        // Merge consecutive visible section ranges into a single draw. No
        // index rewriting or per-frame array/sorting allocation. Invisible
        // gaps are rejected only by actual camera frustum.
        var start: Int?, end=0
        func flush() {
            if let begin=start {
                encoder.drawIndexedPrimitives(type:.triangle,indexCount:end-begin,indexType:.uint32,indexBuffer:indices,indexBufferOffset:begin*4)
                start=nil
            }
        }
        for section in sections {
            if view.visible(section.bounds) { if start==nil {start=section.indices.lowerBound};end=section.indices.upperBound }
            else { flush() }
        }
        flush()
    }
}
