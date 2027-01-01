#!/usr/bin/env python3
"""Strict full actual frame parity, per-source-vertex integer GPU evidence, measured diagnostics."""
from pathlib import Path
import array,json,hashlib,math,re,itertools,sys,statistics,struct
H=lambda b:hashlib.sha256(b).hexdigest()
M=['A1','A2','O1','O2','B1','B2']; T=[0,300,1983,3047,3945]
def p95(x):return sorted(x)[math.ceil(.95*len(x))-1]
def diff(a,b):
 x=array.array('I',a);y=array.array('I',b);assert len(x)==len(y)
 return sum(u!=v for u,v in zip(x,y)),sum((u^v)&0xff000000!=0 for u,v in zip(x,y))
def vertex(root,source,row,w,h):
 result={};n=row['vertices']*len(row['origins']);eligible=row['eligible']
 for m in ['A','B']:
  raws=[(root/f"{row['bin']}.{m}.{i}.vertex").read_bytes() for i in range(4)]
  assert all(len(r)==w*h*16 for r in raws)
  words=[list(struct.iter_unpack('<4I',r)) for r in raws]
  for i,q in enumerate(words[3]):
   assert q[3]==(0xfacecafe if i<n else 0),'actual point-grid coverage exact'
   if i>=n:assert all(a[i]==(0,0,0,0) for a in words),'padding not written'
  for i in range(n):
   for lane in words[:3]:
    assert all(math.isfinite(struct.unpack('<f',struct.pack('<I',x))[0]) for x in lane[i]),'actual finite GPU VS data'
   assert words[3][i][2] in [0,1]
  result[m]=words
 A=result['A'];B=result['B']
 assert all(A[0][i]==B[0][i] and A[1][i][:3]==B[1][i][:3] and A[3][i][2:]==B[3][i][2:] for i in range(n)), 'unchanged actual vertex clip/height/world/district'
 assert all(B[1][i][3]==0 and B[2][i]==(0,0,0,0) and B[3][i][:2]==(0x42700000,0) for i in range(n)),'exact candidate +0 and default trail'
 counts=[sum(a!=b for a,b in zip(A[j][:n],B[j][:n])) for j in range(4)]
 exact=all(k==0 for k in counts)
 return {'bin':row['bin'],'eligible':eligible,'sourceRows':n,'pixelDiffPerPlane':counts,'exact':exact,'strictRequired':eligible,'forcedDiagnosticOnly':not eligible}
