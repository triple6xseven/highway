#!/usr/bin/env python3
"""Build61 source/resource identity preflight. No assembly, link or network.
The current private City actual GPU run is not qualified. This file cannot
produce a product IPA or mint any actual Apple/source/server permission.
"""
from pathlib import Path
import hashlib,importlib.util,json,plistlib,re,sys
from datetime import datetime,timezone
BASE='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
GRAPH='c6afc58837128842e456246c585ba66d06095c0e91e325226370e0316236a3f5'
SOURCE_PLAN_SHA='c67a7659e5dc74ec116b87321565244461939fa336451cc319305cef0d0038ce'
DONOR='fee2fc7f5d762d41e5dfa25b6d2c99ad09dd6a9e4dfbcb783e096c584accee57'
DONOR_BYTES=19814436;DONOR_SOURCE='dc9a18871a5c1e309b51377f7bb41771dbfd0f8b'
DONOR_EXECUTABLE='ff9fc2a903cf36c8d11ff4e7b97ae19ce2bbc3fef710d2285233d7774c78a009'
DONOR_LEAVES='df1fc5447f3a64b1effa1aeda3be7993bf1f09136933768a0981b7106546995c'
OLD_INV='07afe2aae271106ee8c8f23775aabe99ddad6c3dd70405acca8be61975db3667'
NEW_INV='8d89d20bb8d24c00a88be36987fd56ab4f6f9405f3dca04093da4413b231236a'
OLD_WAVE='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
NEW_LEAF='CityHeliosPhysicalAssetsX44/terrain-private-48-plus-152.json';ARCHIVE_SHA='6ddca7e3190643742c1082875e61dd58796282ab7755d1655cf3e3f0cfef2063';ARCHIVE_BYTES=988541
PRODUCT_FLAG='HIGHWAY_CITY_EXPANDED_49_PRODUCT_CANDIDATE';PREREQ=tuple('HIGHWAY_CITY_EXPANDED_'+str(n)+'_PRODUCT_CANDIDATE' for n in (38,39,41,48))
BUNDLE='io.github.triple6xseven.highway.nativeprototype';RECEIVER_FLAG='HighwayNativeLogReceiverEnabled'
PRIOR_READINESS='79c77fba55947936e78f847f0ab438f75bdb3f3e491afd3a0841ef7347ae625f'
PRIOR_PACKAGER_SHA='10d50585ce43686b93f8245c02c348e28a2d9ebb6d989f33d98a4db65c4a35b2'
PROBE_SHA='14faaad55fc1e0aaff47c594bd31f67dd357a918da9ff7a2c0f1b2b0a95d45b3'
WIRE_SHA='233c1080e15366962fe8ce32dabd2215a1202200957988844ac6fed6383aa182'
GLOW_SHA='5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94'
WORKER_SHA='5af36757a49767920421e045bbd0fc228ccbc18ff6d3f43521a1c5ce0acbc99a'
DEPLOYMENT='8aa18e6c-bdf4-4cf5-863a-5cd3044aa624';WORKER_VERSION='9dbeee9a-f7e2-4e38-978f-e17653ba2520'
PRIOR_DEPLOYMENT='a238f95c-dde1-4e1b-90b5-b8399d9b3053';PRIOR_VERSION='72880c48-f5e1-441d-86f0-e55a882edd08'
ENDPOINT='https://highway-rides.triple6xseven.workers.dev/v1/native-ride'
LOG_OWNERS={
 'NativeRideLogSend.swift':WIRE_SHA,
 'CityAsterionProductController.swift':'97e2016bcb66ef4bc784e86c206296031fbf71e4ef180a3c6a53df2380302027',
 'CityRouteStopEvidence.swift':'bad2bdf555cc6f733d8fc7e0f5c4caa07db3a6634e6a70df9869247cf453a593',
 'TidalLiveController.swift':'ae3c7ea460c5a7e1dec35c6f7c5aa93c0f8d88664f52e36d0a07be51c9719c55',
 'TidalLiveHUD.swift':'79b6b78e159a23d0b7b83ab3277b858c1043db7f6c05d72f32afa4ab752f9e74',
 'NativePracticeDiagnostics.swift':'2f3e4c839167065c09ad307d5fb33b8a71e88ed7d20088dd2ee77dea6627416c',
 'CityX33PreviewDiagnostics.swift':'e0aaf917e9a7a0702c32350f4476b504ba83ffcdf55bb482167e9109259feb61',
 'CityX33PreviewDiagnosticUI.swift':'2e437d5783c78f4473eb455f5c7987bf3310216ad18ea9b43ae13d9495a9d7a5',
 'TidalLiveDiagnostics.swift':'bf1bf98a77602f1da85a8d5c7be370f1bfb124e94cba5bc2cf8420c08add1d55',
}
TIDAL_OWNERS={'TidalDistrictMesh.swift':'1d000e039601a783e36c9bcbb177fb3d20b1180f3212995bc6faaaeadb2d9ce7','TidalSportSession.swift':'0f240ab1f6f13959fa9f3059d5bad7a14bc62f4b4a9d226afbc477f95decf0ec','TidalWorldSurface.swift':'86a3648cb7fc76e50a8c20d48b20b0b388bb829821e350a93978d2bbd903b983'}
EXTRA_STATIC=[379,1257,1258,1259,1260,1261]
EXTRA_STREET=[22,23,24,25,2705,2706,2707,2708,2709,2710,2711,2712,2713,2714,2715,2716,2717,5971,5972,5973,6560,6563,6565,6568,6571,9642,9643,9644,11235]
PENDING_CITY_RUN=53185554745 # checked failure; NOT a positive artifact gate.
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def same(a,b):return canon(a)==canon(b)
def read_real(p,cap=None):
 assert p.is_file() and not p.is_symlink(),p
 if cap is not None:assert 0<p.stat().st_size<=cap,p
 return p.read_bytes()
