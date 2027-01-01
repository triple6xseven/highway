#!/usr/bin/env python3
"""Independent 345->346 private graph with compile-flagged observer only."""
from pathlib import Path
import hashlib,json,sys,subprocess
H=lambda b:hashlib.sha256(b).hexdigest()
def digest(files):return H((json.dumps({n:H(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
base,out=map(Path,sys.argv[1:]);assert not out.exists()
files={p.name:p.read_bytes() for p in base.iterdir()}
pin='223a4d1c1421b2d2d364107b771a05109b218584e204c502b1a42e49881e7ce7'
assert len(files)==345 and digest(files)==pin and all(n.endswith('.swift') for n in files)
here=Path(__file__).parent
overlay=here/'CityAsterionProductController.send59.shadow.swift.txt'
subprocess.run([sys.executable,str(here/'overlay.py'),str(base/'CityAsterionProductController.swift'),str(overlay)],check=True)
owner='CityAsterionProductController.swift';helper='CityLateFrameShadow.swift'
assert H(files[owner])=='97e2016bcb66ef4bc784e86c206296031fbf71e4ef180a3c6a53df2380302027'
assert helper not in files
before=dict(files);files[owner]=overlay.read_bytes()
helperSource=here/(helper+'.txt') if (here/(helper+'.txt')).is_file() else here/helper
files[helper]=helperSource.read_bytes()
assert len(files)==346 and [n for n in before if before[n]!=files[n]]==[owner]
# The observer is wholly inactive without qualification/host flags.
assert files[helper].startswith(b'#if HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW || HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW_HOST\n')
assert files[helper].endswith(b'#endif\n')
stripped=[];hidden=False
for line in files[owner].splitlines(keepends=True):
 if line.strip()==b'#if HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW':
  assert not hidden;hidden=True
 elif hidden and line.strip()==b'#endif':hidden=False
 elif not hidden:stripped.append(line)
assert not hidden
restored={n:b for n,b in files.items() if n!=helper};restored[owner]=b''.join(stripped)
assert restored==before and digest(restored)==pin
out.mkdir();[(out/n).write_bytes(b) for n,b in files.items()]
receipt={'base':pin,'privateGraph':digest(files),'sources':len(files),'untouchedExistingSources':344,
         'changedController':{'before':H(before[owner]),'after':H(files[owner])},'addedObserverSHA256':H(files[helper]),
         'flagOffRestoredSourceGraph':digest(restored),'flagOffRestoredSourceCount':len(restored),
         'networkPathUnchanged':True,'actualSchedulerUnchanged':True,'productActivated':False,'AppleSDKVerified':False}
print(json.dumps(receipt,sort_keys=True))
(here/'HealthSendShadowGraph.json').write_text(json.dumps(receipt,sort_keys=True)+'\n')
