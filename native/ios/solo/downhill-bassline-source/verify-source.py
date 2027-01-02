#!/usr/bin/env python3
"""Independent source witness verification: actual digital original states and visual-only typed bytes."""
import pathlib,json,hashlib,struct,math,sys
root=pathlib.Path(sys.argv[1]).resolve();H=lambda b:hashlib.sha256(b).hexdigest();load=lambda p:json.loads(p.read_bytes())
rev='2bb35b1ea71b80acae63d5effbf8e616adc08274';tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
def ident(d):assert d['sourceRevision']==rev and d['sourceTree']==tree and d['route']['id']=='ridge16' and d['route']['index']==16 and d['route']['layout']==2
def heq(b,h):assert H(b)==h
g=root/'geometry';r=load(g/'source-receipt.json');ident(r);assert r['route']['name']=='Bassline Highway' and r['route']['halfWidth']==12.4 and r['route']['drop']==104.8 and not r['route']['banked'] and not r['route']['divided']
assert r['tableRows']==4801 and r['probes']==10399 and r['renderRows']==1201
c=(g/'centerline.bin').read_bytes();heq(c,r['tableSHA256']);assert len(c)==4801*16
heq((g/'BasslineRouteData.generated.swift').read_bytes(),r['generatedSHA256']);raw=(g/'oracle.json').read_bytes();heq(raw,r['oracleSHA256']);o=json.loads(raw);ident(o);assert len(o['tableRows'])==4801 and len(o['probes'])==10399 and len(o['renderRows'])==1201
for n,x in enumerate(o['tableRows']):
 a,b=struct.unpack_from('<QQ',c,n*16);assert a==int(x['xBits'],16) and b==int(x['zBits'],16) and x['station']==n*.5
for v in o['probes']:assert v['corridor']['min']==-12.4 and v['corridor']['max']==12.4 and v['road']['bank']==0 and v['road']['crossSlope']==0
ramps=load(g/'ramp-oracle.json');ident(ramps);assert ramps['sourceRampRows']==[[770,24,1.2],[1460,22,1]] and len(ramps['rampRows'])==750 and ramps['physicalCorridors']==1
assert ramps['safeSpeedLowerBound']<29 and ramps['safeSpeedLowerBound']>28.8
for q in ramps['rampRows']:
 if not q['strictInterior']:assert all(v==0 for v in q['crestOnly'].values())
 assert q['source']['bank']==0
