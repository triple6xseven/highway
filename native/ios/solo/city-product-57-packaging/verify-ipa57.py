"""Independent final ZIP scan; no assembly."""
import json,plistlib,sys
from pathlib import Path
import package57 as p
old,new,wave,receipt,pins=map(Path,sys.argv[1:])
_,prior,op,om,air=p.donor(old)
b=p.base;w=p.archive(wave,prior[p.OLD41])
_,now=b.read(new,122)
assert set(now)==set(prior)|{p.WAVE}
assert all(now[k]==v for k,v in prior.items() if k not in (b.EXE,b.PLIST,b.INNER))
assert now[p.WAVE]==w
info=plistlib.loads(now[b.PLIST]);manifest=json.loads(now[b.INNER])
assert set(info)==set(op) and all(info[k]==v for k,v in op.items() if k not in ('CFBundleVersion','CFBundleShortVersionString','HighwaySourceRevision','HighwayNativeSourceRevision'))
assert info['CFBundleVersion']==p.BUILD and info['CFBundleShortVersionString']==p.VERSION and info['MinimumOSVersion']=='16.0'
proven=p.evidence(receipt,now[b.EXE],pins)
assert manifest['source']==info['HighwaySourceRevision']==info['HighwayNativeSourceRevision']==proven['linkSourceRevision']
assert manifest['source_graph_sha256']==p.GRAPH and manifest['expanded_city_physical_scope']==48
assert manifest['donor_ipa_sha256']==p.DONOR_SHA and manifest['build']==p.BUILD and manifest['version']==p.VERSION
assert manifest['libraries']==om['libraries'] and manifest['metal_source_sha256']==om['metal_source_sha256']
assert manifest['resources']==p.resources(om,w) and len(manifest['resources'])==100 and manifest['resource_inventory_sha256']==p.INVENTORY
assert p.sha(now[b.EXE])==manifest['executable_sha256'] and now[b.EXE]!=prior[b.EXE]
b.executable(now[b.EXE])
assert not manifest['runtime_verified'] and not manifest['release_qualified'] and not manifest['physical_device_verified']
assert not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in now)
print(f'ASHLEY_CITY_SCOPE48_INDEPENDENT_IPA_PASS leaves=122 retained=118 resources=100 libraries=14 airTriples={air} unsigned=true unchangedTidal=true physicalDevice=false ipaSHA={p.sha(new.read_bytes())}')
