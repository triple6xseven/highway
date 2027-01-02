#!/usr/bin/env python3
"""Composition of two disjoint independently qualified source projections."""
from pathlib import Path
import hashlib,json,sys
assert __debug__
base,violet,diag,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def roster(p):
 r={x.name:H(x.read_bytes())for x in p.glob('*.swift') if x.is_file()and not x.is_symlink()};assert len(r)==len(list(p.iterdir()));return r
b,v,d=map(roster,[base,violet,diag])
assert len(b)==443 and H(C(b))=='2f8fdc2845c85de4d01c641d1b1312dfd40b0a13c600dd7b84027303738e4a8a'
assert len(v)==450 and H(C(v))=='05e27495d3e1fc12595396423a2c6eac2274031c1d498f74bc1dcdcba273ee44'
assert len(d)==444 and H(C(d))=='2d0a7d14156dc286fa2af167e0857009cf4fe13138f05210c45aa32dc5f30970'
vs={n for n in v if v[n]!=b.get(n)};ds={n for n in d if d[n]!=b.get(n)}
assert len(vs)==18 and len(ds)==6 and vs.isdisjoint(ds)
assert set(b)<=set(v)&set(d)
out.mkdir()
for n in sorted(set(b)|vs|ds):(out/n).write_bytes((violet/n if n in vs else diag/n if n in ds else base/n).read_bytes())
r=roster(out);assert len(r)==451 and H(C(r))=='a532b4d96a793803e33370754461887e68b56e2889ac9e2079bc118a0effe42d'
assert all(r[n]==v[n] for n in v if n not in ds) and all(r[n]==d[n] for n in d if n not in vs)
# The existing deployed-compatible receiver permits only its existing
# top-level City keys. Keep the new typed evidence inside diagnostics, a
# shared helper used by the actual controller and independent host wire test.
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
f=out/'CityRenderFailureEvidence.swift';s=f.read_text()
s=exact(s,'    // Called only after the actual source-bound first presentation permit is','    func attaching(to payload:[String:Any])throws->[String:Any] {\n        guard let last else{return payload}\n        var result=payload\n        result["cityRenderFailure"]=try JSONSerialization.jsonObject(with:JSONEncoder().encode(last))\n        return result\n    }\n    // Called only after the actual source-bound first presentation permit is');f.write_text(s)
f=out/'CityAsterionProductController.swift';s=f.read_text()
s=exact(s,'            let payload=try JSONSerialization.jsonObject(with:data)','            guard let basePayload=try JSONSerialization.jsonObject(with:data) as? [String:Any] else{throw CityHeliosRenderFailureX43.invalidSharedReceipt}\n            let payload=try renderFailure.attaching(to:basePayload)')
s=exact(s,'            if let failure=renderFailure.last,let bytes=try? JSONEncoder().encode(failure),let obj=try? JSONSerialization.jsonObject(with:bytes){report["cityRenderFailure"]=obj}\n','');f.write_text(s)
r=roster(out);assert len(r)==451 and H(C(r))=='93fdc7529d72c942fdd3abca3ec6173c7e9df73b44dcdd6f7196f659762b1e1d' and {n for n in r if r[n]!=(v.get(n) if n in vs else d.get(n) if n in ds else b.get(n))}=={'CityRenderFailureEvidence.swift','CityAsterionProductController.swift'}

print(json.dumps({'base':H(C(b)),'violet':H(C(v)),'diagnostics':H(C(d)),'candidate':H(C(r)),'violetOwners':sorted(vs),'diagnosticsOwners':sorted(ds)},sort_keys=True))
