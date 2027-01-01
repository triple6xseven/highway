"""Private source candidate. Original shader functions remain verbatim,
including original shared rail facade shader and original dynamic vertex."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
def sha(x):return hashlib.sha256(x).hexdigest()
def read(p,h):
 b=Path(p).read_bytes();assert sha(b)==h,p;return b.decode()
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
def generate(repo,owner,graph,out):
 solo=repo/'native/ios/solo'
 sourceRelief=read(owner/'src/city/pc-facade-relief.js','2604a07a28374b529438e47b9f5e67585557e099374b4f977c220a1eedf45c12')
 sourceShadow=read(owner/'src/pc-shadows.js','2292493ab97c179031fb27c3ca508cf5ea3605927ff7c22d2d7d12442c7076bf')
 assert all(v in sourceRelief for v in ('kind==0.||kind==4.||kind==5.','float scale=kind==0.?1./6.:kind==4.?1./4.:1./3.;','vec3 sun=normalize(vec3(-.171,.19,-1.));','mix(.58,1.,clamp(mapped.a,0.,1.))','float fade=(1.-smoothstep(34.,62.,dist))*(1.-smoothstep(1.,4.,footprint));'))
 assert 'power=.52*(1-smooth(.53,.94,twilight))' in sourceShadow
 raw=read(owner/'native/ios/city-lab/world/city-buildings-visual-x34/CityBuildingsVisual.metal','267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d')
 dynamic=read(solo/'city-facade-dynamic/DynamicVertex.metal.txt','5de9d74aa50a642b2d7db70dd53bcabdb6e4c04b42542c3e524ced10456468c9').split('// Same helper invoked')[0]
 source=raw+'\n'+dynamic
 vary='struct X34BuildingVary {float4 position [[position]];float3 world,paint;float2 streetUV,tile;float kind [[flat]];};'
 newvary='struct X34ReliefVary {float4 position [[position]];float3 world,paint;float2 streetUV,tile;float kind [[flat]];float sourceKind [[flat]];};'
 assert raw.count(vary)==1
 sv=raw[raw.index('vertex X34BuildingVary cityX34BuildingVertex'):raw.index('inline float x34mod')]
 dv=dynamic[dynamic.index('vertex X34BuildingVary cityAshleyDynamicFacadeVertex'):]
 sv=once(sv,'vertex X34BuildingVary cityX34BuildingVertex','vertex X34ReliefVary cityX34BuildingReliefVertex')
 dv=once(dv,'vertex X34BuildingVary cityAshleyDynamicFacadeVertex','vertex X34ReliefVary cityAshleyDynamicFacadeReliefVertex')
 sv=once(sv,'X34BuildingVary q;','X34ReliefVary q;');dv=once(dv,'X34BuildingVary q;','X34ReliefVary q;')
 sv=once(sv,'q.kind=float(v.tint.w);return q;','q.kind=float(v.tint.w);q.sourceKind=float(v.tint.w);return q;')
 dv=once(dv,'q.kind=float(material);return q;','q.kind=float(material);q.sourceKind=float(v.tint.w);return q;')
 fragment=raw[raw.index('fragment float4 cityX34BuildingFragment'):]
 f=once(fragment,'fragment float4 cityX34BuildingFragment(X34BuildingVary in [[stage_in]],','fragment float4 cityX34BuildingReliefFragment(X34ReliefVary in [[stage_in]],constant float& reliefAmount [[buffer(3)]],texture2d<float> reliefMap [[texture(4)]],')
 f=once(f,'float dist=length(v-eye);float3 n=normalize(cross(dfdx(v),-dfdy(v)));','float3 dpX=dfdx(v),dpY=-dfdy(v);float dist=length(v-eye);float3 n=normalize(cross(dpX,dpY));')
 call='color=facadeReliefDiffuse(color,v,eye,dpX,dpY,in.sourceKind,kind,dist,reliefAmount,u.words[13].z,reliefMap,roughS);'
 edits=[('if(kind<.5f)color*=light;','if(kind<.5f){color*=light;'+call+'}'),('else if(kind<4.5f)color*=light+.19f*rough.sample(roughS,wall/24.f).g;','else if(kind<4.5f){color*=light+.19f*rough.sample(roughS,wall/24.f).g;'+call+'}'),('color*=light+.15f+.09f*rough.sample(roughS,wall/8.f).g-.26f*ribs;color+=rim*.12f*haze;','color*=light+.15f+.09f*rough.sample(roughS,wall/8.f).g-.26f*ribs;'+call+'color+=rim*.12f*haze;')]
 for a,b in edits:f=once(f,a,b)
 # Reconstruct the original exact fragment; known implicit raw roughness
 # samples are unchanged here, not a stealth fix to the separate gradient lane.
 r=f
 for a,b in reversed(edits):r=once(r,b,a)
 r=once(r,'float3 dpX=dfdx(v),dpY=-dfdy(v);float dist=length(v-eye);float3 n=normalize(cross(dpX,dpY));','float dist=length(v-eye);float3 n=normalize(cross(dfdx(v),-dfdy(v)));')
 r=once(r,'fragment float4 cityX34BuildingReliefFragment(X34ReliefVary in [[stage_in]],constant float& reliefAmount [[buffer(3)]],texture2d<float> reliefMap [[texture(4)]],','fragment float4 cityX34BuildingFragment(X34BuildingVary in [[stage_in]],')
 assert r==fragment
 candidate=source+'\n'+newvary+'\n'+sv+'\n'+dv+'\n'+(HERE/'FacadeRelief.metalh').read_text()+'\n'+f
 assert candidate.startswith(source) and f.count(call)==3
 out.mkdir(parents=True,exist_ok=False)
 (out/'BuildingsRelief.metal').write_text(candidate)
 # Isolated owner: original shared textures, original render pass and all
 # existing public methods. Select special functions only in private library.
 s=read(graph/'CityBuildingsVisualMetal.swift','42348b489ba30c53ba5cf148c57541cfd13e76fdb23a45311e715487705ede93')
 # Upload exactly once through the existing root owner setup command.
 insertion='''    fileprivate func prepareRelief(_ bytes:Data)throws->MTLTexture {
        guard bytes.count==65536,CityArchiveDigest.hex(bytes)=="92336220bf67a170a850f6de2d0e5834f8cabaa650668808e650883c3642b8e8",
              let command=pendingUpload,command.status == .notEnqueued else{throw CityBuildingsVisualError.source}
        let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:128,height:128,mipmapped:true)
        td.usage = .shaderRead
        #if os(macOS)
        td.storageMode = device.hasUnifiedMemory ? .shared:.managed
        #else
        td.storageMode = .shared
        #endif
        guard let texture=device.makeTexture(descriptor:td),texture.mipmapLevelCount==8 else{throw CityBuildingsVisualError.gpu}
        bytes.withUnsafeBytes{texture.replace(region:MTLRegionMake2D(0,0,128,128),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:512)}
        guard let blit=command.makeBlitCommandEncoder()else{throw CityBuildingsVisualError.gpu}
        blit.generateMipmaps(for:texture);blit.endEncoding()
        return texture
    }
'''
 s=once(s,'    fileprivate func requireReady()throws {',insertion+'    fileprivate func requireReady()throws {')
 s=once(s,'    private let dynamicPipeline:MTLRenderPipelineState?','    private let dynamicPipeline:MTLRenderPipelineState?\n    private let reliefTexture:MTLTexture?\n    private let reliefAmount:Float')
 old='''        let p=MTLRenderPipelineDescriptor();p.vertexFunction=library.makeFunction(name:"cityX34BuildingVertex");p.fragmentFunction=library.makeFunction(name:"cityX34BuildingFragment");guard p.vertexFunction != nil,p.fragmentFunction != nil else{throw CityBuildingsVisualError.gpu};p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.depthAttachmentPixelFormat = .depth32Float;p.colorAttachments[0].isBlendingEnabled=false'''
 new='''        let reliefFragment=library.makeFunction(name:"cityX34BuildingReliefFragment")
        if reliefFragment != nil {
            guard expansion != nil,let data=CityFacadeReliefExperiment.bytes,CityFacadeReliefExperiment.amount.isFinite,(0...1).contains(CityFacadeReliefExperiment.amount)else{throw CityBuildingsVisualError.source}
            reliefTexture=try shared.prepareRelief(data);reliefAmount=CityFacadeReliefExperiment.amount
        }else{reliefTexture=nil;reliefAmount=0}
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=library.makeFunction(name:reliefFragment != nil ? "cityX34BuildingReliefVertex":"cityX34BuildingVertex");p.fragmentFunction=reliefFragment ?? library.makeFunction(name:"cityX34BuildingFragment");guard p.vertexFunction != nil,p.fragmentFunction != nil else{throw CityBuildingsVisualError.gpu};p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.depthAttachmentPixelFormat = .depth32Float;p.colorAttachments[0].isBlendingEnabled=false'''
 s=once(s,old,new)
 s=once(s,'if let dynamic=library.makeFunction(name:"cityAshleyDynamicFacadeVertex") {','if let dynamic=library.makeFunction(name:reliefFragment != nil ? "cityAshleyDynamicFacadeReliefVertex":"cityAshleyDynamicFacadeVertex") {')
 # Bind only candidate pipeline, rail remains original shared shader and
 # immutable textures. No per-frame data allocation or rebuild.
 old='        e.setFragmentSamplerState(shared.roughSampler,index:0);e.setFragmentSamplerState(shared.adverts.sampler,index:1);e.setFragmentSamplerState(shared.storeSampler,index:2);e.setFragmentSamplerState(shared.passSampler,index:3)\n        var calls=0'
 new='        e.setFragmentSamplerState(shared.roughSampler,index:0);e.setFragmentSamplerState(shared.adverts.sampler,index:1);e.setFragmentSamplerState(shared.storeSampler,index:2);e.setFragmentSamplerState(shared.passSampler,index:3)\n        if let texture=reliefTexture{var amount=reliefAmount;e.setFragmentTexture(texture,index:4);e.setFragmentBytes(&amount,length:4,index:3)}\n        var calls=0'
 s=once(s,old,new)
 # Candidate only has expansion init. Standalone legacy encode should not
 # accidentally use new PSO without binding the extra texture.
 s=once(s,'        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depthState);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)','        guard reliefTexture==nil else{throw CityBuildingsVisualError.unsupported}\n        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depthState);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)')
 s=once(s,'\n#endif\n','\n// Private test-only construction input; each renderer captures amount once.\n@MainActor enum CityFacadeReliefExperiment {static var bytes:Data?=nil;static var amount:Float=0}\n#endif\n')
 (out/'CityBuildingsVisualMetal.swift').write_text(s)
 for p in (out/'BuildingsRelief.metal',out/'CityBuildingsVisualMetal.swift'):print(p.name,sha(p.read_bytes()))
 print('FACADE_RELIEF_PRIVATE_SOURCE_PASS originalSharedFunctionsExact=true threeDiffuseHooks=true dynamicTagsExcluded=true noGPU=true')
if __name__=='__main__':generate(*map(Path,sys.argv[1:]))
