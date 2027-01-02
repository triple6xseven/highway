#!/usr/bin/env python3
"""Verify immutable original visual/physical source artifacts and scripts in separate roots."""
from pathlib import Path
import json,hashlib,sys
lane=Path(__file__).resolve().parent;source=Path(sys.argv[1]).resolve();H=lambda b:hashlib.sha256(b).hexdigest()
raw=(lane/'SOURCE-MANIFEST.json').read_bytes();assert H(raw)=='1db36efe06a7ce2633088575b1f7dbc99ec66a2d20f26d05683a6c6f316d96e9'
pins=(lane/'SOURCE-PINS.txt').read_bytes();assert H(pins)=='74db8a5e29b4b292e337134a3f59d98f8b76f6598e08f14f2ed9123bab43f16a'
d=json.loads(raw);pinned={}
for ln in pins.decode().splitlines():
    sha,name=ln.split('  ',1);assert name not in pinned;pinned[name]=sha
assert len(pinned)==69
assert pinned=={**{r['path']:r['sha256'] for r in d['files']},'SOURCE-MANIFEST.json':H(raw)}
gen={'AERIAL-RAMP-BOUNDARY.json'}|{name+sfx for name in ('clean','tight-rail','high-speed-grounded','high-speed-ramp-air') for sfx in ('.json','-commands.bin')}
for e in d['files']:
    name=e['path'];p=Path(name);assert not p.is_absolute() and '..' not in p.parts
    parent=source if name.startswith(('geometry/','scene/')) or name in gen else lane
    path=parent/p;assert path.is_file() and not path.is_symlink() and path.stat().st_size==e['bytes']
    assert H(path.read_bytes())==e['sha256'],name
print('BASSLINE_SOURCE_PINS_PASS files=69 originalRevision='+d['originalSourceRevision']+' visualOnly=true actualAudioInput=false productActivation=false')
