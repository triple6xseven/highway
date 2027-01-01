#!/usr/bin/env python3
"""Source-only composition of authenticated Health/Send graph and Tidal three owners.

Never touch the input checkout/graph; no compiler, network, signing or IPA.
The output contains only selected Swift sources. The receipt is external.
"""
import ast, hashlib, json, os, re, subprocess, sys, tempfile
from pathlib import Path
BASE='223a4d1c1421b2d2d364107b771a05109b218584e204c502b1a42e49881e7ce7'
FINAL='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
COUNT=345
OWNERS={
 'TidalDistrictMesh.swift':('cc8b81449a92189fb858c1534403acdf0c331ae0d77081a96a90ba7b56e87706','1d000e039601a783e36c9bcbb177fb3d20b1180f3212995bc6faaaeadb2d9ce7'),
 'TidalWorldSurface.swift':('39516c9175351a8d6208d710bce96b1620a82febb9ae00de897fda2fee9d1807','86a3648cb7fc76e50a8c20d48b20b0b388bb829821e350a93978d2bbd903b983'),
 'TidalSportSession.swift':('ef7d51788acf0675a28dd5700643ee1ae923b8eb006b9d26181c702307858153','0f240ab1f6f13959fa9f3059d5bad7a14bc62f4b4a9d226afbc477f95decf0ec'),
}
PATCH={
 'overlay.py':'abb4eebf6803856cba2815d2d62e6343b686e3be9f71c084da5ab545e8b4a871',
 'diagnostics.py':'570f33a2df9068aac663e1be523fea533716167cd4bbbbf3852ee0378fb3e54d',
 'SoilApron.swift.txt':'c4c8b8e61a658ecc922c4b642356bc143ecff1a9b92a6573fea2ba2164f74087',
}
HEALTH_RECEIPT='fa1c16c75659066e04dacd3895e336c9a2c74f12ac2e07874ae2e74adf85c5bc'
OLD_MAC='a5c1e2c4cb65ebaee63c59bee7ed00b2e2fdf0ac27477dcdbab63c7b85861bc7'
RAW_MAC='9a47bb6ac476f9bab75b47d82075598a36b0ae77661ce87856b1a1f001f2ae8b'
OLD_GLOW='5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94'
ROUTE='CityRouteStopEvidence.swift'
SEAMS={
 'native/ios/city-lab/app/helios-product-appearance-x44/ExpectedCombinedGraph.v1.json':'8bae71138b08edbc71d622aff894661007008f455418498df7a9392b59dee5c1',
 'native/ios/solo/city-stage-latency/apple-profile.py':'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29',
 'native/ios/solo/product-package/integrated-gpu.py':'d25d4fba1a180ba7dffbd128b00b1f71e3689d71a9b741beb8510e58de599eaf',
 'native/ios/solo/city-product-57/apple/apple-scope48.py':'3e40831f8fde1bc44b227a0cfb9fc0f58a134eae75859b25b71371d4fe9971ef',
}
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(v):return (json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def assert_active():
 if not __debug__:raise SystemExit('must run with assertions enabled')
def pin(p,h):
 assert p.is_file() and not p.is_symlink(),p
 b=p.read_bytes()
 assert sha(b)==h,(p,sha(b),h)
 return b
def inventory(files):return {n:sha(b) for n,b in files.items()}
def graph(p,expected):
 assert p.is_dir() and not p.is_symlink(),p
 paths=list(p.iterdir())
 assert len(paths)==COUNT and all(q.suffix=='.swift' and q.is_file() and not q.is_symlink() for q in paths),p
 files={q.name:q.read_bytes() for q in paths}
 assert sha(canon(inventory(files)))==expected,(p,sha(canon(inventory(files))),expected)
 return files
def mac_roster(repo,owner):
 paths=list(SEAMS)
 original=json.loads(pin(owner/paths[0],SEAMS[paths[0]]))['candidate']
 names={r['name'] for r in original}
 assert len(original)==len(names)==192
 p,g,a=[pin(repo/r,SEAMS[r]).decode() for r in paths[1:]]
 excluded=ast.literal_eval(re.search(r'^EXCLUDED=(\{[^\n]+\})$',g,re.M).group(1))
 assert excluded<=names
 additional=set(re.search(r'additional=set\("([^"]+)"\.split\(\)\)',p).group(1).split())
 append=ast.literal_eval(re.search(r'include=\(names-build\.gpu\.EXCLUDED\)\|additional\|(\{[^}]+\})',a).group(1))
 selected=(names-excluded)|additional|append
 assert len(selected)==215 and ROUTE in selected
 return selected
def prove(repo,owner,old,new,healthreceipt):
 o,n=inventory(old),inventory(new)
 assert set(o)==set(n) and sha(canon(o))==BASE and sha(canon(n))==FINAL
 assert {k for k in o if o[k]!=n[k]}==set(OWNERS)
 assert all((o[k],n[k])==v for k,v in OWNERS.items())
 receipt=json.loads(pin(healthreceipt,HEALTH_RECEIPT))
 assert receipt['finalGraph']==BASE and receipt['sources']==COUNT
 for k,v in receipt['changedExistingOwners'].items(): assert o[k]==n[k]==v['after']
 for k,v in receipt['addedSource'].items(): assert o[k]==n[k]==v
 assert o['CityX44StreetPlacements.swift']==n['CityX44StreetPlacements.swift']==OLD_GLOW
 assert receipt['normalizedMacInventorySHA256']==OLD_MAC and receipt['rawHealthLogMacInventorySHA256']==RAW_MAC
 selected=mac_roster(repo,owner)
 assert selected<=set(n) and not selected&set(OWNERS)
 raw={k:n[k] for k in selected}
 assert raw=={k:o[k] for k in selected} and sha(canon(raw))==RAW_MAC
 # Recreate the prior qualified City inventory: do not normalize render inputs.
 # The only removal is a proven appended diagnostic struct used by no other
 # selected source. Tidal owners are outside the 215-source City roster.
 trail=pin(repo/'native/ios/solo/city-copy-health-trail/CityRouteStopTrail.swift.txt',receipt['routeAppendedDiagnosticSHA256'])
 assert new[ROUTE].endswith(trail)
 assert n[ROUTE]==receipt['routeFullSHA256'] and sha(new[ROUTE][:-len(trail)])==receipt['routeOriginalSHA256']
 assert [k for k in sorted(selected) if b'CityRouteStopTrail' in new[k]]==[ROUTE]
 assert not any(b'NativeRideLogSend' in new[k] or b'NativeRideLogWire' in new[k] for k in selected)
 normalized=dict(raw);normalized[ROUTE]=receipt['routeOriginalSHA256']
 assert sha(canon(normalized))==OLD_MAC
 return {'base':BASE,'finalGraph':FINAL,'sources':COUNT,'untouchedLeaves':COUNT-len(OWNERS),
   'changedExistingOwners':{k:{'before':o[k],'after':n[k]} for k in sorted(OWNERS)},
   'healthSendProjectionSHA256':HEALTH_RECEIPT,'stockGlowSHA256':OLD_GLOW,
   'identicalRawCityMacSourceInputs':len(selected),'rawCityMacInventorySHA256':RAW_MAC,
   'normalizedCityMacInventorySHA256':OLD_MAC,'newTidalOwnerInCityRoster':False,
   'actualNewGPUQualification':False,'actualNewAppleSDKLink':False,'productActivation':False,'noIPA':True}
def safe_output(p,repo,owner,base):
 p=p.absolute()
 assert not p.exists() and not p.is_symlink() and p.parent.is_dir(),p
 p=p.resolve()
 assert all(r.resolve()!=p and r.resolve() not in p.parents for r in (repo,owner,base)),p
 return p
def compose(repo,owner,base,out,healthreceipt,receiptout):
 out=safe_output(out,repo,owner,base)
 receiptout=safe_output(receiptout,repo,owner,base)
 assert out!=receiptout and out not in receiptout.parents and receiptout not in out.parents
 old=graph(base,BASE);patch=repo/'native/ios/solo/tidal-outskirts-source'
 for n,h in PATCH.items():pin(patch/n,h)
 with tempfile.TemporaryDirectory() as t:
  t=Path(t)
  subprocess.run([sys.executable,'-B',patch/'overlay.py',base/'TidalDistrictMesh.swift',t/'TidalDistrictMesh.swift',base/'TidalWorldSurface.swift',t/'TidalWorldSurface.swift'],check=True)
  subprocess.run([sys.executable,'-B',patch/'diagnostics.py',base/'TidalSportSession.swift',t/'TidalSportSession.swift'],check=True)
  generated={k:pin(t/k,v[1]) for k,v in OWNERS.items()}
 new=dict(old);new.update(generated)
 receipt=prove(repo,owner,old,new,healthreceipt)
 out.mkdir()
 for k,b in new.items():(out/k).write_bytes(b)
 assert graph(out,FINAL)==new and graph(base,BASE)==old
 receiptout.write_bytes(canon(receipt))
 return receipt
if __name__=='__main__':
 assert_active();assert len(sys.argv)==7,'REPO OWNER HEALTH_SEND_GRAPH NEW_GRAPH HEALTH_RECEIPT NEW_RECEIPT'
 receipt=compose(*map(Path,sys.argv[1:]))
 print('TIDAL_HEALTH_SEND_COMPOSE_PASS '+canon(receipt).decode().strip())
