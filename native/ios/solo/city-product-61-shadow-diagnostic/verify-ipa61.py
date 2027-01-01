#!/usr/bin/env python3
"""Independent reader of Build61 and its three-leaf delta; no writes."""
from pathlib import Path
import json,plistlib,sys
import plan61 as q
import package61 as p
def verify(donor,candidate,link,job,pins,server,digest):
 _,old,oldinfo,oldmanifest=q.donor(donor)
 e,l=p.verify_actual(link,job,pins);ready=p.check_server(server,digest,l['source'])
 _,new=q.zipfiles(candidate)
 assert set(old)==set(new) and len(new)==122
 assert {n for n in old if old[n]!=new[n]}=={q.EXE,q.PLIST,q.INNER}
 assert new[q.EXE]==e;q.executable(new[q.EXE])
 info=plistlib.loads(new[q.PLIST]);m=json.loads(new[q.INNER])
 changed_plist={k for k in info if info[k]!=oldinfo.get(k)}
 assert set(info)==set(oldinfo) and changed_plist=={'CFBundleVersion','CFBundleShortVersionString','HighwaySourceRevision','HighwayNativeSourceRevision'}
 assert info['CFBundleVersion']==m['build']==q.BUILD and info['CFBundleShortVersionString']==m['version']==q.VERSION
 assert info['HighwaySourceRevision']==info['HighwayNativeSourceRevision']==m['source']==l['source']
 assert info['CFBundleIdentifier']==m['bundle_id']==q.BUNDLE and info['MinimumOSVersion']=='16.0'
 assert info[q.ENABLE] is m['native_ride_log_receiver_enabled'] is True and m['native_ride_log_server_readiness_sha256']==ready and m['native_ride_log_server_qualification']=='live-linux-foundation-synthetic-shadow-test-only'
 assert m['source_graph_sha256']==q.GRAPH and m['owner_source']==q.OWNER and m['donor_ipa_sha256']==q.DONOR
 assert m['city_single_flight_shadow_record_opt_in'] is True and m['city_single_flight_shadow_source_receipt_sha256']==q.OPTIN and m['city_single_flight_shadow_sdk_receipt_sha256']==q.SDK_RECEIPT and m['city_single_flight_shadow_link_plan_sha256']==p.PLAN
 assert m['city_single_flight_shadow_actual_link_artifact_sha256']==l['artifactSHA256'] and m['city_single_flight_shadow_link_receipt_sha256']==l['linkReceiptSHA256']
 assert m['runtime_verified'] is m['physical_device_verified'] is m['release_qualified'] is False
 assert m['expanded_city_physical_scope']==48 and m['tidal_actual_apple_artifact_sha256']==q.TIDAL and m['tidal_combined_graph_sha256']==q.COMBINED
 assert m['resources']==oldmanifest['resources'] and m['libraries']==oldmanifest['libraries'] and m['metal_source_sha256']==oldmanifest['metal_source_sha256']
 assert m['executable_sha256']==q.sha(e) and m['resource_inventory_sha256']==q.RESOURCES
 assert not any('_CodeSignature' in n or n.endswith('embedded.mobileprovision') or 'terrain-asterion-49' in n for n in new)
 assert len(m['resources'])==100 and len(m['libraries'])==14 and sum(q.metal(new[q.PREFIX+k+'.metallib']) for k in m['libraries'])==52
 print('BUILD61_SHADOW_IPA_INDEPENDENT_PASS old119Leaves=true actualAppleLink=true compatibleServerEvidence=true physicalIPhone=false releaseQualified=false sha='+q.sha(candidate.read_bytes()))
if __name__=='__main__':
 assert len(sys.argv)==8
 *a,digest=sys.argv[1:];verify(*map(Path,a),digest)
