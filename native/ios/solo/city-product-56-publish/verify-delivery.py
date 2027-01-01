"""Prove all 121 content leaves match the file delivered to Ashley; zip compressor can vary."""
from pathlib import Path
import hashlib,json,sys,zipfile
p=Path(sys.argv[1]);sha=lambda b:hashlib.sha256(b).hexdigest()
with zipfile.ZipFile(p) as z:
 assert len(z.namelist())==len(set(z.namelist()))==121 and z.testzip() is None
 r={n:{'size':len(z.read(n)),'sha256':sha(z.read(n))} for n in z.namelist()}
 leaf=sha((json.dumps(r,sort_keys=True,separators=(',',':'))+'\n').encode())
 assert leaf=='ad0f8acd34b07e12708d6c7c069cf8d0a963b6777a4f3eef1389d0a525367088'
 actual=sha(p.read_bytes());delivered='3227752a6a85e43c9517a7f3c1a96b3ade146ae5627674f5c83936c03352871a'
 print(f'ASHLEY_BUILD56_DELIVERY_LEAVES_PASS sameContent=true wholeZipIdentical={actual==delivered} leafInventorySHA={leaf} ipaSHA={actual} chatIPA_SHA={delivered} physicalDevice=false')
 (p.parent/'DELIVERY-RECEIPT.json').write_text(json.dumps({'sameContent':True,'leaves':121,'leafInventorySHA':leaf,'artifactIPA_SHA':actual,'chatIPA_SHA':delivered,'wholeZipIdentical':actual==delivered,'physicalDevice':False},sort_keys=True,indent=2)+'\n')
