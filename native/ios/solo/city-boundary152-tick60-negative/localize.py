#!/usr/bin/env python3
"""Localize actual City152 A/B failure; read-only evidence, no GPU/approval."""
import collections,hashlib,json,pathlib,struct,sys,zipfile,numpy as np
D=pathlib.Path(__file__).resolve().parent
sha=lambda x:hashlib.sha256(x).hexdigest()
W,H=986,455
ACTUAL='b1d3d7aaf4394d00b2032d038ed815c5560d5d55c6f86cecc7c764c15cc97c83'
DONOR='ccfa3507dcd68d36fd5f387414fa1e519bd689a9e0cac51c38c1cfa91d6bb2d1'
SAMPLES=[(158,187),(159,187),(182,187),(183,187)]
def pinned(path,expected):
 b=path.read_bytes();assert sha(b)==expected,(path,sha(b));return b
def main(artifact,donor):
 pinned(artifact,ACTUAL);pinned(donor,DONOR)
 with zipfile.ZipFile(artifact) as z,zipfile.ZipFile(donor) as p:
  assert z.testzip() is None and len(z.namelist())==11 and len(set(z.namelist()))==11
  raw={k: z.read(k) for k in z.namelist()};files={k:{'bytes':len(v),'sha256':sha(v)} for k,v in raw.items()}
  log=raw['actual-apple.log'].decode();assert 'strict actual A/B mismatch tick=60' in log and 'Fatal error: Error raised at top level:' in log
  a,b=(raw['mismatch-'+n+'-60.bgra'] for n in ('old','new'));za,zb=(raw['mismatch-'+n+'-60.depth'] for n in ('old','new'))
  assert sha(a)=='005f7563cef4ce8172e7e6877a3ad6e3b7ea2b92c707bbc51c5183179acd8977' and sha(b)=='575fa75503e524660422389387daf1afaecdff8ca72b4c95ff82a0bfa042fccb'
  assert za==zb and sha(za)=='aca1039525bb5b16bf41c80978996866643f9c4c937c84cc253b51a41bfc1653'
  assert all(len(q)==W*H*4 for q in (a,b,za,zb));old=np.frombuffer(a,'u1').reshape(H,W,4);new=np.frombuffer(b,'u1').reshape(H,W,4)
  mask=(old!=new).any(2);ys,xs=np.where(mask);assert list(zip(xs.tolist(),ys.tolist()))==SAMPLES
  diff=new.astype(np.int16)-old.astype(np.int16);assert np.count_nonzero(diff[:,:,3])==0 and np.abs(diff).max()==2
  records=json.loads(raw['actual-commands.json']);before=[x for x in records if x['domain']=='48'];after=[x for x in records if x['domain']=='49'];assert len(before)==36 and before[-1]['tick']==2057 and len(after)==1 and after[0]['tick']==0 and before[0]['bgraSHA256']==after[0]['bgraSHA256'] and before[0]['depthSHA256']==after[0]['depthSHA256']
  h0=json.loads(pinned(D/'host48-60.json','fca6e181bf654efe622ef73b78ba725b8de3ecef921e4cd81a1f9bab3e11530c'));h1=json.loads(pinned(D/'host49-60.json','16d06ae9364c633c289c267c8c08efee523955fffad9f92b2d3c50751d453aab'))
  assert h0.pop('domain')=='48' and h1.pop('domain')=='49' and h0==h1 and h0['sourceHostOnly'] is True and h0['sourceDigest']=='845b83e95d3fcefbe84eaad252094f8bbc4bbee66938037243ea7e20a9a9871c' and h0['owner']==188 and h0['tick']==60
  assert len(h0['facadeRows'])==13 and len(h0['streetGlowIDs'])==111 and len(h0['buildingGlowIDs'])==118
  def member(tail,expected):
   names=[n for n in p.namelist() if n.endswith(tail)];assert len(names)==1,names
   b=p.read(names[0]);assert sha(b)==expected;return b
  cf=np.array(h0['clipFloatBits'],dtype='<u4').view('<f4').reshape(4,4).T
  facade=member('/BuildingTiles.native.bin','57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585')
  hits={xy:[] for xy in SAMPLES}
  for row in h0['facadeRows']:
   assert row['lane']=='base' and row['offsetX']==row['offsetZ']==0 and row['indexStride']==2 and row['omitted']==0
   v=np.frombuffer(facade,dtype=[('p','<f4',(3,)),('rgba','u1',(4,))],count=row['vertices'],offset=row['vertexOffset']);ix=np.frombuffer(facade,'<u2',row['count'],row['indexOffset']+row['start']*2).reshape(-1,3)
   clip=(cf@np.column_stack([v['p'],np.ones(len(v),dtype='<f4')]).T).T.astype(float);tri=clip[ix]
   with np.errstate(divide='ignore',invalid='ignore'):
    ndc=tri[:,:,:3]/tri[:,:,3,None];sx=(ndc[:,:,0]+1)*(W/2);sy=(1-ndc[:,:,1])*(H/2)
    x0,x1,x2=sx.T;y0,y1,y2=sy.T;den=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
    for xy in SAMPLES:
     x,y=xy[0]+.5,xy[1]+.5;u=((x-x0)*(y2-y0)-(y-y0)*(x2-x0))/den;v1=((x1-x0)*(y-y0)-(y1-y0)*(x-x0))/den;weights=np.stack([1-u-v1,u,v1],axis=1);perspective=weights/tri[:,:,3]
     for j in np.nonzero(np.all(np.isfinite(perspective)&(perspective>=0),axis=1))[0]:
      depth=(np.dot(weights[j],ndc[j,:,2])+1)*.5
      if 0<=depth<=1:hits[xy].append((float(depth),row['mesh'],int(j+row['start']//3),v['rgba'][ix[j]].tolist()))
  observed=np.frombuffer(za,dtype='<f4').reshape(H,W);attribution=[]
  for xy,triangle in zip(SAMPLES,(453,453,446,446)):
   x,y=xy;hit=min(hits[xy]);actual=float(observed[y,x]);ulp=float(abs(hit[0]-actual)/np.spacing(np.float32(actual)))
   assert hit[1:3]==(170,triangle) and hit[3]==[[52,43,82,4]]*3 and ulp<1
   attribution.append({'x':x,'y':y,'oldBGRA':old[y,x].tolist(),'newBGRA':new[y,x].tolist(),'observedDepth':actual,'nearestHostFacadeMesh':hit[1],'nearestHostFacadeTriangle':hit[2],'rawVertexRGBA8':hit[3][0],'hostProjectionDepthErrorULP':round(ulp,6)})
  view=np.array(h0['cameraView'],dtype=float).reshape(4,4).T;proj=np.array(h0['cameraProjection'],dtype=float).reshape(4,4).T;eye=np.array(h0['eye'],dtype=float)
  def bounds(rows):
   margins=[]; winners=[]
   for typ in (np.float64,np.float32):
    V=view.astype(typ);P=proj.astype(typ);E=eye.astype(typ);best=(1e10,None)
    for i,x,y,z,e in rows:
     a=np.array([x,y,z,1],dtype=typ)
     for k in (0,2):a[k]+=typ(2160)*np.floor((E[k]-a[k])/typ(2160)+typ(.5))
     v=V@a;dist=np.linalg.norm(v[:3])
     if dist>typ(.64*305.76+.02) or v[2]>=0:continue
     size=np.clip(typ(H)*P[1,1]*typ(.5)*typ(e)/(-v[2]),1,128);v[2]+=min(typ(1.13),typ(e)*typ(.2));c=P@v
     if c[3]<=0:continue
     x0=(.5+.5*float(c[0]/c[3]))*W;y0=(.5-.5*float(c[1]/c[3]))*H
     for sx,sy in SAMPLES:
      distance=max(abs(x0-(sx+.5)),abs(y0-(sy+.5)))-float(size)*.5
      if distance<best[0]:best=(distance,i)
    margins.append(best[0]);winners.append(best[1])
   assert winners[0]==winners[1]
   return {'allPoints':len(rows),'nearestID':winners[0],'minChebyshevPixelGap':round(min(margins),5),'withOnePixelConservativeGuard':round(min(margins)-1,5)}
  street=member('/StreetPlacements.native.bin','e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960');build=member('/BuildingGlow.native.bin','e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764')
  sb=bounds([struct.unpack_from('<Hxx4f',street,32+324*56+9807*64+i*24) for i in range(2497)]);bb=bounds([(i,*struct.unpack_from('<4f',build,24+i*20)) for i in range(3943)])
  assert sb['withOnePixelConservativeGuard']>40 and bb['withOnePixelConservativeGuard']>5
  return {'schema':'city152-tick60-actual-negative-localization-v1','actualRun':53185554745,'actualJob':164698865223,'actualArtifact':18421015912,'actualArtifactSHA':ACTUAL,'actualArtifactFiles':files,'actualOldFramesCompleted':36,'actualNewFrame0ByteExact':True,'actualFailureTick':60,'actualOldBGRA':sha(a),'actualNewBGRA':sha(b),'actualDepth':sha(za),'actualPixels':W*H,'actualChangedColorPixels':4,'actualChangedDepthWords':0,'actualChangedAlphaPixels':0,'hostRealTicksPerDomain':60,'hostSourceDigestBoth':h0['sourceDigest'],'hostSourceDumpSameExceptDomain':True,'hostSourceOnly':True,'hostOwner':188,'hostGlowsStreetSuperset':sb,'hostGlowsBuildingSuperset':bb,'nearestHostGeometry':attribution,'sameFacadeTrianglesAsPriorColdFrameStockDisagreement':True,'gpuPrimitiveIDObserved':False,'shaderCauseEstablished':False,'actualAppleSourceDigestAtFailedTickPreserved':False,'strictGatePassed':False,'relaxedTolerance':False,'productActivation':False,'newGPURun':False}
if __name__=='__main__':print(json.dumps(main(*map(pathlib.Path,sys.argv[1:])),sort_keys=True,indent=2))
