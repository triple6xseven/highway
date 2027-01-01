#!/usr/bin/env python3
"""Private source-only append to the existing tuning session; no UI/physics."""
from pathlib import Path
import hashlib,json,sys
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda v:(json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def graph(f):return H(C({k:H(v) for k,v in f.items()}))
base,out,receipt=map(Path,sys.argv[1:]);assert not out.exists() and not receipt.exists()
assert base.resolve()!=out.resolve() and base.resolve() not in out.resolve().parents
files={p.name:p.read_bytes() for p in base.iterdir()}
pin='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
assert len(files)==345 and graph(files)==pin and all(n.endswith('.swift') for n in files)
name='NativeGarageTuningEditSession.swift';before=files[name]
assert H(before)=='ff833a2bee707b2946bc5e119b3a7cab94b4d612ad345d8f8222f6b7d9c04316'
a=Path(__file__).with_name('GarageTyreGripReadout.append.swift.txt').read_bytes()
assert H(a)=='375a00b4ba6ff55921d5307b1b2c89eb7b106bd5620589f1244444a93441fbaf'
assert a.startswith(b'\n#if HIGHWAY_NATIVE_GARAGE_TYRE_READOUT_QUALIFICATION\n') and a.endswith(b'#endif\n')
files[name]=before+a
assert files[name].removesuffix(a)==before
restored=dict(files);restored[name]=before
assert graph(restored)==pin
out.mkdir();[(out/n).write_bytes(b) for n,b in files.items()]
r={'base':pin,'privateGraph':graph(files),'sources':len(files),'owner':name,'ownerBefore':H(before),'ownerAfter':H(files[name]),'appendedQualificationSHA256':H(a),'otherSourcesUnchanged':344,'flagOffRestoredSourceGraph':graph(restored),'actualUIActivated':False,'physicsChanged':False,'actualInstall':False}
receipt.write_bytes(C(r));print('GARAGE_DRY_TYRE_READOUT_SOURCE_GRAPH_PASS '+C(r).decode().strip())
