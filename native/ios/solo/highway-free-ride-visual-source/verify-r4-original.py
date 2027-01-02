#!/usr/bin/env python3
import hashlib,json,sys
from pathlib import Path
r=Path(sys.argv[1]);p=Path(sys.argv[2]);H=lambda b:hashlib.sha256(b).hexdigest();assert (r/'MANIFEST.json').read_bytes()==(p/'SOURCE-MANIFEST.json').read_bytes();assert (r/'RIGID-BOUNDARY-PROOFS.json').read_bytes()==(p/'RIGID-BOUNDARY-PROOFS.json').read_bytes()
m=json.loads((r/'MANIFEST.json').read_bytes());assert m['sourceRevision']=='2bb35b1ea71b80acae63d5effbf8e616adc08274' and m['sourceTree']=='bdbde5d7dbbece7035d350a02891de8e59e17daf'
for name,x in m['files'].items():b=(r/name).read_bytes();assert len(b)==x['bytes'] and H(b)==x['sha256'],name
print('FREE_RIDE_VISUAL_EXACT_GREEN_R4_SOURCE_TAPES_AUTHENTICATED',len(m['files']))
