#!/usr/bin/env python3
"""Independent exact-source selection re-evaluation from actual Build57 host packet."""
from pathlib import Path
import hashlib,json,struct,math,sys,statistics
H=lambda b:hashlib.sha256(b).hexdigest()
root,source,route,cert,out=map(Path,sys.argv[1:]);s=json.loads(source.read_bytes());assert H(source.read_bytes())=='a0146406a598b66bed30a0202aa789f1512172cb00ebc9d8f6e4e748f8cb4744';r=json.loads(route.read_bytes());assert H(route.read_bytes())=='21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad';t=json.loads(cert.read_bytes());assert t['payloadSHA']=='17b7fed4604b338d8cb8dbdd627e1d88021d1556991ba07df4374860a966bc19'
p=root/'CityComposedVisualAssetsV1/CityTerrainVisualContextV1';raw=(p/'TerrainRegions.bin').read_bytes();assert H(raw)=='912ba4b2fd1c625fe6912b44eabd4887d0339d74f445833035da418495f64e82';regions=list(struct.iter_unpack('<ffddII',raw));templates=json.loads((p/'TerrainVisualContextManifest.json').read_bytes())['templates'];flags=[x['flags'] for x in t['tiles']]
def wrap(v):return v-2160*math.floor((v+1080)/2160)
def span(p,r,end):
 return [(i,wrap(i*60-1050-p)+p,wrap(i*60-1050-p)**2) for i in ((math.floor((p+1080)/60)+j)%36 for j in range(-r,end))]
def rows(sample):
 tick=sample['tick'];x=0 if tick==0 else r['rows'][tick-1]['state']['x'];z=127 if tick==0 else r['rows'][tick-1]['state']['z'];reach=sample['reach'];eye=sample['eye'];c=sample['glClipColumns'];planes=[]
 for i,d in [(0,-1),(0,1),(1,1),(1,-1),(2,-1),(2,1)]:
  raw=[v[3]+d*v[i] for v in c];mag=math.sqrt(sum(v*v for v in raw[:3]));planes.append([q/mag for q in raw])
 reach2=(reach+42.6)**2;solid2=(reach*.79-.1)**2;tolerance=min(.004,1.42/max(400,sample['height']));rad=math.ceil((reach+42.6)/60+.5);end=min(rad+1,36-rad);bins=[[] for _ in range(8)]
 for zi,wz,dz in span(z,rad,end):
  if dz>reach2:continue
  for xi,wx,dx in span(x,rad,end):
   d2=dx+dz;if0=False
   if d2>reach2:continue
   id=zi*36+xi;lo,hi,full,coarse,fl,_=regions[id]
   if any((wx+30 if p[0]>0 else wx-30)*p[0]+(hi+.04 if p[1]>0 else lo-.04)*p[1]+(wz+30 if p[2]>0 else wz-30)*p[2]+p[3]<0 for p in planes):continue
   level=0 if fl&1 else 1
   if level==1 and not fl&2 and d2>113**2:
    threshold=(math.sqrt(d2)-30)*tolerance;level=3 if coarse<threshold else 2 if full<threshold else 1
   fx,fz,fy=abs(wx-eye[0])+30,abs(wz-eye[2])+30,max(abs(lo-eye[1]),abs(hi-eye[1]));level+=4 if fx*fx+fz*fz+fy*fy>=solid2 else 0
   bins[level].append(id)
 return bins
outrows=[]
for p in s['samples']:
 bs=rows(p);v=0;inds=0;texSaved=[0,0,0];trail=0;draws=0;perBatchPossible=[0,0,0];
 for i,rs in enumerate(bs):
  if not rs:continue
  draws+=1;tmp=templates[i%4];cnt=tmp['vertexCount'];v+=len(rs)*cnt;inds+=len(rs)*tmp['indexCount']
  for tile in rs:
   flag=flags[tile]
   for j in range(3):texSaved[j]+=cnt*bool(flag&(1<<j))
   trail+=cnt*bool(flag&8)
  for j in range(3):perBatchPossible[j]+=len(rs)*cnt*all(flags[t]&(1<<j) for t in rs)
 outrows.append({'tick':p['tick'],'owner':p['owner'],'origins':sum(map(len,bs)),'drawCalls':draws,'indices':inds,'uniqueSourceVertices':v,'baselineVertexTextureSamples':v*3,'perInstanceExactConstantTextureSamplesSkipped':texSaved,'wholeBatchExactConstantTextureSamplesSkipped':perBatchPossible,'noTrailVertexWorkSkipped':trail,'bins':bs})
keys=['uniqueSourceVertices','drawCalls','indices','baselineVertexTextureSamples','noTrailVertexWorkSkipped'];print({k:{'min':min(x[k] for x in outrows),'median':statistics.median(x[k] for x in outrows),'max':max(x[k] for x in outrows),'sum':sum(x[k] for x in outrows)} for k in keys})
for kind in ['perInstanceExactConstantTextureSamplesSkipped','wholeBatchExactConstantTextureSamplesSkipped']:
 sums=[sum(x[kind][j] for x in outrows) for j in range(3)];totals=[sum(x[kind]) for x in outrows];print(kind,'sums',sums,'medianTotal',statistics.median(totals),'maxTotal',max(totals),'fractionOfTextureSamples',sum(totals)/sum(x['baselineVertexTextureSamples'] for x in outrows))
for x in outrows:
 if x['tick'] in [0,60,120,300,360,1983,3047]:print(x['tick'],x['drawCalls'],x['origins'],x['uniqueSourceVertices'],x['perInstanceExactConstantTextureSamplesSkipped'])
out.write_text(json.dumps({'actualBuild57StageSourceWitnessSHA':H(source.read_bytes()),'sourceSelectionRecomputed':True,'actualGPU':False,'samples':outrows},sort_keys=True,indent=2)+'\n');print('TERRAIN_OPPORTUNITY',H(out.read_bytes()))
