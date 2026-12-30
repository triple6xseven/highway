#!/usr/bin/env python3
"""Verify exact original paired population, native coverage and asset handoff.
No device, GPU or playable expanded City admission. Keeps the 82-leaf runtime
unmodified; new data leaves are handoff-only, never installed here.
"""
import collections,gzip,hashlib,importlib.util,json,math,os,struct,subprocess,sys,tarfile,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
BASE='c31941ef07fa548357bdf3b272e6b11fad0b9008052d07ed468fc74a32816c9a'
DYNAMIC='9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7'
CAPTURES={'reference':'18081242435e5f7a900a93c253d6cc29d596a57c71a7c688e91496438972dd6c','actual-off':'384aa07c808fe6f01e22ac898bf3071f24a50c63efaea8bc4def05af08d06ec9','actual-wide70':'eeecda5b4e067e20071ae53dda93e0b34bc7b7b9776070a3163512915f77ef8e','actual-wide100':'d664a2d7e2c4591652e0660896770572d000240b361627e37522634495527c76'}
EXPECTED={70:([3217,30557,1407,163,12288,1933,13435],[86,818],[17,109,55,49,15,69186]),100:([3887,36437,1720,181,14933,2283,16351],[97,824],[18,112,56,52,17,73956])}
PIN='9c9b6057e748332cb172de3b7a96a4158debb9c6'
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def need(ok,msg):
 if not ok:raise ValueError(msg)
def read(p,expected):
 b=p.read_bytes();need(sha(b)==expected,'source drift '+str(p));return b
def decode(p,expected):return json.loads(read(p,expected))
def unpack(p,expected):
 b=gzip.decompress(p.read_bytes());need(sha(b)==expected,'compressed source drift '+str(p));return json.loads(b)
def planes(c):
 result=[]
 for i,s in [(0,-1),(0,1),(1,1),(1,-1),(2,-1),(2,1)]:
  q=[c[j*4+3]+s*c[j*4+i] for j in range(4)];l=math.sqrt(sum(x*x for x in q[:3]));need(l>0,'invalid clip');result.append([x/l for x in q])
 return result
def bits(x):return struct.unpack('<I',struct.pack('<f',x))[0]
def prefix_rows(frame,kind):
 d={}
 for r in frame[kind]:
  k=r['id'];need(k not in d and r['count']>=0,'duplicate source batch')
  vals=list(zip(r['offsets'][::2],r['offsets'][1::2])) if kind=='terrainRows' else r['hashes']
  need(len(set(vals))==len(vals),'duplicate source row');need(len(vals)==r['count'] or k=='street.glow','missing original instance rows');d[k]=vals
 return d
def check_subsequence(a,b):
 sb=set(b);sa=set(a);need(sa<=sb and [v for v in b if v in sa]==a,'lost/reordered original source rows');return len(sb-sa)
