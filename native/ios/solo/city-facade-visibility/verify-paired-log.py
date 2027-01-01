#!/usr/bin/env python3
"""Check real paired Apple stdout. No generated/host-only log is evidence.
Perf admission fails unless actual candidate GPU p95 and paired median
improve, with CPU p95 not regressing. This is intentionally conservative.
"""
from pathlib import Path
import math,sys,re
def need(test,msg):
 if not test:raise RuntimeError(msg)
lines=Path(sys.argv[1]).read_text().splitlines()
def table(prefix):
 return [dict(re.findall(r'(\w+)=([^\s]+)',line)) for line in lines if line.startswith(prefix+' ')]
def integer(r,k):return int(r[k])
def val(r,k):return float(r[k])
def eq(a,b):return math.isclose(a,b,abs_tol=1e-8,rel_tol=1e-9)
results=table('ASHLEY_CITY_FACADE_RESULT');pairs=table('ASHLEY_CITY_FACADE_PAIR');cmd=table('ASHLEY_CITY_FACADE_COMMAND')
need(len(results)==1 and len(pairs)>=20 and len(cmd)==4*len(pairs),'complete real route')
r=results[0];need(r['actualDrawable']==r['physicalDevice']=='false','offscreen only')
need({'188','189','170','169','168','167','149','148'}=={p['owner'] for p in pairs},'all physical owners')
need(int(pairs[0]['tick'])==0 and int(pairs[-1]['tick'])==11262 and all(int(a['tick'])<int(b['tick']) for a,b in zip(pairs,pairs[1:])),'complete actual chronological route')
need(all(integer(p,k)==0 for p in pairs for k in ('AADepth','AAColor','BBDepth','BBColor','ABDepth','ABColor','AB2Depth','AB2Color')),'every word exact')
gFull=[];gCull=[];cFull=[];cCull=[];gDelta=[];cDelta=[];aaNoise=[];bbNoise=[]
fullI=cullI=fullDraw=cullDraw=dynamic=0;reduced=0
for i,p in enumerate(pairs):
 rows=cmd[4*i:4*i+4]
 expected=['full','culled','culled','full'] if i%2==0 else ['culled','full','full','culled']
 need([q['variant'] for q in rows]==expected and all(q['tick']==p['tick'] and q['owner']==p['owner'] for q in rows),'actual ABBA/BAAB commands')
 for q in rows:
  start,end=val(q,'gpuStart'),val(q,'gpuEnd')
  need(math.isfinite(start) and math.isfinite(end) and end>start>0 and eq(val(q,'gpuMS'),1000*(end-start)),'actual GPU command timestamps')
  need(math.isfinite(val(q,'cpuEncodeMS')) and val(q,'cpuEncodeMS')>=0,'actual CPU encode')
 a,b=([q for q in rows if q['variant']==label] for label in ('full','culled'))
 ni=integer(a[0],'submittedIndices');ci=integer(b[0],'submittedIndices')
 nd=integer(a[0],'facadeDraws');cd=integer(b[0],'facadeDraws')
 need(0<ci<=ni and ci%3==ni%3==0 and all(integer(q,'baselineIndices')==ni for q in rows),'same admitted original index stream')
 need(all(integer(q,'submittedIndices')==ni and integer(q,'facadeDraws')==nd for q in a) and all(integer(q,'submittedIndices')==ci and integer(q,'facadeDraws')==cd for q in b),'deterministic range counts')
 need((ni,ci,nd,cd)==tuple(integer(p,k) for k in ('fullIndices','culledIndices','fullDraws','culledDraws')),'pair count')
 fullI+=ni;cullI+=ci;fullDraw+=nd;cullDraw+=cd;reduced+=ci<ni
 need(integer(b[0],'dynamicChunksKept')==integer(b[1],'dynamicChunksKept'),'dynamic retention deterministic')
 dynamic+=integer(b[0],'dynamicChunksKept')
 g=[val(q,'gpuMS') for q in a];h=[val(q,'gpuMS') for q in b]
 c=[val(q,'cpuEncodeMS') for q in a];d=[val(q,'cpuEncodeMS') for q in b]
 for actual,k in [(sum(g)/2,'fullGPUms'),(sum(h)/2,'culledGPUms'),(sum(c)/2,'fullEncodeMS'),(sum(d)/2,'culledEncodeMS')]:need(eq(actual,val(p,k)),'paired mean '+k)
 gFull+=g;gCull+=h;cFull+=c;cCull+=d;gDelta.append((sum(h)-sum(g))/2);cDelta.append((sum(d)-sum(c))/2)
 aaNoise.append(abs(g[0]-g[1]));bbNoise.append(abs(h[0]-h[1]))
need(fullI>cullI and reduced>0 and dynamic>0,'nontrivial real candidate')
w,h=map(int,r['dimensions'].split('x'))
for k,v in [('samples',len(pairs)),('owners',8),('wordsComparedPerPlane',w*h*4*len(pairs)),
            ('AAMismatches',0),('BBMismatches',0),('ABMismatches',0),('sourceIndices',fullI),('candidateIndices',cullI),
            ('sourceDraws',fullDraw),('candidateDraws',cullDraw),('reducedViews',reduced),('dynamicChunksKept',dynamic)]:
 need(integer(r,k)==v,'aggregate '+k)
def q(xs,p):return sorted(xs)[math.ceil(len(xs)*p)-1]
for prefix,xs in [('fullGPU',gFull),('cullGPU',gCull),('fullCPU',cFull),('cullCPU',cCull)]:
 for perc in (.5,.95):need(eq(val(r,f'{prefix}{int(perc*100)}MS'),q(xs,perc)),'quantile '+prefix)
need(eq(val(r,'medianPairedGPUDeltaMS'),q(gDelta,.5)) and eq(val(r,'medianPairedCPUDeltaMS'),q(cDelta,.5)),'paired deltas')
need('ASHLEY_CITY_FACADE_VISIBILITY_PARITY_PASS actualAppleOffscreen=true actualPresented=false productEnabled=false noIPA=true' in lines,'terminal parity evidence')
print(f"ASHLEY_CITY_FACADE_LOG_PASS samples={len(pairs)} commands={len(cmd)} exactWordsPerPlane={w*h*4*len(pairs)} actualIndicesSaved={fullI-cullI} extraDraws={cullDraw-fullDraw} pairedGPUmedianDeltaMs={q(gDelta,.5)} pairedCPUmedianDeltaMs={q(cDelta,.5)} AAGPUMedianVariationMs={q(aaNoise,.5)} AAGPUP95VariationMs={q(aaNoise,.95)} BBGPUMedianVariationMs={q(bbNoise,.5)} actualOffscreen=true physicalDevice=false")
# Exact parity is necessary, not sufficient for activation. Reject any CPU
# p95 regression, any GPU p95 regression, or ambiguous median paired gain
# within the observed A/A GPU timing variation. No invented FPS claim.
gpuGain=-q(gDelta,.5)
passed=q(gCull,.95)<q(gFull,.95) and q(cCull,.95)<=q(cFull,.95) and gpuGain>q(aaNoise,.5)
print(f"ASHLEY_CITY_FACADE_PERFORMANCE_GATE {'PASS' if passed else 'REFUSED'} gpuMedianGainMs={gpuGain} baselineAAMedianVariationMs={q(aaNoise,.5)} gpuP95DeltaMs={q(gCull,.95)-q(gFull,.95)} cpuP95DeltaMs={q(cCull,.95)-q(cFull,.95)} physicalDeviceRequired=true productEnabled=false")
sys.exit(0 if passed else 2)
