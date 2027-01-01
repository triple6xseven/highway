#!/usr/bin/env python3
"""Read-only, ordered North118 source capability/evidence ledger.
No physical scope, route teleport, CI, or activation.
"""
import json,sys,hashlib,collections,math,re
from pathlib import Path
catFile,sourceFile,old41File,old48File,graph,rectDir,nullOrder,streetWitness,lightFile,priorStreet,priorWall,routeSummary,priorTable,out=map(Path,sys.argv[1:])
sha=lambda b:hashlib.sha256(b).hexdigest()
def load(p,wanted):
 raw=p.read_bytes();assert sha(raw)==wanted,(str(p),sha(raw));return json.loads(raw)
C=load(catFile,'6c6f227e340a3124bc421d2da9632eee1f217df3c1dbe00b97bdb29bc9f42385')
S=load(sourceFile,'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48')
A=load(old41File,C['combined41SHA']);B=load(old48File,C['wave48SHA'])
N=load(nullOrder,'e6cb4d89464a7dca68e974db95eebb4568d7f582ae44fe0b632b8d634ec7f561')
P=load(streetWitness,'b5321fd83e06a63dddce877818e7bd90b3228df2656097b9a8bf026cee6d2c87')
L=load(lightFile,'6ec805e607b0fdc7afb5711dbf771629028e320f77e84f7104052159e5ecc91b')
priorStreetData=load(priorStreet,'aa5d78d5bda731576124aeeb389070c4fa17141641be7c4fefa3ea780fb84956')
priorWallData=load(priorWall,'795d03583fa799e1c3777a8f7c55dc4303aa7e167acd656b8bf2bf9e7fe0f9af')
route_sha=sha(routeSummary.read_bytes());assert route_sha=='b06bbce3764d00ef1a9e93b4d439d5db3834e558e1ace430ba4d1f53e6d07c99';R=json.loads(routeSummary.read_bytes())
assert len(R)==4 and sum(q['ticks']for q in R)==63051 and all(q['sourceContactPressure']==q['sourcePressureInProposedOwners']==0 and q['sourceNoTravel']for q in R)
assert [r['sha256']for r in R]==['d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914','5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b','6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb','b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4']
assert sum(q['sourceObserverNumericComparisons']for q in R)==693561
O={q['id']:q for q in C['owners']};D=set(O);D48={t['id']for t in B['tiles']};D41={t['id']for t in A['tiles']}
sRules={q['serial']:q for q in C['statics']};pRules={q[0]:q for q in C['streets']}
TS=S['tiles'];SS=S['staticRecords'];PS=S['streetRecords']
S48={b['serial']:b for b in B['staticRecords']};P48={b['id']:b for b in B['streetRecords']}; S41={b['serial']:b for b in A['staticRecords']};P41={b['id']:b for b in A['streetRecords']}
assert len(D)==118 and len(D48)==48 and len(D41)==41 and len(S48)==194 and len(P48)==1797 and all(S48[k]==v for k,v in S41.items()) and all(P48[k]==v for k,v in P41.items())
# Actual current selected Wave48 source guard (not a new whitelist).
ga=(graph/'CityTileArchive.swift').read_bytes();gw=(graph/'CityGroundedWallResponse.swift').read_bytes();gs=(graph/'CityStreetResponse.swift').read_bytes()
assert sha(ga)=='2b61ecd2d24bdeabde1df18f296d78f2e3f087d06377f2402ebeed34dd64af5b'
assert sha(gw)=='b9dd1a698649fcf17908a216123ae000dc2bf7a91e085f6f8f1518a076596277' and sha(gs)=='a43435f7eeea7fd6564d337cb2de436970672f13b2f46f612c7c3f06d18e6ea3'
g=ga.decode();sw=gw.decode();assert 'guard (collider.kind=="tower" || marble || ordinary || damage || portal || primitive),collider.rail==nil' in sw
assert 'case .pool(let index):pool=archive.scope.damageFamily && (0...1).contains(index)' in sw and 'guard hit.shape == .faceSAT else{throw CityWallError.unsupportedRounded(id)}' in sw
damage=set(map(int,re.search(r'static let asterionStaticIDs = \[(.*?)\]',g).group(1).split(',')))|set(map(int,re.search(r'static let damageStaticIDs = asterionStaticIDs\+\[(.*?)\]',g).group(1).split(',')))
previousFace=set([527,528,529])|{q for q,r in sRules.items() if r['review']=='wave48FaceReceipt'}
conditionalLight=set(L['blocked']);assert len(conditionalLight)==45 and conditionalLight==set([1906,1907,1910,1911,3864,3865,*priorStreetData['blocked']])
assert len(L['rows'])==180 and priorStreetData['missing']==[]
actualLightHits={q for row in L['rows']for step in row['steps']for q in step['newIDs']};assert conditionalLight<=actualLightHits
# True source registry owners and references. All source list/bin ordering is
# retained as original IDs, never a set-reordered "nearest" candidate list.
sOwners={};sRefs=collections.defaultdict(list);pOwners={};pRefs=collections.defaultdict(list)
for t in TS:
 i=t['id']
 for q in t['staticOwned']:assert q not in sOwners;sOwners[q]=i
 for q in t['staticNearby']:sRefs[q].append(i)
 for q in t['streetOwned']:assert q not in pOwners;pOwners[q]=i
 for q in set(t['streetOwned']+sum(t['contactBins'],[])):pRefs[q].append(i)
