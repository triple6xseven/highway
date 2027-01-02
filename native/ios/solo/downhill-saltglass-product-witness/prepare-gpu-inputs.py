#!/usr/bin/env python3
import pathlib,hashlib,json,sys,subprocess,shutil
repo,qualification,assets,source,trial,receipt,out=map(lambda p:pathlib.Path(p).resolve(),sys.argv[1:]);assert not out.exists();out.mkdir();(out/'assets').mkdir();(out/'metal').mkdir();(out/'trial').mkdir();H=lambda b:hashlib.sha256(b).hexdigest();pins={}
prior=repo/'native/ios/solo/original-gameplay-downhill-apple';assetPins=json.loads((prior/'RESOURCE-pins.json').read_text());assert len(assetPins)==14
for n,h in assetPins.items():raw=(assets/n).read_bytes();assert H(raw)==h;(out/'assets'/n).write_bytes(raw);pins['assets/'+n]=h
for n,h in [('SaltglassFullScenery.json','98bff023497d0ec3bab2b0c26f4501b6a189e93106704015bf57ae1ee4638d87'),('SaltglassFullScenery.bin','f28ba9f5a96ad0881efba47910bf6c364b16ddf739f1113ebae486a542d3cb93'),('SaltglassSourceAppearance.json','7b8924a7fe2dc107ab639085c7ee48733f3aa50332dc46dd3628a8b6f729f8e5')]:
 raw=(source/n).read_bytes();assert H(raw)==h;n='assets/'+n;(out/n).write_bytes(raw);pins[n]=h
for n,h in [('NativeShaders.metal','52de3744dcdf199fb519d5d65a841b478beb748961662de5fcf04519fb787ccf'),('ZxcMaterialShaders.metal','067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659'),('CanyonScenery.metal','d876131cedb4ac8f4e6c7225fe8f75115f1bbef38c62a90b26f1e00062ca48d4')]:
 raw=(prior/'default-metal'/n).read_bytes();assert H(raw)==h;(out/'metal'/n).write_bytes(raw);pins['metal/'+n]=h
actual={r['library']:r for r in json.loads((qualification/'METAL-SOURCES.json').read_text())};spec=actual['SaffronScene'];h='a425e4992856c5fa58408bf9d8a56057e9ef822c15fefd69b8b40ac3aeb898cd';assert spec['sha256']==h and not spec.get('includes') and not spec.get('additionalSources');raw=(qualification/spec['source']).read_bytes();assert H(raw)==h;(out/'metal/SaffronScene.metal').write_bytes(raw);pins['metal/SaffronScene.metal']=h
subprocess.run([sys.executable,str(repo/'native/ios/solo/downhill-attack-ghost-source/make-ghost-shader.py'),str(prior/'default-metal/ZxcMaterialShaders.metal'),str(out/'metal/DownhillGhost.metal')],check=True);h=H((out/'metal/DownhillGhost.metal').read_bytes());assert h=='90f975f97dad87021bf2b8ad073cf86d2d1307c11aad85a6e2476f5b2e426a21';pins['metal/DownhillGhost.metal']=h
raw=receipt.read_bytes();assert H(raw)=='285bcfc64873daa19304b21819abe14934cc5067a2efe58aed28d986253fcb8e';m=json.loads(raw);assert m['routeDistinctGeometryPins']==7
for n in ['route8-attack-drift.json','route8-attack-drift.attack.json','route8-attack-rail.attack.json','route8-attack-ghost-playback.json']:
 h=m['files']['route8/'+n];raw=(trial/n).read_bytes();assert H(raw)==h;(out/'trial'/n).write_bytes(raw);pins['trial/'+n]=h
(out/'PINS.json').write_text(json.dumps(pins,sort_keys=True,indent=2)+'\n');print('SALTGLASS_PRIVATE_GPU_INPUT_PINS_PASS',len(pins))
