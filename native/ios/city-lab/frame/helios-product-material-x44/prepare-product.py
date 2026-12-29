#!/usr/bin/env python3
"""Authenticate the actual 161-file X43 graph, generate X44-only owner copies.
This does not build/install an app or change any existing Stage/Metal source.
"""
from pathlib import Path
from hashlib import sha256
import json,shutil,subprocess,sys
HERE=Path(__file__).resolve().parent
P=HERE.parent.parent/'app/helios-product-render-bridge-x43/ExpectedGraph.v1.json'
assert len(sys.argv)==3 or (len(sys.argv)==4 and sys.argv[1]=='--joined'),'prepare-product.py X43_CANDIDATE_DIR FRESH_X44_OUTPUT_DIR | --joined X44_JOINED_ROOT FRESH_OUTPUT'
joined=len(sys.argv)==4
if joined:
    root,out=map(lambda x:Path(x).resolve(),sys.argv[2:]);source=root/'candidate';P=root/'JoinedGraph.v1.json'
    pin='f22f6bce965d0dee8fd7f790fbd19f5b506f2c1804852110c76642e819089555';count=165;binder='CityHeliosProductBindingX43.swift'
else:
    source,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);pin='09bfc152324d2f14b73122070a3de66e1b127f7f2c725d3efc70241a9c28c367';count=161;binder='CityHeliosProductBindingX42.swift'
assert not out.exists()
manifest=P.read_bytes();assert sha256(manifest).hexdigest()==pin;m=json.loads(manifest)
assert len(m['candidate'])==count
names={x['name'] for x in m['candidate']}
assert len(names)==count and set(p.name for p in source.iterdir())==names,'wrong exact graph membership'
for e in m['candidate']:
    p=source/e['name'];assert p.is_file() and not p.is_symlink() and p.stat().st_size==e['bytes'] and sha256(p.read_bytes()).hexdigest()==e['sha256'],f'unreviewed exact X43 source {e["name"]}'
assert sha256((source/'CityStockTerrainContract.swift').read_bytes()).hexdigest()=='7af6224152fbc893f8b5ccc7a684a8d62907d7377b3726470f6fae4088065a69'
out.mkdir();candidate=out/'candidate';candidate.mkdir()
for e in m['candidate']:shutil.copyfile(source/e['name'],candidate/e['name'])
subprocess.run([sys.executable,HERE/'make-overlays.py',candidate/'CityPracticeStage.swift',candidate/binder],check=True)
shutil.copyfile(HERE/'CityHeliosProductMaterialX44.swift',candidate/'CityHeliosProductMaterialX44.swift')
changed=[];entries=[]
for e in m['candidate']:
    p=candidate/e['name'];data=p.read_bytes();d=sha256(data).hexdigest()
    if e['sha256']!=d:changed.append(p.name)
    entries.append({'bytes':len(data),'name':p.name,'sha256':d})
assert set(changed)=={'CityPracticeStage.swift',binder}
p=candidate/'CityHeliosProductMaterialX44.swift';data=p.read_bytes();entries.append({'bytes':len(data),'name':p.name,'sha256':sha256(data).hexdigest()})
r={'schema':1,'prior_sha256':sha256(manifest).hexdigest(),'default_flags':m['default_flags'],'diagnostic_flags':m['diagnostic_flags'],'candidate':entries,'replaced_owners':sorted(changed),'activation':'Typed source receipt only; no appearance, shared encoder, wet raster or product-frame authority.'}
b=(json.dumps(r,sort_keys=True,indent=2)+'\n').encode();(out/'MaterialGraph.v1.json').write_bytes(b);print('X44 candidate graph',len(entries),sha256(b).hexdigest())
