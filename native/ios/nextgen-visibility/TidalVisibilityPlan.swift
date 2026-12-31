import Foundation

/// Lossless candidate for large native districts. The original index stream
/// remains byte-for-byte unchanged. No draw-distance reduction, decimation,
/// texture change, or physics-side visibility decisions. Shadow caster
/// coverage is deliberately outside this camera-only plan.
struct TidalVisibilityPlan {
    enum Failure:Error {case malformedMesh}
    struct Range:Equatable {
        let start,count:Int
    }
    private struct Chunk {
        let range:Range
        let min,max:SIMD3<Double>
    }
    struct Clip {
        let c0,c1,c2,c3:SIMD4<Float>
        fileprivate func plane(_ i:Int)->SIMD4<Double> {
            func row(_ n:Int)->SIMD4<Double>{.init(Double(c0[n]),Double(c1[n]),Double(c2[n]),Double(c3[n]))}
            let w=row(3)
            switch i{
            case 0:return w+row(0)
            case 1:return w-row(0)
            case 2:return w+row(1)
            case 3:return w-row(1)
            case 4:return row(2)
            default:return w-row(2)
            }
        }
        fileprivate var valid:Bool {
            for i in 0..<4{if !c0[i].isFinite || !c1[i].isFinite || !c2[i].isFinite || !c3[i].isFinite{return false}}
            return true
        }
    }
    private let chunks:[Chunk]
    let indexCount:Int
    var chunkCount:Int {chunks.count}
    /// Split long strips and terrain batches only on triangle boundaries.
    /// No reordering, new mesh allocations per frame, or copied index buffer.
    init(mesh:TidalDistrictMesh,maxTriangles:Int)throws{
        guard (64...8192).contains(maxTriangles),!mesh.indices.isEmpty,mesh.indices.count%3==0,
              mesh.indices.count<=TidalDistrictMesh.maxIndices else{throw Failure.malformedMesh}
        var cursor=0,all=[Chunk]()
        let maxIndices=maxTriangles*3
        all.reserveCapacity(mesh.sections.count + mesh.indices.count/maxIndices)
        for section in mesh.sections{
            guard section.firstIndex==cursor,section.indexCount>0,section.indexCount%3==0,
                  section.indexCount<=mesh.indices.count-cursor else{throw Failure.malformedMesh}
            let end=cursor+section.indexCount
            while cursor<end{
                let n=Swift.min(maxIndices,end-cursor)
                var lo=SIMD3<Double>(repeating:.infinity),hi=SIMD3<Double>(repeating:-.infinity)
                for k in cursor..<cursor+n {
                    let i=Int(mesh.indices[k])
                    guard mesh.vertices.indices.contains(i)else{throw Failure.malformedMesh}
                    let p=mesh.vertices[i].positionMetal
                    for a in 0..<3 {
                        guard p[a].isFinite else{throw Failure.malformedMesh}
                        lo[a]=Swift.min(lo[a],Double(p[a]))
                        hi[a]=Swift.max(hi[a],Double(p[a]))
                    }
                }
                all.append(.init(range:.init(start:cursor,count:n),min:lo,max:hi));cursor+=n
            }
        }
        guard cursor==mesh.indices.count else{throw Failure.malformedMesh}
        chunks=all;indexCount=cursor
    }
    /// The clip test uses the maximum signed value over an AABB. A triangle
    /// wholly outside any homogeneous clip plane cannot contribute raster
    /// samples. Expand by a conservative Float arithmetic tolerance; on
    /// malformed transforms draw everything. Preserve source draw order.
    func ranges(clip:Clip,into output:inout [Range])->Int {
        output.removeAll(keepingCapacity:true)
        guard clip.valid else{output.append(.init(start:0,count:indexCount));return indexCount}
        let a=clip.plane(0),b=clip.plane(1),c=clip.plane(2),d=clip.plane(3),e=clip.plane(4),f=clip.plane(5)
        @inline(__always) func outside(_ q:SIMD4<Double>,_ ch:Chunk)->Bool{
            let x=q.x>=0 ? ch.max.x:ch.min.x, y=q.y>=0 ? ch.max.y:ch.min.y,z=q.z>=0 ? ch.max.z:ch.min.z
            let v=q.x*x+q.y*y+q.z*z+q.w
            let sx:Double=abs(q.x)*max(abs(ch.min.x),abs(ch.max.x))
            let sy:Double=abs(q.y)*max(abs(ch.min.y),abs(ch.max.y))
            let sz:Double=abs(q.z)*max(abs(ch.min.z),abs(ch.max.z))
            let scale:Double=sx+sy+sz+abs(q.w)+1
            return v < -scale*0.0005
        }
        var visible=0
        for ch in chunks {
            if outside(a,ch) || outside(b,ch) || outside(c,ch) || outside(d,ch) || outside(e,ch) || outside(f,ch){continue}
            let r=ch.range;visible+=r.count
            if let last=output.last,last.start+last.count==r.start{
                output[output.count-1] = .init(start:last.start,count:last.count+r.count)
            }else{output.append(r)}
        }
        return visible
    }
}
