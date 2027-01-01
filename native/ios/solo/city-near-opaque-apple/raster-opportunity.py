#!/usr/bin/env python3
"""Source near-facade fragment opportunity proxy; never GPU timing/parity."""
import sys,json,hashlib,math
from pathlib import Path
import numpy as np
H=lambda b:hashlib.sha256(b).hexdigest()
W,HPIX=986,455
def words(x):return np.array(x,dtype='<u4').view('<f4')
def cross(a,b):return a[0]*b[1]-a[1]*b[0]
# Strict interior excluding sample-center edge ties. Homogeneous clip in
# original GL xyz/w convention (Metal uses z=(z+w)/2).
PLANES=np.array([[1,0,0,1],[-1,0,0,1],[0,1,0,1],[0,-1,0,1],[0,0,1,1],[0,0,-1,1]],dtype=np.float64)
def clipped(tri):
 tests=tri@PLANES.T
 if np.any((tests<0).all(axis=0)):return []
 if np.all(tests>=0):return [tri]
 a=list(tri)
 for plane in PLANES:
  if not a:return []
  b=[];last=a[-1];dist=float(last@plane)
  for v in a:
   d=float(v@plane)
   if (dist<0)!=(d<0):
    b.append(last+(v-last)*(dist/(dist-d)))
   if d>=0:b.append(v)
   last=v;dist=d
  a=b
 return [np.array([a[0],a[j],a[j+1]]) for j in range(1,len(a)-1)]
def sourcepack(res):
 base=res/'CityPopulationAssetsV1/Buildings'
 extra=res/'CityAsterionFacadePrior';ast=res/'CityAsterionFacades'
 data={'base':(base/'BuildingTiles.native.bin').read_bytes(),'extra':(extra/'ExtraFacades.native.bin').read_bytes(),'asterion':(ast/'AsterionFacades.native.bin').read_bytes()}
 assert {k:H(v) for k,v in data.items()}=={'base':'57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585','extra':'7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7','asterion':'28a3627018205db53aee52ae6a946fc26dcae7f4930d08bf8f7d5e64acd9d166'}
 sources={'base':json.loads((base/'buildings.v1.json').read_bytes())['rows'],'extra':json.loads((extra/'SupplementReceipt.v1.json').read_bytes())['records'],'asterion':json.loads((ast/'AsterionFacadeReceipt.json').read_bytes())['records']}
 return data,sources
def extract(row,pack,cache):
 k=row['mesh'];kind=row['lane'];data,sources=pack
 if k not in cache:
  s=next(x for x in sources[kind] if x['id']==k)
  assert all(s[a]==row[a] for a in ('indexStride','indexOffset','vertexOffset','indices','vertices'))
  vb=data[kind][row['vertexOffset']:row['indexOffset']]
  ib=data[kind][row['indexOffset']:row['indexOffset']+row['indices']*row['indexStride']]
  assert H(vb)==s['vertexSHA256'] and H(ib)==s['indexSHA256']
  vert=np.frombuffer(vb,np.dtype([('pos','<f4',(3,)),('rgba','u1',(4,))]))
  indices=np.frombuffer(ib,'<u2' if row['indexStride']==2 else '<u4').reshape(-1,3)
  assert len(vert)==row['vertices'] and len(indices)*3==row['indices']
  tags=vert['rgba'][:,3][indices]
  assert np.all(tags==tags[:,:1]), ('mixed source material in triangle',k)
  cache[k]=(vert,indices,kind)
 vert,indices,kind=cache[k];assert kind==row['lane']
 return vert,indices
def glcoords(vert,clip,dyn,offset):
 p=vert['pos'].astype(np.float32).copy();tags=vert['rgba'][:,3]
 for t in np.unique(tags):
  s=None
  if 160<=t<184:s=(int(t)-160)//8
  if 200<=t<228:s=3+int(t)-200
  if s is not None:
   m=tags==t;p[m]=(dyn[s]@np.column_stack([p[m],np.ones(m.sum(),dtype=np.float32)]).T).T[:,:3]
 p+=offset
 gl=(clip@np.column_stack([p,np.ones(len(p),dtype=np.float32)]).T).T
 return gl.astype(np.float64)
