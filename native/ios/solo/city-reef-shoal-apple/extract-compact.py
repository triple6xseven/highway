#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,sys
D=Path(__file__).parent
S=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/tmp/hwy-city-reef-shoal91')
O=Path(sys.argv[2]) if len(sys.argv)>2 else Path('/workspace/scratch/54db85c7c904/city-reef-composition/original-order-v2.json')
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=(S/'captures/shoal-source-frames.json').read_bytes();assert sha(raw)=='03d11535fe61c84a5551d76f9ef96b39d6ab6064057533a3f3e99115a087b8eb'
frames=json.loads(raw);old=O.read_bytes();assert sha(old)=='83003cde3b4caa389e85994dcbb1243f9c98be0e736969c6aa269f071f06fe9c'
old={ (f['route'],f['tick']):f for f in json.loads(old)['frames']}
scanPaths=[D/'scan-gl/scan-receipt.json',D/'scan-eco-gl/scan-receipt.json',D/'scan-tail-gl/tail-receipt.json']
scan={r['sourceIndex']:r for p in scanPaths[:2] for r in json.loads(p.read_bytes())['records']}
tail={r['sourceIndex']:r for r in json.loads(scanPaths[2].read_bytes())['records']}
targets={0:'dry',9:'innerShallow',15:'deepNoFish',57:'actualEco65A',58:'actualEco65B',59:'actualVisible52',134:'controlledEco65Visible',136:'controlledHigh120Tail'}
seq=lambda r:r['route'] if r['real'] else r['sequence']
required=set()
for k in targets:
 required.update(i for i,f in enumerate(frames) if i<=k and seq(f)==seq(frames[k]))
inputs=[]
for i in sorted(required):
 r=frames[i];inputs.append({'sourceIndex':i,**r})
samples=[]
for i,control in targets.items():
 r=frames[i];s=scan.get(i);x=(s['peakColumn'] if s and s['pixels'] else 493)
 width=8;left=max(0,min(986-width,x-width//2))
 originalOrder=[]
 if r['real']:
  prior=old[(r['route'],r['tick'])]
  originalOrder=[{k:v for k,v in row.items() if k in ['layer','order','z','objectID','materialID','materialVariant','count','cachedSphereCenter']} for row in prior['transparent'] if row['order']==-5]
 samples.append({'sourceIndex':i,'key':r['route']+'-'+str(r['tick']) if r['real'] else 'control-'+str(i),'control':control,'real':r['real'],'route':r['route'],'tick':r['tick'],'count':r['count'],'width':986,'height':455,'glScanPixels':s['pixels'] if s else 0,'glPrefixColorDiff':tail.get(i,{}).get('colorDifferencePixels',0),'glPrefixDepthDiff':tail.get(i,{}).get('depthDifferencePixels',0),'expectTail':i==136,'originalMatrix':r['matrix'],'originalUniform':r['uniform'],'marker':{'left':left,'width':width,'nearDepth':0.5,'farDepth':0.99995},'originalRank5Order':originalOrder})
assert [s['count'] for s in samples]==[0,0,0,65,65,52,65,120]
assert [s['glScanPixels'] for s in samples]==[0,0,0,0,0,48,499,940]
assert samples[-1]['glPrefixColorDiff']==68 and samples[-1]['glPrefixDepthDiff']==68
p={'schema':1,'originalSourceRevision':'9c9b6057e748332cb172de3b7a96a4158debb9c6','sourceTree':'b6ee798ba74c022ec92094864d083bbe56fb7cd1','sourceCommit':'0758bfa','sourceFixtureSHA':sha(raw),'sourceActionSHA':sha((S/'captures/source-action-history.json').read_bytes()),'sourcePriorStageSHA':'8b5af4bced180dc004a789ca0e2239bae2741f3e9df19cf1a380a118fcd87fc3','sourceOrderSHA':sha(O.read_bytes()),'sourceNativeSHA':sha((S/'overlay/CityReefShoal.swift').read_bytes()),'assetSHA':sha((D/'inputs/ReefShoal.assets.bin').read_bytes()),'vertexSHA':sha((D/'inputs/Vertex.glsl').read_bytes()),'fragmentSHA':sha((D/'inputs/Fragment.glsl').read_bytes()),'scanSHAs':[sha(p.read_bytes()) for p in scanPaths],'frames':inputs,'samples':samples}
b=json.dumps(p,separators=(',',':'),sort_keys=True).encode();(D/'inputs/compact.json').write_bytes(b)
print('SHOAL_APPLE_COMPACT',len(inputs),len(samples),len(b),sha(b))
