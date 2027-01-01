#!/usr/bin/env python3
"""Independent post-assembly structural/rollback inspection ONLY.
No candidate has been assembled or approved by this lane. Actual City and
combined product qualification must separately pass before future use.
"""
from pathlib import Path
import argparse,json,plistlib,re,sys
import preflight as f

def rollback(repo,original,path):
 _,_,old,op,om,_=f.donor(repo,original);_,_,r,rp,rm,_=f.donor(repo,path)
 assert old==r and op==rp and om==rm and f.sha(path.read_bytes())==f.DONOR
 print('BUILD61_ROLLBACK_IDENTITY_PASS exactDeliveredBuild60=true exactPriorResourceInventory=true extraOwner152LeafAbsent=true priorReceiverStateRestored=true noAssembly=true')

def candidate_delta(repo,base,candidate,original,archive,prior_readiness,path,link_json,link_sha,current_path,current_sha):
 # A future integrator supplies externally verified actual optimized link pins.
 # This scanner only checks archive structure against them, not City GPU proof
 # or trusted workflow provenance, and never approves/re/packages an IPA.
 _,inventory=f.source_plan(repo,base,candidate);p,_,old,op,om,air=f.donor(repo,original)
 delta=f.archive_delta(old[p.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'],f.pinned(archive,f.ARCHIVE_SHA,f.ARCHIVE_BYTES))
 link=json.loads(f.pinned(link_json,link_sha,16_384));keys={'schema','sourceRevision','graphSHA256','sourcePlanSHA256','executableSHA256','sdk','workflowRunID','workflowJobID','artifactID','linkArtifactSHA256','actualAppleSDK','workflowConclusion','compileFlags','selectedProductScope','resourceInventorySHA256'}
 assert set(link)==keys and link['schema']=='city152-build61-external-link-pin-v1'
 assert link['graphSHA256']==f.GRAPH and link['sourcePlanSHA256']==f.SOURCE_PLAN_SHA and link['sdk']=='arm64-apple-ios16.0' and link['actualAppleSDK'] is True and link['workflowConclusion']=='success'
 assert re.fullmatch('[a-f0-9]{40}',link['sourceRevision']) and link['sourceRevision']!=f.DONOR_SOURCE and all(re.fullmatch('[a-f0-9]{64}',link[k]) for k in ('executableSHA256','linkArtifactSHA256'))
 assert all(type(link[k]) is int and link[k]>0 for k in ('workflowRunID','workflowJobID','artifactID'))
 assert type(link['compileFlags']) is list and all(isinstance(s,str) for s in link['compileFlags']) and len(set(link['compileFlags']))==len(link['compileFlags']) and f.same(link['selectedProductScope'],49) and link['resourceInventorySHA256']==f.NEW_INV
 f.atomic_pair(link['compileFlags'],49,inventory,om['resources'])
 _,new=p.archive_members(path,prefix=p.PREFIX,count=123)
 added=p.PREFIX+f.NEW_LEAF;assert set(new)==set(old)|{added}
 edits={k for k in old if new[k]!=old[k]};assert edits=={p.EXE,p.PLIST,p.INNER} and len(old)-len(edits)==119
 assert new[added]==archive.read_bytes() and f.sha(new[added])==f.ARCHIVE_SHA
 p.executable(new[p.EXE]);assert f.sha(new[p.EXE])==link['executableSHA256']!=f.DONOR_EXECUTABLE
 info=plistlib.loads(new[p.PLIST]);m=json.loads(new[p.INNER])
 # Absent fresh carry proof always means false. No inferred old permission.
 assert (current_path is None)==(current_sha is None)
 if current_path is None:enabled,readiness_sha,qual=False,None,None
 else:enabled,readiness_sha,qual=f.current_server_transfer(repo,base,candidate,prior_readiness,current_path,current_sha,link['sourceRevision'])
 assert info[f.RECEIVER_FLAG] is enabled and type(info[f.RECEIVER_FLAG]) is bool
 assert set(info)==set(op);allowed={'CFBundleVersion','CFBundleShortVersionString','HighwaySourceRevision','HighwayNativeSourceRevision',f.RECEIVER_FLAG}
 assert all(info[k]==v for k,v in op.items() if k not in allowed)
 assert info['CFBundleVersion']=='61' and info['CFBundleShortVersionString']=='0.1.30' and info['CFBundleIdentifier']==f.BUNDLE and info['MinimumOSVersion']=='16.0' and info['UISupportedInterfaceOrientations']==op['UISupportedInterfaceOrientations']
 assert info['HighwaySourceRevision']==info['HighwayNativeSourceRevision']==m['source']==link['sourceRevision']
 assert m['build']=='61' and m['version']=='0.1.30' and m['bundle_id']==f.BUNDLE and m['source_graph_sha256']==f.GRAPH and m['executable_sha256']==link['executableSHA256'] and m['expanded_city_physical_scope']==49
 assert m['donor_ipa_sha256']==f.DONOR and m['resource_inventory_sha256']==f.NEW_INV and f.same(m['resources'],inventory)
 assert f.same(m['libraries'],om['libraries']) and f.same(m['metal_source_sha256'],om['metal_source_sha256'])
 for k in ('source_projection_sha256','tidal_actual_apple_artifact_sha256','tidal_combined_graph_sha256','owner_source'):assert m[k]==om[k]
 assert m['native_ride_log_receiver_enabled'] is enabled and m['native_ride_log_server_readiness_sha256']==readiness_sha and m['native_ride_log_server_qualification']==qual
 assert all(m[k] is False for k in ('runtime_verified','physical_device_verified','release_qualified'))
 assert all(f.sha(new[p.PREFIX+k])==v['sha256'] and len(new[p.PREFIX+k])==v['bytes'] for k,v in inventory.items())
 assert sum(p.metal(new[p.PREFIX+k+'.metallib']) for k in m['libraries'])==air==52
 assert not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in new)
 print('BUILD61_EXISTING_ARCHIVE_STRUCTURAL_DELTA_PASS oldLeavesExact119=true newArchive152=true newLeaves123=true resources101=true scope49Metadata=true externallyPinnedLinkFlags=true networkEnabled='+str(enabled).lower()+' NOT_ACTUAL_QUALIFICATION=true sha='+f.sha(path.read_bytes()))
if __name__=='__main__':
 a=sys.argv[1:];assert a
 if a[0]=='--rollback':assert len(a)==4;rollback(*map(Path,a[1:]))
 elif a[0]=='--candidate':
  ap=argparse.ArgumentParser();[ap.add_argument(n,type=Path) for n in ('repo','base','candidate','donor','archive','prior_readiness','ipa','link_json')];ap.add_argument('link_sha');ap.add_argument('--current-readiness',type=Path);ap.add_argument('--current-readiness-sha');x=ap.parse_args(a[1:]);candidate_delta(x.repo,x.base,x.candidate,x.donor,x.archive,x.prior_readiness,x.ipa,x.link_json,x.link_sha,x.current_readiness,x.current_readiness_sha)
 else:raise SystemExit('--rollback REPO DONOR60 ROLLBACK_IPA | --candidate REPO BASE60_GRAPH CANDIDATE61_GRAPH DONOR60 ARCHIVE PRIOR_READINESS EXISTING_IPA EXTERNAL_LINK_PINS LINK_PINS_SHA [--current-readiness FRESH_SEPARATE_CARRY_RECEIPT --current-readiness-sha SHA]')