assert len(sOwners)==1369 and len(pOwners)==11310
canon=lambda x:x-2160*math.floor((x+1080)/2160)
def owner(x,z):return int(math.floor((canon(x)+1080)/120))+18*int(math.floor((canon(z)+1080)/120))
def halo(x,z):return sorted({owner(x+a,z+b)for a in (-9,9)for b in (-9,9)})
statUniverse=set(q for i in D for q in TS[i]['staticNearby']);streetUniverse=set(q for i in D for q in TS[i]['streetOwned']+sum(TS[i]['contactBins'],[]))
assert len(statUniverse)==439 and len(streetUniverse)==4158
statSample=collections.defaultdict(collections.Counter);ownerWall=collections.defaultdict(collections.Counter);ownerWallMulti=collections.defaultdict(collections.Counter);foreignWall=collections.Counter()
def countWallSample(serial,srcOwner,initial,after,hit,rounded,tip,projection,fullSame,fullIDs,tag):
 assert sOwners[serial]==srcOwner
 stat=statSample[serial];stat[tag+'Queries']+=1
 stat[tag+('Hit' if hit else 'Clear')]+=1
 if rounded:stat[tag+'Rounded']+=1
 if tip:stat[tag+'Tip']+=1
 if projection:stat[tag+'Projection']+=1
 if hit and initial!=after:stat[tag+'CrossOwnerProjection']+=1
 if initial!=srcOwner:stat[tag+'ForeignInitial']+=1
 if not fullSame:stat[tag+'FullDifferent']+=1
 if len(fullIDs)>1:stat[tag+'FullMulti']+=1
 c=ownerWall[initial];c[tag+'Queries']+=1
 if not fullSame:c[tag+'FullDifferent']+=1
 if len(fullIDs)>1:
  c[tag+'FullMulti']+=1;ownerWallMulti[initial][tuple(fullIDs)]+=1
 if hit and initial!=after:c[tag+'IsolatedCrossOwnerProjection']+=1
 if initial not in D:foreignWall[initial]+=1
 seq=TS[initial]['staticNearby'];positions=[seq.index(q)for q in fullIDs];assert positions==sorted(set(positions)),(initial,fullIDs,seq)
rectIndex=load(rectDir/'files.json','a174265c90e570372a1462a6285392f2877e07907cf94d002669f02ed222775e')
rectCount=0
for f in rectIndex:
 if not f['name'].startswith('walls-'):continue
 for r in load(rectDir/f['name'],f['sha256']):
  p=r['input']['body'];q=r['expected']['body'];initial=owner(p['x'],p['z']);after=owner(q['x'],q['z']);h=r['hit'];rectCount+=1
  countWallSample(r['serial'],r['owner'],initial,after,h is not None,bool(h and h['rounded']),r['tip'],r['projection'],r['fullSame'],r['fullIDs'],'rect')
assert rectCount==60990
for r in N['rows']:
 countWallSample(r['serial'],r['owner'],r['initial'],r['isolatedAfter'],r['isolatedHit'],r['rounded'],r['isolatedTip'],r['projection'],r['fullSame'],r['fullIDs'],'null')
