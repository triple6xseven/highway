#!/usr/bin/env python3
"""Independent final donor-vs-candidate ZIP and metadata comparison, no writes."""
from pathlib import Path
import argparse,importlib.util,json,plistlib
D=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('pkg',D/'package60.py');p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
ap=argparse.ArgumentParser();[ap.add_argument(n,type=Path) for n in ('donor','ipa','link','joblog','pins','tidalzip','receipt')];ap.add_argument('--server-readiness',type=Path);ap.add_argument('--server-readiness-sha');x=ap.parse_args()
_,old,op,om,air=p.donor(x.donor);_,new=p.archive_members(x.ipa,prefix=p.PREFIX,count=122)
assert set(old)==set(new)
changes={k for k in old if new[k]!=old[k]};assert changes=={p.EXE,p.PLIST,p.INNER} and len(old)-len(changes)==119
exe,proof=p.verify_evidence(x.link,x.joblog,x.pins,x.tidalzip);assert p.same(json.loads(p.read_real(x.receipt,16_384)),proof)
assert exe==new[p.EXE] and p.sha(exe)==proof['executableSHA256'];p.executable(exe)
info=plistlib.loads(new[p.PLIST]);manifest=json.loads(new[p.INNER]);enabled,server_sha,server_qualification=p.server_ready(x.server_readiness,x.server_readiness_sha)
assert info[p.FLAG] is enabled and type(info[p.FLAG]) is bool
assert set(info)==set(op) and op[p.FLAG] is False
allowed={'CFBundleVersion','CFBundleShortVersionString','HighwaySourceRevision','HighwayNativeSourceRevision',p.FLAG}
assert all(info[k]==v for k,v in op.items() if k not in allowed)
assert info['CFBundleVersion']==p.BUILD and info['CFBundleShortVersionString']==p.VERSION
assert info['MinimumOSVersion']=='16.0' and info['CFBundleIdentifier']==p.BUNDLE
assert info['HighwaySourceRevision']==info['HighwayNativeSourceRevision']==p.LINK_SOURCE
assert info['UISupportedInterfaceOrientations']==op['UISupportedInterfaceOrientations']
assert set(manifest)==set(om)|{'tidal_combined_graph_sha256','tidal_actual_apple_artifact_sha256'}
manifest_allowed={'build','version','source','source_graph_sha256','executable_sha256','mode','runtime_verified','physical_device_verified','release_qualified','donor_ipa_sha256','native_ride_log_receiver_enabled','native_ride_log_server_readiness_sha256','native_ride_log_server_qualification'}
assert all(p.same(manifest[k],v) for k,v in om.items() if k not in manifest_allowed)
assert manifest['version']==p.VERSION and manifest['build']==p.BUILD and manifest['source']==p.LINK_SOURCE and manifest['source_graph_sha256']==p.GRAPH
assert manifest['bundle_id']==p.BUNDLE and manifest['donor_ipa_sha256']==p.DONOR and manifest['executable_sha256']==p.sha(exe)
assert manifest['native_ride_log_receiver_enabled'] is enabled and manifest['native_ride_log_server_readiness_sha256']==server_sha and manifest['native_ride_log_server_qualification']==server_qualification and manifest['source_projection_sha256']==p.PROJECTION
assert manifest['tidal_combined_graph_sha256']==p.COMBINED and manifest['tidal_actual_apple_artifact_sha256']==p.TIDAL_ZIP
assert all(manifest[k] is False for k in ('runtime_verified','release_qualified','physical_device_verified'))
assert manifest['expanded_city_physical_scope']==48 and len(manifest['resources'])==100 and len(manifest['libraries'])==14
assert manifest['resource_inventory_sha256']==p.INVENTORY==p.sha(p.canon(manifest['resources']))
assert all(p.sha(new[p.PREFIX+k])==v['sha256'] and len(new[p.PREFIX+k])==v['bytes'] for k,v in manifest['resources'].items())
assert p.sha(new[p.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'])==p.WAVE
assert sum(p.metal(new[p.PREFIX+k+'.metallib']) for k in manifest['libraries'])==air==52
assert not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in new)
print(f'BUILD60_TIDAL_OUTSKIRTS_INDEPENDENT_UNSIGNED_PASS leaves=122 retained=119 resources=100 libraries=14 airTriples=52 old48=true unchangedResources=true tidalActualOffscreen=true actualNewCityMetalRun=false networkEnabled={str(enabled).lower()} physicalDevice=false ipaSHA={p.sha(x.ipa.read_bytes())}')
