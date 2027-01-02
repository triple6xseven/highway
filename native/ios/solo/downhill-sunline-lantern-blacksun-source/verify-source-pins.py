#!/usr/bin/env python3
"""Verify immutable source generators, original fixtures and source-only evidence from separate roots."""
from pathlib import Path
import json,hashlib,sys
lane=Path(__file__).resolve().parent;source=Path(sys.argv[1]).resolve();H=lambda b:hashlib.sha256(b).hexdigest()
raw=(lane/'SOURCE-MANIFEST.json').read_bytes();assert H(raw)=='e2e02d8f2dda6d19903e7be19678c3d85bd6e4a8b1f447f26d107a5b89e1f7bf'
pins=(lane/'SOURCE-PINS.txt').read_bytes();assert H(pins)=='35bdad10314c7909bfb2fe6d56d00076097ae7badf6e24db0f4f5380e62be4bc'
d=json.loads(raw);pinned={}
for ln in pins.decode().splitlines():
    sha,name=ln.split('  ',1);assert name not in pinned;pinned[name]=sha
assert len(pinned)==90
assert pinned=={**{r['path']:r['sha256'] for r in d['files']},'SOURCE-MANIFEST.json':H(raw)}
for e in d['files']:
    name=e['path'];p=Path(name);assert not p.is_absolute() and '..' not in p.parts
    parent=source if name.startswith(('sunline/','lantern-rest/','black-sun/')) else lane
    path=parent/p;assert path.is_file() and not path.is_symlink() and path.stat().st_size==e['bytes']
    assert H(path.read_bytes())==e['sha256'],name
print('TRIPLE_SOURCE_PINS_PASS files=90 originalRevision='+d['originalSourceRevision']+' productActivation=false')
