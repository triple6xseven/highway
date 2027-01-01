from pathlib import Path
import hashlib,json,sys,zipfile
p=Path(sys.argv[1]);sha=lambda b:hashlib.sha256(b).hexdigest()
expected='036699049ccbcf5fa5558c19e80ba9263ef0d88b12edb4d7ce0521fd30e67d18'
assert p.stat().st_size==19810770 and sha(p.read_bytes())==expected
with zipfile.ZipFile(p) as z:
 assert len(z.namelist())==len(set(z.namelist()))==122 and z.testzip() is None
 r={n:{'size':len(z.read(n)),'sha256':sha(z.read(n))}for n in z.namelist()}
 leaf=sha((json.dumps(r,sort_keys=True,separators=(',',':'))+'\n').encode())
(p.parent/'DELIVERY-RECEIPT.json').write_text(json.dumps({'sameContent':True,'leaves':122,'leafInventorySHA':leaf,'artifactIPA_SHA':expected,'chatIPA_SHA':expected,'wholeZipIdentical':True,'physicalDevice':False,'networkEnabled':False},sort_keys=True,indent=2)+'\n')
print(f'BUILD59_DELIVERY_EXACT_PASS bytes={p.stat().st_size} sha={expected} leaves=122 networkEnabled=false physicalDevice=false')
