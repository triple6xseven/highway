"""Independent exact source triangle ray qualification, unchanged X43 limits."""
import gzip,hashlib,json,sys
from pathlib import Path
import numpy as np
owner,assets,source,out,proof=map(lambda p:Path(p).resolve(),sys.argv[1:])
q=owner/'native/ios/city-lab/frame/helios-wet-raster-investigation-x43/qualify-mesa-reference.py'
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(q.read_bytes())=='273430ffdbd523765a13368e823d05b8589c810eaa63de9da318621958336ac2'
s=q.read_text();start=s.index('manifest=(context/');end=s.index('stats=[];points=[];qualified=[]')
# Exact existing analytic geometry and dither/depth qualification, not a
# tolerance change or a new hand-selected triangle.
ns={'np':np,'json':json,'context':assets/'CityTerrainVisualContextV1','sha':sha}
exec(compile(s[start:end],str(q),'exec'),ns)
raw=gzip.decompress(source.read_bytes());m=json.loads(raw)
assert m['kind']=='asterion-wet-land-unqualified-mesa' and m['sourceFrameSHA']=='29bafe87ed1165e600958c823eb2bf28250f0dfde7b2e90fc2253995429c2ba5'
assert [r['frame'] for r in m['frames']]==[572,680,838,908,1156,1314,1315,1358,1660,1810]
stats=[];points=[];qualified=[];maxWorld=maxDepth=0.;probeCount=0
for f in m['frames']:
 ray=ns['geometry'](f);pmax=dmax=0.;samples=[]
 for w,p in zip(f['mesaWorld'],f['source']['probes'],strict=True):
  assert (w['x'],w['y'])==(p['x'],p['y'])
  point,depth,tri=ray(p['x'],p['y'])
  wp=float(np.linalg.norm(point-np.array(w['world'])));dp=abs(depth-p['depth'])
  assert np.isfinite(wp) and np.isfinite(dp) and wp<=ns['WORLD_LIMIT'] and dp<=ns['DEPTH_LIMIT'],('analytic source failed',f['frame'],p['x'],p['y'],wp,dp,point,w['world'])
  pmax=max(pmax,wp);dmax=max(dmax,dp);probeCount+=1
  samples.append(dict(x=p['x'],y=p['y'],world=w['world'],dist=w['dist'],triangle=tri,analytic=point.tolist(),analyticDepth=depth))
 maxWorld=max(maxWorld,pmax);maxDepth=max(maxDepth,dmax)
 stats.append(dict(frame=f['frame'],probes=len(samples),maxWorld=pmax,maxDepth=dmax))
 points.append(dict(frame=f['frame'],probes=samples));qualified.append({k:v for k,v in f.items() if k!='mesaWorld'})
 print('ASHLEY_WET_ANALYTIC_FRAME',f['frame'],len(samples),pmax,dmax,flush=True)
# Source-only negative: a corrupted measured world or depth cannot pass.
first=points[0]['probes'][0]
assert np.linalg.norm(np.array(first['analytic'])-(np.array(first['world'])+np.array([.05,0,0])))>ns['WORLD_LIMIT']
f=m['frames'][0]['source']['probes'][0];assert abs(first['analyticDepth']-(f['depth']+.001))>ns['DEPTH_LIMIT']
proofWire=(json.dumps(dict(schema=1,kind='asterion-wet-land-source-geometry-proof',sourceSHA=sha(raw),worldLimit=ns['WORLD_LIMIT'],depthLimit=ns['DEPTH_LIMIT'],stats=stats,maxWorld=maxWorld,maxDepth=maxDepth,probeCount=probeCount,frames=points),separators=(',',':'))+'\n').encode()
with proof.open('xb') as file:file.write(gzip.compress(proofWire,compresslevel=9,mtime=0))
wire=(json.dumps(dict(schema=1,kind='asterion-wet-land-original-mesa-qualified',pin=m['pin'],tree=m['tree'],sourceFrameSHA=m['sourceFrameSHA'],worldProofSHA=sha(proofWire),renderer=m['renderer'],frames=qualified,analytic=dict(probeCount=probeCount,worldLimit=ns['WORLD_LIMIT'],depthLimit=ns['DEPTH_LIMIT'],maxWorld=maxWorld,maxDepth=maxDepth)),separators=(',',':'))+'\n').encode()
with out.open('xb') as file:file.write(gzip.compress(wire,compresslevel=9,mtime=0))
print('ASHLEY_WET_ANALYTIC_PASS frames=10 probes='+str(probeCount)+' worldMax='+str(maxWorld)+' depthMax='+str(maxDepth)+' referenceSHA='+sha(wire)+' proofSHA='+sha(proofWire),flush=True)
