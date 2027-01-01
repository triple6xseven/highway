#!/usr/bin/env python3
"""Read-only inverse of the exact isolated two-owner health candidate.
Authenticated hashes establish the actual delivered Build58-R2 source graph.
"""
import ast,hashlib,json,sys
from pathlib import Path
assert __debug__
health,overlay,out=map(Path,sys.argv[1:])
assert not out.exists() and not out.is_symlink() and out.parent.is_dir()
assert health.resolve() not in out.resolve().parents and out.resolve()!=health.resolve()
sha=lambda b:hashlib.sha256(b).hexdigest()
digest=lambda f:sha((json.dumps({n:sha(b) for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
files={p.name:p.read_bytes() for p in health.iterdir() if p.suffix=='.swift' and p.is_file() and not p.is_symlink()}
assert len(files)==len(list(health.iterdir()))==344 and digest(files)=='7a4824b21c66fba0abe39f4fbdda6993a7a7ca5ecd4f96d25cdcafeae757ebd1'
route='CityRouteStopEvidence.swift';ctrl='CityAsterionProductController.swift'
assert sha(files[route])=='bad2bdf555cc6f733d8fc7e0f5c4caa07db3a6634e6a70df9869247cf453a593'
assert sha(files[ctrl])=='f016918e82c9c50aac335ea991e8d5eee5f0a8f66560a523d22b06748ddf284c'
trail=overlay.with_name('CityRouteStopTrail.swift.txt').read_bytes()
assert sha(trail)=='aecf575d8bef050caece26a5a962169d06232d0227c2e1ab9b11c6cb07ac43f4' and files[route].endswith(trail)
files[route]=files[route][:-len(trail)]
s=files[ctrl].decode();nodes=ast.parse(overlay.read_text())
edits=[tuple(ast.literal_eval(n.args[i]) for i in [1,2]) for n in ast.walk(nodes) if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and n.func.id=='once' and len(n.args)==3]
assert len(edits)==5
for a,b in reversed(edits):
 assert s.count(b)==1;s=s.replace(b,a)
files[ctrl]=s.encode()
assert sha(files[route])=='218a98684dd7d15cd7899430a6ad68656710767caa6788f6b960f62dedb9ce00'
assert sha(files[ctrl])=='11ae8e56d631c5f69dc26c22b021747c612797001eeec781f7866fb76178bedf'
assert digest(files)=='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
out.mkdir()
for n,b in files.items():(out/n).write_bytes(b)
assert digest({p.name:p.read_bytes() for p in out.iterdir()})==digest(files)
print('RESTORE_EXACT_BUILD58_R2_PASS graph='+digest(files)+' leaves=344 compile=false')
