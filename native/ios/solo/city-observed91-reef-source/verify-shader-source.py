#!/usr/bin/env python3
"""Source-level reef/caustic shader check; no GPU output or timing claims."""
from pathlib import Path
import hashlib,json,re,sys
source,shader,resource,context=map(Path,sys.argv[1:])
sha=lambda x:hashlib.sha256(x).hexdigest()
raw=(source/'src/city/paving.js').read_text();ocean=(source/'src/city/ocean.js').read_text()
metal=shader.read_text()
asset=resource/'CityComposedVisualAssetsV1'
fragment=(asset/'CityPracticeAssets/terrain/TerrainFragment.glsl').read_bytes()
assert sha(fragment)=='122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d'
assert sha(shader.read_bytes())=='a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11'
assert sha(context.read_bytes())=='efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146'
assert 'fragment float4 cityTerrainContextFragment(' in context.read_text()
def reef(s):
 a=s.index('const float shoreHandoff=')
 b=s.index('if(',s.index('color+=',s.index('float caustic=',a)))
 return s[a:b]
def water(s):
 a=s.index('waterPattern(')
 a=s.rindex('\n',0,a)+1
 b=s.index('}',s.index('float filteredSun(',a))+1
 return s[a:b]
def canonical(s):
 s=re.sub(r'//[^\n]*','',s)
 s=re.sub(r'\bfloat([234])\b',r'vec\1',s)
 s=re.sub(r'(?<=[0-9.])f\b','',s)
 for a,b in [('srcUniform.time.w','abyss'),('srcUniform.time.z','submerged'),('srcUniform.time.x','clock'),('srcUniform.time.y','tideTime'),('srcUniform.sonar','sonar'),('srcUniform.extra.y','choirChord'),('cityMod(','mod('),('rough.sample(terrainMipSampler,','texture2D(rough,'),('tideMap.sample(terrainMipSampler,','texture2D(tideMap,'),(',constant CityStockTerrainUniforms& srcUniform,texture2d<float> tideMap',''),(',srcUniform,tideMap','')]:
  s=s.replace(a,b)
 return re.sub(r'\s+','',s)
for name,f,orig in [('reef/shore/handoff/shallow',reef,raw),('water/filteredSun tided UVs',water,ocean)]:
 a,b,c=map(canonical,[f(orig),f(fragment.decode()),f(metal)])
 assert a==b,(name,'shader source asset differs')
 assert a==canonical(f(context.read_text())),(name,'actual generated context shader differs')
 if a!=c:
  import difflib
  print('\n'.join(difflib.unified_diff([a],[c])))
  raise AssertionError(name)
 assert a and sha(a.encode())==sha(c.encode())
 print('EXACT_ORIGINAL_SOURCE_AND_METAL_TERMS',name,'canonicalBytes',len(a),'sha',sha(a.encode()))
# Full immutable terrain visual resource inventory and exact original textures.
manifest=(asset/'CityTerrainVisualContextV1/TerrainVisualContextManifest.json').read_bytes()
assert sha(manifest)=='72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4'
m=json.loads(manifest)
expected={'bendField':'2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8','gardens':'59790a051863bedef15a2a70223479bac5169ed77722017b94e3944d8c1adff0','rough':'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3','cityInk':'9ca358007a06222b6d6d1a3042f94d54b0891b2420ce0ab94cf8b3cebc8dd227','tideMap':'50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06'}
total=0
for t in m['material']['textures'][1:]:
 b=(asset/'CityPracticeAssets'/t['storage']['path']).read_bytes()
 assert sha(b)==t['sha256']==expected[t['id']] and len(b)==t['byteCount']==t['width']*t['height']*4
 assert t['wrap']=='repeat'
 if t['id']=='bendField':assert (t['format'],t['mag'],t['min'],t['mipmaps'])==('r32float-le','nearest','nearest',False)
 elif t['id']=='gardens':assert (t['format'],t['mag'],t['min'],t['mipmaps'])==('rgba8-linear','linear','linear',False)
 else:assert (t['format'],t['mag'],t['min'],t['mipmaps'])==('rgba8-linear','linear','linear-mipmap-linear',True)
 total+=len(b)
 print('ORIGINAL_EXACT_TEXTURE',t['id'],t['width'],t['height'],t['format'],t['min'],t['mipmaps'],sha(b))
assert total==5430080
assert 'constexpr sampler terrainMipSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);' in metal
assert 'texture2D(rough,' in reef(raw) and 'texture2D(tideMap,' in water(ocean)
assert 'rough.sample(terrainMipSampler,' in reef(metal) and 'tideMap.sample(terrainMipSampler,' in water(metal)
assert canonical(reef(raw))!=canonical(reef(metal.replace('shoreHandoff=.38f','shoreHandoff=.39f')))
assert canonical(water(ocean))!=canonical(water(metal.replace('tideMap.sample(terrainMipSampler,','rough.sample(terrainMipSampler,')))
print('ORIGINAL_REEF_METAL_SOURCE_PASS textures=5 bytes='+str(total)+' noExtraTextures=true noExtraPass=true twoMutationsRejected=true gpuExecuted=false')
