#!/usr/bin/env python3
"""Strict complete pair readback and bounded same-source timing decision."""
import hashlib,json,sys,struct,re,array,statistics,itertools,math
from pathlib import Path
H=lambda b:hashlib.sha256(b).hexdigest()
M=['A1','A2','O1','O2','B1','B2']; T=[0,930,1983,3047,3945]
def p95(x):return sorted(x)[math.ceil(.95*len(x))-1]
def diff(a,b):
 x=array.array('I',a);y=array.array('I',b)
 assert len(x)==len(y)
 return sum(u!=v for u,v in zip(x,y)),sum((u^v)&0xff000000!=0 for u,v in zip(x,y))
def main():
 root=Path(sys.argv[1]);log=Path(sys.argv[2]).read_text()
 matches=re.findall(r'^NEAR_OPAQUE_CAPTURE tick=(\d+) owner=(\d+) mode=(\w+) cpuMs=([0-9.eE+-]+) gpuMs=([0-9.eE+-]+) color=([a-f0-9]{64}) depth=([a-f0-9]{64}) draws=(\d+(?:,\d+){15})$',log,re.M)
 assert len(matches)==30 and len(set((x[0],x[2]) for x in matches))==30
 assert re.search(r'^NEAR_OPAQUE_COMPLETE route=east-clean ticks=4170 frames=5 passes=30 observed=4166 peak=[1-4] residual=([0-9.eE+-]+) actualOffscreen=true actualPresented=false physicalDevice=false productQualified=false$',log,re.M)
 records={(int(t),m):(int(o),float(c),float(g),ch,dh,dr) for t,o,m,c,g,ch,dh,dr in matches}
 result=[];all_depth=all_color=all_alpha=True;pairGpu=[];pairCPU=[];aNoise=[];oNoise=[];O=[];B=[];cpuO=[];cpuB=[]
 for t in T:
  d=root/str(t);src=json.loads((d/'source.json').read_bytes());assert src['tick']==t
  assert src['nearIndices']<src['totalIndices'] and ((src['nearIndices']==0 and src['nearDraws']==0) if t==1983 else (src['nearIndices']>0 and src['nearDraws']>0))
  baseline=records[(t,'A1')]
  assert src['owner']==baseline[0] and len(src['rows'])==int(baseline[-1].split(',')[1])
  modes=[m for t0,_,m,*_ in matches if int(t0)==t]
  expected=['A1','O1','B1','B2','O2','A2'] if T.index(t)%2==0 else ['B1','O1','A1','A2','O2','B2']
  assert modes==expected
  c={};z={};ms={}
  for m in M:
   owner,cpu,gpu,ch,dh,dr=records[(t,m)]
   assert owner==src['owner'] and dr==baseline[-1] and math.isfinite(cpu+gpu) and cpu>0 and gpu>0
   c[m]=(d/(m+'.bgra')).read_bytes();z[m]=(d/(m+'.depth')).read_bytes()
   assert len(c[m])==len(z[m])==986*455*4 and H(c[m])==ch and H(z[m])==dh
   ms[m]={'cpuMs':cpu,'gpuMs':gpu}
  pairs={}
  for a,b in itertools.combinations(M,2):
   rgb,alpha=diff(c[a],c[b]);depth=diff(z[a],z[b])[0]
   pairs[a+'-'+b]={'colorPixelDiff':rgb,'alphaPixelDiff':alpha,'depthPixelDiff':depth}
   all_color&=rgb==0;all_alpha&=alpha==0;all_depth&=depth==0
  # Same candidate owner, same immutable source and texture objects for
  # OFF vs ON. Original A/A captures quantify unmodified baseline variation.
  if t!=0 and src['nearIndices']>0:
   aNoise.append(abs(ms['A1']['gpuMs']-ms['A2']['gpuMs']))
   oNoise.append(abs(ms['O1']['gpuMs']-ms['O2']['gpuMs']))
   for off,on in [('O1','B1'),('O2','B2')]:
    p,q=ms[off],ms[on];O.append(p['gpuMs']);B.append(q['gpuMs']);cpuO.append(p['cpuMs']);cpuB.append(q['cpuMs'])
    pairGpu.append(q['gpuMs']-p['gpuMs']);pairCPU.append(q['cpuMs']-p['cpuMs'])
  result.append({'tick':t,'owner':src['owner'],'nearTriangles':src['nearIndices']//3,'allFacadeTriangles':src['totalIndices']//3,'sourceKey':src['sourceKey'],'drawCounts':baseline[-1],'allPairs':pairs,'timing':ms})
 save=-statistics.median(pairGpu);noise=max(statistics.median(aNoise),statistics.median(oNoise))
 improvement95=p95(O)-p95(B)
 # This is intentionally a small diagnostic, not full performance release.
 # Demand directional benefit larger than same-packet observed variability,
 # ≥0.25ms median+p95 GPU gain and no CPU p95 regression. No image waiver.
 timing=save>=.25 and save>noise and improvement95>=.25 and p95(cpuB)<=p95(cpuO)
 receipt={'strictColorAllPairsExact':all_color,'strictDepthAllPairsExact':all_depth,'strictAlphaAllPairsExact':all_alpha,
          'timingDiagnosticPass':timing,'candidateQualifiedForFurtherTesting':all_color and all_depth and all_alpha and timing,
          'actualOffscreen':True,'actualDisplayed':False,'physicalDevice':False,'productQualified':False,
          'warmupTickExcludedFromTiming':0,'actualZeroNearNegativeTickExcludedFromGain':1983,'offOnPairedDeltaGpuMs':pairGpu,'offOnPairedDeltaCpuMs':pairCPU,'medianPairedGpuSavedMs':save,'medianBaselineGpuAbsoluteRepeatMs':statistics.median(aNoise),'medianOffGpuAbsoluteRepeatMs':statistics.median(oNoise),'offGpuP95Ms':p95(O),'onGpuP95Ms':p95(B),'offCpuP95Ms':p95(cpuO),'onCpuP95Ms':p95(cpuB),'samples':result}
 (root/'comparison.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
 print('NEAR_OPAQUE_DIAGNOSTIC',json.dumps(receipt,sort_keys=True))
 if not receipt['candidateQualifiedForFurtherTesting']:raise SystemExit(2)
def selftest():
 w=lambda a:struct.pack('<'+'I'*len(a),*a)
 assert diff(w([0xff000101,0xff000000]),w([0xff000101,0xff000000]))==(0,0)
 assert diff(w([0xff000101,0xff000000]),w([0xff000100,0xfe000000]))==(2,1)
 assert p95(list(range(1,21)))==19
 print('NEAR_OPAQUE_EXACT_COMPARATOR_SELFTEST_PASS')
if __name__=='__main__':
 if sys.argv[1:]==['--selftest']:selftest()
 else:main()