def main():
 root=Path(sys.argv[1]);log=Path(sys.argv[2]).read_text()
 here=Path(__file__).parent
 evidence=(here/'census-audit.json').read_bytes();assert H(evidence)=='aede8042fba29ec214f41a61be6c5e9048a6f555f1e2e4b7010081523b03c2b9'
 expected={x['tick']:x for x in json.loads(evidence)['samples']}
 matches=re.findall(r'^TERRAIN_ZERO_CAPTURE tick=(\d+) owner=(\d+) mode=(\w+) cpuMs=([0-9.eE+-]+) gpuMs=([0-9.eE+-]+) color=([a-f0-9]{64}) depth=([a-f0-9]{64}) draws=(\d+(?:,\d+){15})$',log,re.M)
 vrows=re.findall(r'^TERRAIN_ZERO_VERTEX tick=(\d+) bin=(\d+) rows=(\d+) grid=(\d+)x(\d+) eligible=(true|false) actualMetal=true$',log,re.M)
 assert len(matches)==30 and len(set((x[0],x[2]) for x in matches))==30
 assert re.search(r'^TERRAIN_ZERO_COMPLETE route=east-clean ticks=4170 frames=5 passes=30 observed=4166 peak=[1-4] residual=([0-9.eE+-]+) actualOffscreen=true actualPresented=false physicalDevice=false productQualified=false$',log,re.M)
 records={(int(t),m):(int(o),float(c),float(g),ch,dh,dr) for t,o,m,c,g,ch,dh,dr in matches}
 V={(int(t),int(b)):(int(n),int(w),int(h),e=='true') for t,b,n,w,h,e in vrows}
 assert len(V)==len(vrows)==sum(len(expected[t]['batches']) for t in T)
 result=[];all_depth=all_color=all_alpha=all_vertices=True;pairGpu=[];pairCPU=[];aNoise=[];oNoise=[];O=[];B=[];cpuO=[];cpuB=[];negative=0
 for t in T:
  d=root/str(t);src=json.loads((d/'source.json').read_bytes());assert src['tick']==t
  ex=expected[t];bb=src['terrainBatches'];ee={b['bin']:b for b in ex['batches']}
  assert src['owner']==ex['owner'] and len(bb)==len(ee)
  for b in bb:
   a=ee[b['bin']];assert all(b[k]==a[k] for k in ['vertices','indices','eligible'])
   q=lambda n:struct.unpack('<f',struct.pack('<I',n))[0]
   ix=lambda n:(int(q(n))+1050)%2160//60
   assert sorted(ix(z)*36+ix(x) for x,z in b['origins'])==sorted(a['ids']),'same actual source patch membership'
  expectedBins=[b['bin'] for b in bb if b['eligible']]
  assert sorted(src['expectedBins'])==sorted(expectedBins)
  baseline=records[(t,'A1')]
  assert src['owner']==baseline[0] and len(src['rows'])==int(baseline[-1].split(',')[1]) and len(bb)==int(baseline[-1].split(',')[0])
  modes=[m for t0,_,m,*_ in matches if int(t0)==t]
  order=['A1','O1','B1','B2','O2','A2'] if T.index(t)%2==0 else ['B1','O1','A1','A2','O2','B2']
  assert modes==order
  c={};z={};ms={}
  for m in M:
   owner,cpu,gpu,ch,dh,dr=records[(t,m)]
   assert owner==src['owner'] and math.isfinite(cpu+gpu) and cpu>0 and gpu>0 and dr==baseline[-1]
   got=json.loads((d/(m+'.terrain.json')).read_bytes());assert len(got)==len(bb)
   index={b['bin']:b for b in got}
   for b in bb:
    seen=index[b['bin']]
    assert {k:v for k,v in seen.items() if k!='selected'}==b
    assert seen['selected']==(m.startswith('B') and b['eligible'])
   c[m]=(d/(m+'.bgra')).read_bytes();z[m]=(d/(m+'.depth')).read_bytes()
   assert len(c[m])==len(z[m])==986*455*4 and H(c[m])==ch and H(z[m])==dh
   ms[m]={'cpuMs':cpu,'gpuMs':gpu}
  pairs={}
  for a,b in itertools.combinations(M,2):
   rgb,alpha=diff(c[a],c[b]);depth=diff(z[a],z[b])[0]
   pairs[a+'-'+b]={'colorPixelDiff':rgb,'alphaPixelDiff':alpha,'depthPixelDiff':depth}
   all_color&=rgb==0;all_alpha&=alpha==0;all_depth&=depth==0
  vv=[]
  for b in bb:
   n,w,h,e=V[t,b['bin']];assert n==b['vertices']*len(b['origins']) and e==b['eligible']
   p=vertex(d,src,b,w,h);vv.append(p)
   if e:all_vertices&=p['exact']
   else:negative+=int(not p['exact'])
  if t!=0:
   aNoise.append(abs(ms['A1']['gpuMs']-ms['A2']['gpuMs']))
   oNoise.append(abs(ms['O1']['gpuMs']-ms['O2']['gpuMs']))
   for off,on in [('O1','B1'),('O2','B2')]:
    p,q=ms[off],ms[on];O.append(p['gpuMs']);B.append(q['gpuMs']);cpuO.append(p['cpuMs']);cpuB.append(q['cpuMs'])
    pairGpu.append(q['gpuMs']-p['gpuMs']);pairCPU.append(q['cpuMs']-p['cpuMs'])
  result.append({'tick':t,'owner':src['owner'],'nominalVertexSamplesRemoved':ex['nominalSamplesRemoved'],'sourceKey':src['sourceKey'],'drawCounts':baseline[-1],'allPairs':pairs,'vertexDiagnostics':vv,'timing':ms})
 save=-statistics.median(pairGpu);noise=max(statistics.median(aNoise),statistics.median(oNoise));gain95=p95(O)-p95(B)
 timing=save>=1 and save>noise and gain95>=1 and p95(cpuB)<=p95(cpuO)
 receipt={'strictColorAllPairsExact':all_color,'strictDepthAllPairsExact':all_depth,'strictAlphaAllPairsExact':all_alpha,'strictEligibleVertexAllWordsExact':all_vertices,'negativeForcedBatchesDemonstrateDifference':negative,'timingDiagnosticPass':timing,'candidateQualifiedForFurtherTesting':all_color and all_depth and all_alpha and all_vertices and negative>0 and timing,'actualOffscreen':True,'actualDisplayed':False,'physicalDevice':False,'productQualified':False,'warmupTickExcludedFromTiming':0,'offOnPairedDeltaGpuMs':pairGpu,'offOnPairedDeltaCpuMs':pairCPU,'medianPairedGpuSavedMs':save,'medianBaselineGpuAbsoluteRepeatMs':statistics.median(aNoise),'medianOffGpuAbsoluteRepeatMs':statistics.median(oNoise),'offGpuP95Ms':p95(O),'onGpuP95Ms':p95(B),'offCpuP95Ms':p95(cpuO),'onCpuP95Ms':p95(cpuB),'samples':result}
 (root/'comparison.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
 print('TERRAIN_ZERO_DIAGNOSTIC',json.dumps(receipt,sort_keys=True))
 if not receipt['candidateQualifiedForFurtherTesting']:raise SystemExit(2)
def selftest():
 w=lambda a:struct.pack('<'+'I'*len(a),*a)
 assert diff(w([0xff000101,0xff000000]),w([0xff000101,0xff000000]))==(0,0)
 assert diff(w([0xff000101,0xff000000]),w([0xff000100,0xfe000000]))==(2,1)
 assert p95(list(range(1,21)))==19
 # Synthetic comparator-only negative (NOT scene or GPU evidence).
 import tempfile
 with tempfile.TemporaryDirectory() as d:
  p=Path(d);b={'bin':7,'vertices':1,'origins':[[0,0]],'eligible':True}
  for mode in ['A','B']:
   for i,words in enumerate([(0,0,0,0),(0,0,0,0),(0,0,0,0),(0x42700000,0,0,0xfacecafe)]):
    (p/f"7.{mode}.{i}.vertex").write_bytes(w(words))
  assert vertex(p,{},b,1,1)['exact']
  (p/'7.A.2.vertex').write_bytes(w([0x3f800000,0,0,0]))
  assert not vertex(p,{},b,1,1)['exact']
 print('TERRAIN_ZERO_EXACT_COMPARATOR_SELFTEST_PASS')
if __name__=='__main__':
 if sys.argv[1:]==['--selftest']:selftest()
 else:main()
