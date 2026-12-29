"""Generate/check the separate eight-tile receipt; never modify the X34 pack."""
import argparse, gzip, hashlib, json, struct, tarfile
from pathlib import Path
from collections import Counter

HERE=Path(__file__).resolve().parent
COVERAGE=HERE.parent/'helios-render-coverage-x36'
ARCHIVE=HERE.parent.parent/'world/city-buildings-visual-x34/assets/BuildingTiles.source.tar.gz'
digest=lambda b:hashlib.sha256(b).hexdigest()
PIN='9c9b6057e748332cb172de3b7a96a4158debb9c6'
TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
BASE_MANIFEST='a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7'
BASE_GEOMETRY='57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585'
SUPPLEMENT='7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7'
COVERAGE_SHA='eb79e3f2cb0d36fa0e70f2d725a5c8282badc96c5af84ba8c0ab0ac84a8b54d7'
assert digest((COVERAGE/'coverage.json').read_bytes())==COVERAGE_SHA
source=json.loads((COVERAGE/'coverage.json').read_bytes())
data=gzip.decompress((COVERAGE/'MissingFacades.bin.gz').read_bytes())
assert digest(data)==SUPPLEMENT and len(data)==401080
with tarfile.open(ARCHIVE,'r:gz') as f:
    members=f.getmembers()
    assert {m.name for m in members}=={'buildings.v1.json','BuildingTiles.native.bin','stores.rgba8','passes.rgba8','facade.vertex.glsl','facade.fragment.glsl'} and all(m.isfile() for m in members)
    old={m.name:f.extractfile(m).read() for m in members}
assert digest(old['buildings.v1.json'])==BASE_MANIFEST and digest(old['BuildingTiles.native.bin'])==BASE_GEOMETRY
m=json.loads(old['buildings.v1.json'])
assert sum(t['packed'] for t in m['rows'])==100
records=[]
for r in source['supplement']['records']:
    t=m['rows'][r['id']]
    assert r['id'] not in [v['id'] for v in records] and not t['packed']
    assert all(r[k]==t[k] for k in ('vertices','indices','indexStride'))
    vo,io=r['vertexOffset'],r['indexOffset'];vertices=data[vo:io];indices=data[io:io+r['indices']*r['indexStride']]
    assert digest(vertices)==r['vertexSHA256'] and digest(indices)==r['indexSHA256']
    ps=b''.join(vertices[i:i+12] for i in range(0,len(vertices),16));ts=b''.join(vertices[i+12:i+16] for i in range(0,len(vertices),16))
    ix=struct.unpack('<'+('H' if r['indexStride']==2 else 'I')*r['indices'],indices)
    c=Counter()
    for i in range(0,len(ix),3):
        ks=[ts[a*4+3] for a in ix[i:i+3]]
        assert ks==[ks[0]]*3
        c[str(ks[0])]+=3
    records.append({**r,'originalPositionSHA256':digest(ps),'originalTintSHA256':digest(ts),'kinds':dict(c)})
assert [r['id'] for r in records]==list(range(77,85))
receipt={'schema':1,'kind':'city.buildings.helios.supplement.x36','sourceRevision':PIN,'sourceTree':TREE,'three':187,'baseManifestSHA256':BASE_MANIFEST,'baseGeometrySHA256':BASE_GEOMETRY,'coverageSHA256':COVERAGE_SHA,'geometrySHA256':SUPPLEMENT,'geometryBytes':len(data),'tileCount':8,'vertexCount':sum(r['vertices'] for r in records),'indexCount':sum(r['indices'] for r in records),'records':records}
wire=(json.dumps(receipt,sort_keys=True,separators=(',',':'))+'\n').encode()
p=argparse.ArgumentParser()
p.add_argument('--receipt-out',type=Path)
p.add_argument('--prepare',type=Path,help='new host proof directory only')
a=p.parse_args()
if a.receipt_out:
    with a.receipt_out.open('xb') as f:f.write(wire)
else:
    assert (HERE/'SupplementReceipt.v1.json').read_bytes()==wire
if a.prepare:
    a.prepare.mkdir()
    for sub in ('base','supplement'):(a.prepare/sub).mkdir()
    for name,value in old.items():(a.prepare/'base'/name).write_bytes(value)
    (a.prepare/'supplement/ExtraFacades.native.bin').write_bytes(data)
    (a.prepare/'supplement/SupplementReceipt.v1.json').write_bytes(wire)
    frames=gzip.decompress((COVERAGE/'sampled-views.ndjson.gz').read_bytes())
    assert digest(frames)=='3e8614d1f456e6939e7028ebbcf959639364213b6d48707d4cce16b40551203a'
    (a.prepare/'views.ndjson').write_bytes(frames)
print(f'receipt {len(wire)} {digest(wire)}; supplement {len(data)} {digest(data)}')
