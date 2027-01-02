#!/usr/bin/env python3
import hashlib,json,sys
from pathlib import Path
here=Path(__file__).resolve().parent;selected=Path(sys.argv[1]).resolve();M=json.loads((here/'PRIVATE-GRAPH.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes())for p in selected.glob('*.swift')if p.is_file() and not p.is_symlink()}
assert len(files)==M['candidateLeaves']==462 and len(list(selected.iterdir()))==462 and H(C(files))==M['candidate']
assert all(files.get(k)==v for k,v in M['changed'].items());assert H((here/'SwitchbackScene.metal').read_bytes())==M['MetalCandidateSHA256'];assert H((here/'switchback-resources.json').read_bytes())==M['sourceResourceManifestSHA256'];assert not M['stageIntegration'] and not M['productActivation']
print('PRIVATE_SWITCHBACK_SELECTED_GRAPH_SHA_PASS',M['candidate'],len(files),'productActivation=false')
