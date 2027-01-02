#!/usr/bin/env python3
import pathlib,hashlib,json,sys
parent,standalone,trials,receipt,lane,out=map(lambda p:pathlib.Path(p).resolve(),sys.argv[1:]);assert not out.exists();out.mkdir();H=lambda b:hashlib.sha256(b).hexdigest();pins={};published=json.loads((lane/'PARENT-GPU-PINS.json').read_text());p=json.loads((parent/'PINS.json').read_text());assert len(p)==40 and p==published
for n,h in p.items():r=(parent/n).read_bytes();assert H(r)==h;q=out/n;q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(r);pins[n]=h
source=json.loads(receipt.read_bytes());assert H(receipt.read_bytes())=='285bcfc64873daa19304b21819abe14934cc5067a2efe58aed28d986253fcb8e';assert source['routeDistinctGeometryPins']==7
material=json.loads((lane/'SOURCE-MATERIAL-RECEIPT.json').read_bytes());assert H((lane/'SOURCE-MATERIAL-RECEIPT.json').read_bytes())=='3b7c80686699591cf8a0aa9e1f98f7ebc3eaab7f2a6880d3d60391c98203abe4'
for folder,name,index in [('sunline','Sunline',11),('lantern-rest','LanternRest',12),('black-sun','BlackSun',13)]:
 manifest=standalone/folder/'scene'
 for suffix in ['FullScenery.json','FullScenery.bin','SourceAppearance.json']:
  n=name+suffix;h=material['sourceFiles'][folder+'/'+n];b=(manifest/n).read_bytes();assert H(b)==h;q=out/'assets'/n;q.write_bytes(b);pins['assets/'+n]=h
 r=trials/f'route{index}';q=out/'trial'/f'route{index}';q.mkdir()
 for suffix in ['attack-drift.json','attack-drift.attack.json','attack-rail.attack.json','attack-ghost-playback.json']:
  n=f'route{index}-{suffix}';h=source['files'][f'route{index}/'+n];b=(r/n).read_bytes();assert H(b)==h;(q/n).write_bytes(b);pins[f'trial/route{index}/'+n]=h
assert len(pins)==61;(out/'PINS.json').write_text(json.dumps(pins,sort_keys=True,indent=2)+'\n');print('STANDALONE_GPU_INPUT_PIN_PASS',len(pins))
