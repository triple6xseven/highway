#!/usr/bin/env python3
import hashlib,json,sys
from pathlib import Path
here=Path(__file__).resolve().parent;root=Path(sys.argv[1]).resolve();M=json.loads((here/'GRAPH.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest()
for k,v in M['oldTests'].items():assert H((root/k).read_bytes())==v,(k,v)
assert H((root/'native/ios/solo/academy-switchback-renderer/SwitchbackScene.metal').read_bytes())==M['MSL']
print('EXACT_PREVIOUS_TEST_SOURCES_AND_MSL_PIN_PASS',len(M['oldTests']))
