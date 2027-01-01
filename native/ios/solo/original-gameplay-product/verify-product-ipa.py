#!/usr/bin/env python3
"""Independent final ZIP and parsed metadata comparison. Never writes."""
from pathlib import Path
import argparse,importlib.util,json,plistlib,stat,zipfile
if not __debug__:raise RuntimeError('Verification requires enabled assertions')
here=Path(__file__).resolve().parent
s=importlib.util.spec_from_file_location('pkg',here/'package-verified-product.py');p=importlib.util.module_from_spec(s);s.loader.exec_module(p)
a=argparse.ArgumentParser()
for n in ('donor','assets','apple','gate','proof','ipa'):a.add_argument(n,type=Path)
x=a.parse_args()
graph,link,gate,res,exe,libs,libplan=p.checked_inputs(x.donor,x.assets,x.apple,x.gate,x.proof)
P=p.P;v=p.v;sha=p.sha
def archive(path):
    assert path.is_file() and not path.is_symlink()
    with zipfile.ZipFile(path) as z:
        infos=z.infolist();names=[i.filename for i in infos]
        assert len(names)==len(set(names)) and all(n.startswith(P) and v.leaf(n) for n in names)
        assert not any(i.is_dir() or stat.S_ISLNK(i.external_attr>>16) or i.flag_bits&1 for i in infos)
        assert sum(i.file_size for i in infos)<200_000_000 and z.testzip() is None
        return {i.filename:z.read(i) for i in infos},{i.filename:i.external_attr for i in infos}
old,attrs=archive(x.donor);new,newattrs=archive(x.ipa)
pins=p.load(here/'RESOURCE-PINS.json')['files']
expected=set(old)|{P+n for n in pins}|{P+n+'.metallib' for n in libs}
assert set(new)==expected and len(new)==len(expected)
changes={n for n in old if old[n]!=new[n]}
assert changes=={P+'Info.plist',P+'HighwayNative',P+'Player.metallib',P+'X44EngineeringBuildManifest.json'}
assert all(attrs[n]==newattrs[n] for n in old)
assert all(newattrs[n]>>16==0o100644 for n in set(new)-set(old))
for n,pin in pins.items():
    raw=new[P+n];assert raw==(x.assets/n).read_bytes() and len(raw)==pin['bytes'] and sha(raw)==pin['sha256']
for n,raw in libs.items():
    assert new[P+n+'.metallib']==raw;p.metal(raw)
assert new[P+'HighwayNative']==exe;p.macho(exe)
op=plistlib.loads(old[P+'Info.plist']);np=plistlib.loads(new[P+'Info.plist'])
assert set(op)==set(np)
allowed={'CFBundleVersion','CFBundleShortVersionString','HighwaySourceRevision','HighwayNativeSourceRevision'}
assert all(np[k]==op[k] for k in op if k not in allowed)
assert np['CFBundleIdentifier']==v.BUNDLE and np['HighwayNativeLogReceiverEnabled'] is True
assert np['HighwaySourceRevision']==np['HighwayNativeSourceRevision']==link['sourceRevision']
assert int(np['CFBundleVersion'])>61 and np['CFBundleShortVersionString']==f"0.1.{int(np['CFBundleVersion'])-31}"
om=json.loads(old[P+'X44EngineeringBuildManifest.json']);nm=json.loads(new[P+'X44EngineeringBuildManifest.json'])
assert om['schema']==nm['schema']==1
historical=('owner_source','tidal_combined_graph_sha256','tidal_actual_apple_artifact_sha256','source_projection_sha256','metal_source_sha256')
assert all(k in om and k not in nm for k in historical)
assert nm['historical_build60_provenance']=={k:om[k] for k in historical}
assert nm['build']==np['CFBundleVersion'] and nm['version']==np['CFBundleShortVersionString'] and nm['source']==link['sourceRevision']
assert nm['source_graph_sha256']==graph['productGraph'] and nm['executable_sha256']==sha(exe)
assert nm['expanded_city_physical_scope']==136 and nm['bundle_id']==v.BUNDLE
assert nm['native_ride_log_receiver_enabled'] is True and nm['native_ride_log_server_readiness_sha256']==om['native_ride_log_server_readiness_sha256']
assert nm['native_ride_log_server_qualification']==om['native_ride_log_server_qualification']
assert nm['resources']=={**om['resources'],**pins}
assert nm['libraries']=={**om['libraries'],**{n:sha(b) for n,b in libs.items()}}
assert nm['resource_inventory_sha256']==sha(v.canon(nm['resources']))
assert all(sha(new[P+n])==i['sha256'] and len(new[P+n])==i['bytes'] for n,i in nm['resources'].items())
assert nm['actual_apple_native_qualification'] is True and nm['physical_device_verified'] is False
assert nm['release_qualified'] is False and nm['runtime_verified'] is False
assert nm['product_gate_sha256']==sha(x.gate.read_bytes()) and nm['product_flags']==link['flags']
whale=p.load(x.proof/gate['evidenceFiles']['whale']['file'])
assert nm['reviewed_activation_sha256']==link['reviewedActivationSHA256']==graph['reviewedActivationSHA256']
assert nm['whale_semantic_scope']==whale['sameAppleWhaleContributionScope'] and nm['whale_full_scene_raw_strict']==whale['strictSameAppleFullScene'] and nm['whale_original_cross_api_strict']==whale['strictOriginalCrossAPI']
assert nm['donor_ipa_sha256']==v.DONOR_SHA and nm['product_metal_sources_sha256']==link['metalSourcesSHA256']
assert not any('_CodeSignature' in n or n.endswith('embedded.mobileprovision') for n in new)
print(json.dumps({'actualAppleLinked':True,'unsigned':True,'leafCount':len(new),'retainedOldLeaves':len(old)-len(changes),'resources':len(nm['resources']),'libraries':len(nm['libraries']),'sha256':sha(x.ipa.read_bytes()),'sourceGraph':graph['productGraph'],'physicalIPhone':False},sort_keys=True))
