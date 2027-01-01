#!/usr/bin/env python3
"""Exact Build58 donor -> Build59 health+explicit Send log, unsigned.
No signing, installation, upload or publishing. Actual verified link mandatory.
No production network enable flag without independent live readiness evidence.
"""
from pathlib import Path,PurePosixPath
import argparse,hashlib,json,math,plistlib,re,stat,struct,sys,uuid,zipfile
GRAPH='223a4d1c1421b2d2d364107b771a05109b218584e204c502b1a42e49881e7ce7'
HEALTH='7a4824b21c66fba0abe39f4fbdda6993a7a7ca5ecd4f96d25cdcafeae757ebd1'
LINK_SOURCE='6c50df151bad29cd21156264eb3264c35ee672ef'
RUN_ID=53179955038;JOB_ID=164681173095;ARTIFACT_NAME='native-ride-log-apple-linked-executable-only'
PROJECTION='fa1c16c75659066e04dacd3895e336c9a2c74f12ac2e07874ae2e74adf85c5bc'
OLD_MAC='a5c1e2c4cb65ebaee63c59bee7ed00b2e2fdf0ac27477dcdbab63c7b85861bc7'
RAW_MAC='9a47bb6ac476f9bab75b47d82075598a36b0ae77661ce87856b1a1f001f2ae8b'
GLOW='5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94'
DONOR='ccfa3507dcd68d36fd5f387414fa1e519bd689a9e0cac51c38c1cfa91d6bb2d1'
DONOR_SOURCE='9f09ccadfdc774a160aadd6b7d5b25aa2e4c2ea0'
DONOR_GRAPH='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
DONOR_LEAVES='20c325bca4f410b1873dc6e82c0139e045092bd26458d4445176ac0873179ede'
DONOR_EXE='0dc221b41e063fbd47a7e0984df69334026f8d098381512550227bc77520732d'
INVENTORY='07afe2aae271106ee8c8f23775aabe99ddad6c3dd70405acca8be61975db3667'
WAVE='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
COPY_HEALTH_GRAPH_RECEIPT='59b041ff73d4fce06c2cb3a2a7e21dfa414ad35469fb4a19e83f867990930530'
ENDPOINT='https://highway-rides.triple6xseven.workers.dev/v1/native-ride'
WORKER_SHA='5af36757a49767920421e045bbd0fc228ccbc18ff6d3f43521a1c5ce0acbc99a'
SCHEMA_SHA='5c9b86a1da9c3909d63ef46c2053bdf4606215049c90a74b5e87e8e77cc0cce5'
ENTRY_SHA='81043c0fe7c7bea55d6a0c49a65e607be7fc2d81a9b101bbbd59ee6303212e59'
LEGACY_SHA='9622371aa966450ac39cbcbf9b1962d1543e4200891284c28bbc33f21b3768c7'
WIRE_SHA='233c1080e15366962fe8ce32dabd2215a1202200957988844ac6fed6383aa182'
PROBE_SHA='b9e0460bd428a2b277eb13564af821f867e9573fdedbe2a68a8f8932c4c0ee44'
SYNTHETIC_PAYLOAD_SHA='d9844b268bcd9c957817219645618d27ac9acf6e8939dad2eb119ce70e3c46ab'
ROLLBACK_DEPLOYMENT='a238f95c-dde1-4e1b-90b5-b8399d9b3053'
ROLLBACK_VERSION='72880c48-f5e1-441d-86f0-e55a882edd08'
BUNDLE='io.github.triple6xseven.highway.nativeprototype';FLAG='HighwayNativeLogReceiverEnabled'
VERSION='0.1.28';BUILD='59';NAME='Highway-Native-Lab-0.1.28-build59-health-log-unsigned.ipa'
PREFIX='Payload/HighwayNative.app/';EXE=PREFIX+'HighwayNative';PLIST=PREFIX+'Info.plist';INNER=PREFIX+'X44EngineeringBuildManifest.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def pretty(x):return (json.dumps(x,sort_keys=True,indent=2)+'\n').encode()
def digest_ok(s):return isinstance(s,str) and re.fullmatch('[a-f0-9]{64}',s)!=None
def same(x,y):return canon(x)==canon(y) # Reject bool/int conflation in JSON.
def read_real(p,cap=None):
 assert p.is_file() and not p.is_symlink(),p
 if cap is not None:assert 0<p.stat().st_size<=cap,p
 return p.read_bytes()
