#!/usr/bin/env python3
"""Independent fail-closed source-only negative controls (no Apple commands)."""
from pathlib import Path
import tempfile,shutil,subprocess,sys
def main():
 base,graph,owner,prior,receipt,plan=map(lambda p:Path(p).resolve(),sys.argv[1:])
 here=Path(__file__).parent.resolve()
 with tempfile.TemporaryDirectory(prefix='shadow-negative-') as td:
  t=Path(td)
  count=0
  def refuse(name,script,*args):
   nonlocal count
   r=subprocess.run([sys.executable,'-B',str(here/script),*map(str,args)],capture_output=True)
   assert r.returncode!=0 and not (t/'out').exists() and not (t/'new-receipt.json').exists(),(name,r.stdout,r.stderr)
   count+=1;print('SOURCE_NEGATIVE_PASS',name)
  changed=t/'CityAsterionProductController.swift'
  changed.write_bytes((base/changed.name).read_bytes()+b'\n')
  refuse('changed controller','overlay.py',changed,t/'out')
  stale=t/'base';shutil.copytree(base,stale)
  n=stale/'UnifiedNativeModeApplication.swift';n.write_bytes(n.read_bytes()+b'\n')
  refuse('changed combined source leaf','compose-optin.py',stale,t/'out',t/'new-receipt.json')
  wrong=t/'candidate';shutil.copytree(graph,wrong)
  n=wrong/'CityLateFrameShadow.swift';n.write_bytes(n.read_bytes()+b'\n')
  refuse('changed helper','sdk-typecheck.py','--check-plan',base,wrong,owner,prior,receipt,t/'out')
  n=t/'prior.json';n.write_bytes(prior.read_bytes()+b'\n')
  refuse('changed prior combined flag plan','sdk-typecheck.py','--check-plan',base,graph,owner,n,receipt,t/'out')
  n=t/'receipt.json';n.write_bytes(receipt.read_bytes()+b'\n')
  refuse('changed opt-in graph receipt','sdk-typecheck.py','--check-plan',base,graph,owner,prior,n,t/'out')
  n=t/'sdk-plan.json';n.write_bytes(plan.read_bytes()+b'\n')
  # Fails plan identity before platform check or calling xcrun even on Mac.
  refuse('changed SDK plan before real command','sdk-typecheck.py','--typecheck',here,base,graph,owner,prior,receipt,n,t/'out')
  print('CITY_SINGLE_FLIGHT_OPTIN_SOURCE_NEGATIVES_PASS',count)
if __name__=='__main__':main()
