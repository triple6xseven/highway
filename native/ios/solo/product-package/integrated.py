"""Compose only the qualified 285-owner HUD graph and scoped parked repair."""
import hashlib,importlib.util,json,re,sys
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
REPAIR=HERE.parents[1]/'appearance/integration/paused-garage/parked-overlay.py'
REPAIR_SHA='27c11b99ab692cdba028c6bae53470510039bf6a4d326b01420b5b9a537e74f0'
BASE285='9c48c457be783c3a0e05523031a5170ee4649e3c55ea1143783e00c6e20787c9'
PINS={
 'CityPracticeStage.swift':'a008617d925a69ccf3aa5fd790236c7889b15132b693d0e0166ff512f004ad4a',
 'CityParkedTrafficAuthority.swift':'ba38aaf054af69efe723ca9588bd37076f3024b6292378c364eea90d4917bcb8',
 'CityX34PopulationMetalResources.swift':'49d92e2ad9ef9bffef48d2f1f2b79030be1f1786670a188e3ecb14a6acf96162',
}
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def transform(files):
 need(len(files)==285 and digest(files)==BASE285,'exact previously qualified HUD graph required')
 need(REPAIR.is_file() and not REPAIR.is_symlink() and sha(REPAIR.read_bytes())==REPAIR_SHA,'exact qualified parked repair drift')
 spec=importlib.util.spec_from_file_location('parking_repair',REPAIR);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 changes=dict(zip(PINS,(m.stage,m.parked,m.metal)))
 result=dict(files)
 for n,h in PINS.items():
  need(sha(files[n])==h,'integrated actual owner drift '+n)
  result[n]=changes[n](files[n].decode()).encode()
 need(set(result)==set(files) and {n for n in files if files[n]!=result[n]}==set(PINS),'unexpected owner/inventory change')
 need([n for n,b in result.items() if re.search(rb'(?m)^@main\b',b)]==['UnifiedNativeModeApplication.swift'],'single app entry')
 return result
def validate(files,expected):
 final=transform(files);need(digest(final)==expected,'repaired final graph drift')
 count=0
 for n in PINS:
  bad=dict(files);bad[n]+=b'\n'
  try:transform(bad)
  except ValueError:count+=1
  else:raise ValueError('drifted owner accepted')
 bad=dict(files);bad['Foreign.swift']=b''
 try:transform(bad)
 except ValueError:count+=1
 else:raise ValueError('foreign source accepted')
 print('ASHLEY_X44_INTEGRATED_PARKED_GRAPH_PASS inputs=285 changedOwners=3 refusals='+str(count)+' graphSHA='+expected+' sameApp=true',flush=True)
 return final
