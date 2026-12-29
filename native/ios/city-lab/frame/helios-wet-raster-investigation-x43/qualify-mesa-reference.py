#!/usr/bin/env python3
"""Independent analytic qualification of ALL actual original Mesa raster sites.
The original X40 SwiftShader witness and thresholds remain unchanged.
"""
from pathlib import Path
import gzip,hashlib,json,sys
import numpy as np
HERE=Path(__file__).resolve().parent
assert len(sys.argv)==5,'COMPOSED_ASSETS_DIR UNQUALIFIED_MESA_GZIP QUALIFIED_GZIP WORLD_PROOF_GZIP'
assets,source,out,proof=map(Path,sys.argv[1:]);context=assets/'CityTerrainVisualContextV1';sha=lambda b:hashlib.sha256(b).hexdigest()
raw=gzip.decompress((HERE.parent/'helios-wet-raster-x40/SourceRaster.v1.json.gz').read_bytes());assert sha(raw)=='22d2a1336a583e55ca6ff5fec73863bfbf8f82c29c1426855d34d7c39acf605c';original=json.loads(raw)
mesaRaw=gzip.decompress(source.read_bytes());mesa=json.loads(mesaRaw);assert mesa['x40SHA']==sha(raw) and mesa['pin']==original['pin'] and mesa['tree']==original['tree'] and mesa['viewSHA256']==original['viewSHA256'] and mesa['materialSHA256']==original['materialSHA256'] and len(mesa['frames'])==len(original['frames'])==40
manifest=(context/'TerrainVisualContextManifest.json').read_bytes();assert sha(manifest)=='72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4';manifest=json.loads(manifest)
rawfiles={x['name']:(context/x['name']).read_bytes() for x in manifest['files']};assert all(sha(rawfiles[x['name']])==x['sha256'] for x in manifest['files'])
height=np.frombuffer(rawfiles['HeightField.r32f'],dtype='<f4').reshape((720,720));verts=np.frombuffer(rawfiles['TerrainLODVertices.bin'],dtype='<f4').reshape((-1,3));idx=np.frombuffer(rawfiles['TerrainLODIndices.bin'],dtype='<u2')
# Predeclared independent geometry target (5 mm physical source world,
# existing X40 depth tolerance). All existing four-frame Mesa samples were
# <1.4 mm, vs SwiftShader up to 0.346 m. Do not select or widen after failure.
WORLD_LIMIT=.005;DEPTH_LIMIT=.00002