assert N['counts']['total']==11753 and N['counts']['fullMulti']==0
for r in priorWallData['direct']:
 initial=owner(r['input']['body']['x'],r['input']['body']['z'])
 seq=TS[initial]['staticNearby'];order=[seq.index(q)for q in r['ids']];assert order==sorted(set(order))
 ownerWall[initial]['prior48WallQueries']+=1
 if r['reason']:ownerWall[initial]['prior48Refusal_'+r['reason']]+=1
 if r['ids'] and r['reason'] is None:statSample[r['ids'][0]]['prior48AcceptedFace']+=1
assert len(priorWallData['direct'])==7568
# Source original street candidate bins vs actual per-ID direct witnesses.
streetSample={};ownerStreet=collections.defaultdict(collections.Counter);ownerStreetMulti=collections.defaultdict(collections.Counter)
for q in P['rows']:
 i=q['id'];assert i not in streetSample;at=q['at'];assert pOwners[i]==q['owner'] and owner(q['x'],q['z'])==at and at in D and at in pRefs[i]
 col=int(math.floor((canon(q['x'])+1080)/20))-(at%18)*6;row=int(math.floor((canon(q['z'])+1080)/20))-(at//18)*6
 assert 0<=col<6 and 0<=row<6 and TS[at]['contactBins'][row*6+col]==q['nearby']
 assert all(x in q['nearby']for x in q['hits'])
 ix=[q['nearby'].index(x)for x in q['hits']];assert ix==sorted(set(ix)) and q['ordered']==q['hits']
 if q['kind']=='post':assert i not in q['hits']
 else:assert i in q['hits']
 c=ownerStreet[at];c['directSourceQueries']+=1;c['actualSourceEvents']+=len(q['hits'])
 if len(q['hits'])>1:c['sourceMulti']+=1;ownerStreetMulti[at][tuple(q['hits'])]+=1
 if q['owner']!=at:c['sourceCrossOwnerReference']+=1
 if q['firstBlocked']==i:c['targetFirstBlocked']+=1
 if q['kind']=='post':c['markerSkip']+=1
 streetSample[i]={k:q[k]for k in ('at','hits','firstBlocked','roadPulse','total')}
assert len(streetSample)==2361 and P['counts']=={'targets':2361,'actualContact':2334,'blockedTarget':400,'firstBlockedTarget':400,'earlierBlocked':0,'existingPrimitive':1934,'existingEarlierBlocked':0,'markers':27,'externalMarkers':3,'multiple':116,'unfound':0}
# Route center/halo evidence is distinct from storage eligibility. For old
# routes preserve prior native validation level and exact source tape hashes.
routesOld=[];prevCenters=collections.defaultdict(list);prevHalos=collections.defaultdict(list)
for r in json.loads(priorTable.read_bytes()):
 q=load(Path(r['file']),r['sha256']);centers=collections.Counter();fo=set()
 for row in q['rows']:
  s=row['state'];t=owner(s['x'],s['z']);assert t==s['owner'];centers[t]+=1;fo.update(halo(s['x'],s['z']))
 for k,n in centers.items():assert k in D48;prevCenters[k].append([r['label'],n,r['level']])
 for k in sorted(fo):
  if k in D48:prevHalos[k].append(r['label'])
 routesOld.append({k:r[k]for k in ('label','sha256','level')}|{'ticks':len(q['rows']),'centerOwners':dict(centers),'sourceHaloOwners':sorted(fo)})
newCenters=collections.defaultdict(list);newHalos=collections.defaultdict(list)
for r in R:
 for k,o in r['perOwner'].items():newCenters[int(k)].append([r['label'],o['centerTicks'],o['roadTicks'],o['first'],o['last']])
 for k in r['footprint']:newHalos[k].append(r['label'])
 footprint=set(r['footprint']);assert footprint<=D and r['recoveryOwner'] in footprint
D91=D48|set(newHalos);newD91=D91-D48;centerD91=set(newCenters)-D48
assert len(D91)==91 and len(newD91)==43 and len(centerD91)==23
assert sum(r['roadTicks']for r in R)==53945
# Connected exact route footprints; no fake adjacency or unreachable filler.
seen={189}
while True:
 reached=set(seen)
 for t in seen:
  x,z=t%18,t//18
  reached.update(n for n in (t-1 if x else -1,t+1 if x<17 else -1,t-18 if z else -1,t+18 if z<17 else -1)if n in D91)
 if reached==seen:break
 seen=reached
# Some old48 proved scope islands are not connected in a side-only topology
# under current route mask; all genuine new route footprint must be joined.
assert newD91<=seen
staticMeta={};streetMeta={}
for q in sorted(statUniverse):
 b=SS[q];r=sRules.get(q);kind=b['kind'];srcOwner=sOwners[q]
 if q in S48:
  flags=set(b)-{'serial','kind','area','x','y','z','w','d','h','top'}
  portal=q==1335 and kind=='portal' and b['area']==4 and b.get('extensionMouth') is True and (b['x'],b['z'],b['w'],b['d'])==(53,144,1.26,18)
  baselineFace='mouthRail' not in flags and (kind=='tower' or b['area']==3 and q in damage and kind in ('marble','column','sceneProp') or portal or q in previousFace)
  review='baseline48FaceGate' if baselineFace else 'baseline48WallRefused'
  if q in [1262,1263,1264,1265,1266]:component='independentHeliosPostComponentOnly'
  elif q in previousFace:component='prior48Or41FaceReceipt'
  else:component='existingSourceRule'
 else:
  assert r
  review='pendingNoArchivePermit';component=r['review']
 staticMeta[q]={'owner':srcOwner,'refs':sRefs[q],'kind':kind,'area':b['area'],'actualSourceFlags':{k:v for k,v in b.items()if k not in {'serial','kind','area','x','y','z','w','d','h','top'}},'baseline48Wall':review,'component':component,'evidence':dict(statSample[q]),'support':'mouthRailSource' if b.get('mouthRail') else 'literalRectSlab' if kind!='rock' else 'sealedNullProfileSlab','propPlacement':'skipSourceFlag' if b.get('meetGate') or b.get('marketCounter') or b.get('heliosPost') or b.get('vistaSupport') or b.get('districtFixture') or b.get('extensionMouth') or b.get('tapeBeachShelter') else 'originalSourcePointRule'}
for q in sorted(streetUniverse):
 b=PS[q];r=pRules.get(q);kind=b['kind']
 if q in P48:
  gate='baseline48ContactRefused' if q in conditionalLight else 'baseline48MarkerSkip' if kind=='post' else 'baseline48KernelGateAfterFootprint'
 else:
  assert r and q in streetSample;gate='pendingNoArchivePermit'
 if q in conditionalLight:component='conditionalLight45HostProof'
 elif q in streetSample:component='sourceOnlyMarkerSkip' if kind=='post' else 'sourceOnlyFirstBlocked' if r[3]=='contactRefused' else 'sourceOnlyExistingPrimitiveContact'
 elif r and r[3]=='wave48PalmReceipt':component='prior48PalmHostProof'
 else:component='existingSourceRule'
 streetMeta[q]={'owner':pOwners[q],'refs':pRefs[q],'kind':kind,'baseline48Street':gate,'component':component,'witness':streetSample.get(q),'conditionalStageUrn3958':q==3958}
# Full exact per-owner source list order and actual initial-owner outcomes.
ownerRows=[]
for i in sorted(D):
 t=TS[i];q=O[i];assert (t['x'],t['z'],t['region'],t['seed'])==(q['x'],q['z'],q['region'],q['seed'])
 assert t['staticOwned']==q['staticOwned'] and t['staticNearby']==q['staticNearby'] and t['wallRows']==q['wallRows'] and t['streetOwned']==q['streetOwned'] and sorted(set(t['streetOwned']+sum(t['contactBins'],[])))==q['streetReferences']
 refs=t['staticNearby'];streets=sorted(set(t['streetOwned']+sum(t['contactBins'],[])))
 ramp=t['floorRamps'];pool=t['pool'];assert ramp==q['ramps'] and (pool['index']if pool else None)==q['pool']
 support='terrainGroundedOnly' if not pool else 'terrainOrExistingPool0And1' if pool['index'] in (0,1) else 'pool4SourceFloorComponentOnlyBaselineGroundedWallDenied'
 ownerRows.append({'id':i,'x':t['x'],'z':t['z'],'region':t['region'],'scopeStatus':q['prior'],'recommended91StorageFootprint':i in D91,'originalStaticOwned':t['staticOwned'],'originalStaticCandidateOrder':refs,'originalWallRows':t['wallRows'],'originalStreetOwned':t['streetOwned'],'originalStreetBinOrder':t['contactBins'],'staticGateCounts':dict(collections.Counter(staticMeta[k]['baseline48Wall']for k in refs)),'streetGateCounts':dict(collections.Counter(streetMeta[k]['baseline48Street']for k in streets)),'sourceStaticReferenceOnly':[k for k in refs if sOwners[k]!=i],'sourceStreetReferenceOnly':[k for k in streets if pOwners[k]!=i],'pool':pool,'floorRampIDs':ramp,'groundedSupportReview':support,'sourceWallSampleAtOwner':dict(ownerWall[i]),'originalFullMultiWallSequences':[[list(k),v]for k,v in sorted(ownerWallMulti[i].items())],'sourceStreetSampleAtOwner':dict(ownerStreet[i]),'originalMultiPropSequences':[[list(k),v]for k,v in sorted(ownerStreetMulti[i].items())],'priorNativeCenterRouteEvidence':prevCenters[i],'priorSourceHaloRouteEvidence':prevHalos[i],'newContinuousSourceCenterEvidence':newCenters[i],'newContinuousSourceHaloEvidence':newHalos[i]})
# Any source object stored in the recommended minimal route-footprint union
# must retain true source ownership, even if owner lies outside that union.
s91=set(q for t in D91 for q in TS[t]['staticNearby']);p91=set(q for t in D91 for q in TS[t]['streetOwned']+sum(TS[t]['contactBins'],[]));ns91=s91-set(S48);np91=p91-set(P48)
newStaticTypes=collections.Counter(staticMeta[k]['component']for k in ns91);newStreetTypes=collections.Counter(streetMeta[k]['component']for k in np91)
foreign91s=[[k,sOwners[k],sRefs[k]]for k in sorted(s91)if sOwners[k]not in D91];foreign91p=[[k,pOwners[k],pRefs[k]]for k in sorted(p91)if pOwners[k]not in D91]
pending=sorted(D-D91)
summary={'allOwners':118,'actualExisting48':48,'recommendedStorage91':91,'newRouteFootprintOwners':sorted(newD91),'newRouteCenterOwners':sorted(centerD91),'newHaloOnlyOwners':sorted(newD91-centerD91),'remaining27Owners':pending,'route96OrLargerNotProven':True,'actualContinuousSourceTicks':63051,'actualContinuousSourceRoadTicks':53945,'actualContinuousPressure':0,'sourceObserverNumericComparisons':693561,'new91StaticRecords':len(ns91),'new91StreetRecords':len(np91),'total91Static':len(s91),'total91Street':len(p91),'new91StaticComponentCounts':dict(newStaticTypes),'new91StreetComponentCounts':dict(newStreetTypes),'91ForeignStaticOwners':foreign91s,'91ForeignStreetOwners':foreign91p,'118StaticBaselineGateCounts':dict(collections.Counter(v['baseline48Wall']for v in staticMeta.values())),'118StreetBaselineGateCounts':dict(collections.Counter(v['baseline48Street']for v in streetMeta.values())),'sourceRectSamples':60990,'sourceNullSamples':11753,'sourceStreetWitnessCounts':P['counts'],'conditionalLight45':{'count':45,'sourceSequences':180,'nativeWave48':1260,'nativeOld41':168,'numeric':28560,'orderedSourceHits':368,'multi':8,'staleAtomicRefused':204,'signedZero':1456,'nativeCandidateCommit':'0ac71183','actualProductPermit':False},'sourceForeignInitialWallSampleCountsOutside118':dict(foreignWall)}
assert len(pending)==27
ledger={'schema':1,'descriptorSHA':sha(catFile.read_bytes()),'sourceSHA':sha(sourceFile.read_bytes()),'sourceRevision':C['sourceRevision'],'sourceTree':C['sourceTree'],'priorGroundedWallSHA':sha(gw),'priorStreetSHA':sha(gs),'priorTileArchiveSHA':sha(ga),'routeSummarySHA':route_sha,'rectOracleIndexSHA':sha((rectDir/'files.json').read_bytes()),'nullOrderSHA':sha(nullOrder.read_bytes()),'streetWitnessSHA':sha(streetWitness.read_bytes()),'conditionalLightOracleSHA':sha(lightFile.read_bytes()),'summary':summary,'priorRoutes':routesOld,'pendingSourceRoutes':R,'owners':ownerRows,'staticRecords':staticMeta,'streetRecords':streetMeta}
raw=(json.dumps(ledger,separators=(',',':'),sort_keys=True,allow_nan=False)+'\n').encode();out.write_bytes(raw)
print('NORTH118_ORDERED_LEDGER',json.dumps(summary,sort_keys=True));print('LEDGER_SHA',sha(raw),'bytes',len(raw))
