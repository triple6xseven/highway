"""Extend the real Asterion Stage source with one non-publishing render scope.
Old product/legacy terrain and all existing physical restrictions stay intact."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='51193e4691981b93d524a32b7c6f9da94048f13fcb4e8a2d4e76e31e475513ae'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'owner seam '+a);return s.replace(a,b,1)
def terrain_owner(s):
 s=edit(s,'''        let plan=prepared.plan, v=plan.receipt.input
        // Previous layers''','''        let plan=prepared.plan
        return draw(input:plan.receipt.input,clip:plan.packedClip,material:plan.materialVectors,staged:plan.staged,encoder:e,outer:outer)
    }
    func validateAsterion(_ p:CityAsterionScenePacket,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws {
        try requireUploadReady()
        let v=p.input
        guard current(),color.device===device,depth.device===device,
              color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,
              color.textureType == .type2D,depth.textureType == .type2D,color.sampleCount==1,depth.sampleCount==1,
              color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget),
              color.width==v.width,color.height==v.height,depth.width==v.width,depth.height==v.height else{throw CityTerrainContextDrawError.stale}
    }
    func encodeAsterion(_ p:CityAsterionScenePacket,outer:Bool,encoder:MTLRenderCommandEncoder,
                        color:MTLTexture,depth:MTLTexture,current:()->Bool)throws->Int {
        try validateAsterion(p,color:color,depth:depth,current:current)
        guard encoder.device===device else{throw CityTerrainContextDrawError.gpu}
        let n=draw(input:p.input,clip:p.clip,material:p.material.vectors,staged:p.terrain,encoder:encoder,outer:outer)
        guard current() else{throw CityTerrainContextDrawError.stale}
        return n
    }
    private func draw(input v:CityTerrainVisualInput,clip:[SIMD4<Float>],material:[SIMD4<Float>],
                      staged:CityTerrainContextDrawPlan,encoder e:MTLRenderCommandEncoder,outer:Bool?)->Int {
        // Previous layers''')
 s=edit(s,'plan.packedClip.withUnsafeBytes','clip.withUnsafeBytes')
 s=edit(s,'plan.materialVectors.withUnsafeBytes','material.withUnsafeBytes')
 s=edit(s,'for batch in plan.staged.batches','for batch in staged.batches')
 return s

def facade_owner(s):
 s=edit(s,'    private let pack:CityBuildingsVisualPack','    private let pack:CityBuildingsVisualPack\n    private let expansion:CityHeliosFacadeSupplement?\n    private let extraGeometry,asterionGeometry:MTLBuffer?')
 s=edit(s,'pack:CityBuildingsVisualPack,shared:CityBuildingsSharedFacadeTextures)throws {','pack:CityBuildingsVisualPack,shared:CityBuildingsSharedFacadeTextures,expansion:CityHeliosFacadeSupplement?=nil)throws {')
 s=edit(s,'device=d;self.pack=pack;self.shared=shared','''device=d;self.pack=pack;self.shared=shared;self.expansion=expansion
        if let expansion {
            guard expansion.base.geometry==pack.geometry,let a=expansion.asterion else{throw CityBuildingsVisualError.source}
            func buffer(_ bytes:Data)throws->MTLBuffer {
                guard let b=bytes.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)})else{throw CityBuildingsVisualError.gpu}
                return b
            }
            extraGeometry=try buffer(expansion.extra);asterionGeometry=try buffer(a)
        }else{extraGeometry=nil;asterionGeometry=nil}''')
 s=edit(s,'''    #endif
    #if HIGHWAY_X34_BUILDINGS_STANDALONE_TEST''','''    convenience init(device d:MTLDevice,library:MTLLibrary,expansion:CityHeliosFacadeSupplement,
              terrainTextures:CityTerrainContextMetal.MaterialTextures,adverts:CityStreetAdvertMetal,upload:MTLCommandBuffer)throws {
        guard terrainTextures.device===d,upload.device===d else{throw CityBuildingsVisualError.gpu}
        let shared=try CityBuildingsSharedFacadeTextures(device:d,pack:expansion.base,rough:terrainTextures.rough,adverts:adverts,upload:upload)
        try self.init(device:d,library:library,pack:expansion.base,shared:shared,expansion:expansion)
    }
    #endif
    #if HIGHWAY_X34_BUILDINGS_STANDALONE_TEST''')
 s=edit(s,'    /// Exact source row/material/sort key lets the actual coordinator merge','''    func validateAsterion(_ p:CityAsterionScenePacket,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws {
        try shared.requireReady()
        guard current(),let expansion,extraGeometry != nil,asterionGeometry != nil,
              color.device===device,depth.device===device,color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,
              color.width==p.input.width,color.height==p.input.height,depth.width==p.input.width,depth.height==p.input.height,
              color.sampleCount==1,depth.sampleCount==1,color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget) else{throw CityBuildingsVisualError.gpu}
        for row in p.facadeRows {
            let (m,runs)=try expansion.selection(id:row.mesh.id,indices:row.start..<(row.start+row.count))
            guard m==row.mesh,runs==row.runs else{throw CityBuildingsVisualError.stale}
        }
        guard current() else{throw CityBuildingsVisualError.stale}
    }
    /// Candidate-only static original facade lane. Dynamic index omissions
    /// are exported, never filled with fabricated geometry or matrices.
    func encodeAsterion(_ e:MTLRenderCommandEncoder,packet p:CityAsterionScenePacket,
                        inner:Bool,current:()->Bool)throws->Int {
        try shared.requireReady()
        guard current(),e.device===device,expansion != nil,let extraGeometry,let asterionGeometry else{throw CityBuildingsVisualError.stale}
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depthState);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        let words=p.clip+p.material.vectors
        words.withUnsafeBytes{raw in e.setVertexBytes(raw.baseAddress!,length:raw.count,index:1);e.setFragmentBytes(raw.baseAddress!,length:raw.count,index:1)}
        e.setFragmentTexture(shared.rough,index:0);e.setFragmentTexture(shared.adverts.texture,index:1);e.setFragmentTexture(shared.stores,index:2);e.setFragmentTexture(shared.passes,index:3)
        e.setFragmentSamplerState(shared.roughSampler,index:0);e.setFragmentSamplerState(shared.adverts.sampler,index:1);e.setFragmentSamplerState(shared.storeSampler,index:2);e.setFragmentSamplerState(shared.passSampler,index:3)
        var calls=0
        for row in p.facadeRows where row.inner==inner {
            guard current() else{throw CityBuildingsVisualError.stale}
            let m=row.mesh,buffer:MTLBuffer
            switch m.lane {case .base:buffer=geometry;case .extra:buffer=extraGeometry;case .asterion:buffer=asterionGeometry}
            var draw=SIMD4(Float(row.offsetX),Float(row.offsetZ),Float(p.input.height),inner ? 1:0)
            e.setVertexBytes(&draw,length:16,index:2);e.setFragmentBytes(&draw,length:16,index:2)
            e.setVertexBuffer(buffer,offset:m.vertexOffset,index:0)
            for r in row.runs {
                e.drawIndexedPrimitives(type:.triangle,indexCount:r.count,indexType:m.indexStride==2 ? .uint16:.uint32,
                    indexBuffer:buffer,indexBufferOffset:m.indexOffset+r.lowerBound*m.indexStride);calls+=1
            }
        }
        guard current() else{throw CityBuildingsVisualError.stale}
        return calls
    }
    /// Exact source row/material/sort key lets the actual coordinator merge''')
 return s

def skyline_owner(s):
 s=edit(s,'''        guard !prepared.rows.isEmpty else{return 0}
        let p=prepared.packet
        e.setRenderPipelineState''','''        return try draw(prepared.rows,packet:prepared.packet,encoder:e,current:current)
    }
    func validateAsterion(_ p:CityAsterionScenePacket,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws {
        guard current(),let rows=p.source.population?.skyline,rows.count<=CitySkylineVisualResources.count else{throw CitySkylineError.stale}
        try target(color:color,depth:depth,width:p.skyline.width,height:p.skyline.height)
    }
    func encodeAsterion(_ p:CityAsterionScenePacket,encoder e:MTLRenderCommandEncoder,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws->Int {
        try validateAsterion(p,color:color,depth:depth,current:current)
        guard let rows=p.source.population?.skyline,e.device===device else{throw CitySkylineError.stale}
        return try draw(rows,packet:p.skyline,encoder:e,current:current)
    }
    private func draw(_ sourceRows:[CitySkylineInstance],packet p:CitySkylineDrawPacket,encoder e:MTLRenderCommandEncoder,current:()->Bool)throws->Int {
        guard !sourceRows.isEmpty else{return 0}
        e.setRenderPipelineState''')
 s=edit(s,'stride(from:0,to:prepared.rows.count','stride(from:0,to:sourceRows.count')
 s=edit(s,'min(start+Self.maxRowsPerDraw,prepared.rows.count),rows=prepared.rows[start..<end]','min(start+Self.maxRowsPerDraw,sourceRows.count),rows=sourceRows[start..<end]')
 return s

def transform(files):
 need(len(files)==299 and digest(files)==BASE,'exact 299 source graph')
 out=dict(files)
 n='CityHeliosFacadeHostPlan.swift';s=out[n].decode()
 s=edit(s,'reach==305.76,input.width==896,input.height==414,','''reach==305.76,
              (asterion ? ((128...4096).contains(input.width) && (128...4096).contains(input.height)
                && input.width>input.height && Double(input.width)/Double(input.height)<=2.6)
                : input.width==896 && input.height==414),''')
 out[n]=s.encode()
 n='CityStockTerrainContract.swift';s=out[n].decode()
 s=edit(s,'    private init(_ values:[[Float]],maximumSubmerged:Float,requiresClear:Bool)throws {','''    /// Only actual typed Asterion scene source, not a new raw initializer
    /// or permission to present. The old four-tile material gate is intact.
    /// Full original wet-land shader is used unmodified in the candidate;
    /// its separate strict cross-driver color gate remains FAILED.
    static func asterionSceneCandidate(_ f:CityAsterionSourceFrame)throws->Self {
        let w=f.materialWords,p=f.palette.words,c=f.camera,source=f.sourceReadout
        let t=c.terrainInput,b=source.snapshot.pose.body
        guard w.count==16,p.count==16,source.snapshot==c.pose.pose.snapshot,
              t.tick==source.snapshot.ticks,t.x==b.x,t.z==b.z,t.reach==305.76,
              source.physicsTileIDs.contains(try CityTileGrid.owner(b.x,b.z)),
              CityTileGrid.qualifiedAsterionX44IDs.contains(try CityTileGrid.owner(b.x,b.z)),
              w[0]==SIMD4(Float(c.view.eye.x),Float(c.view.eye.y),Float(c.view.eye.z),0),
              w[1]==SIMD4(p[0],p[1],p[2],0),w[2]==SIMD4(p[3],p[4],p[5],0),
              w[3]==SIMD4(p[6],p[7],p[8],0),w[4] == .zero,w[5]==SIMD4(p[9],p[10],p[11],0),
              w[7]==SIMD4(0.64,10.6,0,0),w[8] == .zero,w[9]==SIMD4(Float(c.pose.pose.braking),0,0,0),
              w[10] == .zero,w[11] == .zero,w[12].y==Float(source.snapshot.pose.time*0.31),
              w[12].z==p[12],w[12].w==p[13],p[13]==0,w[13]==SIMD4(305.76,660.04,p[14],0),
              w[14]==SIMD4(0,0,0,38),w[15] == .zero else{throw CityStockTerrainError.unsupported}
        return try .init(w.map{[$0.x,$0.y,$0.z,$0.w]},maximumSubmerged:1,requiresClear:true)
    }
    private init(_ values:[[Float]],maximumSubmerged:Float,requiresClear:Bool)throws {''')
 out[n]=s.encode()
 n='CityPracticeStage.swift';s=out[n].decode()
 s=edit(s,'        var receipt:CityAsterionSourceFrame?,clock=0.0,started=false','        var receipt:CityAsterionSourceFrame?,clock=0.0,started=false\n        var attempted:UUID?')
 s=edit(s,'''    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool{
        guard live(receipt.interval.run),let source=asterionFrameSource,source.id==receipt.owner,''','''    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool{
        guard live(receipt.interval.run) else{return false}
        return asterionSceneCurrent(receipt)
    }
    private func asterionSceneCurrent(_ receipt:CityAsterionSourceFrame)->Bool{
        guard phase == .running,run==receipt.interval.run,let source=asterionFrameSource,source.id==receipt.owner,''')
 s=edit(s,'''        return (try? source.camera.withAccepted(receipt.camera,{_ in true}))==true
    }
}
extension CityHeliosProductSession {''','''        return (try? source.camera.withAccepted(receipt.camera,{_ in true}))==true
    }
    /// Actual Stage guard, one attempt per source receipt, including a
    /// thrown/rejected encoding. No draw/commit/present is performed here.
    func withAsterionScene<T>(_ receipt:CityAsterionSourceFrame,
        _ body:@MainActor (CityAsterionScenePacket,CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run,@MainActor ()->Bool)throws->T)throws->T? {
        guard acceptsAsterionSource(receipt),let source=asterionFrameSource,let pop=source.population,
              source.attempted != receipt.interval.id else{return nil}
        source.attempted=receipt.interval.id
        acceptingFrame=true;defer{acceptingFrame=false}
        @MainActor func current()->Bool {
            acceptingFrame && asterionFrameSource===source && source.attempted==receipt.interval.id
                && asterionSceneCurrent(receipt)
        }
        guard current() else{return nil}
        let packet=try CityAsterionScenePacket(source:receipt,mesh:source.terrain)
        let result=try pop.withTraffic(receipt.population?.traffic){authority,r in
            try body(packet,authority,r,current)
        }
        return current() ? result:nil
    }
}
extension CityHeliosProductSession {''')
 s=edit(s,'''    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool{stage.acceptsAsterionSource(receipt)}
}''','''    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool{stage.acceptsAsterionSource(receipt)}
    func withAsterionScene<T>(_ receipt:CityAsterionSourceFrame,
        _ body:@MainActor (CityAsterionScenePacket,CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run,@MainActor ()->Bool)throws->T)throws->T? {
        guard activeRun != nil else{return nil}
        return try stage.withAsterionScene(receipt,body)
    }
}''')
 s=edit(s,'''    func current(_ frame:CityAsterionPopulationFrame)->Bool {
        traffic.matchesCurrent''','''    func withTraffic<T>(_ frame:CityTrafficFullContextAuthority.Frame?,
        _ body:(CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run)throws->T)throws->T? {
        guard let frame,traffic.matchesCurrent(frame,run:run,query:frame.query) else{return nil}
        let value=try body(traffic,run)
        return traffic.matchesCurrent(frame,run:run,query:frame.query) ? value:nil
    }
    func current(_ frame:CityAsterionPopulationFrame)->Bool {
        traffic.matchesCurrent''')
 s=edit(s,'''    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    static func qualificationForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute,''','''    #if HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)
    static func qualificationForAsterionMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionX44 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:route.start)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:route.sourceTileID)
    }
    #endif
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    static func qualificationForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute,''')
 out[n]=s.encode()
 n='CityHeliosProductBindingX44.swift';s=out[n].decode()
 s=edit(s,'''    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool {session.acceptsAsterionSource(receipt)}
}''','''    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool {session.acceptsAsterionSource(receipt)}
    func withAsterionScene<T>(_ receipt:CityAsterionSourceFrame,
        _ body:@MainActor (CityAsterionScenePacket,CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run,@MainActor ()->Bool)throws->T)throws->T? {
        try session.withAsterionScene(receipt,body)
    }
}''')
 s=edit(s,'''    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    static func qualificationForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute,''','''    #if HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)
    static func qualificationForAsterionMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute)throws->CityHeliosProductBindingX44 {
        try .init(CityHeliosProductSession.qualificationForAsterionMetalTest(a,physical:physical,route:route))
    }
    #endif
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    static func qualificationForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute,''')
 out[n]=s.encode()
 for n,fn in [('CityTerrainContextMetal.swift',terrain_owner),('CityBuildingsVisualMetal.swift',facade_owner),('CitySkylineMetal.swift',skyline_owner)]:
  out[n]=fn(out[n].decode()).encode()
 for f in ('CityAsterionScenePacket.swift','CityAsterionSceneMetal.swift'):
  p=HERE/f
  if p.exists():out[f]=p.read_bytes()
 return out
if __name__=='__main__':
 src,o=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not o.exists(),'fresh destination')
 result=transform({p.name:p.read_bytes() for p in src.iterdir()});o.mkdir()
 for n,b in result.items():(o/n).write_bytes(b)
 print('ASHLEY_ASTERION_SHARED_SCENE_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=false')
