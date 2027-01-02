#!/usr/bin/env python3
import argparse,hashlib,json
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('bundle',type=Path);p.add_argument('--write-seal',action='store_true');a=p.parse_args();root=a.bundle.resolve();pins=json.loads((Path(__file__).resolve().parent/'ORIGINAL-PINS.json').read_text());H=lambda x:hashlib.sha256(x).hexdigest()
def raw(path):
 f=(root/path).resolve();assert f.is_relative_to(root) and f.is_file(),path;return f.read_bytes()
def check(path,digest,size=None):
 b=raw(path);assert H(b)==digest and (size is None or len(b)==size),path;return b
for path,digest in pins['files'].items():check(path,digest)
scene=json.loads(raw('original-scene-r3/MANIFEST.json'));assert scene['sourceRevision']==pins['sourceRevision'] and scene['sourceTree']==pins['sourceTree'] and scene['threeRevision']=='187' and len(scene['meshes'])==37 and scene['actualSourceGeometry']
for path,e in scene['files'].items():check('original-scene-r3/'+path,e['sha256'],e['bytes'])
atlas=scene.pop('plazaAtlas');assert atlas['bytes']==1024*512*4 and atlas['width']==1024 and atlas['height']==512 and atlas['format']=='RGBA8' and atlas['colorSpace']=='srgb';scene['files'].pop(atlas['path']);scene.pop('sourceAtlasRasterizer');assert H(json.dumps(scene,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode())==pins['originalSceneGeometryCanonicalSHA256']
horizon=json.loads(raw('native-horizon-r1/original-horizon-r1/HORIZON.json'));assert len(horizon['meshes'])==5 and horizon['waveGrid']['arcadeDrop']==55 and all(f['seaBaseY']==-58.6 for f in horizon['frames']);base='native-horizon-r1/original-horizon-r1/'
for e in horizon['meshes']:
 check(base+e['path'],e['sha256'],e['bytes'])
 for m in e['shaders'].values():check(base+m['path'],m['sha256'],m['bytes'])
gpu=json.loads(raw('native-gpu-r1/source-inputs-r2/GPU-ROAD-INPUTS.json'));check('native-gpu-r1/source-inputs-r2/source-colorspace.glsl',gpu['colorspaceSHA256']);ids={f['id'] for f in gpu['frames']};assert len(ids)==15
seals={}
for role,directory,filename,field,expected in [('road','native-gpu-r1/source-egl','SOURCE-GPU-RECEIPT.json','sourceInputSHA256',pins['files']['native-gpu-r1/source-inputs-r2/GPU-ROAD-INPUTS.json']),('horizon','native-horizon-r1/source-egl','SOURCE-HORIZON-GPU-RECEIPT.json','sourceHorizonSHA256',pins['files']['native-horizon-r1/original-horizon-r1/HORIZON.json'])]:
 path=directory+'/'+filename;b=raw(path);r=json.loads(b);assert r['schema']==1 and r['sourceRevision']==pins['sourceRevision'] and r[field]==expected and {f['id'] for f in r['frames']}==ids and len(r['frames'])==15 and 'llvmpipe' in r['driver']['renderer'].lower(),role
 if role=='road':assert {x['uniform'] for x in r['negativeControls']}=={'wide','plaza','magic','submerged'} and all(x['changedPixels']>100 for x in r['negativeControls'])
 if role=='horizon':assert r['sourceRoadInputSHA256']==pins['files']['native-gpu-r1/source-inputs-r2/GPU-ROAD-INPUTS.json'] and r['wrongNarrowSeaChangedPixels']>1000
 for e in r['frames']:assert e['path']==e['id']+'.rgba8' and e['coverage']>2000;check(directory+'/'+e['path'],e['sha256'],e['bytes'])
 seals[role]={'receiptPath':path,'receiptSHA256':H(b),'driver':r['driver']}
seal={'schema':1,'qualifiedParent':pins['qualifiedParent'],'selectedSourceGraph':pins['selectedSourceGraph'],'sourceRevision':pins['sourceRevision'],'sourceTree':pins['sourceTree'],'sceneGeometryCanonicalSHA256':pins['originalSceneGeometryCanonicalSHA256'],'originalCanvas2DAtlas':atlas,'sourceGPU':seals,'sourceOnly':True,'productActivation':False}
if a.write_seal:(root/'SOURCE-SEAL.json').write_text(json.dumps(seal,sort_keys=True,indent=2)+'\n')
else:assert json.loads(raw('SOURCE-SEAL.json'))==seal,'source artifact seal mismatch'
print('FREE_RIDE_VISUAL_SOURCE_BUNDLE_AUTHENTICATED',len(scene['meshes']),len(horizon['meshes']),len(ids),'source-only productActivation=false')
