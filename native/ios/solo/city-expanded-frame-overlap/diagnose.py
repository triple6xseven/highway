"""Authenticated actual readback localization. Never accepts visual deltas."""
from pathlib import Path
import hashlib,importlib.util,json,re,sys
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('pair_compare',HERE/'overlap-compare.py')
compare=importlib.util.module_from_spec(spec);spec.loader.exec_module(compare)
SOURCE=re.compile(r'^ASHLEY_CITY_PAIR_SOURCE tick=(\d+) material=([a-f0-9]{64}) camera=([a-f0-9]{64}) traffic=([a-f0-9]{64}) parked=([a-f0-9]{64}) dynamic=([a-f0-9]{64}) glow=([a-f0-9]{64}) facades=([a-f0-9]{64}) order=(.*)$')
MODES=('A1','A2','B','C')
CAPTURE=(0,1,8880,8881,9120,9121,9360,9361)
KEYS=('material','camera','traffic','parked','dynamic','glow','facades','order')
def read_sources(p):
 rows={}
 for line in p.read_text().splitlines():
  if line.startswith('ASHLEY_CITY_PAIR_SOURCE'):
   m=SOURCE.fullmatch(line);assert m,line
   t=int(m[1]);assert t not in rows
   rows[t]=m.groups()[1:]
 assert sorted(rows)==compare.TICKS
 return rows
def raw(path,w,h,sha):
 b=path.read_bytes()
 assert len(b)==w*h*4 and hashlib.sha256(b).hexdigest()==sha,(path,'invalid readback evidence')
 return b
def pixels(a,b,w,h):
 assert len(a)==len(b)==w*h*4
 if a==b:return dict(pixels=0,rgbPixels=0,alphaPixels=0,maxChannelDelta=[0]*4,bbox=None,examples=[])
 count=rgb=alpha=0;lo=[w,h];hi=[-1,-1];dmax=[0]*4;examples=[]
 aa=memoryview(a).cast('I');bb=memoryview(b).cast('I')
 for i,(l,r) in enumerate(zip(aa,bb)):
  if l==r:continue
  x,y=i%w,i//w;p=i*4
  delta=[abs(a[p+c]-b[p+c]) for c in range(4)]
  count+=1;rgb+=any(delta[:3]);alpha+=bool(delta[3])
  lo=[min(lo[0],x),min(lo[1],y)];hi=[max(hi[0],x),max(hi[1],y)]
  dmax=[max(dmax[c],delta[c]) for c in range(4)]
  if len(examples)<8:examples.append([x,y,list(a[p:p+4]),list(b[p:p+4])])
 return dict(pixels=count,rgbPixels=rgb,alphaPixels=alpha,maxChannelDelta=dmax,bbox=lo+hi,examples=examples)
def report(root):
 frames={};sources={};raws={};parts={}
 for m in MODES:
  p=root/(m+'.log')
  frames[m],parts[m]=compare.parse(p,m)
  sources[m]=read_sources(p)
  for t in CAPTURE:
   for j,ext in [(1,'bgra'),(2,'depth')]:
    raws[m,t,ext]=raw(root/m/f'{t}.{ext}',986,455,frames[m][t][j])
 out={}
 for a,b in [('A1','A2'),('A1','B'),('A2','B'),('A1','C'),('A2','C'),('B','C')]:
  f,g=frames[a],frames[b];u,v=sources[a],sources[b]
  changed={t:[key for i,key in enumerate(('owner','color','depth','draws')) if f[t][i]!=g[t][i]] for t in compare.TICKS if f[t]!=g[t]}
  source={t:[key for i,key in enumerate(KEYS) if u[t][i]!=v[t][i]] for t in compare.TICKS if u[t]!=v[t]}
  colors={str(t):pixels(raws[a,t,'bgra'],raws[b,t,'bgra'],986,455) for t in CAPTURE}
  result=dict(changed=changed,sourceChanged=source,colorDiff=colors,uncaptured=[t for t in changed if t not in CAPTURE])
  out[a+'-'+b]=result
  print(f'ASHLEY_CITY_PAIR_DIAGNOSTIC {a}-{b} changed={len(changed)} sourceChanged={len(source)} capturedDiff='+','.join(f'{t}:{p["pixels"]}' for t,p in colors.items() if p['pixels'])+' uncaptured='+str(result['uncaptured']))
 (root/'diagnostics.json').write_text(json.dumps(out,indent=2,sort_keys=True)+'\n')
 print('ASHLEY_CITY_PAIR_DIAGNOSTIC_RECEIPTS_PASS rawColorDepthAuthenticated=true modes=4 capturesPerMode=8 noVisualAdmission=true')
def self_test():
 a=bytes([0,5,255,255]*4);b=bytearray(a);b[4]=1;b[5]=7;b[7]=254
 z=pixels(a,bytes(b),2,2)
 assert z['pixels']==z['rgbPixels']==z['alphaPixels']==1
 assert z['bbox']==[1,0,1,0] and z['maxChannelDelta']==[1,2,0,1]
 assert pixels(a,a,2,2)['bbox'] is None
 # Refuse wrong bytes even if a correctly sized payload is supplied.
 import tempfile
 with tempfile.TemporaryDirectory() as td:
  p=Path(td)/'sample';p.write_bytes(a)
  assert raw(p,2,2,hashlib.sha256(a).hexdigest())==a
  try:raw(p,2,2,hashlib.sha256(bytes(b)).hexdigest())
  except AssertionError:pass
  else:raise AssertionError('tamper accepted')
 print('ASHLEY_CITY_PAIR_DIAGNOSTIC_SELFTEST_PASS syntheticOnly=true')
if __name__=='__main__':
 if sys.argv[1]=='--self-test':self_test()
 else:report(Path(sys.argv[1]))
