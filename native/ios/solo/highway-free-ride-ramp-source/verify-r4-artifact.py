#!/usr/bin/env python3
import hashlib,json,sys
from pathlib import Path
r=Path(sys.argv[1]);m=json.loads((r/'MANIFEST.json').read_bytes())
for name,expected in m['files'].items():
 b=(r/name).read_bytes();assert len(b)==expected['bytes'] and hashlib.sha256(b).hexdigest()==expected['sha256'],name
print('FREE_RIDE_PINNED_R4_RAW_ARTIFACT_PASS')
