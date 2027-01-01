#!/usr/bin/env python3
"""Exact source graph + bounded host lexical and drift controls, not Apple SDK."""
import hashlib,json,os,subprocess,sys,tempfile,shutil
from pathlib import Path
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda v:(json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def graph(f):return H(C({k:H(v) for k,v in f.items()}))
base,candidate,prior,receipt=map(lambda p:Path(p).resolve(),sys.argv[1:])
old={p.name:p.read_bytes() for p in base.iterdir()};new={p.name:p.read_bytes() for p in candidate.iterdir()}
assert graph(old)=='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
assert graph(new)=='0d4860c2a97666d8f7afa35fb16a678384ec488d00774156fe887ee80387cec0'
assert len(old)==len(new)==345 and old.keys()==new.keys()
n='NativeGarageTuningEditSession.swift';assert [k for k in old if old[k]!=new[k]]==[n]
here=Path(__file__).parent
a=(here/'GarageTyreGripReadout.append.swift.txt').read_bytes()
assert new[n].removesuffix(a)==old[n]
r=json.loads(receipt.read_bytes());assert r['privateGraph']==graph(new) and r['flagOffRestoredSourceGraph']==graph(old)
assert H(prior.read_bytes())=='e67401bbcec4af0ccf50896f17b0e8aaaeb98cc112d31d40ec8cac32f6fcf95c'
flags=json.loads(prior.read_bytes())['compileFlags'];assert len(flags)==18 and len(set(flags))==18
with tempfile.TemporaryDirectory(prefix='tyre-source-proof-') as td:
 t=Path(td)
 sw=os.environ.get('SWIFTC','swiftc')
 for label,extra in [('off',[]),('on',['HIGHWAY_NATIVE_GARAGE_TYRE_READOUT_QUALIFICATION'])]:
  cmd=[sw,'-frontend','-parse','-swift-version','5','-module-cache-path',str(t/'cache'),*[x for f in flags+extra for x in ('-D',f)],*[str(candidate/k) for k in sorted(new)]]
  subprocess.run(cmd,check=True)
  print('GARAGE_DRY_TYRE_READOUT_HOST_LEXICAL_PASS',label,'sources=345 actualSDK=false')
 bad=t/'bad';shutil.copytree(base,bad)
 p=bad/n;p.write_bytes(p.read_bytes()+b'\n')
 call=[sys.executable,str(here/'compose.py'),str(bad),str(t/'out'),str(t/'receipt.json')]
 test=subprocess.run(call,capture_output=True)
 assert test.returncode!=0 and not (t/'out').exists() and not (t/'receipt.json').exists()
 print('GARAGE_DRY_TYRE_READOUT_STALE_SOURCE_NEGATIVE_PASS')
 # Mutating the isolated proof append, with exact base, must be refused.
 scripts=t/'scripts';scripts.mkdir();shutil.copyfile(here/'compose.py',scripts/'compose.py')
 (scripts/'GarageTyreGripReadout.append.swift.txt').write_bytes(a+b'\n')
 test=subprocess.run([sys.executable,str(scripts/'compose.py'),str(base),str(t/'out'),str(t/'receipt.json')],capture_output=True)
 assert test.returncode!=0 and not (t/'out').exists()
 print('GARAGE_DRY_TYRE_READOUT_APPEND_NEGATIVE_PASS')
