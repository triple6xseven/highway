#!/usr/bin/env python3
"""Exact scratch overlays only. Never edit the selected base or original materializers."""
from pathlib import Path
import hashlib,json,re,sys
base,dual,academy,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists();here=Path(__file__).parent
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();plan=json.loads((here/'GRAPH.json').read_bytes())
def load(p):return {x.name:x.read_bytes()for x in p.glob('*.swift')}
def hashes(d):return {k:H(v)for k,v in d.items()}
b,d,a=load(base),load(dual),load(academy);assert len(b)==plan['baseLeaves']==460 and H(C(hashes(b)))==plan['baseGraph'];assert hashes(d)==plan['dualLeaves'] and hashes(a)==plan['academyLeaves'];marker=b'#if HIGHWAY_NATIVE_SWITCHBACK_SOURCE';assert a['GroundedPassSession.swift'].count(marker)==1
candidate={**d,'Academy.swift':a['Academy.swift'],'GroundedPassSession.swift':d['GroundedPassSession.swift']+b'\n'+a['GroundedPassSession.swift'][a['GroundedPassSession.swift'].index(marker):]}
def exact_patch(raw,patch):
    src=raw.splitlines(keepends=True);diff=patch.splitlines(keepends=True);assert diff[0].startswith(b'--- a/') and diff[1].startswith(b'+++ b/');out=[];cursor=0;i=2
    while i<len(diff):
        m=re.fullmatch(rb'@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@[^\n]*\n',diff[i]);assert m,diff[i];start=int(m[1])-1;n=int(m[2] or 1);newstart=int(m[3])-1;nn=int(m[4] or 1);assert start>=cursor;out+=src[cursor:start];cursor=start;assert len(out)==newstart;i+=1;read=write=0
        while i<len(diff) and not diff[i].startswith(b'@@'):
            op,body=diff[i][:1],diff[i][1:];assert op in [b' ',b'+',b'-'];
            if op!=b'+':assert cursor<len(src) and src[cursor]==body,(i,body,src[cursor]);cursor+=1;read+=1
            if op!=b'-':out.append(body);write+=1
            i+=1
        assert (read,write)==(n,nn)
    out+=src[cursor:];return b''.join(out)
for name,spec in plan['patches'].items():
    old=candidate.get(name,b[name]);patch=(here/'patches'/(name+'.patch')).read_bytes();assert H(old)==spec['inputSHA256'] and H(patch)==spec['patchSHA256'];new=exact_patch(old,patch);assert H(new)==spec['outputSHA256'];candidate[name]=new
assert hashes(candidate)==plan['overlayLeaves'];combined={**b,**candidate};assert len(combined)==plan['composedLeaves'] and H(C(hashes(combined)))==plan['composedSourceGraph'];out.mkdir()
for name,data in candidate.items():(out/name).write_bytes(data)
assert hashes(load(base))==hashes(b) and hashes(load(dual))==hashes(d) and hashes(load(academy))==hashes(a)
print('HIGHWAY_FREE_RIDE_EXACT_SOURCE_OVERLAY_PASS',plan['composedSourceGraph'],plan['composedLeaves'],'productActivation=false')
