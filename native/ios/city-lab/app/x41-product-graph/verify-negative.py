#!/usr/bin/env python3
"""Independent saved-byte negative controls, disposable copy only."""
import json,shutil,subprocess,sys,tempfile
from pathlib import Path
here=Path(__file__).resolve().parent
tool=here/'join-product-graph.py'
source=Path(sys.argv[1]).resolve()
def verify(path,expected=None):
    r=subprocess.run([sys.executable,str(tool),'--verify-existing','--output',str(path)],capture_output=True,text=True)
    if expected is None:
        assert r.returncode==0,r.stderr
    else:
        assert r.returncode!=0 and expected in r.stderr,(r.returncode,r.stdout,r.stderr)
verify(source)
with tempfile.TemporaryDirectory(prefix='x41-negatives-') as name:
    scratch=Path(name)/'graph';shutil.copytree(source,scratch)
    f=scratch/'candidate/CityVehicleSession.swift';exact=f.read_bytes()
    f.write_bytes(exact+b'\n')
    verify(scratch,'saved graph bytes mismatch candidate/CityVehicleSession.swift')
    f.write_bytes(exact)
    extra=scratch/'candidate/OtherController.swift';extra.write_text('// test-only unrelated source\n')
    verify(scratch,'saved graph inventory mismatch candidate')
    extra.unlink()
    manifest=scratch/'GraphManifest.v1.json';original=manifest.read_bytes()
    altered=json.loads(original)
    altered['candidate']['files'].append(altered['candidate']['files'][0])
    manifest.write_text(json.dumps(altered))
    verify(scratch,'exact prepared graph differs from pinned receipt')
    manifest.write_bytes(original)
    altered=json.loads(original);altered['native_product']['bundleID']='example.invalid'
    manifest.write_text(json.dumps(altered))
    verify(scratch,'exact prepared graph differs from pinned receipt')
    manifest.write_bytes(original)
    verify(scratch)
print('X41 negative controls PASS: changed source/duplicate or extra owner/changed bundle refused; original restored')