plan=load(root/'DIGITAL-PLAN.json')['expected']
allTicks=0;groundedTicks=0;airTicks=0;scResults=[]
for scenario in ['clean','tight-rail','high-speed-grounded','high-speed-ramp-air']:
 p=root/(scenario+'.json');raw=p.read_bytes();d=json.loads(raw);ident(d);s=d['summary'];cmd=(root/(scenario+'-commands.bin')).read_bytes();steps=d['steps'];n=len(steps)
 assert len(cmd)==5*n and s['actualSourceTwin'] and s['sourcePreRailObserverOnly'] and s['noSeparateRampCollisionObjects'] and not s['productActivation']
 assert s['controlKind']=='digital-held-keys';assert [n,s['firstSeam']['tick'],s['hits'],s['contactTicks'],s['firstHit'],s['takeoffs'],s['landings'],s['sourceLandingCounter'],[x['takeoffTick'] for x in s['flightIntervals']],[x['landingTick'] for x in s['flightIntervals']],H(cmd)]==plan[scenario]
 prev=d['initial'];firstHit=firstSeam=None;contacts=0;maxRoll=maxPitch=maxDemand=peak=0.0;events=[];previousAir=-1;observedAir=0;intervals=[];current=None
 for i,t in enumerate(steps,1):
  a=t['command'];assert a['steer'] in (-1,0,1) and a['throttle'] in (0,1) and a['brake'] in (0,1) and not(a['throttle'] and a['brake']) and a['handbrake']==0 and isinstance(a['nitro'],bool)
  assert cmd[(i-1)*5:i*5]==bytes([127+127*a['steer'],255*a['throttle'],255*a['brake'],0,int(a['nitro'])])
  x=t['expected'];h=x['history'];m=x['ground']['motion'];pr=t['preRail'];dep=t['departure'];old=prev['ground']['motion']
  assert h['ticks']==i and x['ground']['tick']==i and h['started'] and h['time']==prev['history']['time']+1/120
  assert pr['fromX']==old['x'] and dep['station']==old['s'] and dep['vertical']==pr['vertical'] and dep['grade']==pr['slope'] and dep['support']==pr['support'] and dep['postWheelPreRailSpeed']==pr['v']
  assert abs(dep['normalAcceleration']-pr['vertical']*pr['v']*pr['v'])<1e-10
  assert pr['airborne']==x['crest']['airborne'] and pr['airY']==x['crest']['airY'] and pr['airV']==x['crest']['airV'] and pr['landings']==x['crest']['landings']
  assert all(math.isfinite(v) for v in t['world'].values())
  if h['hits'] and firstHit is None:firstHit=i
  if m['s']>=2400 and firstSeam is None:firstSeam=i
  contacts+=h['railGap']==0
  b0=prev['crest']['airborne'];b1=x['crest']['airborne'];maxRoll=max(maxRoll,abs(x['ground']['suspension']['tumbleRoll']));maxPitch=max(maxPitch,abs(x['ground']['suspension']['tumblePitch']));maxDemand=max(maxDemand,-dep['normalAcceleration']);peak=max(peak,x['crest']['airY'])
  if not b0 and b1:
   assert pr['v']>19 and dep['normalAcceleration']<-1.08*9.81 and pr['support']<.3
   ramp=next(center for center,w,_ in ramps['sourceRampRows'] if abs(dep['station']-center)<w)
   assert current is None;current={'takeoffTick':i,'takeoffStation':m['s'],'rampCenter':ramp,'peakAirY':0,'airTicks':0};events.append(('takeoff',i,ramp))
  if b1:
   observedAir+=1;assert current;current['airTicks']+=1;current['peakAirY']=max(current['peakAirY'],x['crest']['airY'])
  if b0 and not b1:
   assert current and pr['touchSpeed']>0 and pr['preLanding']==pr['touchSpeed'] and x['crest']['airY']==0 and x['crest']['airV']==0 and x['crest']['landings']==prev['crest']['landings']+1
   events.append(('touchdown',i,current['rampCenter']));intervals.append({**current,'landingTick':i,'landingStation':m['s'],'landingPreLoad':pr['preLanding'],'landingTouchSpeed':pr['touchSpeed'],'landingCounter':x['crest']['landings']});current=None
  prev=x
 assert prev['ground']['motion']['s']>=2500 and prev['history']['hits']==s['hits'] and firstHit==s['firstHit'] and firstSeam==s['firstSeam']['tick'] and contacts==s['contactTicks'] and current is None
 assert events==[(e['kind'],e['tick'],e['rampCenter']) for e in d['sourceRampEvents']]
 for e in d['sourceRampEvents']:
  j=e['tick']-1;assert e['after']==steps[j]['expected'] and e['preRail']==steps[j]['preRail'] and e['departure']==steps[j]['departure'] and e['before']==(d['initial'] if j==0 else steps[j-1]['expected'])
 assert intervals==s['flightIntervals'] and maxRoll==s['maxRoll'] and maxPitch==s['maxPitch'] and peak==s['maxAirY'] and abs(maxDemand-s['maxLocalCrestDemand'])<1e-10
 if scenario!='high-speed-ramp-air':
  assert not observedAir and not events and maxDemand<1.08*9.81 and maxRoll==maxPitch==0;groundedTicks+=n
 else:
  assert [(x['takeoffTick'],x['landingTick'],x['airTicks']) for x in intervals]==[(2532,2633,101),(4673,4768,95)] and observedAir==196 and s['sourceLandingCounter']==2
  # Exact source-only first refusal boundary for future grounded adapter, NOT native evidence.
  first=d['sourceRampEvents'][0];j=first['tick']
  boundary={'schema':1,'sourceRevision':rev,'sourceTree':tree,'sourceTraceSHA256':H(raw),'sourceCommandsSHA256':H(cmd),'actualSourceFirstAirborneTick':j,'sourcePrefixGroundedTicks':j-1,'commandPrefixSHA256':H(cmd[:j*5]),'commandBeforeFirstFlightSHA256':H(cmd[:(j-1)*5]),'sourceFirstEvent':first,'allSourceRampEvents':d['sourceRampEvents'],'flightIntervals':intervals,'sourceNativeBoundaryHypothesis':{'wouldRequireUnsupportedFlightRefusalAtAttemptedTick':j,'expectedCommittedTickBeforeRefusal':j-1,'verifiedOnNative':False},'actualSourceTwin':True,'nativeFlightQualified':False,'nativePhysicsQualified':False,'productActivation':False}
  # No native or original missing state reconstruction; all events carried by original supplied source fixture.
  out=root/'AERIAL-RAMP-BOUNDARY.json';payload=(json.dumps(boundary,indent=2)+'\n').encode()
  if out.exists():assert out.read_bytes()==payload
  else:out.write_bytes(payload)
 allTicks+=n;airTicks+=observedAir;scResults.append({'scenario':scenario,'ticks':n,'seam':firstSeam,'hits':s['hits'],'touches':contacts,'actualAirTicks':observedAir,'sourceSHA256':H(raw),'commandSHA256':H(cmd)})