def verify_graph(g):
 paths=list(g.iterdir());assert len(paths)==345 and all(p.suffix=='.swift' and p.is_file() and not p.is_symlink() for p in paths)
 rows={p.name:sha(p.read_bytes()) for p in paths};assert sha(canon(rows))==GRAPH
 assert rows['CityX44StreetPlacements.swift']==GLOW and rows['NativeRideLogSend.swift']=='233c1080e15366962fe8ce32dabd2215a1202200957988844ac6fed6383aa182'
def archive_members(path,files=None,prefix=None,count=None,max_uncompressed=100_000_000):
 with zipfile.ZipFile(path) as z:
  infos=z.infolist();names=[i.filename for i in infos]
  assert len(names)==len(set(names)) and all(not PurePosixPath(n).is_absolute() and '..' not in PurePosixPath(n).parts and '\\' not in n for n in names)
  assert not any(stat.S_ISLNK(i.external_attr>>16) or i.flag_bits&1 for i in infos)
  if prefix is not None:assert all(n.startswith(prefix) for n in names)
  if files is not None:assert {i.filename for i in infos if not i.is_dir()}==set(files) and all(i.filename=='linked59/' and i.file_size==0 for i in infos if i.is_dir())
  else:assert not any(i.is_dir() for i in infos)
  selected=[i for i in infos if not i.is_dir()];assert count is None or len(selected)==count
  assert sum(i.file_size for i in selected)<=max_uncompressed and z.testzip() is None
  return selected,{i.filename:z.read(i) for i in selected}
def executable(b):
 assert len(b)>1_000_000 and b[:4]==b'\xcf\xfa\xed\xfe'
 _,cpu,_,kind,n,extent,_,_=struct.unpack_from('<8I',b)
 assert cpu==0x100000c and kind==2 and 32+extent<=len(b)
 pos=32;platforms=[]
 for _ in range(n):
  assert pos+8<=32+extent;cmd,size=struct.unpack_from('<2I',b,pos);assert size>=8 and pos+size<=32+extent
  assert cmd!=0x1d,'unexpected code signature'
  if cmd==0x32:assert size>=24;platforms.append(struct.unpack_from('<II',b,pos+8))
  pos+=size
 assert pos==32+extent and platforms==[(2,0x100000)]
def metal(b):
 assert len(b)>=88 and b[:4]==b'MTLB' and struct.unpack_from('<Q',b,16)[0]==len(b)
 assert struct.unpack_from('<HH',b,12)==(16,0)
 ts=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',b)
 assert ts and all(tuple(int(v or b'0') for v in x)==(16,0,0) for x in ts);return len(ts)
