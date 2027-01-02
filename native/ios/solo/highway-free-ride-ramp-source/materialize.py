#!/usr/bin/env python3
"""Reconstruct bounded r5 on exact #95 r4 private source only; never edit base/previous overlay."""
from pathlib import Path
import hashlib,json,re,sys
base,prior,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists();here=Path(__file__).parent
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();plan=json.loads((here/'GRAPH.json').read_bytes())
load=lambda p:{x.name:x.read_bytes()for x in p.glob('*.swift')};hashes=lambda d:{k:H(v)for k,v in d.items()}
b=load(base);old=load(prior);assert H(C(hashes(b)))==plan['baseGraph'] and hashes(old)==plan['priorOverlayLeaves'] and H(C(hashes({**b,**old})))==plan['priorSourceGraph']
def exact_patch(raw,patch):
 src=raw.splitlines(keepends=True);diff=patch.splitlines(keepends=True);assert diff[0].startswith(b'--- a/') and diff[1].startswith(b'+++ b/');out=[];cursor=0;i=2
 while i<len(diff):
  m=re.fullmatch(rb'@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@[^\n]*\n',diff[i]);assert m;start=int(m[1])-1;n=int(m[2]or 1);newstart=int(m[3])-1;nn=int(m[4]or 1);assert start>=cursor;out+=src[cursor:start];cursor=start;assert len(out)==newstart;i+=1;read=write=0
  while i<len(diff)and not diff[i].startswith(b'@@'):
   op,body=diff[i][:1],diff[i][1:];assert op in [b' ',b'+',b'-']
   if op!=b'+':assert cursor<len(src)and src[cursor]==body,(i,body);cursor+=1;read+=1
   if op!=b'-':out.append(body);write+=1
   i+=1
  assert(read,write)==(n,nn)
 out+=src[cursor:];return b''.join(out)
new=dict(old)
for name,pin in plan['patches'].items():
 source=old if pin['inputOwner']=='priorOverlay' else b;assert (name in old)==(pin['inputOwner']=='priorOverlay')
 patch=(here/'patches'/(name+'.patch')).read_bytes();assert H(source[name])==pin['inputSHA256'] and H(patch)==pin['patchSHA256'];raw=exact_patch(source[name],patch);assert H(raw)==pin['outputSHA256'];new[name]=raw
assert hashes(new)==plan['overlayLeaves'];combined={**b,**new};assert len(combined)==plan['composedLeaves']and H(C(hashes(combined)))==plan['composedSourceGraph'];out.mkdir()
for name,raw in new.items():(out/name).write_bytes(raw)
print('FREE_RIDE_BOUNDED_RAMP_EXACT_SOURCE_GRAPH_PASS',plan['composedSourceGraph'],'leaves',len(combined),'productActivation=false')
assert hashes(load(base))==hashes(b) and hashes(load(prior))==plan['priorOverlayLeaves']
