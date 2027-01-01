"""Authenticated Build54 graph -> disposable offscreen-only qualification graph.
No changes to actual assets, shaders, Stage, passes, other owners or app.
"""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
SCENE="CityAsterionSceneMetal.swift";BUILDING="CityBuildingsVisualMetal.swift"
PIN="2da35631e139a117c10188efeb432b675003a21138272ccf8fab68a870f93c2f"
SHA={SCENE:"29f654446b3ad39a25fb38e4ceef7bddca1922029b6493376be4d2e8e7ecb073",BUILDING:"42348b489ba30c53ba5cf148c57541cfd13e76fdb23a45311e715487705ede93"}
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(v).hexdigest() for n,v in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
 if s.count(a)!=1:raise RuntimeError('source anchor drift: '+a[:150])
 return s.replace(a,b,1)
def transform(files):
 assert len(files)==343 and digest(files)==PIN,"unknown Build54 graph"
 for k,v in SHA.items():assert hashlib.sha256(files[k]).hexdigest()==v,k
 b=files[BUILDING].decode()
 b=edit(b,'    private let pack:CityBuildingsVisualPack','''    #if HIGHWAY_CITY_FACADE_VISIBILITY_TEST
    private let qualificationVisibility:CityFacadeVisibilityPlan?
    private var qualificationCull=false
    private var qualificationScratch:[Range<Int>]=[]
    private(set) var qualificationReceipt=CityFacadeVisibilityPlan.Receipt()
    func setVisibilityComparison(_ enabled:Bool){qualificationCull=enabled}
    func resetVisibilityReceipt(){qualificationReceipt = .init()}
    #endif
    private let pack:CityBuildingsVisualPack''')
 b=edit(b,'        self.expansion=expansion\n' if '        self.expansion=expansion\n' in b else '        device=d;self.pack=pack;self.shared=shared;self.expansion=expansion\n',
'''        device=d;self.pack=pack;self.shared=shared;self.expansion=expansion
        #if HIGHWAY_CITY_FACADE_VISIBILITY_TEST
        if let expansion,let a=expansion.asterion{
            let sources=expansion.ranges.map{m->CityFacadeVisibilityPlan.Source in
                let bytes:Data
                switch m.lane {case .base:bytes=pack.geometry;case .extra:bytes=expansion.extra;case .asterion:bytes=a}
                return .init(id:m.id,vertexOffset:m.vertexOffset,indexOffset:m.indexOffset,
                             vertices:m.vertices,indices:m.indices,indexStride:m.indexStride,bytes:bytes)
            }
            qualificationVisibility=try CityFacadeVisibilityPlan(sources:sources)
        }else{qualificationVisibility=nil}
        #endif
''')
 b=edit(b,'let ds=MTLDepthStencilDescriptor();ds.depthCompareFunction = .lessEqual;ds.isDepthWriteEnabled=true;guard let state=d.makeDepthStencilState(descriptor:ds)else{throw CityBuildingsVisualError.gpu};depthState=state',
          """let ds=MTLDepthStencilDescriptor();ds.depthCompareFunction = .lessEqual;ds.isDepthWriteEnabled=true;guard let state=d.makeDepthStencilState(descriptor:ds)else{throw CityBuildingsVisualError.gpu};depthState=state
        #if HIGHWAY_CITY_FACADE_VISIBILITY_TEST
        qualificationScratch.reserveCapacity(3)
        #endif""")
 b=edit(b,'        var calls=0\n        for row in p.facadeRows where row.inner==inner {',
'''        var calls=0
        #if HIGHWAY_CITY_FACADE_VISIBILITY_TEST
        let mat=p.material.vectors
        let query=CityFacadeVisibilityPlan.Query(p.clip,eye:.init(mat[0].x,mat[0].y,mat[0].z),reach:mat[13].x)
        #endif
        for row in p.facadeRows where row.inner==inner {''')
 b=edit(b,'''            for r in (decor==nil ? row.runs:[row.start..<(row.start+row.count)]) {
                e.drawIndexedPrimitives(type:.triangle,indexCount:r.count,indexType:m.indexStride==2 ? .uint16:.uint32,
                    indexBuffer:buffer,indexBufferOffset:m.indexOffset+r.lowerBound*m.indexStride);calls+=1
            }''',
'''            for r in (decor==nil ? row.runs:[row.start..<(row.start+row.count)]) {
                #if HIGHWAY_CITY_FACADE_VISIBILITY_TEST
                if qualificationCull,let plan=qualificationVisibility,decor != nil {
                    try plan.ranges(id:m.id,source:r,inner:row.inner,offsetX:draw.x,offsetZ:draw.y,
                                    query:query,into:&qualificationScratch,receipt:&qualificationReceipt)
                    for kept in qualificationScratch{
                        e.drawIndexedPrimitives(type:.triangle,indexCount:kept.count,indexType:m.indexStride==2 ? .uint16:.uint32,
                            indexBuffer:buffer,indexBufferOffset:m.indexOffset+kept.lowerBound*m.indexStride);calls+=1
                    }
                    continue
                }
                qualificationReceipt.baselineCalls+=1;qualificationReceipt.baselineIndices+=r.count
                qualificationReceipt.encodedCalls+=1;qualificationReceipt.encodedIndices+=r.count
                #endif
                e.drawIndexedPrimitives(type:.triangle,indexCount:r.count,indexType:m.indexStride==2 ? .uint16:.uint32,
                    indexBuffer:buffer,indexBufferOffset:m.indexOffset+r.lowerBound*m.indexStride);calls+=1
            }''')
 s=files[SCENE].decode()
 s=edit(s,'    private let queue:MTLCommandQueue','''    #if HIGHWAY_CITY_FACADE_VISIBILITY_TEST
    func setFacadeVisibilityComparison(_ enabled:Bool){facade.setVisibilityComparison(enabled)}
    var facadeVisibilityReceipt:CityFacadeVisibilityPlan.Receipt{facade.qualificationReceipt}
    #endif
    private func exactFacadeCount(actual:Int,original:Int)->Bool{
        #if HIGHWAY_CITY_FACADE_VISIBILITY_TEST
        let receipt=facade.qualificationReceipt
        return receipt.baselineCalls==original && receipt.encodedCalls==actual &&
            receipt.encodedIndices>=0 && receipt.encodedIndices<=receipt.baselineIndices
        #else
        return actual==original
        #endif
    }
    private let queue:MTLCommandQueue''')
 s=edit(s,'        let descriptor=MTLRenderPassDescriptor()','''        #if HIGHWAY_CITY_FACADE_VISIBILITY_TEST
        facade.resetVisibilityReceipt()
        #endif
        let descriptor=MTLRenderPassDescriptor()''')
 s=edit(s,'count(.buildingsNear)+count(.buildingsFade)==(decor==nil ? p.expectedFacadeDraws:p.facadeRows.count),','exactFacadeCount(actual:count(.buildingsNear)+count(.buildingsFade),original:decor==nil ? p.expectedFacadeDraws:p.facadeRows.count),')
 s=edit(s,'near+far==p.expectedFacadeDraws,inner+outer','exactFacadeCount(actual:near+far,original:p.expectedFacadeDraws),inner+outer')
 out=dict(files);out[SCENE]=s.encode();out[BUILDING]=b.encode()
 out["CityFacadeVisibilityPlan.swift"]=(HERE/"CityFacadeVisibilityPlan.swift").read_bytes()
 return out
if __name__=="__main__":
 a,b=map(Path,sys.argv[1:]);assert not b.exists()
 files={p.name:p.read_bytes() for p in a.iterdir()};out=transform(files)
 b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print("ASHLEY_CITY_FACADE_VISIBILITY_GRAPH baseline="+digest(files)+" candidate="+digest(out)+" sourceInputs="+str(len(out))+" noProductActivation=true")