def geometry(f):
 alltri=[];ids=[]
 for b in f['bins']:
  t=manifest['templates'][b['bin']%4];v=verts[t['vertexOffsetBytes']//12:t['vertexOffsetBytes']//12+t['vertexCount']];ix=idx[t['indexOffsetBytes']//2:t['indexOffsetBytes']//2+t['indexCount']].reshape((-1,3))
  for r in b['rows']:
   p=v.astype(np.float64).copy();p[:,0]+=r['x'];p[:,2]+=r['z'];x=np.floor((p[:,0]+1081.5)/3).astype(int)%720;z=np.floor((p[:,2]+1081.5)/3).astype(int)%720;p[:,1]=height[z,x];alltri.append(p[ix]);ids.extend((b['bin'],r['id'],i) for i in range(len(ix)))
 T=np.concatenate(alltri);P=np.array(f['clip']).reshape((4,4),order='F');inv=np.linalg.inv(P);eye=np.array(f['eye']);u=T[:,1]-T[:,0];v=T[:,2]-T[:,0];n=np.cross(u,v);off=np.sum(n*(T[:,0]-eye),axis=1);dot00=np.sum(u*u,axis=1);dot11=np.sum(v*v,axis=1);dot01=np.sum(u*v,axis=1);den=dot00*dot11-dot01*dot01
 # Conservative exact projected AABB pretest only on triangles wholly in
 # front of camera. Include every near-plane crossing candidate. The
 # analytical ray intersection/culling below remains the final authority.
 hom=np.concatenate((T,np.ones((*T.shape[:-1],1))),axis=2)@P.T;front=np.all(hom[:,:,3]>.0001,axis=1);ndc=hom[:,:,:2]/np.where(front[:,None,None],hom[:,:,3:4],1);minimum=np.min(ndc,axis=1);maximum=np.max(ndc,axis=1)
 def ray(x,y):
  sx=2*(x+.5)/f['w']-1;sy=1-2*(y+.5)/f['height'];q=inv@np.array([sx,sy,1,1]);d=q[:3]/q[3]-eye;d/=np.linalg.norm(d)
  possible=np.flatnonzero(~front|((minimum[:,0]-1e-8<=sx)&(sx<=maximum[:,0]+1e-8)&(minimum[:,1]-1e-8<=sy)&(sy<=maximum[:,1]+1e-8)))
  divisor=n[possible]@d;valid=(divisor < -1e-10)&(den[possible]>1e-12);ti=np.divide(off[possible],divisor,out=np.full_like(divisor,np.inf),where=valid);valid &= ti>0
  p=eye+np.where(valid,ti,0)[:,None]*d;delta=p-T[possible,0];du=np.sum(delta*u[possible],axis=1);dv=np.sum(delta*v[possible],axis=1);a=np.divide(dot11[possible]*du-dot01[possible]*dv,den[possible],out=np.zeros_like(divisor),where=valid);b=np.divide(dot00[possible]*dv-dot01[possible]*du,den[possible],out=np.zeros_like(divisor),where=valid)
  actual=valid&(a>=-1e-8)&(b>=-1e-8)&(a+b<=1+1e-8);assert np.any(actual),('no exact original terrain triangle',f['frame'],x,y)
  # Exact original outer dissolve condition at the GL lower-left pixel
  # centre. The previous conservative near-only check intentionally refused
  # a real sample at 241.303m; actual start is 241.5504m. This is coverage
  # logic, never a relaxation of physical 5mm/depth 2e-5 admission.
  F=np.float32;reach=F(f['raw'][13][0]);start=F(F(.79)*reach)
  fract=lambda z:F(z-np.floor(z));threshold=fract(F(F(52.982)*fract(F(F(F(x+.5)*F(.06711056))+F(F(f['height']-y-.5)*F(.00583715))))))
  for k in np.flatnonzero(actual):
   dist=F(ti[k]);bin=ids[possible[k]][0]
   if bin>=4 and dist>start:
    if dist>=reach:actual[k]=False;continue
    t=F(F(dist-start)/F(reach-start));smooth=F(F(t*t)*F(F(3)-F(F(2)*t)))
    assert abs(float(smooth-threshold))>.0005,('ambiguous original dither edge',f['frame'],x,y,float(smooth),float(threshold))
    if smooth>threshold:actual[k]=False
  assert np.any(actual),('no exact original covered triangle',f['frame'],x,y)
  k=int(np.argmin(np.where(actual,ti,np.inf)));world=p[k];clip=P@np.r_[world,1];return world,float((clip[2]/clip[3]+1)*.5),ids[possible[k]]
 return ray

stats=[];points=[];qualified=[];maxWorld=maxDepth=0.;probeCount=0;negatives={}
for f,g in zip(mesa['frames'],original['frames']):
 assert {k:v for k,v in f.items() if k not in ('source','mesaWorld')}=={k:v for k,v in g.items() if k!='source'},'original frame/geometry/camera drift'
 ray=geometry(f);pmax=dmax=0.;samples=[]
 for w,p,q in zip(f['mesaWorld'],f['source']['probes'],g['source']['probes'],strict=True):
  assert (w['x'],w['y'])==(p['x'],p['y'])==(q['x'],q['y'])
  point,depth,tri=ray(p['x'],p['y']);wp=float(np.linalg.norm(point-np.array(w['world'])));dp=abs(depth-p['depth'])
  assert np.isfinite(wp) and np.isfinite(dp) and wp<=WORLD_LIMIT and dp<=DEPTH_LIMIT,('analytic source failed',f['frame'],p['x'],p['y'],wp,dp,point,w['world'])
  pmax=max(pmax,wp);dmax=max(dmax,dp);probeCount+=1;samples.append(dict(x=p['x'],y=p['y'],world=w['world'],dist=w['dist'],triangle=tri,analytic=point.tolist(),analyticDepth=depth))
  if f['frame']==792 and (p['x'],p['y'])==(145,142):
   c=mesa['controls'];badWorld=float(np.linalg.norm(point-np.array(c['wrongWorld'])));badDepth=abs(depth-c['wrongDepth']);assert badWorld>WORLD_LIMIT and badDepth>DEPTH_LIMIT
   roadBad=sum(abs(c['wrongRoad'][k]-p['a'][k])>.006+.025*abs(p['a'][k]) for k in range(3));assert c['roadColorFailures']>100 and roadBad>0
   negatives=dict(actualCompiledWorldError=badWorld,actualCompiledDepthError=badDepth,actualCompiledRoadProbeColorFailures=roadBad,actualCompiledRoadColorFailures=c['roadColorFailures'])
  # Tampered single stored source position and depth must fail independently
  # of actual A/B/A/source color. This also distinguishes a real analytic gate
  # from merely counting original GPU pixels.
  if f['frame']==792 and len(samples)==1:
   assert np.linalg.norm(point-(np.array(w['world'])+np.array([.05,0,0])))>WORLD_LIMIT
   assert abs(depth-(p['depth']+.001))>DEPTH_LIMIT
 maxWorld=max(maxWorld,pmax);maxDepth=max(maxDepth,dmax);stats.append(dict(frame=f['frame'],probes=len(samples),maxWorld=pmax,maxDepth=dmax));points.append(dict(frame=f['frame'],probes=samples));qualified.append({k:v for k,v in f.items() if k!='mesaWorld'});print('X43_ANALYTIC_QUALIFIED',f['frame'],len(samples),pmax,dmax,flush=True)
assert probeCount==34599 and len(stats)==40 and negatives
proofWire=(json.dumps(dict(schema=1,kind='original-mesa-raster-geometry-proof-x43',x40SHA=sha(raw),mesaSourceSHA=sha(mesaRaw),worldLimit=WORLD_LIMIT,depthLimit=DEPTH_LIMIT,stats=stats,maxWorld=maxWorld,maxDepth=maxDepth,probeCount=probeCount,compiledNegatives=negatives,controls=mesa['controls'],frames=points),separators=(',',':'))+'\n').encode();proof.write_bytes(gzip.compress(proofWire,compresslevel=9,mtime=0))
wire=(json.dumps(dict(schema=1,referenceKind='original-mesa-raster-analytic-qualified-x43',pin=original['pin'],tree=original['tree'],viewSHA256=original['viewSHA256'],materialSHA256=original['materialSHA256'],x40SHA=sha(raw),worldProofSHA=sha(proofWire),renderer=mesa['renderer'],frames=qualified,analytic=dict(probeCount=probeCount,worldLimit=WORLD_LIMIT,depthLimit=DEPTH_LIMIT,maxWorld=maxWorld,maxDepth=maxDepth,compiledNegatives=negatives)),separators=(',',':'))+'\n').encode();out.write_bytes(gzip.compress(wire,compresslevel=9,mtime=0));print('X43_QUALIFIED_REFERENCE',sha(wire),len(wire),'proof',sha(proofWire),len(proofWire),'worldMax',maxWorld,'depthMax',maxDepth,'negatives',negatives,flush=True)
