import Foundation

/// Test-only candidate. Source indices, primitive order, textures, shader,
/// dynamic matrices and camera stay unchanged. Bounds are from the exact GPU
/// packed bytes and are built once. Dynamic chunks are NEVER removed.
struct CityFacadeVisibilityPlan {
    enum Failure:Error {case malformed}
    struct Source {
        let id,vertexOffset,indexOffset,vertices,indices,indexStride:Int
        let bytes:Data
    }
    private struct Chunk {
        let lo,hi:SIMD3<Double>
        let count:Int,dynamic,solid:Bool
    }
    private struct Tile {
        let indices:Int,chunks:[Chunk]
    }
    struct Clip {
        let right,left,bottom,top,far,near:SIMD4<Double>
        init?(_ columns:[SIMD4<Float>]){
            guard columns.count==4 else{return nil}
            for c in columns{for i in 0..<4{guard c[i].isFinite,abs(c[i])<=1e8 else{return nil}}}
            func row(_ n:Int)->SIMD4<Double>{.init(Double(columns[0][n]),Double(columns[1][n]),Double(columns[2][n]),Double(columns[3][n]))}
            let x=row(0),y=row(1),z=row(2),w=row(3)
            right=w-x;left=w+x;bottom=w+y;top=w-y;far=w-z;near=w+z
        }
    }
    struct Query {
        let clip:Clip,eye:SIMD3<Float>,reach:Float
        init?(_ columns:[SIMD4<Float>],eye:SIMD3<Float>,reach:Float){
            // Pinned clear Eco shader ABI. Unknown future layout/coordinates
            // fail closed to ORIGINAL submission, not approximate culling.
            guard let c=Clip(columns),eye.x.isFinite,eye.y.isFinite,eye.z.isFinite,
                  abs(eye.x)<10_000,abs(eye.y)<10_000,abs(eye.z)<10_000,
                  reach==Float(305.76) else{return nil}
            clip=c;self.eye=eye;self.reach=reach
        }
    }
    struct Receipt:Equatable {
        var baselineCalls=0,baselineIndices=0,encodedCalls=0,encodedIndices=0,dynamicChunksRetained=0
    }
    private let tiles:[Tile?]
    let chunkCount:Int
    static let step=192
    // Allow at most two INTERNAL gaps of >=768 indices per original row.
    // Prefix/suffix outside proof may also be trimmed. Short culled gaps
    // remain drawn to avoid trading large CPU overhead for tiny vertex savings.
    static let minimumGap=768
    init(sources:[Source])throws{
        var store=[Tile?](repeating:nil,count:324),total=0
        for s in sources {
            guard store.indices.contains(s.id),store[s.id]==nil,s.vertices>0,s.vertices<=1_000_000,
                  s.indices>0,s.indices<=6_000_000,s.indices%3==0,[2,4].contains(s.indexStride),
                  s.vertexOffset>=0,s.vertexOffset<=s.bytes.count,s.vertices*16<=s.bytes.count-s.vertexOffset,
                  s.indexOffset==s.vertexOffset+s.vertices*16,s.indices*s.indexStride<=s.bytes.count-s.indexOffset else{throw Failure.malformed}
            let chunks=try s.bytes.withUnsafeBytes{raw-> [Chunk] in
                var all=[Chunk]();all.reserveCapacity((s.indices+Self.step-1)/Self.step)
                for start in stride(from:0,to:s.indices,by:Self.step){
                    let count=min(Self.step,s.indices-start)
                    var lo=SIMD3<Double>(repeating:.infinity),hi=SIMD3<Double>(repeating:-.infinity),dynamic=false,solid=false
                    for k in start..<start+count{
                        let off=s.indexOffset+k*s.indexStride
                        let v=s.indexStride==2 ? Int(UInt16(littleEndian:raw.loadUnaligned(fromByteOffset:off,as:UInt16.self))):Int(UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:off,as:UInt32.self)))
                        guard v<s.vertices else{throw Failure.malformed}
                        let at=s.vertexOffset+16*v,kind=Int(raw[at+15])
                        let moving=(160...183).contains(kind)||(200...227).contains(kind)
                        guard moving || (0...23).contains(kind)||kind==32||(40...56).contains(kind) else{throw Failure.malformed}
                        dynamic=dynamic || moving
                        solid=solid || kind<=1 || kind==4 || kind==5
                        for axis in 0..<3{
                            let f=Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:at+axis*4,as:UInt32.self)))
                            guard f.isFinite,abs(f)<10000 else{throw Failure.malformed}
                            let p=Double(f);lo[axis]=min(lo[axis],p);hi[axis]=max(hi[axis],p)
                        }
                    }
                    all.append(.init(lo:lo,hi:hi,count:count,dynamic:dynamic,solid:solid))
                }
                return all
            }
            store[s.id] = .init(indices:s.indices,chunks:chunks);total+=chunks.count
        }
        guard sources.count==177,total>=1,total<=100_000 else{throw Failure.malformed}
        tiles=store;chunkCount=total
    }

    /// The caller supplies one authenticated source subrange and one reused
    /// output array (capacity 3). The original row order and ranged triangle
    /// stream are preserved. No new index buffer or per-frame geometry copy.
    func ranges(id:Int,source:Range<Int>,inner:Bool,offsetX:Float,offsetZ:Float,query:Query?,into out:inout [Range<Int>],receipt:inout Receipt)throws{
        out.removeAll(keepingCapacity:true)
        guard tiles.indices.contains(id),let tile=tiles[id],source.lowerBound>=0,source.upperBound<=tile.indices,
              !source.isEmpty,source.lowerBound%3==0,source.upperBound%3==0 else{throw Failure.malformed}
        receipt.baselineCalls+=1;receipt.baselineIndices+=source.count
        guard let q=query,offsetX.isFinite,offsetZ.isFinite,abs(offsetX)<10_000,abs(offsetZ)<10_000 else{
            out.append(source);receipt.encodedCalls+=1;receipt.encodedIndices+=source.count;return
        }
        let offset=SIMD3<Double>(Double(offsetX),0,Double(offsetZ)),eye=SIMD3<Double>(q.eye)
        @inline(__always) func outside(_ p:SIMD4<Double>,_ lo:SIMD3<Double>,_ hi:SIMD3<Double>)->Bool {
            let v=p.x*(p.x>=0 ? hi.x:lo.x)+p.y*(p.y>=0 ? hi.y:lo.y)+p.z*(p.z>=0 ? hi.z:lo.z)+p.w
            let sx=abs(p.x)*max(abs(lo.x),abs(hi.x)),sy=abs(p.y)*max(abs(lo.y),abs(hi.y)),sz=abs(p.z)*max(abs(lo.z),abs(hi.z))
            let scale=sx+sy+sz+abs(p.w)+1
            return v < -0.0005*scale
        }
        @inline(__always) func discard(_ ch:Chunk)->Bool{
            let lo=ch.lo+offset-SIMD3(repeating:0.01),hi=ch.hi+offset+SIMD3(repeating:0.01)
            let c=q.clip
            if outside(c.right,lo,hi) || outside(c.left,lo,hi) || outside(c.bottom,lo,hi) || outside(c.top,lo,hi) || outside(c.far,lo,hi) || outside(c.near,lo,hi){return true}
            if inner{return false}
            // Exact original CityBuildingsVisual.metal SHA pin checked by the
            // qualification generator. draw.w==0: every fragment with
            // dist>=cutoff is discarded. Solid tags 0,1,4,5 use reach; all
            // other static kinds use .88f*reach. Never apply on inner rows.
            let cutoff=Double(ch.solid ? q.reach:0.88*q.reach)+0.125
            let dx=max(0,lo.x-eye.x,eye.x-hi.x),dy=max(0,lo.y-eye.y,eye.y-hi.y),dz=max(0,lo.z-eye.z,eye.z-hi.z)
            return dx*dx+dy*dy+dz*dz>cutoff*cutoff
        }
        var first:Int?,last=0
        var big0:Range<Int>?,big1:Range<Int>?
        func candidate(_ gap:Range<Int>){
            guard gap.count>=Self.minimumGap else{return}
            if gap.count > (big0?.count ?? 0){big1=big0;big0=gap}
            else if gap.count > (big1?.count ?? 0){big1=gap}
        }
        for i in source.lowerBound/Self.step...(source.upperBound-1)/Self.step{
            let ch=tile.chunks[i]
            if ch.dynamic{receipt.dynamicChunksRetained+=1}
            if !ch.dynamic && discard(ch){continue}
            let a=max(source.lowerBound,i*Self.step),b=min(source.upperBound,i*Self.step+ch.count)
            if first==nil{first=a}else if a>last{candidate(last..<a)}
            last=b
        }
        if let begin=first {
            var a=begin
            func append(_ gap:Range<Int>){if gap.lowerBound>a{out.append(a..<gap.lowerBound)};a=gap.upperBound}
            if let g=big0,let h=big1 {
                if g.lowerBound<h.lowerBound{append(g);append(h)}else{append(h);append(g)}
            }else if let g=big0{append(g)}
            if a<last{out.append(a..<last)}
        }
        receipt.encodedCalls+=out.count
        for r in out{receipt.encodedIndices+=r.count}
    }
}
