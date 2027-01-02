#!/usr/bin/env python3
import hashlib,json,sys
from pathlib import Path
root=Path(sys.argv[1]);H=lambda b:hashlib.sha256(b).hexdigest()
for folder in [root,root/'advance-source-r2',root/'advance-holdout-r2',root/'advance-holdout-r3']:
 manifest=json.loads((folder/'MANIFEST.json').read_bytes())
 for name,expected in manifest['files'].items():
  raw=(folder/name).read_bytes();assert len(raw)==expected['bytes'] and H(raw)==expected['sha256'],name
print('FREE_RIDE_PINNED_PRIOR_RAW_ARTIFACT_PASS')
