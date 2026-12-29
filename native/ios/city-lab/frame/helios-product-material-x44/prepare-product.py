#!/usr/bin/env python3
"""Authenticate the actual 161-file X43 graph, generate X44-only owner copies.
This does not build/install an app or change any existing Stage/Metal source.
"""
from pathlib import Path
from hashlib import sha256
import json,shutil,subprocess,sys
HERE=Path(__file__).resolve().parent
P=HERE.parent.parent/'app/helios-product-render-bridge-x43/ExpectedGraph.v1.json'
assert len(sys.argv)==3,'prepare-product.py X43_CANDIDATE_DIR FRESH_X44_OUTPUT_DIR'
source,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
manifest=P.read_bytes();assert sha256(manifest).hexdigest()=="09bfc152324d2f14b73122070a3de66e1b127f7f2c725d3efc70241a9c28c367";m=json.loads(manifest)
assert len(m['candidate'])==161
names={x['name'] for x in m['candidate']}
assert len(names)==161 and set(p.name for p in source.iterdir())==names,'wrong exact graph membership'
for e in m['candidate']:
    p=source/e['name'];assert p.is_file() and not p.is_symlink() and p.stat().st_size==e['bytes'] and sha256(p.read_bytes()).hexdigest()==e['sha256'],f'unreviewed exact X43 source {e["name"]}'
assert sha256((source/'CityStockTerrainContract.swift').read_bytes()).hexdigest()=='7af6224152fbc893f8b5ccc7a684a8d62907d7377b3726470f6fae4088065a69'
out.mkdir();candidate=out/'candidate';candidate.mkdir()
for e in m['candidate']:shutil.copyfile(source/e['name'],candidate/e['name'])
subprocess.run([sys.executable,HERE/'make-overlays.py',candidate/'CityPracticeStage.swift',candidate/'CityHeliosProductBindingX42.swift'],check=True)
shutil.copyfile(HERE/'CityHeliosProductMaterialX44.swift',candidate/'CityHeliosProductMaterialX44.swift')
changed=[];entries=[]
for e in m['candidate']:
    p=candidate/e['name'];data=p.read_bytes();d=sha256(data).hexdigest()
    if e['sha256']!=d:changed.append(p.name)
    entries.append({'bytes':len(data),'name':p.name,'sha256':d})
assert set(changed)=={'CityPracticeStage.swift','CityHeliosProductBindingX42.swift'}
p=candidate/'CityHeliosProductMaterialX44.swift';data=p.read_bytes();entries.append({'bytes':len(data),'name':p.name,'sha256':sha256(data).hexdigest()})
r={'schema':1,'prior_sha256':sha256(manifest).hexdigest(),'default_flags':m['default_flags'],'diagnostic_flags':m['diagnostic_flags'],'candidate':entries,'replaced_owners':sorted(changed),'activation':'Typed source receipt only; no appearance, shared encoder, wet raster or product-frame authority.'}
b=(json.dumps(r,sort_keys=True,indent=2)+'\n').encode();(out/'MaterialGraph.v1.json').write_bytes(b);print('X44 candidate graph',len(entries),sha256(b).hexdigest())