def verify_static(owner,inputs):
 frame=owner/'native/ios/city-lab/frame';world=owner/'native/ios/city-lab/world'
 dyn=unpack(frame/'helios-product-visual-admission-x41/SourceDynamic.v1.json.gz',DYNAMIC)['rows'];need(len(dyn)==1202,'source rows')
 captures={k:decode(inputs/(k+'.json'),v) for k,v in CAPTURES.items()}
 reference=captures['reference']['rows'];stock=captures['actual-off']['rows'];need(len(reference)==len(stock)==len(dyn)==1202,'row count')
 fields=terrain=0
 for src,row in zip(dyn,reference):
  for k,v in src['population'].items():need(row[k]==v,'stock population drift');fields+=1
  d={int(t['id'].split('.')[1]):t['offsets'] for t in row['terrainRows']}
  for i,br in enumerate(src['terrain']['bins']):
   actual=list(map(bits,d.get(i,[])));expected=[x for q in br for x in q[2:4]];need(actual==expected,'stock terrain ordering');terrain+=len(br)
 need(fields==21636 and terrain==45553,'stock proof drift')
 building=world/'city-buildings-visual-x34/assets/BuildingTiles.source.tar.gz'
 read(building,'a1c9390eb17264de42cc0d2546c961a2595459db681166caaf68ba0c177562cc')
 with tarfile.open(building) as t:
  data=t.extractfile('buildings.v1.json').read();need(sha(data)=='a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7','building metadata');m=json.loads(data);meta={row['id']:row for row in m['rows']}
  b=t.extractfile('BuildingTiles.native.bin').read();need(sha(b)==m['geometrySHA256']=='57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585','native building payload')
 active={k for k,v in meta.items() if v['packed']};need(len(active)==100,'100 detailed tiles')
 glow=unpack(frame/'helios-product-glow-x42/SourceGlowViews.v1.json.gz','59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93');glows={(r['trace'],r['tick']):r for r in glow['views']}
 x42=unpack(frame/'helios-product-skyrail-relic-x42/SourceInstances.v1.json.gz','403b4ca1dd58f8cfd98d7737e473201c95d5abbadf9962380169e87722109e45');need(all(not r['relic']['found'] and r['relic']['left']==70 for r in x42['rows']),'nonempty original hunt needs source ledger')
 empty=sha(b'');witness=[];summary={}
 for profile,strength in [('actual-off',0),('actual-wide70',70),('actual-wide100',100)]:
  rows=captures[profile]['rows'];need(len(rows)==1202,'missing actual profile')
  extra=collections.Counter();maxrows=collections.Counter();lostTiles=lostWindows=before=after=0;found=set();allTiles=set();omitted=0
  for src,old,new in zip(dyn,stock,rows):
   for k in ('trace','tick','warp','time','trafficClock','palmHits','pineHits','parkedHidden','eye'):need(old[k]==new[k],'different source state '+k)
   need(new['width']==985 and new['height']==455 and src['camera']['eye']==new['eye'],'actual drawable/eye drift')
   for k in (2,3,6,7,10,11,14,15):need(abs(old['glClip'][k]-new['glClip'][k])<1e-8,'depth drift')
   need(new['capture']>=53,'invalid capture')
   for k in ('distant',):extra[k]+=check_subsequence(old[k],new[k]);maxrows[k]=max(maxrows[k],len(new[k]))
   for k in set(old['instances'])|set(new['instances']):
    a,b=(r['instances'].get(k,{'ids':[]})['ids'] for r in (old,new));extra[k]+=check_subsequence(a,b)
   for kind in ('streetRows','trafficRows','terrainRows'):
    a,b=(prefix_rows(r,kind) for r in (old,new))
    for key in set(a)|set(b):extra[kind]+=check_subsequence(a.get(key,[]),b.get(key,[]))
   # Source facade broad phase is conservative. Prove every old-exclusive
   # exact 192-index window outside the expanded plane envelope or same reach.
   nd={r[0]:r for r in new['detailed']};od={r[0]:r for r in old['detailed']};extra['detailed']+=len(set(nd)-set(od));allTiles.update(nd);omitted+=sum(r[3] for r in new['dynamicRanges'])
   ps=planes(new['glClip'])
   for id,_,start,count,tx,tz in old['detailed']:
    nr=nd.get(id);lostTiles+=nr is None
    if nr:need(nr[4:6]==[tx,tz],'toroidal facade translation drift')
    beforeIDs=set(range(start//192,(start+count+191)//192));afterIDs=set(range(nr[2]//192,(nr[2]+nr[3]+191)//192)) if nr else set()
    for idx in beforeIDs-afterIDs:
     a=meta[id]['window'][idx*6:(idx+1)*6];need(len(a)==6,'missing original bounds')
     b=[a[0]+tx-.035,a[1]-.035,a[2]+tz-.035,a[3]+tx+.035,a[4]+.035,a[5]+tz+.035];eye=new['eye'];dist=sum(max(0,b[k]-eye[k],eye[k]-b[k+3])**2 for k in range(3))
     need(dist>=305.76**2 or any(sum(q[k]*b[k+(3 if q[k]>0 else 0)] for k in range(3))+q[3]<-1e-8 for q in ps),'unproven old-only facade window');lostWindows+=1
   maxrows['detailed']=max(maxrows['detailed'],len(nd));maxrows['indices']=max(maxrows['indices'],sum(r[3] for r in new['detailed']))
   for k,kind in [('terrainTotal','terrainRows'),('streetTotal','streetRows'),('trafficTotal','trafficRows')]:maxrows[k]=max(maxrows[k],sum(r['count'] for r in new[kind] if r['id']!='street.glow'))
   order=[x[0] for x in new['ordered']];need(order.index('street.glow')<order.index('building.glow'),'glow order');before+=order.index('building.glow')<order.index('player.optics');after+=order.index('building.glow')>order.index('player.optics')
   glow=glows[(new['trace'],new['tick'])];need(glow['eye']==new['eye'] and len(glow['ids'])==new['glowPoints'],'original glow IDs')
   rr=next((x for x in new['moving'] if x['id']=='landmark.skyrail'),{'count':0,'matrixSHA256':empty});rrl=new['instances'].get('landmark.relics',{'ids':[],'matrixSHA256':empty});found.update(rrl['ids'])
   witness.append(dict(profile=profile,trace=new['trace'],tick=new['tick'],width=new['width'],height=new['height'],strength=strength,x=src['state']['x'],z=src['state']['z'],time=new['time'],trafficClock=new['trafficClock'],capture=new['capture'],k=new['k'],eye=new['eye'],target=src['camera']['target'],glClip=new['glClip'],railCount=rr['count'],railSHA=rr['matrixSHA256'],relicIDs=rrl['ids'],relicSHA=rrl['matrixSHA256'],glowIDs=glow['ids']))
  need(allTiles<=active and len(allTiles)==36 and omitted==0,'missing authenticated facade tile or material');need((before,after)==(544,658),'source glow order drift')
  add=[extra[k] for k in ('detailed','distant','tree.palm','landmark.relics','streetRows','trafficRows','terrainRows')];lost=[lostTiles,lostWindows];maximum=[maxrows[k] for k in ('detailed','distant','terrainTotal','streetTotal','trafficTotal','indices')]
  if strength:need((add,lost,maximum)==tuple(EXPECTED[strength]),'paired source result drift')
  else:need(not any(add+lost),'off must be identical')
  summary[profile]={'extra':add,'oldOnlyRejected':lost,'max':maximum,'facades':len(allTiles),'omittedWords':omitted,'glowBeforeAfter':[before,after],'captureFOV':rows[0]['capture'],'barrel':rows[0]['k']}
 # Source-only package gap: exact first 82 baseline leaves already qualified.
 index=decode(owner/'native/ios/city-lab/package/helios-product-assets-x41/LegacyX35Resources.v1.json','05b7dc718480e735a98455cd51608e8ab415a879654cbad1da693459dd9ea4b8')['resources'];need(len(index)==82 and sha(canon(index))=='cbe61ae61e47f1031b78bcf654eb221daadf55cf72a39d35aee7ef9c259e0ae7','active package drift')
 assets=[('CityBuildingGlow/BuildingGlow.native.bin',frame/'helios-product-glow-x42/BuildingGlow.native.bin',78884,'e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764'),('CityBuildingGlow/BuildingGlowManifest.v1.json',frame/'helios-product-glow-x42/BuildingGlowManifest.v1.json',1559,'3def30ac2251b22edab0bc8f90267b6f2df82956946a533e3698cff247be5c25'),('CityLandmarks/AssetPack.v1.json',frame/'helios-product-skyrail-relic-x42/AssetPack.v1.json',61462,'8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3')]
 new={}
 for name,p,n,d in assets:
  need(name not in index and not any(r['sha256']==d for r in index.values()),'duplicate asset');need(len(read(p,d))==n,'original asset length');new[name]={'bytes':n,'sha256':d,'ownerPath':str(p.relative_to(owner))}
 total=sum(v['bytes'] for v in new.values());need(total==141905,'new data payload')
 report={'schema':1,'nativeActive':False,'drawables':[985,455],'stockFields':fields,'stockTerrainRows':terrain,'profiles':summary,'newAssetCandidates':new,'newAssetBytes':total,'activeLeaves':82,'proposedLeaves':85,'blockedLayers':['building.glow','landmark.skyrail','landmark.relics'],'expandedPhysicalMaterialStillBlocked':True,'additionalCaptureNominalBytes':985*455*4,'deviceVerified':False}
 print('ASHLEY_WIDE_POPULATION_SOURCE_PASS views=4808 paired=2404 stockFields=21636 stockTerrain=45553 oldOnlyRejected=1642 missingFacades=0 retainedStreetTrafficTrees=true GPU=false gameplay=false',flush=True)
 print('ASHLEY_WIDE_POPULATION_ASSET_HANDOFF_PASS originalLeaves=82 candidateLeaves=85 extraBytes=141905 activation=false',flush=True)
 return witness,report

def verify_native(owner,graph,inputs,witness,work):
 files={p.name:p.read_bytes() for p in graph.iterdir() if p.is_file() and not p.is_symlink()};need(len(files)==285 and sha(canon({n:sha(b) for n,b in files.items()}))==BASE,'actual Build39 graph drift')
 # Reuse the already verified City Wide projection extension exactly. The
 # test compiles only the original numeric camera and query declarations;
 # no fake Stage or Metal owner is supplied to the compiler.
 spec=importlib.util.spec_from_file_location('citywide',HERE.parent/'wide-city/overlay.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);lens=HERE.parent/'wide-lens/NativeWideLensPlan.swift';read(lens,'47901b63cc90840349d0a1b4880205fd0acc4011a01b9ff6ec4d5fa6ba73722a')
 candidate=m.transform(dict(files,**{'NativeWideLensPlan.swift':lens.read_bytes()}));d=work/'native';d.mkdir()
 extracts=[('CityAdvancedChaseCamera.swift','/// Pure camera projection math',candidate),('CityChaseWorld.swift','/// The exact source boom',files),('CityParkedTrafficArchive.swift','/// The integrator may hold this once',files),('CityParkedTrafficAuthority.swift','/// Same actual City session',files),('CityParkedTrafficOrder.swift','#if HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK',files),('CityTrafficVisualAuthority.swift','struct CityTrafficVisualPose:Equatable',files)]
 paths=[]
 for n,marker,source in extracts:
  s=source[n].decode();need(s.count(marker)==1,'native declaration seam drift '+n);p=d/n;p.write_text(s.split(marker)[0]);paths.append(p)
 q=HERE.parent/'wide-city/CityWideCaptureProjection.swift';s=read(q,'7ed0bc7916ea32376a2a80de67ee173176727d2a67363faefbe376bee2baddea').decode();need(s.count('    struct Candidate {')==1,'numeric lens seam');p=d/q.name;p.write_text(s.split('    struct Candidate {')[0]+'}\n');paths.append(p)
 names=['CityTrafficRegistry.swift','CityTileArchive.swift','PassReferenceTrig.swift','CityHeliosRailRelic.swift','CityBuildingGlow.swift','NativeRelicHunt.swift','NativeRelicCatalog.generated.swift','NativeRelicDrawPlan.swift','NativeSoloSettings.swift','NativeSoloCameraCatalogue.generated.swift']
 for n in names:p=d/n;p.write_bytes(files[n]);paths.append(p)
 p=d/lens.name;p.write_bytes(lens.read_bytes());paths.append(p)
 oracle=d/'landmark-input.json';oracle.write_bytes(canon(witness));parked=inputs/'parked-seed.json';read(parked,'f3f7fef2225d6dc746a6b8dd57acd188905dca30d7243046ab0ea4ca372af440')
 with tarfile.open(owner/'native/ios/city-lab/package/advanced-preview-x33/Highway-X33-PreviewAssets.tar.gz') as t:
  b=t.extractfile('CityPracticeAdvancedAssetsV1/traffic-registry.json').read();need(sha(b)=='913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5','registry');registry=d/'registry.json';registry.write_bytes(b)
 swift=os.environ.get('SWIFTC','swiftc');exe=d/'checks';subprocess.run([swift,'-O','-whole-module-optimization',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-parse-as-library','-swift-version','5','-module-cache-path',str(d/'cache'),*map(str,paths),str(HERE/'LandmarkChecks.swift'),'-o',str(exe)],check=True)
 frame=owner/'native/ios/city-lab/frame';subprocess.run([str(exe),str(frame/'helios-product-skyrail-relic-x42/AssetPack.v1.json'),str(oracle),str(parked),str(registry),str(frame/'stage-populated-metal-x34/ParkedTraffic.native.bin'),str(frame/'helios-product-glow-x42')],check=True)
def main():
 owner,graph,inputs,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not out.exists() and owner not in out.parents and ROOT not in out.parents,'fresh isolated report')
 witness,report=verify_static(owner,inputs)
 with tempfile.TemporaryDirectory(prefix='hwy-wide-population-proof-') as name:verify_native(owner,graph,inputs,witness,Path(name))
 out.write_bytes(canon(report));print('ASHLEY_WIDE_POPULATION_REPORT_PASS sha='+sha(out.read_bytes()),flush=True)
if __name__=='__main__':main()