# Visual-only source packed data, exact type, alignment and SHA of each descriptor.
scene=root/'scene';receipt=load(scene/'scene-receipt.json');ident(receipt);assert not receipt['actualGPU'] and not receipt['productActivation'] and receipt['visualOnly'] and not receipt['actualAudioInput'] and not receipt['audioGenerated'] and not receipt['externalAudioFetch'] and receipt['priorCanyonBytesEqual']
manraw=(scene/'BasslineFullScenery.json').read_bytes();heq(manraw,receipt['sceneryManifestSHA']);man=json.loads(manraw);ident(man);assert man['schemaVersion']==4
body=(scene/'BasslineFullScenery.bin').read_bytes();heq(body,receipt['sceneryBinarySHA']);heq(body,man['binary']['sha256']);assert body[:8]==b'HWBASS04' and struct.unpack_from('<II',body,8)==(4,len(body));assert len(man['sections'])==20 and not man['skyline']['packed'] and not man['skyline']['sourceVisible']
desc=[];tags={};count=0
for s in man['sections']:
 desc += [s['body'][k] for k in ('vertices','signal','indices','windows')]+[s['halos'][k] for k in ('points','windows')]
 g=s['body']['signal'];assert g['arrayType']=='Uint8Array' and not g['normalized'] and g['count']==s['body']['vertices']['count'];count+=g['count']
 for b in body[g['offset']:g['offset']+g['byteLength']]:tags[str(b)]=tags.get(str(b),0)+1
assert tags==man['bodySignalHistogram'] and count==108424 and len(tags)==158
desc += [man['far'][k] for k in ('vertices','fold','indices')]
def spans(buf,ds):
 old=16
 for d in ds:
  at,n=d['offset'],d['byteLength'];assert at%4==0 and 0<=at-old<4 and all(b==0 for b in buf[old:at]) and n==d['count']*d['stride'];heq(buf[at:at+n],d['sha256']);old=at+n
 assert old==len(buf)
spans(body,desc)
fd=man['far']['fold'];assert fd['arrayType']=='Int8Array' and fd['normalized'] and fd['itemSize']==3 and fd['byteLength']==2457
assert sum(any(body[fd['offset']+3*i+j] for j in range(3)) for i in range(fd['count']))==144
fv=man['far']['vertices'];hist={};anchors=set()
for j in range(fv['count']):
 x,y,z,t=struct.unpack_from('<4f',body,fv['offset']+j*fv['stride']+24);key=f'{math.floor(t/16)}:{math.floor(t)%16}';hist[key]=hist.get(key,0)+1;anchors.add((x,y,z))