def donor(path):
 assert sha(read_real(path,30_000_000))==DONOR
 infos,data=archive_members(path,prefix=PREFIX,count=122);p=plistlib.loads(data[PLIST]);m=json.loads(data[INNER])
 assert sha(canon({k:{'size':len(v),'sha256':sha(v)} for k,v in data.items()}))==DONOR_LEAVES
 assert p['CFBundleVersion']==m['build']=='58' and p['CFBundleShortVersionString']==m['version']=='0.1.27' and p['MinimumOSVersion']=='16.0'
 assert p['CFBundleIdentifier']==m['bundle_id']==BUNDLE and FLAG not in p
 assert p['HighwaySourceRevision']==p['HighwayNativeSourceRevision']==m['source']==DONOR_SOURCE
 assert m['source_graph_sha256']==DONOR_GRAPH and m['expanded_city_physical_scope']==48
 assert len(m['resources'])==100 and m['resource_inventory_sha256']==sha(canon(m['resources']))==INVENTORY
 assert all(sha(data[PREFIX+k])==v['sha256'] and len(data[PREFIX+k])==v['bytes'] for k,v in m['resources'].items())
 assert sha(data[PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'])==WAVE
 assert len(m['libraries'])==14 and sha(data[EXE])==m['executable_sha256']==DONOR_EXE
 executable(data[EXE]);air=0
 for k,v in m['libraries'].items():
  b=data[PREFIX+k+'.metallib'];assert sha(b)==v;air+=metal(b)
 assert air==52 and not any('_CodeSignature' in k or k.endswith('embedded.mobileprovision') for k in data)
 return infos,data,p,m,air
def plan(g,donorpath):
 verify_graph(g);d=donor(donorpath)
 print('BUILD59_HEALTH_LOG_PLAN_PASS graph='+GRAPH+' leaves=122 resources=100 libraries=14 airTriples=52 old48=true unchangedResources=true senderEnabled=false noIPA=true',flush=True)
 return d

def verify_pins(path):
 q=json.loads(read_real(path,16_384))
 # Integrator supplies real independently fetched facts, never inferred from local ZIP names.
 assert set(q)=={'linkSourceRevision','workflowRunID','workflowRunConclusion','workflowJobID','workflowJobConclusion','artifactID','artifactName','linkArtifactSHA256','linkJobLogSHA256','executableSHA256','linkReceiptSHA256','sourceProjectionSHA256'}
 assert same(q['workflowRunID'],RUN_ID) and same(q['workflowJobID'],JOB_ID) and q['artifactName']==ARTIFACT_NAME
 assert type(q['artifactID']) is int and q['artifactID']>0 and q['linkSourceRevision']==LINK_SOURCE
 assert q['workflowRunConclusion']==q['workflowJobConclusion']=='success' and q['sourceProjectionSHA256']==PROJECTION
 assert all(digest_ok(q[k]) for k in ('linkArtifactSHA256','linkJobLogSHA256','executableSHA256','linkReceiptSHA256','sourceProjectionSHA256'))
 assert q['executableSHA256']!=DONOR_EXE
 return q

def verify_evidence(link,joblog,pins):
 q=verify_pins(pins)
 assert sha(read_real(link,30_000_000))==q['linkArtifactSHA256']
 job=read_real(joblog,30_000_000);assert sha(job)==q['linkJobLogSHA256']
 # Strip only the GitHub log timestamp, not command echoes/ANSI/group markers.
 lines=[re.sub(r'^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z ','',v) for v in job.decode().splitlines()]
 sdk='ASHLEY_BUILD59_HEALTH_LOG_IPHONEOS_LINK_PASS inputs=345 app=HighwayNative target=arm64-apple-ios16.0'
 final='NATIVE_RIDE_LOG_APPLE_LINK_PASS sources=345 target=arm64-apple-ios16.0 noIPA=true noServerTraffic=true'
 assert lines.count(sdk)==1 and lines.count(final)==1 and lines.index(sdk)<lines.index(final)
 assert not any('##[error]' in v for v in lines)
 files={'city-copy-health-graph.json','send-graph.json','wire.log','linked59/HighwayNative','linked59/LOG-SOURCE-PROJECTION.json','linked59/LINK-RECEIPT.json'}
 _,d=archive_members(link,files=files,count=6,max_uncompressed=25_000_000)
 e=d['linked59/HighwayNative'];executable(e);assert sha(e)==q['executableSHA256']
 raw=d['linked59/LINK-RECEIPT.json'];assert sha(raw)==q['linkReceiptSHA256']
 expected={'source':LINK_SOURCE,'graph':GRAPH,'sources':345,'productScope':48,'sdk':'arm64-apple-ios16.0','executable_sha256':sha(e),'sourceProjectionSHA256':PROJECTION,'networkEnabledByDefault':False,'noIPA':True}
 assert same(json.loads(raw),expected)
 p=d['linked59/LOG-SOURCE-PROJECTION.json'];assert sha(p)==PROJECTION
 report=json.loads(p)
 assert report['base']==DONOR_GRAPH and report['finalGraph']==GRAPH and report['sources']==345 and report['untouchedSourceLeaves']==340
 assert report['stockGlowSHA256']==GLOW and report['normalizedMacInventorySHA256']==OLD_MAC and report['rawHealthLogMacInventorySHA256']==RAW_MAC
 assert report['rawMacSourceInputs']==215 and report['rawMacUnchangedLeaves']==214 and report['rawMacChangedLeaves']==['CityRouteStopEvidence.swift']
 assert report['normalizedOffscreenSourceUnchanged'] is True and report['actualNewMetalRun'] is False
 assert sha(d['city-copy-health-graph.json'])==COPY_HEALTH_GRAPH_RECEIPT
 assert same(json.loads(d['send-graph.json']),{'base':HEALTH,'graph':GRAPH,'sources':345,'networkEnabledByDefault':False})
 assert d['wire.log'].decode().splitlines()==['NATIVE_RIDE_LOG_WIRE_PASS canonical native HTTPS body, bounded, exact receipt and serial, negatives; no request transmitted']
 proof=dict(q,approved=True,appleSDK=True,graphSHA256=GRAPH,waveArchiveSHA256=WAVE,stockGlowSHA256=GLOW,normalizedMacInventorySHA256=OLD_MAC,rawHealthLogMacInventorySHA256=RAW_MAC,sources=345,productScope=48,actualNewMetalRun=False,priorBuild58OffscreenProjectionVerified=True,networkEnabledByDefault=False,serverReadinessAssumed=False,physicalIPhone=False,displayPermitFabricated=False)
 return e,proof

def uuid_ok(v):
 try:return isinstance(v,str) and str(uuid.UUID(v))==v
 except (TypeError,ValueError,AttributeError):return False

def live_linux_evidence(path,r,c):
 # Narrow **availability-only** gate for the unsigned test IPA. Peer actual
 # Foundation wire requests, exact raw server receipts and independent private
 # D1 readback must all agree. Never claim these are UIKit/signed-device tests.
 assert sha(read_real(Path(__file__).with_name('LinuxSyntheticWireProbe.swift'),60_000))==PROBE_SHA
 assert set(c)=={'authorized','syntheticOnly','signedApp','physicalIPhone','actualLinuxFoundation','actualRequestFromPinnedWire','wireSourceSHA256','probeSourceSHA256','sourceGraphSHA256','bundleID','build','endpoint','httpStatus','ackReceipt','ackSerial','ackStored','reportSHA256','d1ReadbackSHA256','d1Receipt','d1Serial','retryAckSerial','evidenceFiles'}
 assert all(c[k] is True for k in ('authorized','syntheticOnly','actualLinuxFoundation','actualRequestFromPinnedWire','ackStored')) and c['signedApp'] is False and c['physicalIPhone'] is False
 assert (c['wireSourceSHA256'],c['probeSourceSHA256'])==(WIRE_SHA,PROBE_SHA)
 assert c['sourceGraphSHA256']==GRAPH and c['bundleID']==BUNDLE and c['build']==BUILD and c['endpoint']==ENDPOINT and same(c['httpStatus'],200)
 ident=c['ackReceipt'];serial=c['ackSerial']
 assert uuid_ok(ident) and uuid.UUID(ident).version==4 and c['d1Receipt']==ident
 assert type(serial) is int and serial>0 and same(c['d1Serial'],serial) and same(c['retryAckSerial'],serial)
 assert c['reportSHA256']==c['d1ReadbackSHA256']==SYNTHETIC_PAYLOAD_SHA
 files={'payload.json','request-plan.json','first-ack.json','first-ack-raw.json','retry-ack.json','retry-ack-raw.json','d1-readback.json','live-version.json'}
 pins=c['evidenceFiles'];assert isinstance(pins,dict) and set(pins)==files and all(digest_ok(v) for v in pins.values())
 raw={n:read_real(path.parent/n,16_384) for n in files};assert all(sha(raw[n])==pins[n] for n in files)
 payload=raw['payload.json'];assert len(payload)==323 and sha(payload)==SYNTHETIC_PAYLOAD_SHA
 body=json.loads(payload);assert same(body,{'actualTicks':0,'build':BUILD,'committedTick':0,'counts':{'callback':0,'presented':0,'submitted':0},'firstFrameDisplayed':False,'physicsRefusals':[],'schema':'highway-tidal-live-v1','sourceRevision':LINK_SOURCE,'status':'SYNTHETIC authorized wire availability probe; no physical-device data'})
 plan=json.loads(raw['request-plan.json'])
 assert same(plan,{'schema':'highway-native-wire-probe-v1','transport':'Linux Foundation','sourceGraphSHA256':GRAPH,'sourceRevision':LINK_SOURCE,'bundleID':BUNDLE,'build':BUILD,'endpoint':ENDPOINT,'httpMethod':'POST','contentType':'application/json','receipt':ident,'requestBytes':len(payload),'syntheticOnly':True,'liveRequestPerformed':False,'signedApp':False,'physicalIPhone':False})
 for name in ('first','retry'):
  wire=raw[name+'-ack-raw.json'];assert 0<len(wire)<=1024
  assert same(json.loads(wire),{'stored':True,'receipt':ident,'serial':serial})
  ack=json.loads(raw[name+'-ack.json'])
  assert same(ack,{'schema':'highway-native-wire-probe-ack-v1','transport':'Linux Foundation','sourceGraphSHA256':GRAPH,'sourceRevision':LINK_SOURCE,'endpoint':ENDPOINT,'httpMethod':'POST','httpStatus':200,'contentType':'application/json','receipt':ident,'serial':serial,'stored':True,'requestBytes':len(payload),'responseBytes':len(wire),'syntheticOnly':True,'signedApp':False,'physicalIPhone':False,'noAutomaticRetry':True})
 # Extract only the real owner-authorized single receipt's row from D1.
 # Do not read or deliver unrelated real-user reports as synthetic evidence.
 row=json.loads(raw['d1-readback.json']);assert set(row)=={'seq','receipt','kind','build','payload'}
 assert same(row['seq'],serial) and row['receipt']==ident and row['kind']=='tidal' and row['build']==BUILD
 assert isinstance(row['payload'],str) and row['payload'].encode()==payload
 # Live version/rollback evidence comes from independent service inspection,
 # not the local Worker source or a staged/synthetic transport.
 assert r['priorDeploymentID']==ROLLBACK_DEPLOYMENT
 version=json.loads(raw['live-version.json'])
 assert same(version,{'schema':'highway-native-ride-live-version-v1','endpoint':ENDPOINT,'previousDeploymentID':ROLLBACK_DEPLOYMENT,'previousVersionID':ROLLBACK_VERSION,'activeDeploymentID':r['productionDeploymentID'],'activeVersionID':r['productionVersionID'],'rollbackVersionID':ROLLBACK_VERSION,'preservedLegacySHA256':LEGACY_SHA,'workerSHA256':WORKER_SHA,'schemaSQLSHA256':SCHEMA_SHA,'entrySHA256':ENTRY_SHA,'receiverEnabled':True,'existingWebRouteParityVerified':True,'d1TableAdded':True,'rateLimitBound':True,'noAnonymousRead':True})
 assert version['activeVersionID']!=ROLLBACK_VERSION

def server_ready(path,digest):
 # Default false; enable only with separate externally verified readiness.
 # A signed synthetic app round trip is a stronger optional gate. The Linux
 # Foundation availability path supports unsigned test IPA delivery without
 # circular prerequisites; real phone testing remains outstanding.
 assert (path is None)==(digest is None),'supply both independently verified server receipt and digest'
 if path is None:return False,None,None
 raw=read_real(path,16_384);assert digest_ok(digest) and sha(raw)==digest
 r=json.loads(raw);common={'schema','linkSourceRevision','graphSHA256','endpoint','workerSHA256','schemaSQLSHA256','entrySHA256','preservedLegacySHA256','priorDeploymentID','productionDeploymentID','productionVersionID','authorizationVerified','serverDeploymentVerified','nativeRouteEnabled','liveD1SchemaVerified','liveRateLimitVerified','existingWebRouteParityVerified','anonymousReadDenied'}
 variant=set(r)-common;assert variant in ({'signedSyntheticClientRoundTrip'},{'unsignedFoundationSyntheticRoundTrip'}) and set(r)==common|variant
 assert r['schema']=='highway-native-ride-live-readiness-v1' and r['linkSourceRevision']==LINK_SOURCE and r['graphSHA256']==GRAPH and r['endpoint']==ENDPOINT
 assert (r['workerSHA256'],r['schemaSQLSHA256'],r['entrySHA256'],r['preservedLegacySHA256'])==(WORKER_SHA,SCHEMA_SHA,ENTRY_SHA,LEGACY_SHA)
 assert all(uuid_ok(r[n]) for n in ('priorDeploymentID','productionDeploymentID','productionVersionID')) and r['productionDeploymentID']!=r['priorDeploymentID']
 assert all(r[n] is True for n in ('authorizationVerified','serverDeploymentVerified','nativeRouteEnabled','liveD1SchemaVerified','liveRateLimitVerified','existingWebRouteParityVerified','anonymousReadDenied'))
 if variant=={'unsignedFoundationSyntheticRoundTrip'}:
  live_linux_evidence(path,r,r['unsignedFoundationSyntheticRoundTrip'])
  return True,digest,'live-linux-foundation-synthetic-test-only'
 c=r['signedSyntheticClientRoundTrip'];assert set(c)=={'authorized','syntheticOnly','signedApp','sourceGraphSHA256','bundleID','build','endpoint','httpStatus','ackReceipt','ackSerial','ackStored','reportSHA256','d1ReadbackSHA256','d1Receipt','d1Serial','retryAckSerial'}
 assert all(c[k] is True for k in ('authorized','syntheticOnly','signedApp','ackStored')) and c['sourceGraphSHA256']==GRAPH and c['bundleID']==BUNDLE and c['build']==BUILD and c['endpoint']==ENDPOINT
 assert same(c['httpStatus'],200) and uuid_ok(c['ackReceipt']) and c['ackReceipt']==c['d1Receipt']
 assert type(c['ackSerial']) is int and c['ackSerial']>0 and same(c['d1Serial'],c['ackSerial']) and same(c['retryAckSerial'],c['ackSerial'])
 assert digest_ok(c['reportSHA256']) and c['reportSHA256']==c['d1ReadbackSHA256']
 return True,digest,'signed-client-synthetic-roundtrip'

def candidate_metadata(p,m,proof,enabled,server_sha,server_qualification,encoded_exe):
 p=dict(p);m=dict(m)
 p.update(CFBundleVersion=BUILD,CFBundleShortVersionString=VERSION,HighwayNativeSourceRevision=LINK_SOURCE,HighwaySourceRevision=LINK_SOURCE)
 p[FLAG]=enabled
 m.update(build=BUILD,version=VERSION,source=LINK_SOURCE,source_graph_sha256=GRAPH,executable_sha256=sha(encoded_exe),expanded_city_physical_scope=48,
  mode='Same-bundle Native Lab candidate: unchanged 48 City districts, explicit local Copy log health and route stop trail, explicit Send log client; no physical-device qualification',
  runtime_verified=False,physical_device_verified=False,release_qualified=False,donor_ipa_sha256=DONOR,
  native_ride_log_receiver_enabled=enabled,native_ride_log_server_readiness_sha256=server_sha,native_ride_log_server_qualification=server_qualification,source_projection_sha256=PROJECTION)
 return p,m

def assemble(g,donorpath,link,joblog,pins,receipt,out,server_path=None,server_digest=None):
 e,proof=verify_evidence(link,joblog,pins);assert same(json.loads(read_real(receipt,16_384)),proof)
 enabled,server_sha,server_qualification=server_ready(server_path,server_digest)
 infos,data,p,m,air=plan(g,donorpath);assert sha(e)!=m['executable_sha256'] and not out.exists()
 old=dict(data);p,m=candidate_metadata(p,m,proof,enabled,server_sha,server_qualification,e)
 data.update({EXE:e,PLIST:plistlib.dumps(p,fmt=plistlib.FMT_BINARY),INNER:pretty(m)})
 out.mkdir();ipa=out/NAME
 with zipfile.ZipFile(ipa,'w') as z:
  for i in infos:z.writestr(i,data[i.filename])
 _,actual=archive_members(ipa,prefix=PREFIX,count=122);assert actual==data
 assert all(actual[k]==v for k,v in old.items() if k not in (EXE,PLIST,INNER))
 ext=dict(m,ipa_bytes=ipa.stat().st_size,ipa_sha256=sha(ipa.read_bytes()),air_triples=air,old_leaves_unchanged=119)
 (out/'BUILD-MANIFEST.json').write_bytes(pretty(ext));(out/'SHA256SUMS.txt').write_text(ext['ipa_sha256']+'  '+ipa.name+'\n')
 print('BUILD59_HEALTH_LOG_UNSIGNED_ASSEMBLED actualAppleSDK=true newMetalRun=false physicalDevice=false networkEnabled='+str(enabled).lower()+' sha='+ext['ipa_sha256'],flush=True)

if __name__=='__main__':
 a=sys.argv[1:];assert a
 if a[0]=='--check-plan':assert len(a)==3;plan(*map(Path,a[1:]))
 elif a[0]=='--verify-evidence':
  assert len(a)==5;link,joblog,pins,out=map(Path,a[1:]);assert not out.exists();_,proof=verify_evidence(link,joblog,pins);out.write_bytes(pretty(proof));print('BUILD59_HEALTH_LOG_ACTUAL_LINK_EVIDENCE_PASS noIPA=true serverNotAssumed=true')
 elif a[0]=='--assemble-qualified':
  ap=argparse.ArgumentParser();[ap.add_argument(n,type=Path) for n in ('graph','donor','link','joblog','pins','receipt','out')];ap.add_argument('--server-readiness',type=Path);ap.add_argument('--server-readiness-sha');x=ap.parse_args(a[1:]);assemble(x.graph,x.donor,x.link,x.joblog,x.pins,x.receipt,x.out,x.server_readiness,x.server_readiness_sha)
 else:raise SystemExit('--check-plan GRAPH DONOR58 | --verify-evidence LINK_ZIP JOB_LOG OFFICIAL_PINS RECEIPT | --assemble-qualified GRAPH DONOR58 LINK_ZIP JOB_LOG OFFICIAL_PINS RECEIPT OUT [--server-readiness SEPARATE_VERIFIED_RECEIPT --server-readiness-sha SHA256]')