def pinned(p,h,cap=None):
 r=read_real(p,cap);assert sha(r)==h,(p,sha(r),h);return r
def graph(path,pin):
 paths=list(path.iterdir());assert len(paths)==345 and all(q.suffix=='.swift' and q.is_file() and not q.is_symlink() for q in paths)
 rows={q.name:sha(q.read_bytes()) for q in paths};assert sha(canon(rows))==pin
 return rows

def prior_packager(repo):
 d=repo/'native/ios/solo/city-product-60-tidal-health-log-packaging';p=d/'package60.py';pinned(p,PRIOR_PACKAGER_SHA,64_000);pinned(d/'LinuxSyntheticWireProbe.swift',PROBE_SHA,64_000)
 spec=importlib.util.spec_from_file_location('verified_previous_packager',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);assert m.GRAPH==BASE and m.WIRE_SHA==WIRE_SHA and m.LINK_SOURCE==DONOR_SOURCE
 return m

def source_plan(repo,base,candidate):
 d=repo/'native/ios/solo/city-product-61-owner152-source-plan'
 plan=json.loads(pinned(d/'source-plan.json',SOURCE_PLAN_SHA,16_384))
 inventory=json.loads(pinned(d/'private-resource-inventory.json',NEW_INV,32_768))
 og,ng=graph(base,BASE),graph(candidate,GRAPH);assert set(og)==set(ng)
 changed={n:{'before':og[n],'after':ng[n]} for n in og if og[n]!=ng[n]}
 assert same(changed,plan['changedOwners']) and len(changed)==10 and plan['unchangedOwners']==335
 assert plan['baseCombinedGraph']==BASE and plan['candidateGraph']==GRAPH and plan['sourceCount']==345 and plan['candidateCompileFlag']==PRODUCT_FLAG and set(plan['existingPrerequisiteFlags'])==set(PREREQ)
 assert all(plan[k] is False for k in ('compileFlagEnabled','actualiPhoneOSLink','productActivation','ipaCreated','deviceQualified','receiverAuthorizationChanged'))
 assert plan['selectedProductWithoutNewFlag']==48 and plan['productAppleQualificationRequired'] is True
 assert plan['newResourcePath']==NEW_LEAF and plan['newResourceSHA256']==ARCHIVE_SHA and plan['newResourceBytes']==ARCHIVE_BYTES and plan['futureResourceInventory']==NEW_INV and plan['futureZipLeaves']==123 and plan['futureResources']==101
 assert all(og[n]==ng[n]==h for n,h in {**LOG_OWNERS,**TIDAL_OWNERS,'CityX44StreetPlacements.swift':GLOW_SHA}.items())
 return plan,inventory

