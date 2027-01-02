#!/usr/bin/env python3
"""Replay preserved real Apple North144 draws: correction of a witness-only
source station oracle. No fresh Metal execution, no change to any product bytes.
The original red run and actual raw bytes are independently pinned.
"""
from pathlib import Path
import hashlib,json,math,shutil,subprocess,sys,gzip
assert __debug__
D=Path(__file__).resolve().parent
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
H=lambda b:hashlib.sha256(b).hexdigest()
G='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df'
OLD='9c98766f4a7adc81493a9d33c967dea5b013c81cd5d4d5acff27655e969be037'
NEW='521949b74846d2179b3331b401aabd207d6fc9bad3c44fda44b3b5cdb890b007'
def main(raw,family,assets,out):
 assert not out.exists()
 pins=json.loads((D/'ACTUAL-RAW-PINS.json').read_bytes());assert pins['run']==53225709454 and pins['job']==164826710094 and pins['artifact']==18436263155 and pins['archiveSHA256']=='c6d6a9c294c80213d6de397913fc7a3c8aea7b38e657cbbe78c25c3808f2313d' and pins['sourceGraph']==G and pins['originalRunConclusion']=='failure'
 files={p.relative_to(raw).as_posix():p for p in raw.rglob('*')if p.is_file()}
 assert len(files)==745 and set(files)==set(pins['files']) and not any(p.is_symlink() for p in raw.rglob('*'))
 for n,p in files.items():
  expected=pins['files'][n];assert p.stat().st_size==expected['bytes'] and sha(p)==expected['sha256'],n
 stage=json.loads((raw/'actual/ACTUAL-AGGREGATE-RECEIPT.json').read_bytes());plan=json.loads((raw/'AGGREGATE-APPLE-PLAN.json').read_bytes())
 assert stage['actualApple'] and stage['sourceGraph']==G and stage['oneExistingSharedPass'] and len(stage['north']['actualSharedSceneDraws'])==146 and not stage['physicalIPhone'] and not stage['productActivated'] and stage['strictCrossAPI']=='FAILED'
 assert plan['fullProductGraph']==G and plan['fullSourceLeaves']==432 and plan['fullResourceLeaves']==281 and plan['privateScene']==144 and plan['productSelection']==136 and plan['actualApple'] is False and plan['actualGPU'] is False and not plan['productActivation']
 src=family/'verify-north.py';fix=D/'verify-north.py'; assert sha(src)==OLD and sha(fix)==NEW
 old=src.read_bytes();s=b"close(fx['wraithStation'],1015-wrap(packet['z']+840))";t=b"close(fx['wraithStation'],math.fmod(1015-wrap(packet['z']+840),92.0))"
 assert old.count(s)==1 and old.replace(s,t)==fix.read_bytes()
 # JavasScript % and Swift truncatingRemainder agree, including negative values.
 assert math.fmod(460.73195533520766,92.0)==0.7319553352076582
 assert math.fmod(-65.0,92.0)==-65.0 and (-65.0%92.0)!=-65.0
 # Both source pins belong to same exact original witness, never edit it.
 out.mkdir(); witness=out/'witness';witness.mkdir();td=out/'tapes';td.mkdir()
 for n in ('NorthTapePins.json','CityResourceProjection.json'):shutil.copyfile(family/n,witness/n)
 shutil.copyfile(fix,witness/'verify-north.py')
 tps=json.loads((family/'NorthTapePins.json').read_bytes());assert len(tps)==9
 for n,p in tps.items():
  g=family/(n+'.json.gz');assert sha(g)==p['gzipSHA256'] and g.stat().st_size==p['gzipBytes']
  b=gzip.decompress(g.read_bytes());assert len(b)==p['bytes'] and H(b)==p['sha256'];(td/(n+'.json')).write_bytes(b)
 cmd=[sys.executable,'-B',str(witness/'verify-north.py'),str(assets),str(td),'--actual',str(raw/'actual'),'--out',str(out/'ACTUAL-NORTH-SHARED-SCENE.json'),'--expected-graph',G]
 subprocess.run(cmd,check=True)
 new=json.loads((out/'ACTUAL-NORTH-SHARED-SCENE.json').read_bytes());assert new['actualAppleSharedScene'] and new['graph']==G and len(new['actualFrames'])==146 and new['actualRawPlaneLeaves']==292 and new['all8ActualCenterOwners']==[8,9,26,27,44,45,99,117] and not new['automaticProductFlagGrant']
 keys={'actualOriginalLiveSHA':'ACTUAL-LIVE-ORIGINAL-FAUNA.json','actualSemanticSHA':'ACTUAL-WHALE-SEMANTIC.json','actualSunriseSHA':'ACTUAL-SUNRISE-SHARED-SCENE.json','actualKeepSHA':'ACTUAL-KEEP-SHARED-SCENE.json','actualNorthSourceSHA':'ACTUAL-NORTH-ORIGINAL-SOURCE.json'}
 orig=json.loads((raw/keys['actualNorthSourceSHA']).read_bytes());assert orig['sourceGraph']==G and orig['sourceOriginalThreeR187'] and orig['actualAppleSharedScene'] and orig['positiveTicks']==14100 and orig['positiveNumericWords']==253800 and not orig['automaticProductFlagGrant']
 wh=json.loads((raw/keys['actualSemanticSHA']).read_bytes());assert wh['productGraph']==G and wh['sameAppleWhaleContributionScope']=='EXACT_VISIBLE_DORMANT_VERIFIED_EMPTY' and wh['strictSameAppleFullScene']=='FAILED' and wh['strictOriginalCrossAPI']=='FAILED' and not wh['automaticProductFlagGrant']
 plan.update(actualApple=True,actualGPU=True,actualStageReceiptSHA=sha(raw/'actual/ACTUAL-AGGREGATE-RECEIPT.json'),actualNorthSharedSceneSHA=sha(out/'ACTUAL-NORTH-SHARED-SCENE.json'),**{k:sha(raw/v)for k,v in keys.items()})
 (out/'AGGREGATE-APPLE-PLAN.json').write_bytes(C(plan))
 receipt={'schema':'highway-north144-preserved-actual-apple-replay-v1','sourceGraph':G,'originalRun':pins['run'],'originalJob':pins['job'],'originalArtifact':pins['artifact'],'originalArchiveSHA256':pins['archiveSHA256'],'originalSourceRevision':pins['sourceRevision'],'originalJobConclusion':'failure','rawPinManifestSHA256':sha(D/'ACTUAL-RAW-PINS.json'),'actualRawLeaves':745,'actualOriginalAppleCaptured':True,'freshAppleExecution':False,'witnessOnlyCorrection':True,'priorVerifierSHA256':OLD,'correctedVerifierSHA256':NEW,'actualSharedSceneSHA256':sha(out/'ACTUAL-NORTH-SHARED-SCENE.json'),'aggregatePlanSHA256':sha(out/'AGGREGATE-APPLE-PLAN.json'),'actualRawPlanes':292,'actualFrames':146,'sourceWords':253800,'all8Owners':new['all8ActualCenterOwners'],'strictSameAppleFullScene':'FAILED','strictOriginalCrossAPI':'FAILED','physicalIPhone':False,'productActivation':False,'releaseQualified':False}
 (out/'REPLAY-RECEIPT.json').write_bytes(C(receipt))
 print('PRESERVED_NORTH144_REAL_APPLE_REPLAY_PASS',G,'146 real original GPU frames, 292 raw planes; newMetal=false productActivation=false')
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
