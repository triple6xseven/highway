#!/usr/bin/env python3
"""Receipt only after all frozen native host suites. No Apple/Stage/UIKit/IPA claim."""
from pathlib import Path
import hashlib,json,re,sys
assert __debug__ and len(sys.argv)==10
here=Path(__file__).resolve().parent
selected,logs,pbLog,pbOracle,oldManifest,orchardManifest,emberManifest,auroraManifest,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
g=json.loads((here/'GRAPH.json').read_bytes());roster={p.name:H(p.read_bytes()) for p in selected.glob('*.swift')};assert len(roster)==len(list(selected.iterdir()))==474 and H(C(roster))==g['candidate']=='e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78'
assert json.loads((here/'PRODUCT-FLAGS.json').read_bytes())==g['flags'] and len(g['flags'])==83
cases=[];numeric=0;metrics={};hashed={}
for tag,manifest,pin,total,attack,slide in [('old',oldManifest,'80ee91b720725f9234c69cd9b5d845c72bde610d29b574888132fd775f094786',207999,12,5),('orchard',orchardManifest,'e6ff498b39b881f0e09861aedcf83392b0eb2166ec31baaf6c5de7da0ab47c9e',44116,3,1),('ember',emberManifest,'e4e5de61ce777938872324e9186e88a0bb755393bf86c5897adda5b807007484',48621,3,1),('aurora',auroraManifest,'a40d93708599e3d986d76e01377f835d435af6201234561d89a98e27301b99f3',49036,3,1)]:
 assert H(manifest.read_bytes())==pin
 m=json.loads(manifest.read_bytes());assert m['sourceRevision']=='2bb35b1ea71b80acae63d5effbf8e616adc08274' and m['sourceTree']=='bdbde5d7dbbece7035d350a02891de8e59e17daf' and m['actualSourceTwin'] and not m['productActivation'] and len(m['cases'])==attack+slide
 for c in m['cases']:
  for key in ('artifact','tape'):
   a=c.get(key)
   if a:
    path=manifest.parent/a['file'];assert H(path.read_bytes())==a['sha256'] and path.stat().st_size==a['bytes']
 f=logs/(tag+'.log');raw=f.read_bytes();hashed[f.name]=H(raw);s=raw.decode();rows=[l.split() for l in s.splitlines() if l.startswith('ACTUAL_ORIGINAL_TRIAL_PASS ')]
 assert len(rows)==len(m['cases'])
 for row,c in zip(rows,m['cases']):
  assert row[1]==c['id'] and list(map(int,row[2:6]))==[c['ticks'],c['hits'],c['score'],c['bestChain']]
  assert int(row[6])==(c['penalizedTicks'] if c['event']=='attack' else c['ticks']) and row[7]==(c['timeLabel'] if c['event']=='attack' else c['rawTimeLabel'])
 parity=re.search(r'(?:MOUNTAIN_TRIALS|ORCHARD_TRIALS|EMBER_TRIALS|AURORA_TRIALS)_SOURCE_PARITY (\d+) (\d+) (\d+) numeric (\d+) max ([\d.eE+-]+)',s);assert parity and tuple(map(int,parity.groups()[:3]))==(total,attack,slide)
 n=int(parity[4]);numeric+=n;metrics[tag]={'ticks':total,'attack':attack,'slide':slide,'numeric':n,'maxAbsolute':float(parity[5]),'manifestSHA256':pin}
 cases.extend(m['cases'])
 if tag=='ember':assert 'EMBER_ACTUAL_TOUCH_PASS 11983 0 11983 1:39.858 grouped true' in s
 if tag=='aurora':assert 'AURORA_ACTUAL_TOUCH_PASS 12040 0 12040 1:40.333 grouped true' in s
 if tag=='orchard':assert 'ORCHARD_ACTUAL_TOUCH_PASS 10939 0 10939 1:31.158 grouped true' in s
assert len(cases)==29 and sum(c['ticks']for c in cases)==349772 and numeric>27_000_000
expected={'grid.log':['EIGHT_ROUTE_ACTUAL_HOST_MENU_GRID_PASS 27 31 31 35 8 12 packet refusals, excluded route8+'],'flight.log':['EIGHT_ROUTE_ACTUAL_FLIGHT_PB_REFUSAL 6 320 original air at321, no committed state or record','EIGHT_ROUTE_ACTUAL_FLIGHT_PB_REFUSAL 7 320 original air at321, no committed state or record'],'records.log':['EIGHT_ROUTE_CROSS_SCOPE_ATTACK_PB_PASS 5 10939 10939','EIGHT_ROUTE_CROSS_SCOPE_ATTACK_PB_PASS 6 11981 11981','EIGHT_ROUTE_CROSS_SCOPE_ATTACK_PB_PASS 7 12033 12033']}
for n,rows in expected.items():
 raw=(logs/n).read_bytes();assert raw.decode().splitlines()==rows;hashed[n]=H(raw)
pbr=pbLog.read_bytes();pb=pbr.decode();hashed['practice-pb.log']=H(pbr)
assert H(pbOracle.read_bytes())=='b216d93db0bcf3226f2d3e4b6ed31a0776683dc753e03c424ceedc0c95216e16'
assert len([l for l in pb.splitlines()if l.startswith('EIGHT_ROUTE_PRACTICE_PB_PASS ')])==16 and 'EIGHT_ROUTE_ACTUAL_PRACTICE_PB_PASS 10 6 189547 numeric/category checks 30696 six prior and Ember record bytes unchanged' in pb
for row in json.loads(pbOracle.read_bytes())['cases']:
 e=row['receipt'];line=f'EIGHT_ROUTE_PRACTICE_PB_PASS {row["index"]} {row["kind"]} {len(row["commands"])} {e["time"]} {e["drift"]} PB '
 assert sum(l.startswith(line) for l in pb.splitlines())==1
r={'schema':'eight-route-private-host-v1','sourceGraph':g['candidate'],'baseGraph':g['base'],'sourcePR83':g['sourcePR83'],'compiledSelectedHost':True,'actualNativeMenuHost':True,'menuOffers':35,'exactNewPreparations':8,'negativePackets':12,'actualOriginalTrialsHost':True,'originalTrialTicks':349772,'attackReplays':21,'slideCases':8,'originalCases':29,'numericComparisons':numeric,'trialMetrics':metrics,'actualNativeDigitalTouchNewRoutes':True,'crossScopeAttackPBRecords':True,'actualNativePracticePB':True,'practicePBCases':16,'practicePBTicks':189547,'practicePBComparisons':30696,'sixOldPracticeFilesByteUnchanged':True,'auroraDidNotChangeEmberPractice':True,'unsupportedFirstFlightCommittedTicks':{'ridge6':320,'ridge7':320},'practiceSourceSHA256':H(pbOracle.read_bytes()),'rawHashes':hashed,'actualAppleSDK':False,'actualProductGPU':False,'actualUIKit':False,'actualStage':False,'physicalIPhone':False,'productActivation':False,'packageQualified':False}
out.write_bytes(C(r));print('EIGHT_ROUTE_COMPLETE_HOST_PASS',r['sourceGraph'],r['originalTrialTicks'],r['numericComparisons'],r['practicePBTicks'])
