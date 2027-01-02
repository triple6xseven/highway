#!/usr/bin/env python3
import hashlib,json,pathlib,struct,sys,math
p=pathlib.Path(sys.argv[1]);route=int(sys.argv[2]);ticks,before,after={11:(10749,10628,10629),12:(10720,10593,10594),13:(11405,11294,11295)}[route];v=json.loads((p/'GPU-RECEIPT.json').read_bytes());assert v['ridgeAbsent'] and v['width']==448 and v['height']==207 and v['route']==route and v['actualMetal'] and v['actualDigitalTicks']==ticks and v['resourceRefusals']==3 and not v['actualStage'] and not v['physicalIPhone'];H=lambda b:hashlib.sha256(b).hexdigest();n=448*207*4;ridgeAbsent=False;found=set();seams=set();stock=set();ghost=set();rows=[]
for r in v['rows']:
 q=r['prefix'];files=[p/(q+'-'+x)for x in ('on.bgra','off.bgra','on.depth32','off.depth32')];a,b,d,e=[f.read_bytes()for f in files];assert all(len(x)==n for x in (a,b,d,e));assert [H(x)for x in [a,b,d,e]]==[r[k]for k in ('onSHA256','offSHA256','onDepthSHA256','offDepthSHA256')];diff=lambda x,y:sum(x[i:i+4]!=y[i:i+4]for i in range(0,n,4));cd,dd=diff(a,b),diff(d,e);assert (cd,dd)==(r['pixelDiff'],r['depthDiff']);z=[x[0]for x in struct.iter_unpack('<f',d)];z0=[x[0]for x in struct.iter_unpack('<f',e)];assert all(math.isfinite(x)and 0<=x<=1 for x in z+z0);k=r['kind'];t=r['tick']
 if k=='ridge-absent':assert cd==dd==0;ridgeAbsent=True
 elif k.startswith('layer-'):
  assert cd>0;layer=k[6:];found.add(layer);assert (dd==0 if layer in ('sky','halo')else dd>0)
 elif k=='stock':assert cd>0 and dd>0;stock.add(t)
 elif k=='ghost':
  assert all(x<=y for x,y in zip(z,z0));ghost.add(t)
  if t in (0,ticks):assert cd==dd==0
  else:assert cd>0 and dd>0
  if t in (before,after):seams.add(t)
 else:raise AssertionError(k)
 rows.append({'prefix':q,'kind':k,'tick':t,'colorDiff':cd,'depthDiff':dd})
assert ridgeAbsent and found=={'body','road','sky','far','halo'} and seams=={before,after} and stock=={0,before,after} and {0,ticks}<=ghost
(p/'INDEPENDENT-GPU-READBACK.json').write_text(json.dumps({'actualGPUReadbacks':True,'exactAbsentRidge':ridgeAbsent,'sourceRoute':route,'layerPositive':sorted(found),'actualSeamGhostTicks':sorted(seams),'stockTicks':sorted(stock),'ghostTicks':sorted(ghost),'pairs':len(rows),'rows':rows},sort_keys=True,indent=2)+'\n')
print('STANDALONE_INDEPENDENT_COLOR_DEPTH_GPU_READBACK_PASS',len(rows))
