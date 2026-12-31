"""Verify actual scene/size receipts; summarize measured paired workload."""
from pathlib import Path
import math,json,struct,sys
MODES={'eco':(986,455),'sharp':(1120,518),'high':(1344,621),'eco2':(986,455)}
CAPTURE=[0,1909,3961,5874,8938,9120,10253,11262]
OWNERS=[189,188,170,169,168,167,149,148]
def pct(v,q):return sorted(v)[math.ceil(len(v)*q)-1]
def stats(samples):
 # Drop five render warmup samples uniformly; preserve full count and
 # report missing GPU timestamps rather than substituting CPU durations.
 v=[x for x in samples[5:] if isinstance(x,(int,float)) and math.isfinite(x) and x>0]
 return {'valid':len(v),'missing':len(samples[5:])-len(v),'p50Ms':pct(v,.5) if v else None,'p95Ms':pct(v,.95) if v else None,'maxMs':max(v) if v else None}
def verify(root):
 receipts={}
 for m,(w,h) in MODES.items():
  d=root/m;r=json.loads((d/'receipt.json').read_text())
  assert r['mode']==m and (r['width'],r['height'])==(w,h) and r['ticks']==11262 and r['owners']==OWNERS and r['actualOffscreen'] is True and r['physicalDevice'] is False
  assert [v['tick'] for v in r['samples']]==CAPTURE
  assert r['ticksRendered']==sorted(set(r['ticksRendered'])) and len(r['ticksRendered'])>30
  assert len(r['cpuMs'])==len(r['gpuMs'])==len(r['ticksRendered'])
  for c in r['samples']:
   b=(d/f"view-{c['tick']:05d}.png").read_bytes()
   assert b[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',b[16:24])==(w,h)
   assert all(len(c[key])==64 for key in ('colorSHA','depthSHA','poseSHA','materialSHA'))
   assert c['draws'][0]>0 and c['draws'][1]>0 and c['draws'][6]>0
  receipts[m]=r
 base=receipts['eco'];summary={}
 for m,r in receipts.items():
  assert r['ticksRendered']==base['ticksRendered'],'route render schedule differs'
  differences=[]
  for a,b in zip(base['samples'],r['samples']):
   assert (a['tick'],a['owner'],a['window'],a['poseSHA'],a['materialSHA'])==(b['tick'],b['owner'],b['window'],b['poseSHA'],b['materialSHA']),'physical/material source mismatch'
   if a['draws']!=b['draws']:differences.append(a['tick'])
  summary[m]={'pixels':r['width']*r['height'],'cpu':stats(r['cpuMs']),'gpu':stats(r['gpuMs']),'peakMetalBytes':r['peakMetalBytes'],'drawCountChangedTicks':differences}
  print('ASHLEY_CITY_RESOLUTION_SUMMARY mode='+m+' '+json.dumps(summary[m],sort_keys=True))
 (root/'summary.json').write_text(json.dumps(summary,indent=2,sort_keys=True)+'\n')
 print('ASHLEY_CITY_RESOLUTION_COMPARE_PASS modes=4 captures=32 exactRouteMaterial=true actualOffscreen=true physicalDevice=false noIPA=true')
def self_test():
 # Pure sample/timing comparator tests; no actual Metal evidence.
 assert stats([999]*5+[1,2,-1,3])=={'valid':3,'missing':1,'p50Ms':2,'p95Ms':3,'maxMs':3}
 assert stats([999]*5+[-1,-1])=={'valid':0,'missing':2,'p50Ms':None,'p95Ms':None,'maxMs':None}
 assert stats([999]*5+[float('nan'),0,5])['valid']==1
 print('ASHLEY_CITY_RESOLUTION_COMPARATOR_SELFTEST_PASS syntheticOnly=true')
if __name__=='__main__':
 if sys.argv[1]=='--self-test':self_test()
 else:verify(Path(sys.argv[1]))
