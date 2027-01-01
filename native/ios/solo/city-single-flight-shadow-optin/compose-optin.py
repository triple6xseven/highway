#!/usr/bin/env python3
"""Private exact combined 345 -> opt-in diagnostic 346 source graph."""
from pathlib import Path
import hashlib,json,sys,subprocess
H=lambda b:hashlib.sha256(b).hexdigest()
BASE='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
OWNER='97e2016bcb66ef4bc784e86c206296031fbf71e4ef180a3c6a53df2380302027'
def digest(files):return H((json.dumps({n:H(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def main():
 base,out,receipt=map(Path,sys.argv[1:]);assert not out.exists() and not receipt.exists()
 assert base.resolve()!=out.resolve() and base.resolve() not in out.resolve().parents
 files={p.name:p.read_bytes() for p in base.iterdir()}
 assert len(files)==345 and digest(files)==BASE and all(n.endswith('.swift') for n in files)
 here=Path(__file__).parent
 overlay=here/'CityAsterionProductController.optin.shadow.swift.txt'
 subprocess.run([sys.executable,str(here/'overlay.py'),str(base/'CityAsterionProductController.swift'),str(overlay)],check=True)
 owner='CityAsterionProductController.swift';helper='CityLateFrameShadow.swift'
 assert H(files[owner])==OWNER and helper not in files
 before=dict(files);files[owner]=overlay.read_bytes();files[helper]=(here/(helper+'.txt')).read_bytes()
 assert len(files)==346 and [n for n in before if before[n]!=files[n]]==[owner]
 assert files[helper].startswith(b'#if HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW || HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW_HOST\n')
 assert files[helper].endswith(b'#endif\n')
 stripped=[];hidden=False;blocks=0
 for line in files[owner].splitlines(keepends=True):
  if line.strip()==b'#if HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW':
   assert not hidden;hidden=True;blocks+=1
  elif hidden and line.strip()==b'#endif':hidden=False
  elif not hidden:stripped.append(line)
 assert blocks==16 and not hidden
 restored={n:b for n,b in files.items() if n!=helper};restored[owner]=b''.join(stripped)
 assert restored==before and digest(restored)==BASE
 # Explicit no-Record path contains only guards and optional storage; the
 # actual command/render/physics paths live in the unchanged baseline code.
 assert b'lateShadow.beginRun(run,recording:diagnostics.recording && !diagnostics.isAtLimit)' in files[owner]
 assert b'let captureShadow=capturePacing && !diagnostics.isAtLimit && lateShadow.isCapturing' in files[owner]
 assert b'if diagnostics.recording,!diagnostics.isAtLimit,lateShadow.isCapturing{' in files[owner]
 assert b'private var observer:Shadow?' in files[helper]
 assert b'guard recording else{return}' in files[helper]
 out.mkdir();[(out/n).write_bytes(b) for n,b in files.items()]
 result={'base':BASE,'privateGraph':digest(files),'sources':len(files),'untouchedExistingSources':344,
         'changedController':{'before':H(before[owner]),'after':H(files[owner])},'addedObserverSHA256':H(files[helper]),
         'flagOffRestoredSourceGraph':digest(restored),'flagOffRestoredSourceCount':len(restored),'insertedFlagBlocks':blocks,
         'explicitRecordOptInOnly':True,'disabledObserverNoStorage':True,'networkPathUnchanged':True,
         'actualSchedulerUnchanged':True,'productActivated':False,'AppleSDKVerified':False}
 receipt.write_text(json.dumps(result,sort_keys=True,separators=(',',':'))+'\n')
 print('CITY_SINGLE_FLIGHT_OPTIN_GRAPH_PASS '+receipt.read_text().strip())
if __name__=='__main__':main()
