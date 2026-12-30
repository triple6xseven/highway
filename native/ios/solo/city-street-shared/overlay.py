"""Install the expanded original Street selector into the existing accepted Stage
transaction without a duplicate Metal geometry/atlas/pipeline owner."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='3226ad59bdb447aeb55f313e7eba0856d71ac3166c6e9f8e4003ddb768c77335'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'owner seam drift '+a);return s.replace(a,b,1)
def metal(s):
 s=edit(s,'    private let device:MTLDevice,vertex:MTLBuffer,index:MTLBuffer','    private let device:MTLDevice,vertex:MTLBuffer,index:MTLBuffer\n    private let mesh:CityStreetMeshPack')
 s=edit(s,'device=d;texture=try','device=d;self.mesh=mesh;texture=try')
 s=edit(s,'        let u=plan.uniforms\n        guard color.device', '''        try validateTarget(color:color,depth:depth,uniforms:plan.uniforms)
    }
    private func validateTarget(color:MTLTexture,depth:MTLTexture,uniforms u:CityStreetDrawUniforms)throws {
        guard color.device''')
 s=edit(s,'    @discardableResult func encodeOpaque(_ e:MTLRenderCommandEncoder,plan:CityStreetDrawPlan)throws->Int {','''    func prepareFull(_ plan:X44StreetPlan,uniforms:CityStreetDrawUniforms)throws->CityStreetSharedPacket {
        try .init(plan:plan,uniforms:uniforms,mesh:mesh)
    }
    func validate(color:MTLTexture,depth:MTLTexture,full:CityStreetSharedPacket)throws {
        try validateTarget(color:color,depth:depth,uniforms:full.uniforms)
    }
    private func beginOpaque(_ e:MTLRenderCommandEncoder,uniforms:CityStreetDrawUniforms)throws {
        guard e.device === device else{throw CityStreetDrawError.gpu}
        e.setRenderPipelineState(opaque);e.setDepthStencilState(writeDepth);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setFragmentTexture(texture.texture,index:0);e.setFragmentSamplerState(texture.sampler,index:0)
        uniforms.words.withUnsafeBytes{p in e.setVertexBytes(p.baseAddress!,length:p.count,index:1);e.setFragmentBytes(p.baseAddress!,length:p.count,index:1)}
    }
    private func drawRows(_ e:MTLRenderCommandEncoder,model:CityStreetMeshModel,words:[SIMD4<Float>],count:Int)->Int {
        e.setVertexBuffer(vertex,offset:model.firstVertex*32,index:0)
        var draws=0
        for i in stride(from:0,to:count,by:CityStreetSharedPacket.opaqueChunk) {
            let n=CityStreetSharedPacket.chunk(i,count:count,limit:CityStreetSharedPacket.opaqueChunk).count
            words.withUnsafeBytes{p in e.setVertexBytes(p.baseAddress!+i*96,length:n*96,index:2)}
            e.drawIndexedPrimitives(type:.triangle,indexCount:model.indexCount,indexType:.uint16,indexBuffer:index,indexBufferOffset:model.firstIndex*2,instanceCount:n)
            draws+=1
        }
        return draws
    }
    @discardableResult func encodeOpaque(_ e:MTLRenderCommandEncoder,full:CityStreetSharedPacket)throws->Int {
        try beginOpaque(e,uniforms:full.uniforms)
        var draws=0
        for b in full.plan.batches{draws+=drawRows(e,model:b.model,words:b.words,count:b.ids.count)}
        guard draws==full.opaqueDraws else{throw X44StreetError.gpu}
        return draws
    }
    @discardableResult func encodeGlow(_ e:MTLRenderCommandEncoder,full:CityStreetSharedPacket)throws->Int {
        let n=try drawPoints(e,uniforms:full.uniforms,words:full.plan.glowWords,count:full.plan.glowIDs.count)
        guard n==full.pointDraws else{throw X44StreetError.gpu}
        return n
    }
    @discardableResult func encodeOpaque(_ e:MTLRenderCommandEncoder,plan:CityStreetDrawPlan)throws->Int {''')
 start=s.index('        guard e.device === device',s.index('func encodeOpaque(_ e:MTLRenderCommandEncoder,plan:CityStreetDrawPlan'))
 end=s.index('    @discardableResult func encodeGlow(_ e:MTLRenderCommandEncoder,plan:',start)
 s=s[:start]+'''        try beginOpaque(e,uniforms:plan.uniforms)
        var draws=0
        for b in plan.batches{draws+=drawRows(e,model:b.model,words:b.words,count:b.keys.count)}
        return draws
    }
'''+s[end:]
 start=s.index('        guard e.device === device',s.index('func encodeGlow(_ e:MTLRenderCommandEncoder,plan:CityStreetDrawPlan'))
 s=s[:start]+'''        try drawPoints(e,uniforms:plan.uniforms,words:plan.glows,count:plan.glowKeys.count)
    }
    private func drawPoints(_ e:MTLRenderCommandEncoder,uniforms:CityStreetDrawUniforms,words:[SIMD4<Float>],count:Int)throws->Int {
        guard e.device === device else{throw CityStreetDrawError.gpu}
        guard count>0 else{return 0}
        e.setRenderPipelineState(glow);e.setDepthStencilState(readDepth);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        uniforms.words.withUnsafeBytes{p in e.setVertexBytes(p.baseAddress!,length:p.count,index:1)}
        var draws=0
        // Every chunk supplies a new constant pointer and vertexStart=0.
        // Shader uses vertex_id only as an index, not as a random seed.
        for i in stride(from:0,to:count,by:CityStreetSharedPacket.pointChunk) {
            let n=CityStreetSharedPacket.chunk(i,count:count,limit:CityStreetSharedPacket.pointChunk).count
            words.withUnsafeBytes{p in e.setVertexBytes(p.baseAddress!+i*32,length:n*32,index:2)}
            e.drawPrimitives(type:.point,vertexStart:0,vertexCount:n);draws+=1
        }
        return draws
    }
}
#endif
'''
 return s
def resources(s):
 s=edit(s,'    private let street:CityStreetDrawMetal','    private let street:CityStreetDrawMetal\n    private let fullStreet:CityX44StreetSelector?')
 s=edit(s,'landmarks:CityLandmarksMetal?=nil)throws {','landmarks:CityLandmarksMetal?=nil,streetPlacements:CityX44StreetPlacements?=nil)throws {')
 s=edit(s,'        street=streetOwner','        street=streetOwner\n        fullStreet=try streetPlacements.map{try CityX44StreetSelector(pack:$0,mesh:resources.street)}')
 s=edit(s,'''            guard let streetPlan=try binding.withAcceptedStreet(frame,{ props in
                try CityStreetDrawPlan(mesh:self.resources.street,catalogue:self.resources.streetCatalogue,states:props.states,uniforms:streetUniforms)
            }),current() else{throw Failure.stale}''','''            // Optional exact full-world visual selection, from the same
            // accepted physical snapshot and validated camera. No alternate
            // frame, fake receipt or expanded physical admission. The
            // accepted Three-compatible planes use reciprocal multiplication;
            // do not substitute the legacy uniform's divided planes.
            let streetPlan:CityStreetDrawPlan?,fullPlan:CityStreetSharedPacket?
            if let selector=self.fullStreet {
                guard frame.eco,frame.reduced,frame.quiet,current() else{throw Failure.stale}
                let rows=try selector.selectReduced(eye:SIMD3(input.eye[0],input.eye[1],input.eye[2]),
                    planes:input.planes,snapshot:frame.snapshot,reach:input.reach)
                fullPlan=try self.street.prepareFull(rows,uniforms:streetUniforms)
                streetPlan=nil
            } else {
                guard let legacy=try binding.withAcceptedStreet(frame,{ props in
                    try CityStreetDrawPlan(mesh:self.resources.street,catalogue:self.resources.streetCatalogue,states:props.states,uniforms:streetUniforms)
                }) else{throw Failure.stale}
                streetPlan=legacy;fullPlan=nil
            }
            guard current() else{throw Failure.stale}''')
 s=edit(s,'                try self.street.validate(color:color,depth:depth,plan:streetPlan)','''                if let fullPlan{try self.street.validate(color:color,depth:depth,full:fullPlan)}
                else if let streetPlan{try self.street.validate(color:color,depth:depth,plan:streetPlan)}
                else{throw Failure.stale}''')
 s=edit(s,'                case .streetOpaque:return try self.street.encodeOpaque(e,plan:streetPlan)','''                case .streetOpaque:
                    if let fullPlan{return try self.street.encodeOpaque(e,full:fullPlan)}
                    guard let streetPlan else{throw Failure.stale}
                    return try self.street.encodeOpaque(e,plan:streetPlan)''')
 s=edit(s,'                try self.street.encodeGlow(e,plan:streetPlan)','''                if let fullPlan{return try self.street.encodeGlow(e,full:fullPlan)}
                guard let streetPlan else{throw Failure.stale}
                return try self.street.encodeGlow(e,plan:streetPlan)''')
 return s
def stage(s):
 s=edit(s,'buildingGlowAssets:CityBuildingGlowFrameMetal.Assets?=nil,landmarkAssets:CityLandmarksMetal.Assets?=nil,','buildingGlowAssets:CityBuildingGlowFrameMetal.Assets?=nil,landmarkAssets:CityLandmarksMetal.Assets?=nil,\n             streetPlacements:CityX44StreetPlacements?=nil,')
 return edit(s,'shared:population.sharedFacade)})','shared:population.sharedFacade)},streetPlacements:streetPlacements)')
def main():
 src,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
 need(not out.exists() and src not in out.parents,'fresh isolated output')
 files={p.name:p.read_bytes() for p in src.iterdir() if p.is_file() and not p.is_symlink()}
 need(len(files)==294 and digest(files)==BASE,'exact prior graph')
 for n,fn in [('CityStreetDrawMetal.swift',metal),('CityStageAdvancedMetalResources.swift',resources),('CityPracticeStage.swift',stage)]:
  files[n]=fn(files[n].decode()).encode()
 n='CityStreetSharedPacket.swift';need(n not in files,'duplicate source');files[n]=(HERE/n).read_bytes()
 out.mkdir()
 for n,b in files.items():(out/n).write_bytes(b)
 print('ASHLEY_CITY_STREET_SHARED_GRAPH_PASS inputs=295 graphSHA='+digest(files)+' activation=false',flush=True)
if __name__=='__main__':main()
