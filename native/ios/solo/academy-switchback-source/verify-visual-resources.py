#!/usr/bin/env python3
"""Verify all source artifacts and pre-existing original showroom bytes; no package activation."""
import argparse, hashlib, io, json, zipfile
from pathlib import Path
H=lambda b:hashlib.sha256(b).hexdigest()
HERE=Path(__file__).resolve().parent

def require(ok,message):
    if not ok: raise ValueError(message)

def same(path,pin):
    require(path.is_file() and not path.is_symlink(),f'input {path.name}')
    data=path.read_bytes();require(H(data)==pin,f'digest {path.name}');return data

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('repo',type=Path);ap.add_argument('source',type=Path);ap.add_argument('--check-only',action='store_true');a=ap.parse_args()
    root=a.source.resolve();g=root/'generated';repo=a.repo.resolve()
    manifest=json.loads((HERE/'VISUAL-RESOURCE-MANIFEST.json').read_text());s=json.loads(same(g/'MANIFEST.json',manifest['sourceManifest']))
    require((g/'MANIFEST.json').read_bytes()==(HERE/'VISUAL-SOURCE-MANIFEST.json').read_bytes(),'source manifest identity')
    for name,pin in s['files'].items():same(g/name,pin)
    same(root/'old-highway-scene-fixtures.json',manifest['oldHighwaySourceFixture'])
    for sub,key in [('meshes','allSourceMeshFiles'),('shaders','allSourceShaderFiles')]:
        expected=manifest[key];require({p.name for p in (g/sub).iterdir()}==set(expected),f'file list {sub}')
        for name,pin in expected.items():same(g/sub/name,pin)
    cap=repo/'native/ios/solo/original-gameplay-product/resource-capsules';parts=manifest['existingShowroomCapsuleParts'];require({p.name for p in cap.glob('OriginalShowroomV1-*.zip.part')}==set(parts),'showroom capsule inventory')
    packed=io.BytesIO(b''.join(same(cap/name,pin)for name,pin in sorted(parts.items())))
    with zipfile.ZipFile(packed) as z:
        pre='OriginalShowroomV1/';members=set(z.namelist());require(len(members)==len(z.namelist())==17,'existing capsule entries')
        require(H(z.read(pre+'showroom.json'))==manifest['existingShowroomManifest'],'showroom manifest')
        require(z.read(pre+'scenery.json')==same(g/'scenery.json',manifest['existingSceneryManifest']),'existing scenery manifest')
        require(z.read(pre+'noise.rgba')==same(g/'asphalt.rgba8',manifest['existingNoiseRGBA8']),'existing asphalt')
        missing={};active={r['id']for r in manifest['activePools']};require(active==set(s['activePools'])|{'coast.motes','wraith.dust'},'active pool list')
        catalog={r['id']:r for r in json.loads((g/'scenery.json').read_text())['meshes']};horizon={r['id']:r for r in json.loads((g/'horizon.json').read_text())['meshes']}
        for r in manifest['activePools']:
            require(catalog[r['id']]['sha256']==r['sha256'],'mesh identity');data=same(g/r['path'],r['sha256']);require(len(data)==r['bytes'],'mesh byte count')
            if r['residency']=='existing-original-showroom': require(z.read(pre+r['path'])==data,'existing mesh bytes')
            else:require(r['residency']=='additional-original-source-mesh' and pre+r['path'] not in members,'additional mesh identity');missing[r['sha256']]=len(data)
        require(len(missing)==manifest['additionalUniqueMeshes']==14 and sum(missing.values())==manifest['additionalUniqueBytes']==599468,'additional resources')
        for r in manifest['horizonGeometry']:
            m=horizon[r['id']];b=same(g/'meshes'/f"{m['sha256']}.bin",m['sha256']);p=next(x for x in m['attributeStreams']if x['name']=='position');i=m['index']
            raw=b[p['offset']:p['offset']+p['length']]+b[i['offset']:i['offset']+i['length']]
            require(len(raw)==r['bytes'] and H(raw)==r['sha256'] and raw==z.read(pre+r['name']),'existing horizon bytes')
    receipt={'schema':manifest['schema'],'sourceMeshes':len(manifest['allSourceMeshFiles']),'sourceShaders':len(manifest['allSourceShaderFiles']),'sourceScenePools':len(active),'additionalUniqueMeshes':len(missing),'additionalUniqueBytes':sum(missing.values()),'existingHorizonMeshes':len(manifest['horizonGeometry']),'exactOriginalAsphalt':True,'exactOriginalSceneryManifest':True,'productActivation':False,'integratedRenderer':False}
    data=(json.dumps(receipt,indent=2,sort_keys=True)+'\n').encode();out=root/'visual-resource-receipt.json'
    if a.check_only:require(out.read_bytes()==data,'existing resource receipt')
    else:
        require(not out.exists(),'refusing to overwrite receipt');out.write_bytes(data)
    print('ACADEMY_VISUAL_ORIGINAL_RESOURCE_PROOF',json.dumps(receipt,sort_keys=True))

if __name__=='__main__':main()
