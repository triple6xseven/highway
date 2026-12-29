#!/usr/bin/env python3
"""Independent double-precision source-triangle pixel-center intersection.
Diagnostic only: not a proposed replacement for original source pixels.
"""
from pathlib import Path
import gzip,hashlib,json,sys
import numpy as np
HERE=Path(__file__).resolve().parent
assert len(sys.argv)==5,'COMPOSED_ASSETS_DIR MESA_STAGES SWIFTSHADER_STAGES OUTPUT'
assets,mesa,swift,out=map(Path,sys.argv[1:]);root=assets/'CityTerrainVisualContextV1';sha=lambda b:hashlib.sha256(b).hexdigest()
raw=gzip.decompress((HERE.parent/'helios-wet-raster-x40/SourceRaster.v1.json.gz').read_bytes());assert sha(raw)=='22d2a1336a583e55ca6ff5fec73863bfbf8f82c29c1426855d34d7c39acf605c';frames={f['frame']:f for f in json.loads(raw)['frames']}
manifest=(root/'TerrainVisualContextManifest.json').read_bytes();assert sha(manifest)=='72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4';manifest=json.loads(manifest)
rawfiles={x['name']:(root/x['name']).read_bytes() for x in manifest['files']};assert all(sha(rawfiles[x['name']])==x['sha256'] for x in manifest['files'])
height=np.frombuffer(rawfiles['HeightField.r32f'],dtype='<f4').reshape((720,720));verts=np.frombuffer(rawfiles['TerrainLODVertices.bin'],dtype='<f4').reshape((-1,3));idx=np.frombuffer(rawfiles['TerrainLODIndices.bin'],dtype='<u2')
def triangles(f):
 alltri=[];ids=[]
 for b in f['bins']:
  t=manifest['templates'][b['bin']%4];v=verts[t['vertexOffsetBytes']//12:t['vertexOffsetBytes']//12+t['vertexCount']];ix=idx[t['indexOffsetBytes']//2:t['indexOffsetBytes']//2+t['indexCount']].reshape((-1,3))
  for r in b['rows']:
   p=v.astype(np.float64).copy();p[:,0]+=r['x'];p[:,2]+=r['z'];x=np.floor((p[:,0]+1081.5)/3).astype(int)%720;z=np.floor((p[:,2]+1081.5)/3).astype(int)%720;p[:,1]=height[z,x];alltri.append(p[ix]);ids.extend((b['bin'],r['id'],i) for i in range(len(ix)))
 return np.concatenate(alltri),ids
ma=json.load(gzip.open(mesa));gl=json.load(gzip.open(swift));assert ma['x40SHA']==gl['x40SHA']==sha(raw) and ma['stages']==gl['stages']
# Actual known original first failing Apple pixels, maximum independent Mesa
# error, and the actual active delta witness. Include other stable probes.
fixed={792:{(145,142)},801:{(772,168)},827:{(582,142)},831:{(468,233)}}
results=[]
for m,g in zip(ma['frames'],gl['frames']):
 f=frames[m['frame']];assert m['frame']==g['frame'];T,ids=triangles(f);P=np.array(f['clip']).reshape((4,4),order='F');inv=np.linalg.inv(P);eye=np.array(f['eye']);u=T[:,1]-T[:,0];v=T[:,2]-T[:,0];n=np.cross(u,v);off=np.sum(n*(T[:,0]-eye),axis=1);dot00=np.sum(u*u,axis=1);dot11=np.sum(v*v,axis=1);dot01=np.sum(u*v,axis=1);den=dot00*dot11-dot01*dot01
 sample=[];points=[];allMax=[0.,0.];count=0
 for a,b in zip(m['probes'],g['probes']):
  pt=(a['x'],a['y']);assert pt==(b['x'],b['y']);ndc=np.array([2*(pt[0]+.5)/f['w']-1,1-2*(pt[1]+.5)/f['height'],1,1]);q=inv@ndc;q=q[:3]/q[3];d=q-eye;d/=np.linalg.norm(d)
  divisor=n@d;valid=(divisor < -1e-10)&(den>1e-12);ti=np.divide(off,divisor,out=np.full_like(off,np.inf),where=valid);valid &= ti>0
  # Only triangle candidates in current original draw bins. At the selected
  # near (<241m) control sites outer dissolve cannot affect the first hit.
  p=eye+np.where(valid,ti,0)[:,None]*d;delta=p-T[:,0];du=np.sum(delta*u,axis=1);dv=np.sum(delta*v,axis=1);a0=np.divide(dot11*du-dot01*dv,den,out=np.zeros_like(den),where=valid);a1=np.divide(dot00*dv-dot01*du,den,out=np.zeros_like(den),where=valid)
  actual=valid&(a0>=-1e-8)&(a1>=-1e-8)&(a0+a1<=1+1e-8)
  if not np.any(actual):continue
  k=int(np.argmin(np.where(actual,ti,np.inf)));dist=float(ti[k]);
  if dist>305.76*.79-1:continue # no assertion about dither selection
  world=p[k];clip=P@np.r_[world,1];depth=(clip[2]/clip[3]+1)*.5;errM=float(np.linalg.norm(world-np.array(a['values'][1][:3])));errG=float(np.linalg.norm(world-np.array(b['values'][1][:3])));allMax=[max(allMax[0],errM),max(allMax[1],errG)];count+=1
  points.append(dict(x=pt[0],y=pt[1],world=world.tolist(),depth=float(depth),triangle=ids[k]))
  if pt in fixed[m['frame']]:sample.append(dict(x=pt[0],y=pt[1],triangle=ids[k],barycentric=[float(1-a0[k]-a1[k]),float(a0[k]),float(a1[k])],world=world.tolist(),depth=float(depth),mesa=a['values'][1],swiftshader=b['values'][1],distanceError=[errM,errG]))
 assert len(sample)==len(fixed[m['frame']]),'known source failures must intersect exact geometry'
 results.append(dict(frame=m['frame'],nearProbes=count,maximumWorldError=allMax,target=sample,points=points));print('X43_ANALYTIC',m['frame'],count,'max',allMax,'target',sample,flush=True)
wire=(json.dumps(dict(schema=1,x40SHA=sha(raw),frames=results),separators=(',',':'))+'\n').encode();out.write_bytes(wire);print('X43_ANALYTIC_SHA',sha(wire))
