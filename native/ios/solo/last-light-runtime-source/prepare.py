#!/usr/bin/env python3
"""Read only exact published Build58 donor and original full-input archive.
Emit owner inventory evidence for the independent source auditor."""
import sys,json,hashlib,zipfile,io,subprocess
from pathlib import Path
def sha(x):return hashlib.sha256(x).hexdigest()
def need(x,msg):
    if not x:raise ValueError(msg)
R,donor,full=map(Path,sys.argv[1:])
db=donor.read_bytes();need(sha(db)=='ccfa3507dcd68d36fd5f387414fa1e519bd689a9e0cac51c38c1cfa91d6bb2d1','wrong published IPA')
archive=zipfile.ZipFile(io.BytesIO(db))
def leaf(name):
    rows=[n for n in archive.namelist() if n.endswith('/'+name)];need(len(rows)==1,name);return archive.read(rows[0])
b=leaf('terrain-asterion-48.json');need(sha(b)=='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949','wrong product terrain')
a=json.loads(b);fb=full.joinpath('collision-source.json').read_bytes();need(sha(fb)=='cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48','wrong full input collision');f=json.loads(fb)
ids=[t['id'] for t in a['tiles']];need(len(ids)==len(set(ids))==48,'scope');need(len(f['tiles'])==324,'full data inventory')
import base64
height=full.joinpath('height.bin').read_bytes();need(sha(height)=='0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a','wrong height source')
for t in a['tiles']:
    i=t['id'];need({k:v for k,v in t.items()if k!='heights'}==f['tiles'][i],'tile metadata drift')
    need(base64.b64decode(t['heights'],validate=True)==height[16+i*6724:16+(i+1)*6724],'tile heights differ')
manifest=json.loads(leaf('X44EngineeringBuildManifest.json'));need(manifest['build']=='58' and manifest['expanded_city_physical_scope']==48 and manifest['source_graph_sha256']=='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617','wrong build manifest')
exe=leaf('HighwayNative');need(sha(exe)==manifest['executable_sha256']=='0dc221b41e063fbd47a7e0984df69334026f8d098381512550227bc77520732d','wrong executable')
def source(path,digest):
    # Reads exact tracked files even in a sparse checkout. No edits to repo.
    q=subprocess.check_output(['git','-C',str(R),'show','HEAD:'+path]);need(sha(q)==digest,path+' hash drift');return q
# Other scopes are not live releases. Only exact checked descriptors are read.
base91=source('native/ios/solo/city-north118-observed91/CityObserved91Capabilities.generated.json','2a103e56e094ffb8174131e96733631ac55d4a342d9e45244c5549200e3df94a')
a91=json.loads(base91)
obs91=sorted(r['id'] for r in a91['owners'])
need(set(ids)<=set(obs91) and len(obs91)==91 and len(set(obs91)-set(ids))==43,'91 scope')
# The independent 134 route plan enumerates exactly these new 43 footprints.
plans=source('native/ios/solo/city-observed134/SouthObserved134Plans.generated.json','7b5411caa85ec0d2540d1a8baefde4eb3c36ca27d384b61765c6728932b5326c')
obs134=sorted(set(obs91)|set(json.loads(plans)['newFootprint']));need(len(obs134)==134,'134 scope')
west=source('native/ios/solo/city-observed137/frozen-source/export137.py','54141da1eaed26cdbe6fb4b351a1e7fed30966608fd8330898d15c3977c2637f')
need(b'l[\'newOwners\']==[110,111,112]' in west,'west descriptor changed')
obs137=sorted(set(obs134)|{110,111,112});need(len(obs137)==137,'137 scope')
# Inspect publication and existing round-call sites separately from presence in executable.
menu=source('native/ios/solo/product-menu/NativeSoloEditionMenuPublication.swift','7339ebfdcb0bc35356929aa5cdc747a0bc0703314d705315e72c6890d01913e7').decode()
need('offers:[.city:.boundedCityPreview,.downhill(pass):.restrictedCanyonPractice]' in menu and 'default:return []' in menu,'menu offer changed')
roundsource=source('native/ios/solo/last-light/NativeLightRound.swift','c3556478ed0096eb168d5df4ddf81b286f462e2b96df8251142f6e2ea66e681e').decode()
need('guard receipt.coveredNodes==Set(course.nodes.map(\\.id))' in roundsource,'entry contract changed')
need('guard (tick-startTick)%4==0 else{return effect}' in roundsource,'round clock changed')
maps=['NativeLightRound','NativeLightCourse','NativeLightHeat','NativeLightHUD','LightEntryTicket','native.solo.lastLight.bots']
need(all(k.encode() in exe for k in maps),'a linked marker disappeared')
print(json.dumps({'scope48':ids,'sourceOnly49':sorted(set(ids)|{152}),'sourceOnly91':obs91,'sourceOnly134':obs134,'sourceOnly137':obs137,'sourceOnly324':list(range(324)), 'build':manifest['build'],'linkedMarkers':{k:exe.count(k.encode()) for k in maps},'selectedGraph':manifest['source_graph_sha256'],'publishedPhysicalScope':48,'fullSourceCollisionSHA':sha(fb),'productTerrainSHA':sha(b),'lastLightOffered':False,'actualLiveMode':False},sort_keys=True))