def donor(repo,path):
 p=prior_packager(repo);raw=pinned(path,DONOR,30_000_000);assert len(raw)==DONOR_BYTES
 infos,data=p.archive_members(path,prefix=p.PREFIX,count=122)
 assert sha(canon({k:{'size':len(v),'sha256':sha(v)} for k,v in data.items()}))==DONOR_LEAVES
 info=plistlib.loads(data[p.PLIST]);m=json.loads(data[p.INNER])
 assert info['CFBundleVersion']==m['build']=='60' and info['CFBundleShortVersionString']==m['version']=='0.1.29' and info['MinimumOSVersion']=='16.0'
 assert info['CFBundleIdentifier']==m['bundle_id']==BUNDLE and info['HighwaySourceRevision']==info['HighwayNativeSourceRevision']==m['source']==DONOR_SOURCE and m['source_graph_sha256']==BASE
 assert info[RECEIVER_FLAG] is True and m['native_ride_log_receiver_enabled'] is True and m['native_ride_log_server_readiness_sha256']==PRIOR_READINESS and m['native_ride_log_server_qualification']=='live-linux-foundation-synthetic-test-only'
 assert m['expanded_city_physical_scope']==48 and all(m[n] is False for n in ('runtime_verified','physical_device_verified','release_qualified'))
 assert NEW_LEAF not in m['resources'] and p.PREFIX+NEW_LEAF not in data and len(m['resources'])==100
 assert m['resource_inventory_sha256']==sha(canon(m['resources']))==OLD_INV and all(sha(data[p.PREFIX+n])==v['sha256'] and len(data[p.PREFIX+n])==v['bytes'] for n,v in m['resources'].items())
 assert sha(data[p.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'])==OLD_WAVE
 assert len(m['libraries'])==14 and sha(data[p.EXE])==m['executable_sha256']==DONOR_EXECUTABLE
 p.executable(data[p.EXE]);air=0
 for k,v in m['libraries'].items():
  b=data[p.PREFIX+k+'.metallib'];assert sha(b)==v;air+=p.metal(b)
 assert air==52 and not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in data)
 return p,infos,data,info,m,air

def archive_delta(old,new):
 assert sha(old)==OLD_WAVE and sha(new)==ARCHIVE_SHA and len(new)==ARCHIVE_BYTES
 a=json.loads(old);b=json.loads(new);assert a.keys()==b.keys() and a['schema']==9 and b['schema']==152
 assert all(same(a[k],b[k]) for k in a if k not in ('schema','tiles','staticRecords','streetRecords'))
 result={}
 for key,id,old_count,new_count,expected in [('tiles','id',48,49,[152]),('staticRecords','serial',194,200,EXTRA_STATIC),('streetRecords','id',1797,1826,EXTRA_STREET)]:
  x,y=a[key],b[key];xm={v[id]:v for v in x};ym={v[id]:v for v in y}
  assert len(x)==len(xm)==old_count and len(y)==len(ym)==new_count and set(xm)<=set(ym)
  assert same([v for v in y if v[id] in xm],x) # every prior record and order exact.
  assert sorted(set(ym)-set(xm))==expected
  result[key]={'priorRecordsExactAndOrdered':old_count,'newRecords':new_count-old_count,'addedIDs':expected,'removedRecords':0,'modifiedPriorRecords':0}
 t=next(r for r in b['tiles'] if r['id']==152);assert 153 not in [r['id'] for r in b['tiles']]
 assert t['staticOwned']==EXTRA_STATIC and t['staticNearby']==EXTRA_STATIC and t['streetOwned']==EXTRA_STREET
 assert t['region']==4 and t['x']==-120 and t['z']==-120 and len(t['wallRows'])==16 and len(t['contactBins'])==36 and t['floorRamps']==[] and t['pool']['index']==3
 result['newOwner']=152;result['owner153Admitted']=False;result['schema']=152
 return result

def product_scope(flags):
 flags=set(flags)
 if all(f in flags for f in PREREQ):return 49 if PRODUCT_FLAG in flags else 48
 for i,f in enumerate(PREREQ):
  if f not in flags:return (36,38,39,41)[i]
 raise AssertionError('unreachable')
def atomic_pair(flags,scope,inventory,old_inventory):
 assert product_scope(flags)==scope
 assert sha(canon(old_inventory))==OLD_INV and len(old_inventory)==100
 if scope==49:
  assert set(PREREQ)|{PRODUCT_FLAG}<=set(flags) and len(inventory)==101 and sha(canon(inventory))==NEW_INV and same(inventory[NEW_LEAF],{'bytes':ARCHIVE_BYTES,'sha256':ARCHIVE_SHA})
  assert {k:v for k,v in inventory.items() if k!=NEW_LEAF}==old_inventory
 elif scope==48:
  assert PRODUCT_FLAG not in flags and set(PREREQ)<=set(flags) and NEW_LEAF not in inventory and same(inventory,old_inventory)
 else:
  raise AssertionError('not the approved 48 rollback or 49 candidate transaction')

def previous_receiver(repo,path):
 assert sha(read_real(path,16_384))==PRIOR_READINESS
 p=prior_packager(repo);assert p.server_ready(path,PRIOR_READINESS)==(True,PRIOR_READINESS,'live-linux-foundation-synthetic-test-only')
 r=json.loads(path.read_bytes());assert r['productionDeploymentID']==DEPLOYMENT and r['productionVersionID']==WORKER_VERSION and r['endpoint']==ENDPOINT and r['workerSHA256']==WORKER_SHA
 assert r['unsignedFoundationSyntheticRoundTrip']['wireSourceSHA256']==WIRE_SHA and r['graphSHA256']==BASE
 return r

def current_server_transfer(repo,base,candidate,prior_path,current_path,current_sha,new_source):
 # This performs no service operation and creates no ready/approved receipt.
 # Only separately authorized, fresh read-only live service evidence may
 # transfer unchanged client readiness. No Build61 synthetic send is asserted.
 source_plan(repo,base,candidate);r=previous_receiver(repo,prior_path)
 pinned(repo/'native/ios/solo/native-ride-log/receiver/worker.mjs',WORKER_SHA,16_384)
 assert re.fullmatch('[a-f0-9]{40}',new_source) and new_source!=DONOR_SOURCE
 raw=pinned(current_path,current_sha,16_384);cur=json.loads(raw)
 fields={'schema','checkedAtUTC','candidateSourceRevision','candidateGraphSHA256','build','priorDonorSHA256','priorReadinessSHA256','endpoint','productionDeploymentID','productionVersionID','rollbackVersionID','workerSHA256','entrySHA256','schemaSQLSHA256','preservedLegacySHA256','actualCurrentVersionReadVerified','actualCurrentRouteAndBindingsReadVerified','authorizationStillApplies','nativeRouteEnabled','liveRateLimitVerified','liveD1SchemaVerified','existingWebRouteParityVerified','anonymousReadDenied','publicWriteOnlyNoLogin','perIPRequests','perIPIntervalSeconds','storedNativeRowsMax','noSyntheticRequestPerformed','physicalIPhone','wireSourceSHA256','logOwnerSHA256s'}
 assert set(cur)==fields and cur['schema']=='highway-native-log-current-readiness-carryforward-v1'
 assert cur['candidateSourceRevision']==new_source and cur['candidateGraphSHA256']==GRAPH and cur['build']=='61' and cur['priorDonorSHA256']==DONOR and cur['priorReadinessSHA256']==PRIOR_READINESS
 assert cur['endpoint']==ENDPOINT and cur['productionDeploymentID']==DEPLOYMENT and cur['productionVersionID']==WORKER_VERSION and cur['rollbackVersionID']==PRIOR_VERSION
 assert all(cur[k]==r[k] for k in ('workerSHA256','entrySHA256','schemaSQLSHA256','preservedLegacySHA256'))
 assert all(cur[k] is True for k in ('actualCurrentVersionReadVerified','actualCurrentRouteAndBindingsReadVerified','authorizationStillApplies','nativeRouteEnabled','liveRateLimitVerified','liveD1SchemaVerified','existingWebRouteParityVerified','anonymousReadDenied','publicWriteOnlyNoLogin','noSyntheticRequestPerformed'))
 assert cur['physicalIPhone'] is False and same(cur['perIPRequests'],3) and same(cur['perIPIntervalSeconds'],60) and same(cur['storedNativeRowsMax'],5)
 assert cur['wireSourceSHA256']==WIRE_SHA and same(cur['logOwnerSHA256s'],LOG_OWNERS)
 # Freshness from independently checked UTC observation; not a lifetime grant.
 stamp=cur['checkedAtUTC'];assert isinstance(stamp,str) and stamp.endswith('Z');t=datetime.fromisoformat(stamp[:-1]+'+00:00')
 age=(datetime.now(timezone.utc)-t).total_seconds();assert 0<=age<=1800,'current readiness read must be <=30 minutes old'
 # The old signed/Linux evidence is not a new network result. Exact worker
 # revision accepts positive build & 40-hex source tags; all serializer/wire
 # owners retained. Distinct qualification label, still no device claim.
 return True,current_sha,'carried-live-readiness-unchanged-wire-readonly-reverified-test-only'

def preflight(repo,base,candidate,donorpath,archive,prior_readiness):
 plan,expected_inventory=source_plan(repo,base,candidate);p,_,data,info,m,air=donor(repo,donorpath)
 fresh=pinned(archive,ARCHIVE_SHA,ARCHIVE_BYTES);delta=archive_delta(data[p.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'],fresh)
 inventory={**m['resources'],NEW_LEAF:{'bytes':len(fresh),'sha256':sha(fresh)}};assert same(inventory,expected_inventory)
 atomic_pair(tuple(PREREQ)+(PRODUCT_FLAG,),49,inventory,m['resources']);atomic_pair(PREREQ,48,m['resources'],m['resources'])
 # Hypothetical resource-only map, no new executable/metadata or ZIP. The
 # inverse removes the new leaf and restores exact prior inventory/bytes.
 future=dict(data);future[p.PREFIX+NEW_LEAF]=fresh
 assert len(future)==123 and set(future)-set(data)=={p.PREFIX+NEW_LEAF} and all(future[k]==v for k,v in data.items())
 inverse={k:v for k,v in future.items() if k!=p.PREFIX+NEW_LEAF};assert inverse==data and sha(canon({k:{'size':len(v),'sha256':sha(v)} for k,v in inverse.items()}))==DONOR_LEAVES
 previous_receiver(repo,prior_readiness)
 return {'schema':'build61-resource-identity-preflight-v1','baseGraph':BASE,'candidateGraph':GRAPH,'sourcePlanSHA256':SOURCE_PLAN_SHA,'donorIPASHA256':DONOR,'donorExecutableSHA256':DONOR_EXECUTABLE,'donorLeafInventorySHA256':DONOR_LEAVES,'oldResourceInventorySHA256':OLD_INV,'newResourceInventorySHA256':NEW_INV,'oldResourceLeaves':100,'futureResourceLeaves':101,'oldZipLeaves':122,'futureZipLeaves':123,'priorUnchangedNonmetadataLeaves':119,'newResourcePath':NEW_LEAF,'newArchiveSHA256':ARCHIVE_SHA,'newArchiveBytes':ARCHIVE_BYTES,'cityPhysicalArchiveDelta':delta,'requiredProductScope':49,'requiredProductFlags':list(PREREQ)+[PRODUCT_FLAG],'rollbackScope':48,'rollbackFlags':list(PREREQ),'sameBundleID':info['CFBundleIdentifier'],'sameLandscapeOrientations':info['UISupportedInterfaceOrientations'],'minIOS':info['MinimumOSVersion'],'originalMetalLibraries':m['libraries'],'airTriples':air,'priorTidalResourcesAndSourcesUnchanged':True,'exactLogWireAndSerializerOwners':LOG_OWNERS,'priorReceiverEnabledInVerifiedDonor':True,'priorActualReadinessVerifiedOffline':True,'priorServerReadinessSHA256':PRIOR_READINESS,'currentReceiverReadinessVerified':False,'candidateServerEnablementAuthorized':False,'newSyntheticServerCallPerformed':False,'expectedDefaultReceiverFlagWithoutCurrentGate':False,'rollbackWholeDeliveredIPARequired':True,'resourceOnlyInverseRestoresOldLeafInventory':True,'currentCityAppleAttemptRun':PENDING_CITY_RUN,'observedCityAppleAttemptConclusion':'failure','actualCityAppleQualification':False,'actualProductLink':False,'productActivation':False,'physicalIPhone':False,'ipaCreated':False}
if __name__=='__main__':
 repo,base,candidate,donorpath,archive,prior,out=map(Path,sys.argv[1:]);assert not out.exists()
 receipt=preflight(repo,base,candidate,donorpath,archive,prior);out.write_bytes(canon(receipt))
 print('BUILD61_RESOURCE_IDENTITY_PREFLIGHT_PASS graph='+GRAPH+' receipt='+sha(out.read_bytes())+' archiveOwner49=152 oldRowsExact=48/194/1797 adds=1/6/29 resources101=true leaves123=true atomic49=true rollbackExactResourceInverse=true actualApple=false actualLink=false noIPA=true')