assert hist==receipt['farMaterial']['sourceTagHistogram'] and len(anchors)==12 and receipt['farMaterial']['renderOrder']==-100 and receipt['farMaterial']['transparent'] and receipt['farMaterial']['conservativeAnimatedCycleBound']
vr=(scene/'BasslineVisualLayers.json').read_bytes();heq(vr,receipt['reactiveVisualLayersSHA']);visual=json.loads(vr)
assert visual['visualOnly'] and not visual['actualAudioInput'] and not visual['audioGenerated'] and not visual['externalAudioFetch'] and visual['allSpectralUniformsZero']
assert len(visual['geometryPacks'])==12 and visual['meters']['sourceVertices']==512 and visual['kinetic']['sourceVertices']==4780 and visual['soundfield']['sourceVertices']==7200 and len(visual['city']['sourceSites'])==12
assert visual['soundfield']['mutedCreatesMesh']==False and visual['soundfield']['syntheticVisualActiveCreatesMesh']==True and visual['soundfield']['mutedHidesMesh']==True
for n,d in visual['geometryPacks'].items():
 b=(scene/d['file']).read_bytes();heq(b,d['sha256']);assert len(b)==d['byteLength'] and b[:8]==b'HWBVIS04' and struct.unpack_from('<II',b,8)==(4,len(b)) and d['headerVersion']==4
 spans(b,[d['attributes'][k] for k in d['order']]+[d['index']])
assert H((scene/'BasslineDistricts.original.bin').read_bytes())==visual['city']['sourceVisualAssetSHA']
appraw=(scene/'BasslineSourceAppearance.json').read_bytes();heq(appraw,receipt['appearanceSHA']);app=json.loads(appraw);ident(app)
for sh in app['sourceVisualShaderFiles'].values():
 heq((scene/sh['vertex']).read_bytes(),sh['vertexSHA']);heq((scene/sh['fragment']).read_bytes(),sh['fragmentSHA'])
heq((scene/'BasslineSkySphere.xyz').read_bytes(),app['sky']['spherePositionsSHA']);heq((scene/'BasslineSkySphere.u16').read_bytes(),app['sky']['sphereIndicesSHA'])
assert app['road']['passPaint']==6 and app['road']['canonicalUV'] and app['sky']['specialBasslineVisualShader'] and not app['nativeGPU']
rp=(scene/'BasslineRibbonPlan.json').read_bytes();heq(rp,receipt['ribbonPlanSHA']);ribbon=json.loads(rp);assert ribbon['rowCount']==3601 and ribbon['columns']==14 and abs(ribbon['sourceActualRailBoundaries'][0]+12.4)<2e-6 and abs(ribbon['sourceActualRailBoundaries'][1]-12.4)<2e-6
rb=(scene/'BasslineRibbonRows.bin').read_bytes();heq(rb,receipt['ribbonRowsSHA']);heq(rb,ribbon['worldRowsSHA']);assert len(rb)==3601*ribbon['rowStride']
for j in range(3601):assert struct.unpack_from('<d',rb,j*ribbon['rowStride'])[0]==-2400+j*2
for x in ribbon['sourceRampDeckRows']:
 i=(x['station']+2400)//2;y=struct.unpack_from('<f',rb,i*ribbon['rowStride']+8+6*12+4)[0];assert y==x['physicalDeckY']==struct.unpack('<f',struct.pack('<f',x['sourceHeight']))[0]
assert receipt['rays']['clear']==3005 and not receipt['rays']['intersections'] and len(receipt['rays']['gateRays'])==4 and all(r['firstBodyRoof']>9.8 for r in receipt['rays']['gateRays'])
print(json.dumps({'sourceRevision':rev,'sourceTree':tree,'route':{'id':'ridge16','index':16,'layout':2,'direction':1},'sourceOriginalTwinVerified':True,'geometry':{'tableRows':4801,'probes':10399,'rampDenseRows':750,'physicalCorridors':1,'halfWidth':12.4,'drop':104.8},'trajectories':scResults,'totalDriveTicks':allTicks,'threeCompleteGroundedDriveTicks':groundedTicks,'actualSourceAirTicks':airTicks,'decodedVisualPackedWords':receipt['words'],'decodedVisualTypedBytes':receipt['typedBytes'],'visualLayerPacks':len(visual['geometryPacks']),'interiorClearanceRays':receipt['rays']['clear'],'sourceAerialBoundarySHA256':H((root/'AERIAL-RAMP-BOUNDARY.json').read_bytes()),'visualOnly':True,'actualAudioInput':False,'audioGenerated':False,'externalAudioFetch':False,'nativePhysicsQualified':False,'nativeFlightQualified':False,'actualGPU':False,'productActivation':False},indent=2))
