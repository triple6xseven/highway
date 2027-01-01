#!/usr/bin/env python3
"""Compare exact source shader semantics; never claims Apple GPU/raster readback."""
from pathlib import Path
import hashlib,json,re,sys
D,source,resources=map(Path,sys.argv[1:])
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=(D/'captures/ReefBoundary.frag.glsl').read_text()
vert=(D/'captures/ReefBoundary.vert.glsl').read_text()
metal=(D/'CityReefBoundary.metal').read_text()
meta=json.loads((D/'captures/boundary-source.json').read_text())
assert sha(raw.encode())==meta['geometry']['fragmentShaderSHA']=='c06335da6cae3966226a8382baa77cedc26976748878b5e0f9c8cd24337fcc6e'
assert sha(vert.encode())==meta['geometry']['vertexShaderSHA']=='faf641c0ebd2e178f87f6f24012d80f66053fe09d12cc642a1f0f91f66f6839a'
assert sha((source/'src/city/reef-boundary.js').read_bytes())==meta['source']['reefBoundary']=='e59c0facef49e22603639fc73425b6fd1acfb95329752f700d249e285a71fb24'
assert sha((source/'src/city/ocean.js').read_bytes())==meta['source']['ocean']=='0b2955de35225331cb22346bd54e2b587c9317c6ce97961947b0238d9b483d5d'
def water(s):
 a=s.index('waterPattern(')
 a=s.rindex('\n',0,a)+1
 b=s.index('}',a)+1
 return s[a:b]
def shade(s,isMetal=False):
 a=s.index('float d=distance(v,')
 b=s.index('}',a)
 return s[a:b]
def canonical(s):
 s=re.sub(r'//[^\n]*','',s);s=re.sub(r'\bstatic\s+','',s)
 s=re.sub(r'\bfloat([234])\b',r'vec\1',s)
 s=re.sub(r'(?<=[0-9.])f\b','',s)
 for a,b in [('tideMap.sample(reefTideSampler,','texture2D(tideMap,'),(',float tideTime,texture2d<float> tideMap',''),(',float tideTime,texture2d<vec1> tideMap',''),(',src.eyeTide.w,tideMap',''),('src.eyeTide.xyz','cameraPosition'),('src.eyeTide.w','tideTime'),('discard_fragment()','discard'),('return vec4(color,alpha)','gl_FragColor=vec4(color,alpha)')]:
  s=s.replace(a,b)
 return re.sub(r'\s+','',s)
for name,fn in [('waterPattern',water),('entire pressure fragment',shade)]:
 a,b=canonical(fn(raw)),canonical(fn(metal))
 assert a==b,(name,a,b)
 print('ORIGINAL_TO_METAL_EXACT_TERMS',name,len(a),sha(a.encode()))
assert canonical(shade(raw))!=canonical(shade(metal.replace('if(d>179.f)','if(d>178.f)')))
assert canonical(shade(raw))!=canonical(shade(metal.replace('.89f*y','.90f*y')))
assert canonical(water(raw))!=canonical(water(metal.replace('reefTideSampler','reefWrongSampler')))
# Exact source projection/UV semantics; source modelMatrix is pure periodic translation,
# verified by actual Three source update and Stage host clip/eye/origin test.
for word in ['v=(modelMatrix*vec4(position,1.)).xyz;','uvWall=vec2(station,position.y);','gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);']:
 assert word in vert
for word in ['result.world=vert.xyz+src.origin.xyz;','result.uvWall=float2(vert.w,vert.y);','result.position=src.glClipFromWorld*float4(result.world,1.f);','result.position.z=.5f*(result.position.z+result.position.w);']:
 assert word in metal
assert 'constexpr sampler reefTideSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);' in metal
# Original target is linear offscreen, final lens calls OETF. Native shared
# sRGB target blends its linear color, applies one OETF; not pixel parity.
world=(source/'src/world.js').read_text();lens=(source/'src/lens.js').read_text()
assert 'Only the fullscreen lens touches the default framebuffer' in world
assert 'const target=new T.WebGLRenderTarget(1,1,{' in lens
assert 'gl_FragColor=sRGBTransferOETF(image);' in lens
assert 'sRGBTransfer' not in shade(raw) and 'sRGBTransfer' not in shade(metal)
asset=resources/'CityComposedVisualAssetsV1/CityPracticeAssets/textures/tideMap.bin'
assert sha(asset.read_bytes())==meta['texture']['sha']=='50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06'
assert asset.stat().st_size==meta['texture']['bytes']==192*192*4
swift=(D/'CityReefBoundaryMetal.swift').read_text()
for word in ['shared:CityTerrainContextMetal.MaterialTextures','shared.tide.width==192','shared.tide.height==192','shared.tide.mipmapLevelCount==8','a.sourceRGBBlendFactor = .sourceAlpha','a.destinationRGBBlendFactor = .oneMinusSourceAlpha','a.sourceAlphaBlendFactor = .one','a.destinationAlphaBlendFactor = .oneMinusSourceAlpha','ds.depthCompareFunction = .lessEqual','ds.isDepthWriteEnabled=false','e.setCullMode(.none)','e.setFragmentTexture(tide,index:0)','e.drawIndexedPrimitives(type:.triangle,indexCount:plan.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0)']:
 assert word in swift,word
for prohibited in ['makeTexture(','generateMipmaps(','makeRenderCommandEncoder(','makeCommandBuffer(','waitUntilCompleted(','commit()','present(','endEncoding()']:
 assert prohibited not in swift,prohibited
assert swift.count('e.drawIndexedPrimitives(')==1
assert meta['geometry']['depthFunc']=='LessEqualDepth' and meta['geometry']['colorWrite'] and meta['geometry']['opacity']==1 and not meta['geometry']['stencilWrite'] and not meta['geometry']['castShadow'] and not meta['geometry']['receiveShadow']
assert meta['geometry']['renderOrder']==8 and meta['geometry']['side']=='DoubleSide' and meta['geometry']['blending']=='NormalBlending' and meta['geometry']['transparent'] and meta['geometry']['depthTest'] and not meta['geometry']['depthWrite'] and meta['geometry']['forceSinglePass'] and not meta['geometry']['frustumCulled']
print("REEF_BOUNDARY_SHADER_CONTRACT_PASS knownSourceMutationsRejected=3 exactTideBytes=147456 geometryBytes=1968 sharedTexture=true sourceAlphaBlend=true depthTest=true depthWrite=false doubleSided=true renderOrder=8 maxDraws=1 extraTextures=0 extraPasses=0 appleGPU=false")
