#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,sys
D,product=map(Path,sys.argv[1:])
h=lambda b:hashlib.sha256(b).hexdigest();g={p.name:h(p.read_bytes())for p in D.glob('*.swift')};assert all(p.is_file() and not p.is_symlink() and p.suffix=='.swift' for p in D.iterdir())
identity=h((json.dumps(g,sort_keys=True,separators=(',',':'))+'\n').encode())
expected=json.loads((product/'stripe-witness/INTEGRATED-PLATE-SOURCE.json').read_text())
manifest=json.loads((product/'GRAPH.json').read_text());flags=json.loads((product/'PRODUCT-FLAGS.json').read_text())
assert len(g)==432==manifest['sourceCount']==expected['sourceCount'] and identity==manifest['productGraph']==expected['sourceGraph']=='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df'
assert {'HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE','HIGHWAY_NATIVE_ORIGINAL_GARAGE_STRIPE','HIGHWAY_NATIVE_ORIGINAL_GARAGE_FLEET','HIGHWAY_NATIVE_ORIGINAL_GARAGE','HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW','HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE'}<=set(flags)
assert len(flags)==len(set(flags)) and not any('HOST_ONLY' in f or f.endswith('_TEST') for f in flags)
for n,pin in expected['testSourceSHA256'].items():assert h((product/n).read_bytes())==pin,n
print('BUILD63_PLATE_INTEGRATED_SOURCE_PREFLIGHT',identity,'flagsSHA256='+h((product/'PRODUCT-FLAGS.json').read_bytes()),'actualApple=false')
