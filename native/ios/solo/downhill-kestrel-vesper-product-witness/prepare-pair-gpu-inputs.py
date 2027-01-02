#!/usr/bin/env python3
import pathlib,hashlib,json,sys,shutil
parent,pair,trials,receipt,lane,out=map(lambda p:pathlib.Path(p).resolve(),sys.argv[1:]);assert not out.exists();out.mkdir();H=lambda b:hashlib.sha256(b).hexdigest();pins={};published=json.loads((lane/'PARENT-GPU-PINS.json').read_text());p=json.loads((parent/'PINS.json').read_text());assert len(p)==26 and p==published
for n,h in p.items():r=(parent/n).read_bytes();assert H(r)==h;q=out/n;q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(r);pins[n]=h
source=json.loads(receipt.read_bytes());assert H(receipt.read_bytes())=='285bcfc64873daa19304b21819abe14934cc5067a2efe58aed28d986253fcb8e';assert source['routeDistinctGeometryPins']==7
for name,index in [('Kestrel',9),('Vesper',10)]:
 manifest=pair/(name.lower()+'-scene')
 # Exact source hashes backed by actual #89 published scene source artifact.
 expected={'Kestrel':('7e67ecb3ba155bc3c45f3e81e9866eac351ad104958a925fc2af379d2373148f','f5fc016b2a3399e62723b78545c6639948dc376478c58dca182766bbfe7a4c53','6a3df834988110d98b4456ef76a1a0b194137291caa54cf7334ecb176c4003ad'),'Vesper':('b6a8584208876733f2589cfa5176966227ab74625f1adb4e1d62cbc1b08340d5','e69a0f7014f47d85b38f442bf996d685eea18dfed2d86a7be7969886f7d9f81a','00cd96a64e24b3c7cb2778641d01342d69b8bc6b1b3c8d9480a05f613090dcde')}[name]
 for suffix,h in zip(['FullScenery.json','FullScenery.bin','SourceAppearance.json'],expected):n=name+suffix;b=(manifest/n).read_bytes();assert H(b)==h;q=out/'assets'/n;q.write_bytes(b);pins['assets/'+n]=h
 r=trials/f'route{index}';q=out/'trial'/f'route{index}';q.mkdir()
 for suffix in ['attack-drift.json','attack-drift.attack.json','attack-rail.attack.json','attack-ghost-playback.json']:
  n=f'route{index}-{suffix}';h=source['files'][f'route{index}/'+n];b=(r/n).read_bytes();assert H(b)==h;(q/n).write_bytes(b);pins[f'trial/route{index}/'+n]=h
assert len(pins)==40;(out/'PINS.json').write_text(json.dumps(pins,sort_keys=True,indent=2)+'\n');print('PAIR_GPU_INPUT_PIN_PASS',len(pins))
