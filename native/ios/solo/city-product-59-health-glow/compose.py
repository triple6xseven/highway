#!/usr/bin/env python3
"""Exact Build58-R2 copy-health + one separately qualified glow emission owner."""
from pathlib import Path
import hashlib,json,sys
H=lambda b:hashlib.sha256(b).hexdigest()
def digest(files):return H((json.dumps({n:H(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
base,candidate,receipt,out=map(Path,sys.argv[1:]);assert not out.exists()
files={p.name:p.read_bytes()for p in base.iterdir()};assert len(files)==344 and digest(files)=='7a4824b21c66fba0abe39f4fbdda6993a7a7ca5ecd4f96d25cdcafeae757ebd1'
assert H(receipt.read_bytes())=='02e1171f47a6950d4585be136337d28196ce7004af8c17ad941129b3106c53f1'
n='CityX44StreetPlacements.swift';assert H(files[n])=='5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94';b=candidate.read_bytes();assert H(b)=='3114892532f8baa1bf63cc25bbffba591de24a56a14ba4b3bfa701ce2f9e1052';files[n]=b
out.mkdir();[(out/k).write_bytes(v) for k,v in files.items()]
print(json.dumps({'base':'7a4824b21c66fba0abe39f4fbdda6993a7a7ca5ecd4f96d25cdcafeae757ebd1','graph':digest(files),'sources':len(files),'glowOwnerSHA':H(b),'glowHostReceipt':H(receipt.read_bytes()),'productScope':48,'noIPA':True},sort_keys=True))
