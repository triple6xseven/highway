#!/usr/bin/env python3
"""Reconstruct exact #87 source overlays and two successive private candidates; no base or repository mutation."""
from pathlib import Path
import hashlib,json,re,sys
base,prior,out2,out3=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out2.exists()and not out3.exists();here=Path(__file__).parent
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
for stage,out in [('r2',out2),('r3',out3)]:
 spec=plan['stages'][stage];new=dict(old)
 for name,pin in spec['patches'].items():
  patch=(here/'patches'/stage/(name+'.patch')).read_bytes();assert H(old[name])==pin['inputSHA256'] and H(patch)==pin['patchSHA256'];raw=exact_patch(old[name],patch);assert H(raw)==pin['outputSHA256'];new[name]=raw
 assert hashes(new)==spec['overlayLeaves'];combined={**b,**new};assert len(combined)==spec['composedLeaves']and H(C(hashes(combined)))==spec['composedSourceGraph'];out.mkdir()
 for name,raw in new.items():(out/name).write_bytes(raw)
 print('FREE_RIDE_ADVANCE_EXACT_SOURCE_GRAPH_PASS',stage,spec['composedSourceGraph'],'leaves',len(combined),'productActivation=false');old=new
assert hashes(load(base))==hashes(b) and hashes(load(prior))==plan['priorOverlayLeaves']
