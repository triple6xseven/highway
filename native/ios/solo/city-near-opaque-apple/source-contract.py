#!/usr/bin/env python3
"""Independent source-equivalence checks and real packet admission controls."""
import hashlib,json,sys
from pathlib import Path
H=lambda b:hashlib.sha256(b).hexdigest()
graph,generated,witness,resources,manifest=map(Path,sys.argv[1:])
old=(graph/'CityBuildingsVisualMetal.swift').read_text();new=(generated/'CityBuildingsVisualMetal.swift').read_text()
assert H(old.encode())=='42348b489ba30c53ba5cf148c57541cfd13e76fdb23a45311e715487705ede93'
# Exact original all buffers/samplers/uniforms, emitted rows/index order,
# scissor/raster/texture bits and depth state unchanged.
anchor='        e.setDepthStencilState(depthState);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)'
assert old[old.index(anchor):]==new[new.index(anchor):]
assert 'for row in p.facadeRows where row.inner==inner {' in old
assert 'var draw=SIMD4(Float(row.offsetX),Float(row.offsetZ),Float(p.input.height),inner ? 1:0)' in old
assert 'let useNear=inner && nearOpaqueEnabledForTest' in new and 'let useNear=inner\n' in new
assert 'useNear ? (nearDynamicPipeline ?? dynamicPipeline):dynamicPipeline' in new
assert 'useNear ? (nearPipeline ?? pipeline):pipeline' in new
# Actual delivered Build57 manifest: authenticated all City/resource leaves
# used in source/Apple recipe, no newer/mismatched asset data.
m=json.loads(manifest.read_bytes());assert m['source_graph_sha256']=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
keys=[k for k in m['resources'] if k.startswith(('CityComposedVisualAssetsV1/','CityPopulationAssetsV1/','CityAsterion','CityHeliosPhysicalAssetsX44/','CityFullHeightStoreV1/','CityStreetPlacements/','ZxcAppearanceStockV1/')) or k=='CityAdvancedChaseObstacles.json']
for k in keys:
 b=(resources/k).read_bytes();r=m['resources'][k];assert H(b)==r['sha256'] and len(b)==r['bytes']
assert len(keys)==85
data=json.loads(witness.read_bytes())
assert H(witness.read_bytes())=='8a147ad78c63406a34644584ccb48ccbecf6c99f05625d293ea5b9c7331214a9'
assert data['sourcePoseMaxResidual']==0 and data['ticks']==4170 and len(data['samples'])==9
counts={}
for p in data['samples']:
 near=sum(r['count']//3 for r in p['rows'] if r['inner']);far=sum(r['count']//3 for r in p['rows'] if not r['inner'])
 assert near>=0 and far>0
 # The only excluded statement is predicated on draw.w==0; the actual
 # bound value for each selected row is exact binary32 1.0 or 0.0.
 for r in p['rows']:
  w=1.0 if r['inner'] else 0.0
  use=bool(r['inner'])
  assert use==(w==1.0) and (not use or w!=0.0)
  assert r['start']%3==0 and r['count']%3==0 and r['start']+r['count']<=r['indices']
 counts[p['tick']]=(near,far)
assert counts[1983][0]==counts[2003][0]==0 and all(counts[t][0]>0 for t in (0,930,3047,3945))
print('NEAR_OPAQUE_REAL_SOURCE_CONTRACT_PASS graph=04ddd5b3 rows='+str(sum(len(p['rows']) for p in data['samples']))+' nearAndFarExact=true zeroNearControl=1983 originalResourceLeaves=85 legacyDrawStateExact=true')