def raster(c,depth):
 w=c[:,3]
 if np.any(w<=1e-12):return 0,0
 ndc=c[:,:3]/w[:,None]
 screen=np.column_stack(((ndc[:,0]+1)*W*.5,(1-ndc[:,1])*HPIX*.5))
 a,b,d=screen;u=b-a;v=d-a;det=cross(u,v)
 if abs(det)<1e-10:return 0,0
 x0=max(0,int(math.ceil(screen[:,0].min()-.5)));x1=min(W-1,int(math.floor(screen[:,0].max()-.5)))
 y0=max(0,int(math.ceil(screen[:,1].min()-.5)));y1=min(HPIX-1,int(math.floor(screen[:,1].max()-.5)))
 if x0>x1 or y0>y1:return 0,0
 X=np.arange(x0,x1+1)[None,:]+.5-a[0];Y=np.arange(y0,y1+1)[:,None]+.5-a[1]
 b1=(v[1]*X-v[0]*Y)/det;b2=(u[0]*Y-u[1]*X)/det;b0=1-b1-b2
 # Exclude exact edge ties. This is a conservative interior sample count,
 # not hardware sample locations/scissor/occlusion/tile work receipts.
 mask=(b0>1e-7)&(b1>1e-7)&(b2>1e-7)
 c0=int(mask.sum())
 if not c0:return 0,0
 z=(b0*ndc[0,2]+b1*ndc[1,2]+b2*ndc[2,2]+1)*.5
 a=depth[y0:y1+1,x0:x1+1]
 passing=mask&(z<=a)
 count=int(passing.sum());a[passing]=z[passing]
 return c0,count
def main():
 res,wit=map(Path,sys.argv[1:]);s=json.loads(wit.read_bytes());assert s['graph']=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f' and s['ticks']==4170
 pack=sourcepack(res);cache={};out=[]
 for p in s['samples']:
  rows=p['rows'];w,h=p['width'],p['height'];assert (w,h)==(W,HPIX)
  clip=words(p['clipFloatBits']).reshape(4,4).T
  dyn=words(p['dynamicFloatBits']).reshape(31,4,4).transpose(0,2,1)
  depth=np.ones((HPIX,W),dtype=np.float64)
  near=total=draws=totalDraws=cover=passed=0
  hidden=0
  for r in rows:
   v,idx=extract(r,pack,cache)
   subset=np.concatenate([np.arange(a//3,b//3) for a,b in r['runs']]);total+=len(subset);totalDraws+=len(r['runs'])
   if not r['inner']:continue
   draws+=len(r['runs']);near+=len(subset)
   clipv=glcoords(v,clip,dyn,np.array([r['offsetX'],0,r['offsetZ']],dtype=np.float32))
   for j in subset:
    tri=clipv[idx[j]]
    for c in clipped(tri):
     a,b=raster(c,depth);cover+=a;passed+=b
  pixels=int((depth<1).sum())
  assert cover>=passed>=pixels>=0
  out.append({'tick':p['tick'],'owner':p['owner'],'nearSourceTriangles':near,'allFacadeSourceTriangles':total,'nearDrawCalls':draws,'allFacadeDrawCalls':totalDraws,'nearInteriorCoverageSamples':cover,'nearDrawOrderDepthPassingSamples':passed,'nearAlreadyDepthHiddenSamples':cover-passed,'nearFinalUniqueInteriorPixels':pixels,'nearPotentialIntraFacadeHiddenSamples':cover-pixels})
  print('NEAR_OPAQUE_OPPORTUNITY',json.dumps(out[-1],sort_keys=True),flush=True)
 total={k:sum(r[k] for r in out) for k in out[0] if k not in ('tick','owner')}
 receipt={'graph':s['graph'],'sourceWitnessSHA':H(wit.read_bytes()),'sourcePoseMaxResidual':s['sourcePoseMaxResidual'],'actualHostPackets':len(out),'actualGPU':False,'actualDisplay':False,'opportunityNotTiming':True,'samples':out,'totals':total}
 (Path(__file__).parent/'raster-opportunity.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
 print('NEAR_OPAQUE_TOTALS',json.dumps(total,sort_keys=True))
if __name__=='__main__':main()
