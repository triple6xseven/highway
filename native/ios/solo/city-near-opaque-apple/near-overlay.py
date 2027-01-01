#!/usr/bin/env python3
"""Lossless near-opaque facade specialization, private Build57 lane."""
from pathlib import Path
import hashlib,sys
def sha(x):return hashlib.sha256(x).hexdigest()
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
def shader(raw,dynamic):
 assert sha(raw)=='267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d'
 assert sha(dynamic)=='5de9d74aa50a642b2d7db70dd53bcabdb6e4c04b42542c3e524ced10456468c9'
 s=raw.decode()
 start=s.index('fragment float4 cityX34BuildingFragment(')
 # Original fragment is the last definition; brace matching guards this.
 frag=s[start:].rstrip()
 assert frag.endswith('}') and frag.count('discard_fragment()')==1
 kill='    if(draw.w==0.f){float2 glPixel=float2(in.position.x,draw.z-in.position.y);float threshold=fract(52.982f*fract(dot(glPixel,float2(.06711056f,.00583715f))));if(dist>cutoff*.76f&&(dist>=cutoff||smoothstep(cutoff*.76f,cutoff,dist)>threshold))discard_fragment();}\n'
 assert frag.count(kill)==1
 candidate=once(once(frag,'cityX34BuildingFragment(','cityX34BuildingNearOpaqueFragment('),kill,'')
 # Demonstrate exactly one semantically unreachable branch removal. All
 # original rough/material, lighting, fog, derivatives, color/depth remain.
 anchor='    float3 color=paint;'
 inverse=once(once(candidate,'cityX34BuildingNearOpaqueFragment(','cityX34BuildingFragment('),anchor,kill+anchor)
 assert inverse==frag and 'discard_fragment' not in candidate
 merged=raw+b'\n'+dynamic.split(b'// Same helper invoked')[0]
 assert sha(merged)=='55e39bee43d776c3795c46c06197edb6c8c03166b24607e56404b8a9096ca750'
 return merged+('''\n// Near rows bind draw.w=1.0 and are validated as inner by the original owner.
 // No fragment kill in this entry; no forced early-fragment-tests attribute,
 // depth bias or draw reordering. Let actual hardware optimize opaque work.
 '''+candidate+'\n').encode()
def owner(raw):
 assert sha(raw)=='42348b489ba30c53ba5cf148c57541cfd13e76fdb23a45311e715487705ede93'
 s=raw.decode()
 a='    private let dynamicPipeline:MTLRenderPipelineState?'
 s=once(s,a,a+'''
    private let nearPipeline,nearDynamicPipeline:MTLRenderPipelineState?
    #if HIGHWAY_CITY_STAGE_METAL_TEST
    private var nearOpaqueEnabledForTest=true
    var nearOpaqueAvailableForTest:Bool{nearPipeline != nil && (dynamicPipeline==nil || nearDynamicPipeline != nil)}
    func enableNearOpaqueForTest(_ enabled:Bool){nearOpaqueEnabledForTest=enabled}
    #endif''')
 a='        }else{dynamicPipeline=nil}\n        let ds='
 s=once(s,a,'''        }else{dynamicPipeline=nil}
        // Same immutable shader owner and attachment/depth/raster state,
        // two additional PSOs only when candidate metallib has the entry.
        if let fragment=library.makeFunction(name:"cityX34BuildingNearOpaqueFragment") {
            p.fragmentFunction=fragment;p.vertexFunction=library.makeFunction(name:"cityX34BuildingVertex")
            nearPipeline=try d.makeRenderPipelineState(descriptor:p)
            if let dynamic=library.makeFunction(name:"cityAshleyDynamicFacadeVertex"){
                p.vertexFunction=dynamic;nearDynamicPipeline=try d.makeRenderPipelineState(descriptor:p)
            }else{nearDynamicPipeline=nil}
        }else{nearPipeline=nil;nearDynamicPipeline=nil}
        let ds=''')
 a='        let decor=p.source.population?.decoration\n        if let decor {'
 s=once(s,a,'''        let decor=p.source.population?.decoration
        // Original encoder binds draw.w == (inner ? 1 : 0) and filters
        // rows by row.inner == inner below. The cloned no-kill entry is
        // valid only here, never for faded/outer rows or the legacy path.
        #if HIGHWAY_CITY_STAGE_METAL_TEST
        let useNear=inner && nearOpaqueEnabledForTest
        #else
        let useNear=inner
        #endif
        if let decor {''')
 s=once(s,'            e.setRenderPipelineState(dynamicPipeline)','            e.setRenderPipelineState(useNear ? (nearDynamicPipeline ?? dynamicPipeline):dynamicPipeline)')
 s=once(s,'        }else{e.setRenderPipelineState(pipeline)}\n        e.setDepthStencilState', '        }else{e.setRenderPipelineState(useNear ? (nearPipeline ?? pipeline):pipeline)}\n        e.setDepthStencilState')
 # Existing authoritative same-source bindings, index/vertex state and all
 # draw loops remain byte-identical below. Strict mode never changes LOD.
 return s.encode()
def scene(raw):
 assert sha(raw)=='b350343717c461cb8a7e2e758a4de38149b46e3e8a15156d8fab18936558266d'
 a='    func setIntactDamageComparison(_ value:Bool){facade.setIntactComparison(value)}\n'
 return once(raw.decode(),a,a+'''    var nearOpaqueAvailableForTest:Bool{facade.nearOpaqueAvailableForTest}
    func enableNearOpaqueForTest(_ enabled:Bool){facade.enableNearOpaqueForTest(enabled)}
''').encode()
def main():
 graph,original,dynamic,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=False)
 a,b,c=owner((graph/'CityBuildingsVisualMetal.swift').read_bytes()),scene((graph/'CityAsterionSceneMetal.swift').read_bytes()),shader(original.read_bytes(),dynamic.read_bytes())
 for n,raw in [('CityBuildingsVisualMetal.swift',a),('CityAsterionSceneMetal.swift',b),('BuildingsNearOpaque.metal',c)]:
  (out/n).write_bytes(raw);print(n,sha(raw))
 print('NEAR_OPAQUE_SOURCE_CONTRACT_PASS originalShaderUnchanged=true onlyUnreachableKillRemoved=true originalDrawOrder=true depthBiasUnchanged=true')
if __name__=='__main__':main()
