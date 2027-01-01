"""Isolated actual resource/domain declarations only; no application, Stage, rendering or shipping flag.
The six test executables exercise conditional flags on real archive bytes, with no product linkage.
"""
from pathlib import Path
import hashlib,json,sys,subprocess,shutil,os
D=Path(__file__).resolve().parent
graph,donor,private,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert not out.exists(); files={q.name:q.read_bytes()for q in graph.iterdir()}
sha=lambda b:hashlib.sha256(b).hexdigest()
assert len(files)==345 and sha((json.dumps({k:sha(v) for k,v in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())=='c6afc58837128842e456246c585ba66d06095c0e91e325226370e0316236a3f5'
assert sha(private.read_bytes())=='6ddca7e3190643742c1082875e61dd58796282ab7755d1655cf3e3f0cfef2063'
m=json.loads((donor/'X44EngineeringBuildManifest.json').read_bytes());assert m['source']=='9f09ccadfdc774a160aadd6b7d5b25aa2e4c2ea0'
out.mkdir();root=out/'assets';root.mkdir()
for name in ('old','new','missing-prefix','foreign-leaf','mutated'):
    p=root/name;p.mkdir()
    for folder in ('CityHeliosPhysicalAssetsX44','CityFullHeightStoreV1'):
        q=p/folder;q.mkdir()
        for leaf in (donor/folder).iterdir():
            if leaf.name=='terrain-private-48-plus-152.json':continue
            n=folder+'/'+leaf.name;v=leaf.read_bytes();assert len(v)==m['resources'][n]['bytes'] and sha(v)==m['resources'][n]['sha256']
            if name=='missing-prefix' and leaf.name=='terrain-asterion-41.json':continue
            (q/leaf.name).write_bytes(v)
    q=p/'CityHeliosPhysicalAssetsX44'
    if name!='old':
        raw=bytearray(private.read_bytes())
        if name=='mutated':raw[-2]^=1
        (q/'terrain-private-48-plus-152.json').write_bytes(raw)
    if name=='foreign-leaf':(q/'not-sealed.json').write_text('{}')
# Exact declarations copied verbatim, not a mock loader or rewritten gate.
s=files['CityHeliosProductBindingX44.swift'].decode()
start=s.index('enum CityExpandedWorldDomain:Equatable')
end=s.index('/// One private X41 owner',start)
stage=files['CityPracticeStage.swift'].decode()
i=stage.index('struct CityHeliosProductAssets {');j=stage.index('/// The actual existing input reducer',i)
# Also compile the exact archive-derived visual authority declaration,
# not palette or render math. Its real nested error enum is copied verbatim;
# no Stage, snapshot, camera, Metal frame or renderer exists in this probe.
palette=files['CityAsterionSourcePalette.swift'].decode()
ps=palette.index('struct CityAsterionSceneScope:Equatable');pe=palette.index('enum CityAsterionSourcePalette {',ps)
error='    enum Failure:Error {case scope,invalid}';assert palette.count(error)==1
visual_scope=palette[ps:pe]+'enum CityAsterionSourcePalette {\n'+error+'\n}\n'
types=out/'ResourceDeclarations.swift';types.write_text('import Foundation\n'+s[start:end]+stage[i:j]+visual_scope)
names=['CityTileArchive.swift','CityFullHeightStore.swift','CityTrafficOnlyTerrain.swift']
swift=os.environ.get('SWIFTC','swiftc')
flags=[f'HIGHWAY_CITY_EXPANDED_{n}_PRODUCT_CANDIDATE' for n in (38,39,41,48,49)]
variants=[('off49',flags[:-1],48),('full49',flags,49)]+[(f'missing{n}',[f for f in flags if f!=flags[i]],expected)for i,(n,expected)in enumerate([(38,36),(39,38),(41,39),(48,41)])]
for label,defs,expected in variants:
    target=out/label
    command=[swift,'-Onone','-whole-module-optimization','-swift-version','5','-parse-as-library',*[x for d in defs for x in ('-D',d)],*[str(graph/n)for n in names],str(types),str(D/'LoaderChecks.swift'),'-o',str(target)]
    subprocess.run(command,check=True)
    subprocess.run([str(target),str(expected),str(root)],check=True)
print('CITY152_RESOURCE_ONLY_MATRIX_PASS cases=6 productExecutable=false scene=false actualApple=false noIPA=true',flush=True)
