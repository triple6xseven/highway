"""Exact Build56 skyline numeric and submission source candidate; scratch only."""
from pathlib import Path
import hashlib,sys,json
HERE=Path(__file__).resolve().parent
GRAPH='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p,h):
 b=Path(p).read_bytes();assert sha(b)==h,p;return b.decode()
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
# Filled from actual source SHA, validated below.
SELECT='9bade55fdef0ba8eddc864a5b5f077a52648ec2b2ce8ede7309fbc342e4e4ecd';METAL='2ee8b57b2c3b870d921f59a52e59355cbb0529b4e629007121aa63a2d09a4121'
FRUSTUM='''/// Value-only packing of exactly the six already-validated source planes.
/// Same scalar Double sign/support point, multiplication/addition order and
/// early exit sequence. No SIMD dot, FMA, reordered tests or cache changes.
struct CitySkylineFixedPlanes {
    private let p0,p1,p2,p3,p4,p5:SIMD4<Double>
    init(validated:[[Double]]) {
        precondition(validated.count==6)
        func row(_ i:Int)->SIMD4<Double>{let p=validated[i];return .init(p[0],p[1],p[2],p[3])}
        p0=row(0);p1=row(1);p2=row(2);p3=row(3);p4=row(4);p5=row(5)
    }
    @inline(__always) private func seen(_ p:SIMD4<Double>,_ mn:SIMD3<Double>,_ mx:SIMD3<Double>)->Bool {
        let px=p.x>0 ? mx.x:mn.x,py=p.y>0 ? mx.y:mn.y,pz=p.z>0 ? mx.z:mn.z
        // Deliberately use !(distance<0) to retain the original branch.
        return !(p.x*px+p.y*py+p.z*pz+p.w<0)
    }
    @inline(__always) func intersects(_ mn:SIMD3<Double>,_ mx:SIMD3<Double>)->Bool {
        seen(p0,mn,mx)&&seen(p1,mn,mx)&&seen(p2,mn,mx)&&seen(p3,mn,mx)&&seen(p4,mn,mx)&&seen(p5,mn,mx)
    }
}
'''
def generate(graph,out):
 files={p.name:sha(p.read_bytes()) for p in graph.iterdir()};assert len(files)==344 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())==GRAPH
 base=read(graph/'CitySkylineSelection.swift',SELECT);s=base
 s=once(s,'        let nearBand=query.reach*0.55-0.05,farBand=query.horizon+0.05,inner=nearBand*nearBand,outer=farBand*farBand','        let frustum=CitySkylineFixedPlanes(validated:query.planes)\n        let nearBand=query.reach*0.55-0.05,farBand=query.horizon+0.05,inner=nearBand*nearBand,outer=farBand*farBand')
 old='''            var visible=true
            for p in query.planes {
                let px=p[0]>0 ? mx.x:mn.x,py=p[1]>0 ? mx.y:mn.y,pz=p[2]>0 ? mx.z:mn.z
                if p[0]*px+p[1]*py+p[2]*pz+p[3]<0{visible=false;break}
            }
            if !visible{continue}'''
 s=once(s,old,'            if !frustum.intersects(mn,mx){continue}')
 # Only candidate numeric selector, leave the original query/packet declarations
 # and original Stage source untouched in A/B host. Product patch separate.
 start=s.index('@MainActor final class CitySkylineSelector');end=s.index('/// Validated numeric packet that binds')
 candidate=FRUSTUM+'\n'+s[start:end].replace('final class CitySkylineSelector','final class CitySkylineFixedSelector',1)
 out.mkdir(exist_ok=True,parents=True)
 (out/'CitySkylineFixedSelector.swift').write_text('import Foundation\n\n'+candidate)
 product=s[:start]+FRUSTUM+'\n'+s[start:]
 restored=once(product,FRUSTUM+'\n','');restored=once(restored,'            if !frustum.intersects(mn,mx){continue}',old);restored=once(restored,'        let frustum=CitySkylineFixedPlanes(validated:query.planes)\n','')
 assert restored==base,'exact original visibility selector reconstruction; no cache/admission/order drift'
 (out/'CitySkylineSelection.swift').write_text(product)
 # Encoder-only pack replacement, unchanged bind and draw sequence.
 metal=read(graph/'CitySkylineMetal.swift',METAL)
 metal=once(metal,'    private let positions,normals,indices:MTLBuffer','    private let inlineWords=CitySkylineInlineWords()\n    private let positions,normals,indices:MTLBuffer')
 metal=once(metal,'    private static let maxRowsPerDraw=128','    private static let maxRowsPerDraw=CitySkylineInlineWords.maxRows')
 metal=once(metal,'''            let end=min(start+Self.maxRowsPerDraw,sourceRows.count),rows=sourceRows[start..<end]
            let words=rows.flatMap{[$0.scale,$0.center]}
            words.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)}
            e.drawIndexedPrimitives(type:.triangle,indexCount:CitySkylineVisualResources.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0,instanceCount:rows.count)''','''            let end=min(start+Self.maxRowsPerDraw,sourceRows.count)
            try inlineWords.withBatch(sourceRows,start..<end){e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)}
            e.drawIndexedPrimitives(type:.triangle,indexCount:CitySkylineVisualResources.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0,instanceCount:end-start)''')
 restoredMetal=once(metal,'    private let inlineWords=CitySkylineInlineWords()\n','')
 restoredMetal=once(restoredMetal,'    private static let maxRowsPerDraw=CitySkylineInlineWords.maxRows','    private static let maxRowsPerDraw=128')
 restoredMetal=once(restoredMetal,'''            let end=min(start+Self.maxRowsPerDraw,sourceRows.count)
            try inlineWords.withBatch(sourceRows,start..<end){e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)}
            e.drawIndexedPrimitives(type:.triangle,indexCount:CitySkylineVisualResources.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0,instanceCount:end-start)''','''            let end=min(start+Self.maxRowsPerDraw,sourceRows.count),rows=sourceRows[start..<end]
            let words=rows.flatMap{[$0.scale,$0.center]}
            words.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)}
            e.drawIndexedPrimitives(type:.triangle,indexCount:CitySkylineVisualResources.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0,instanceCount:rows.count)''')
 assert restoredMetal==read(graph/'CitySkylineMetal.swift',METAL),'exact original encoder outside inline scratch'
 (out/'CitySkylineMetal.swift').write_text(metal)
 (out/'CitySkylineInlineWords.swift').write_bytes((HERE/'CitySkylineInlineWords.swift').read_bytes())
 for n in ('CitySkylineFixedSelector.swift','CitySkylineSelection.swift','CitySkylineMetal.swift','CitySkylineInlineWords.swift'): print(n,sha((out/n).read_bytes()),flush=True)
if __name__=='__main__':generate(*map(Path,sys.argv[1:]))
