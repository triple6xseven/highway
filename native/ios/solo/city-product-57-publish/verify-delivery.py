"""Authenticated package content and delivery identity checks."""
from pathlib import Path
import hashlib,json,sys,zipfile
p=Path(sys.argv[1]);sha=lambda b:hashlib.sha256(b).hexdigest()
with zipfile.ZipFile(p) as z:
 assert len(z.namelist())==len(set(z.namelist()))==122 and z.testzip() is None
 r={n:{'size':len(z.read(n)),'sha256':sha(z.read(n))} for n in z.namelist()}
 leaf=sha((json.dumps(r,sort_keys=True,separators=(',',':'))+'\n').encode())
 assert leaf=='6921e6672e1b31b5bc2c5f4ab9d4bcc5f4d871d6a3a2079406b3c09ff66716c5'
 actual=sha(p.read_bytes());delivered='c1fb88809365e5e47de96652d1ca8233ca2b5506f52acef434cb30e078186059'
 print(f'ASHLEY_BUILD57_DELIVERY_LEAVES_PASS sameContent=true wholeZipIdentical={actual==delivered} leafInventorySHA={leaf} ipaSHA={actual} chatIPA_SHA={delivered} physicalDevice=false')
 (p.parent/'DELIVERY-RECEIPT.json').write_text(json.dumps({'sameContent':True,'leaves':122,'leafInventorySHA':leaf,'artifactIPA_SHA':actual,'chatIPA_SHA':delivered,'wholeZipIdentical':actual==delivered,'physicalDevice':False},sort_keys=True,indent=2)+'\n')
