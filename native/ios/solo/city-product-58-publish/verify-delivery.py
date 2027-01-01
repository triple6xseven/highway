"""Authenticated package content and delivery identity checks."""
from pathlib import Path
import hashlib,json,sys,zipfile
p=Path(sys.argv[1]);sha=lambda b:hashlib.sha256(b).hexdigest()
with zipfile.ZipFile(p) as z:
 assert len(z.namelist())==len(set(z.namelist()))==122 and z.testzip() is None
 r={n:{'size':len(z.read(n)),'sha256':sha(z.read(n))}for n in z.namelist()}
 leaf=sha((json.dumps(r,sort_keys=True,separators=(',',':'))+'\n').encode())
 assert leaf=='20c325bca4f410b1873dc6e82c0139e045092bd26458d4445176ac0873179ede'
 actual=sha(p.read_bytes());delivered='ccfa3507dcd68d36fd5f387414fa1e519bd689a9e0cac51c38c1cfa91d6bb2d1'
 print(f'BUILD58_DELIVERY_LEAVES_PASS sameContent=true wholeZipIdentical={actual==delivered} leafInventorySHA={leaf} ipaSHA={actual} chatIPA_SHA={delivered} physicalDevice=false')
 (p.parent/'DELIVERY-RECEIPT.json').write_text(json.dumps({'sameContent':True,'leaves':122,'leafInventorySHA':leaf,'artifactIPA_SHA':actual,'chatIPA_SHA':delivered,'wholeZipIdentical':actual==delivered,'physicalDevice':False},sort_keys=True,indent=2)+'\n')
