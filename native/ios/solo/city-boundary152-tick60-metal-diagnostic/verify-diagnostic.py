#!/usr/bin/env python3
"""Eight actual raw captures, six strict pairs per tick; not qualification."""
from pathlib import Path
import hashlib,itertools,json,math,sys,struct
W,H=986,455
ARMS=('A1','A2','B1','B2');TICKS=(0,60)
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def compare_pair(a,b,t,left,right):
 ac,ad,asrc,am,ar=left;bc,bd,bsrc,bm,br=right
 col=[];alpha=0;maxrgb=0;depth=0
 for i in range(0,len(ac),4):
  x,y=ac[i:i+4],bc[i:i+4]
  if x!=y:
   col.append(i//4);alpha+=x[3]!=y[3];maxrgb=max(maxrgb,max(abs(x[j]-y[j]) for j in (0,1,2)))
  if ad[i:i+4]!=bd[i:i+4]:depth+=1
 samples=[]
 for i in col[:64]:samples.append({'x':i%W,'y':i//W,'leftBGRA':list(ac[4*i:4*i+4]),'rightBGRA':list(bc[4*i:4*i+4])})
 return {'tick':t,'left':a,'right':b,'sameDomain':a[0]==b[0],'sourceBytesExact':asrc==bsrc,'sourceJSONExact':am==bm,'drawCountsExact':ar['drawCounts']==br['drawCounts'],'colorPixelsChanged':len(col),'alphaPixelsChanged':alpha,'depthWordsChanged':depth,'maxRGBLSB':maxrgb,'strictExact':ac==bc and ad==bd and asrc==bsrc and am==bm and ar['drawCounts']==br['drawCounts'],'changedColorSamples':samples}

def verify(p):
 raw=(p/'actual-commands.json').read_bytes();q=json.loads(raw);assert len(q)==8
 expected=[(arm,tick) for arm in ARMS for tick in TICKS];assert [(r['arm'],r['tick']) for r in q]==expected
 frames={};sources={}
 for r,(arm,tick) in zip(q,expected):
  k=f'{arm}-{tick}';assert r['capture']==k and r['domain']==('48' if arm[0]=='A' else '49') and math.isfinite(r['gpuMs']) and r['gpuMs']>0
  assert len(r['drawCounts'])==17 and all(type(v) is int and v>=0 for v in r['drawCounts'])
  color=(p/(k+'.bgra')).read_bytes();depth=(p/(k+'.depth')).read_bytes();source=(p/(k+'.source.bin')).read_bytes();meta=(p/(k+'.source.json')).read_bytes();j=json.loads(meta)
  assert len(color)==len(depth)==W*H*4 and sha(color)==r['bgraSHA256'] and sha(depth)==r['depthSHA256'] and sha(source)==r['sourceSHA256']==j['sourceDigest'] and j['tick']==tick
  assert sum(1 for v, in struct.iter_unpack('<I',color) if v&0xffffff)>W*H//4
  assert all(math.isfinite(v) and 0<=v<=1 for v, in struct.iter_unpack('<f',depth)) and any(v<1 for v, in struct.iter_unpack('<f',depth))
  frames[(arm,tick)]=(color,depth,source,meta,r)
  sources[k]={'sourceSHA256':sha(source),'sourceJSONSHA256':sha(meta),'bgraSHA256':sha(color),'depthSHA256':sha(depth),'drawCounts':r['drawCounts']}

 pairs=[compare_pair(a,b,t,frames[(a,t)],frames[(b,t)]) for t in TICKS for a,b in itertools.combinations(ARMS,2)];assert len(pairs)==12
 summary={}
 for t in TICKS:
  rows=[r for r in pairs if r['tick']==t]
  same=[r for r in rows if r['sameDomain']];cross=[r for r in rows if not r['sameDomain']]
  if any(not(r['sourceBytesExact'] and r['sourceJSONExact'] and r['drawCountsExact']) for r in rows):classification='source-or-draw-identity-failed'
  elif any(not r['strictExact'] for r in same):classification='same-domain-render-instability-observed'
  elif any(not r['strictExact'] for r in cross):classification='cross-domain-difference-observed-no-causal-proof'
  else:classification='exact-in-bounded-controls-prior-failure-not-erased'
  summary[str(t)]={'classification':classification,'sameDomainStrictExact':all(r['strictExact'] for r in same),'crossDomainStrictExact':all(r['strictExact'] for r in cross)}
 return {'schema':'city152-tick60-metal-diagnostic-v1','actualDiagnosticCommands':8,'actualInitialGateExtra':1,'actualOffscreen':True,'actualDrawable':False,'actualPhysicalDevice':False,'actualCommandReceiptSHA256':sha(raw),'frames':sources,'comparisons':pairs,'summary':summary,'strictAllPairsExact':all(r['strictExact'] for r in pairs),'previousFailedFullGateStillUnqualified':True,'toleranceWaived':False,'productActivation':False,'productQualification':False}
if __name__=='__main__':
 p,out=map(Path,sys.argv[1:]);assert not out.exists();r=verify(p);out.write_bytes(canon(r));print('CITY152_TICK60_DIAGNOSTIC_COMPARISON_COMPLETE pairs=12 strictExact='+str(r['strictAllPairsExact']).lower()+' tick0='+r['summary']['0']['classification']+' tick60='+r['summary']['60']['classification']+' productQualification=false')
