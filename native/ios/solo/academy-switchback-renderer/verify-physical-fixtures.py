#!/usr/bin/env python3
import hashlib,json,sys
from pathlib import Path
here=Path(__file__).resolve().parent;root=Path(sys.argv[1]).resolve();M=json.loads((here/'PROOF-PINS.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest();b=(root/'MANIFEST.json').read_bytes();assert H(b)==M['physicsManifest'];m=json.loads(b);assert m['sourceRevision']==M['originalRevision'] and m['sourceTree']==M['originalTree'] and m['actualSourceTwin'] and not m['productActivation']
assert H((root/'switchback-geometry.json').read_bytes())==m['geometrySHA256'];names={x['id']+'.json'for x in m['scenarios']};assert len(names)==10 and {p.name for p in root.glob('lesson*.json')}==names
assert sum(s['ticks']for s in m['scenarios'])==13525 and sum(s['paceTicks']for s in m['scenarios'])==267
for row in m['scenarios']:
 b=(root/(row['id']+'.json')).read_bytes();assert H(b)==row['sha256'] and len(b)==row['bytes']
print('ACADEMY_ACTUAL_ORIGINAL_PHYSICS_BYTES_PASS',M['physicsManifest'],len(names),'source ticks 13525')
