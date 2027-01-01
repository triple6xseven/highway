"""Independent exact candidate resource admission; host evidence only.
This does not make the app load Saffron; a future Apple loader must enforce these pins itself.
"""
from pathlib import Path
import hashlib,json,struct,sys
p,oldManifest,oldBinary=map(Path,sys.argv[1:]); sha=lambda b:hashlib.sha256(b).hexdigest()
pins={'SaffronFullScenery.bin':'59dde3a46df4210808c96fa6b10eacc118b5a9d846f7b4909534e13e2ec9ad75','SaffronFullScenery.json':'6b5e1028965026ab5162427695c10e48432dff2dec21b1c74dd9a747b14703ba','SaffronRibbonPlan.json':'cc8563ff5a086753389e7317c3a3ed82754d9ee5a47e527448d88bbe8dee552c','SaffronRibbonRows.bin':'80af589ad3275a4a5152f2b327bdddf4995f8be3b31af16d9fe8ad35301335aa','SaffronSourceAppearance.json':'2fdcac0c1b42edf38fc0483c00e55fa44230c8a879fc877b36403a8c65a557d2','scene-receipt.json':'0017b33db29a9fdfefb788c84004f0be8fc38d2fe7df4518b1ae30593a8d7153'}
def require(v):
 if not v:raise ValueError('exact Saffron source qualification resource refused')
def admit(f):
 require(set(f)==set(pins));require(all(sha(f[k])==v for k,v in pins.items()))
 raw=f['SaffronFullScenery.bin'];m=json.loads(f['SaffronFullScenery.json']);app=json.loads(f['SaffronSourceAppearance.json']);road=json.loads(f['SaffronRibbonPlan.json']);receipt=json.loads(f['scene-receipt.json'])
 route=m['route'];expect=('ridge1',1,1,1,2400,6.4);require(tuple(route[k] for k in ('id','index','layout','direction','length','halfWidth'))==expect);require(route==road['route']);require(tuple(app['route'][k] for k in ('id','index','layout','direction'))==expect[:4]);require(route['lapTranslation']==[124.7631620864512,-139.20000000000002,-1887.282538577434]);require(m['binary']['sha256']==sha(raw));require(struct.unpack_from('<8sII',raw)==(b'HWSAFFR2',2,3336080));require(m['binary']['filename']=='SaffronFullScenery.bin');require(m['binary']['byteLength']==len(raw));require([s['index'] for s in m['sections']]==list(range(20)));require(m['skyline']['authoredSky']['routeRotationOffset']==.83 and m['skyline']['authoredSky']['ridgeTints']==app['sky']['ridgeTints']);require(app['fog']['hex']==0xc26c49 and app['fog']['near']==23 and app['fog']['far']==335*.84 and app['sky']['sourcePalette']==[0xc26c49,0xffae51,0x721955,'Sunset mesas']);require(road['rowCount']==3601 and road['columns']==14 and road['worldRowsSHA']==sha(f['SaffronRibbonRows.bin']));require(receipt['sceneryBinarySHA']==sha(raw) and receipt['appearanceSHA']==sha(f['SaffronSourceAppearance.json']));require(receipt['actualApple'] is False and receipt['product'] is False)
 spans=[]
 for s in m['sections']:
  spans+= [(s['body'][k],st) for k,st in [('vertices',24),('indices',2),('windows',24)]]+[(s['halos'][k],st) for k,st in [('points',28),('windows',24)]]
 spans.append((m['skyline']['indices'],2));spans.extend((s['vertices'],24) for s in m['skyline']['layers']);end=16
 for d,stride in spans:
  o=d['offset'];n=d['byteLength'];require(o%4==0 and 0<=o-end<4 and not any(raw[end:o]) and n==d['count']*stride and d['stride']==stride and o+n<=len(raw));require(sha(raw[o:o+n])==d['sha256']);end=o+n
 require(end==len(raw));return len(spans)
f={k:(p/k).read_bytes() for k in pins};n=admit(f);neg=0
for k,v in [('SaffronFullScenery.bin',oldBinary.read_bytes()),('SaffronFullScenery.json',oldManifest.read_bytes()),('SaffronFullScenery.bin',f['SaffronFullScenery.bin'][:-1]),('SaffronFullScenery.bin',f['SaffronFullScenery.bin'][:32]+bytes([f['SaffronFullScenery.bin'][32]^1])+f['SaffronFullScenery.bin'][33:]),('SaffronFullScenery.json',f['SaffronFullScenery.json'].replace(b'ridge1',b'canyon')),('SaffronFullScenery.json',f['SaffronFullScenery.json'].replace(b'124.7631620864512',b'67.41869679390788')),('SaffronSourceAppearance.json',f['SaffronSourceAppearance.json'].replace(b'0.83',b'0.00')),('SaffronRibbonRows.bin',f['SaffronRibbonRows.bin'][:-1])]:
 try:admit({**f,k:v})
 except ValueError:neg+=1
 else:raise RuntimeError('invalid candidate unexpectedly admitted '+k)
require(neg==8)
print(f'SAFFRON_EXACT_RESOURCE_NEGATIVES_PASS resources={len(f)} descriptors={n} wrongCanyonTruncatedMutatedAndTint={neg} product=false')
