#!/usr/bin/env python3
"""Independent raw actual North144 shared scene receipts and original assets.
--check-plan only authenticates immutable captured tapes/resources/selection.
Actual verification requires Apple-produced receipt and real raw BGRA/depth.
No synthetic draw, product grant or physical iPhone claim.
"""
from pathlib import Path
import argparse,hashlib,json,math,struct,array,sys
D=Path(__file__).resolve().parent
H=lambda b:hashlib.sha256(b).hexdigest()
GRAPH='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df'
OLD='bf7cf9fc0018bafc9cecca52790a3b8b7f9817c5d44a68883092c8039d0279e1'
NEW=[8,9,26,27,44,45,99,117]
SOURCE='9c9b6057e748332cb172de3b7a96a4158debb9c6'
TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
PINS='802c770f036df3dffb655656bf1c42e398c4a5215a66ace124cc7d54305c3eb7'
def pinned(p,h):
 assert p.is_file() and not p.is_symlink(),p
 b=p.read_bytes();assert H(b)==h,(p,H(b),h);return b
def wrap(x):return x-2160*math.floor((x+1080)/2160)
def owner(x,z):return math.floor((wrap(x)+1080)/120)+18*math.floor((wrap(z)+1080)/120)
def halo(x,z,r):return sorted({owner(x+dx,z+dz) for dx in [-r,r] for dz in [-r,r]})
def same(a,b):
 assert len(a)==len(b)
 for x,y in zip(a,b):assert math.isfinite(x) and abs(x-y)<=max(2e-10,abs(y)*2e-12),(x,y)
def close(a,b):same([a],[b])
def read_plan(resources,td):
 pin=json.loads(pinned(D/'NorthTapePins.json',PINS));tapes={n:json.loads(pinned(td/(n+'.json'),r['sha256'])) for n,r in pin.items()}
 assetPins=json.loads((D/'CityResourceProjection.json').read_text())
 for n,h in assetPins.items():pinned(resources/n,h)
 rec=tapes['north-metal-recipe'];assert rec['graph']==OLD and rec['sourceRevision']==SOURCE and rec['sourceTree']==TREE and rec['newCentersAcrossActualTwoTapes']==NEW and rec['recipeNotAppleOrProductQualification']
 scopes={}
 for s,n in [(136,'terrain-observed-136.json'),(137,'terrain-observed-north-reef-137.json'),(144,'terrain-observed-north-corridor-144.json')]:
  scopes[s]=set(t['id'] for t in json.loads(pinned(resources/'CityHeliosPhysicalAssetsX44'/n,assetPins['CityHeliosPhysicalAssetsX44/'+n]))['tiles']);assert len(scopes[s])==s
 assert scopes[137]-scopes[136]=={117} and scopes[144]-scopes[136]==set(NEW) and scopes[136]<scopes[137]<scopes[144]
 seen=set()
 for n,ticks,frames,wrapTick,centers in [('east',10500,100,10221,[[117,3151],[99,4161],[45,7191],[27,8201],[9,9211]]),('west',3600,46,3398,[[44,367],[26,1378],[8,2388]])]:
  t=tapes['north-'+n];r=rec['routes'][n];cmd=tapes['north-'+n+'-commands'];assert t['physicalScope']==144 and t['ticks']==ticks==len(t['rows']) and t['sourceRevision']==SOURCE and t['sourceTree']==TREE
  assert cmd['sourceGraph']==OLD and cmd['originalCapturedTapeSHA256']==pin['north-'+n]['sha256']==r['capturedTapeSHA256'] and cmd['commands']==[q['command'] for q in t['rows']] and cmd['dt']==1/120
  assert len(r['frames'])==frames and r['centerEntries']==centers and r['actualWrap']=={'fromTick':wrapTick-1,'toTick':wrapTick} and r['postWrapTicks']==ticks-wrapTick
  assert (t['sourceNoTravel'] and cmd['start']=={'existingSourceStart':'orbital','noNamedTravel':True}) if n=='east' else (not t['sourceNoTravel'] and t['typedNamedTravel']=='vault' and t['spawn']==[0,-684,0] and cmd['start']['pauseChooseNamedStop']=='vault')
  entries={};prior=None
  for i,q in enumerate(t['rows'],1):
   assert q['callback']==i and q['committed']==q['due']==1 and q['discarded']==0 and q['owner']==owner(*q['state'][:2]) and set(q['resident'])<=scopes[144] and len(q['resident'])<=4 and set(halo(*q['before'][:2],9))<=set(q['resident'])
   if prior!=q['owner'] and q['owner'] in NEW:entries[q['owner']]=i
   prior=q['owner']
  assert list(entries.items())==[tuple(x) for x in centers];seen.update(entries)
  for f in r['frames']:
   q=t['rows'][f['tick']-1];assert f['state']==q['state'] and f['prior']==q['before'] and f['owner']==q['owner'] and f['resident']==q['resident'] and f['required']==halo(*q['before'][:2],9) and f['warm']==halo(*q['before'][:2],17)
  assert len({f['tick'] for f in r['frames']})==frames
 assert sorted(seen)==NEW
 for n,pos,scope,stop,missing in [('north-east-136-refusal','north-east',136,3076,[117]),('north-east-137-refusal','north-east',137,4086,[99]),('north-west-137-refusal','north-west',137,291,[44,45])]:
  t=tapes[n];q=t['rows'][-1];a=tapes[pos]['rows'][stop-1];assert t['physicalScope']==scope and t['ticks']==stop-1 and q['callback']==stop and q['committed']==0 and q['discarded']==1 and a['committed']==1 and q['before']==a['before'] and q['command']==a['command']
  assert sorted(set(halo(*q['before'][:2],9))-scopes[scope])==missing and set(missing)<=set(a['resident'])
 return rec,tapes,assetPins
def load_assets(resources,pins,rec):
 def read(n):return pinned(resources/n,pins[n])
 root='CityPopulationAssetsV1/Buildings/'
 bm=json.loads(read(root+'buildings.v1.json'));base=read(root+'BuildingTiles.native.bin')
 extraM=json.loads(read('CityAsterionFacadePrior/SupplementReceipt.v1.json'));extra=read('CityAsterionFacadePrior/ExtraFacades.native.bin')
 axm=json.loads(read('CityAsterionFacades/AsterionFacadeReceipt.json'));prefix=read('CityAsterionFacades/AsterionFacades.native.bin')
 full=json.loads(read('CityFullFacadeResourcesV1/FullFacadeReceipt.json'));suffix=read('CityFullFacadeResourcesV1/FullFacadeSuffix.native.bin');ax=prefix+suffix;assert H(ax)==full['combinedSHA256'] and len(prefix)==full['asterionPrefixBytes']
 rows=bm['rows'];meshes={}
 for lane,data,rs in [('base',base,[q for q in rows if q['packed']]),('extra',extra,extraM['records']),('asterion',ax,axm['records']+full['records'])]:
  for q in rs:
   assert q['id'] not in meshes;meshes[q['id']]=(lane,data,q)
 assert len(rows)==len(meshes)==324
 for n in NEW:
  lane,data,r=meshes[n];v,i=r['vertexOffset'],r['indexOffset'];end=i+r['indices']*r['indexStride'];expected=rec['assetRows'][str(n)]
  assert H(data[v:i])==r['vertexSHA256']==expected['vertexSHA256'] and H(data[i:end])==r['indexSHA256']==expected['indexSHA256'] and r['vertices']==expected['vertices'] and r['indices']==expected['indices']
  assert r['kinds']=={k:v for k,v in expected['originalMaterialKindIndices'].items()}
 sm=json.loads(read('CityStreetPlacements/StreetPlacementsManifest.v1.json'));sr=read('CityStreetPlacements/StreetPlacements.native.bin');assert sm['rows']==9807 and sm['rowStride']==64 and len(sr)==705752
 street={}
 for i in range(sm['rows']):
  o=32+324*56+i*64;sid,k=struct.unpack_from('<HB',sr,o);x,y,z=struct.unpack_from('<ddd',sr,o+8);assert sid not in street;street[sid]=(sm['kinds'][k],owner(x,z),x,z)
 for n in NEW:
  assert {str(k):v[0] for k,v in street.items() if v[1]==n}==rec['assetRows'][str(n)]['actualVisualStreetIDs']
 models=json.loads(read('CityComposedVisualAssetsV1/StreetMeshes/street-mesh-catalog.v1.json'))['models']
 assert [m['kind'] for m in models]==sm['kinds']+['farLamp']
 district=[]
 for tile in range(324):
  o=32+tile*56;first,count=struct.unpack_from('<II',sr,o);bounds=struct.unpack_from('<6d',sr,o+8)
  district.append((first,count,bounds))
 sites=[]
 for i in range(sm['rows']):
  o=32+324*56+i*64;sid,k=struct.unpack_from('<HB',sr,o);x,y,z=struct.unpack_from('<ddd',sr,o+8);sites.append((sid,k,x,y,z))
 glows=[]
 for i in range(sm['glows']):
  o=32+324*56+sm['rows']*64+i*24;sid=struct.unpack_from('<H',sr,o)[0];x,y,z=struct.unpack_from('<3f',sr,o+4);glows.append((sid,x,z))
 return bm,meshes,street,(district,sites,glows,sm,models)
def visible(v,j,tx,tz,p,planes,radial,reach,pad):
 low=[v[j]-pad+tx,v[j+1]-pad,v[j+2]-pad+tz];high=[v[j+3]+pad+tx,v[j+4]+pad,v[j+5]+pad+tz]
 d=[max(0,low[k]-p[k],p[k]-high[k]) for k in range(3)]
 if radial and d[0]*d[0]+d[1]*d[1]+d[2]*d[2]>=reach*reach:return False
 return all(q[0]*(high[0] if q[0]>0 else low[0])+q[1]*(high[1] if q[1]>0 else low[1])+q[2]*(high[2] if q[2]>0 else low[2])+q[3]>=0 for q in planes)
def expected_facades(meta,packet):
 x,z=packet['x'],packet['z'];eye=packet['eye'];planes=packet['planes'];clip=packet['sourceClip'];reach=packet['reach'];cx=math.floor((x+1080)/120);cz=math.floor((z+1080)/120);r=math.ceil((reach+meta['margin'])/120+0.5);out=[]
 for j in range(-r,min(r+1,18-r)):
  for k in range(-r,min(r+1,18-r)):
   n=(cz+j)%18*18+(cx+k)%18;t=meta['rows'][n];b=t['bounds'];s=t['sphere'];w=t['window']
   tx=2160*math.floor((x-t['x'])/2160+0.5);tz=2160*math.floor((z-t['z'])/2160+0.5)
   dx=tx+s[0]-x;dz=tz+s[2]-z;limit=reach+s[3]+13
   if dx*dx+dz*dz>=limit*limit or not visible(b,0,tx,tz,eye,planes,False,reach,0):continue
   first=0;last=len(w)-6
   while first<=last and not visible(w,first,tx,tz,eye,planes,True,reach,0.035):first+=6
   while first<=last and not visible(w,last,tx,tz,eye,planes,True,reach,0.035):last-=6
   if first>last:continue
   start=first//6*192;stop=min(t['indices'],(last//6+1)*192);innerLimit=reach*.88*.76-.05
   wx=max(b[3]+tx-eye[0],eye[0]-b[0]-tx);wy=max(b[4]-eye[1],eye[1]-b[1]);wz=max(b[5]+tz-eye[2],eye[2]-b[2]-tz)
   inner=wx*wx+wy*wy+wz*wz<innerLimit*innerLimit
   depth=clip[0][2]*(s[0]+tx)+clip[1][2]*s[1]+clip[2][2]*(s[2]+tz)+clip[3][2]
   out.append((n,start,stop,inner,tx,tz,depth))
 return sorted(out,key=lambda r:(not r[3],r[6],r[0]))
def expected_street(data,packet):
 # Original packed source street rows + original range/frustum/near-car
 # fade/cap rules. These actual North routes have zero StreetState hits.
 districts,sites,glows,sm,models=data
 px,py,pz=packet['eye'];bx,by,bz=packet['x'],packet['bodyAltitude'],packet['z'];planes=packet['planes'];r=packet['reach']
 def nearby(d):return d if -1079<=d<1079 else wrap(d)
 def smooth(a,b,x):
  q=max(0,min(1,(x-a)/(b-a)));return q*q*(3-2*q)
 ax=wrap(bx-px);az=wrap(bz-pz);radius2=ax*ax+az*az
 turn=r*.33;extent=60+turn*1.33;large=turn*1.31;small=turn*.76
 cx=math.floor((px+1080)/120);cz=math.floor((pz+1080)/120);n=math.ceil(extent/120+.5)
 batches=[[] for _ in models]
 for j in range(-n,min(n+1,18-n)):
  for k in range(-n,min(n+1,18-n)):
   tile=(cz+j)%18*18+(cx+k)%18;first,count,bounds=districts[tile]
   if not count:continue
   ox=120*(tile%18)-1080;oz=120*(tile//18)-1080
   dx=nearby(ox+60-px);dz=nearby(oz+60-pz)
   if abs(dx)>extent or abs(dz)>extent:continue
   lo=[bounds[0]+(px+dx),bounds[1],bounds[2]+(pz+dz)];hi=[bounds[3]+(px+dx),bounds[4],bounds[5]+(pz+dz)]
   if any(q[0]*(hi[0] if q[0]>0 else lo[0])+q[1]*(hi[1] if q[1]>0 else lo[1])+q[2]*(hi[2] if q[2]>0 else lo[2])+q[3]<0 for q in planes):continue
   for sid,kind,x,y,z in sites[first:first+count]:
    h=sm['heights'][kind];span=large if kind in (12,17) else small if kind in (7,14) else turn;reach2=span*span
    x=nearby(x-px);z=nearby(z-pz);d2=x*x+z*z
    if d2>=reach2:continue
    sphere=7.8 if kind==17 else 4.1 if kind==12 else 3.14;wx=px+x;wz=pz+z;wy=y+h*.5
    if any(q[0]*wx+q[1]*wy+q[2]*wz+q[3]<-sphere for q in planes):continue
    batch=18 if kind==12 and d2>52*52 else kind
    if len(batches[batch])>=models[batch]['capacity']:continue
    opacity=min(1,(1-d2/reach2)*1.95)
    if d2<radius2+25:
     q=(x*ax+z*az)/radius2 if radius2>.5 else -1
     height=py+(by+.9-py)*q-y;limit=3.32 if kind==10 else h
     if 0<q<1 and -.55<height<limit+.72:
      nr=2.46 if kind==10 else 1.61 if kind==12 else sm['radii'][kind]+.46
      gx=x-q*ax;gz=z-q*az;gap=gx*gx+gz*gz;xx=x-ax;zz=z-az
      faded=smooth(nr*nr*.62,nr*nr*1.41,gap);opacity*=max(.5,faded) if xx*xx+zz*zz<5.3*5.3 else faded
    if opacity<.001:continue
    batches[batch].append(sid)
 cellX=60*math.floor((wrap(px)+1080)/60)-1050;cellZ=60*math.floor((wrap(pz)+1080)/60)-1050
 limit=.64*(24*math.ceil(r/24))+.25;limit2=limit*limit;glowIDs=[]
 for sid,x,z in glows:
  dx=max(0,abs(wrap(x-cellX))-30);dz=max(0,abs(wrap(z-cellZ))-30)
  if dx<=limit and dx*dx+dz*dz<=limit2:glowIDs.append(sid)
 return [{'kind':m['kind'],'ids':ids,'drawCalls':(len(ids)+41)//42} for m,ids in zip(models,batches) if ids],glowIDs

def actual(root,resources,td,out,graph,rec,tapes,pins,assets):
 assert graph==GRAPH
 receipt=json.loads((root/'ACTUAL-AGGREGATE-RECEIPT.json').read_text());assert receipt['sourceGraph']==graph and receipt['actualApple'] and receipt['oneExistingSharedPass'] and not receipt['physicalIPhone'] and not receipt['productActivated'] and not receipt['releaseQualified']
 assert [r['route'] for r in receipt['routes']]==['alt223','helios-west-152','north-spine','west-lateral','west-bridge','sunrise','keep-astral','keep-corridor','north-east','north-west']
 north=receipt['north'];assert north['privateScene144'] and north['productSelection']==136 and north['productFactoryRefused144'] and north['recipeSHA']=='a92d95b6dd7155e8df1013871bda28f4c37f9e8b3b19836d480ad8fa65be585e' and north['sourceArchiveSHA']==rec['archiveSHA256'] and north['newCenters']==NEW
 neg=north['actualOldRefusals'];assert len(neg)==3
 for q,n,scope,stop,missing in zip(neg,['north-east-136-refusal','north-east-137-refusal','north-west-137-refusal'],[136,137,137],[3076,4086,291],[[117],[99],[44,45]]):
  expected=tapes[n]['rows'][-1];e=q['evidence'];assert q['route']==n and q['physicalScope']==scope and q['old136CompactStorage']==(scope==136) and q['refusedCallback']==stop and q['committedTicks']==stop-1 and q['expectedMissing']==missing and q['sameOwner'] and q['snapshotUnchanged'] and q['inputRetired'] and q['staleRunRefused']
  assert e['stage']=='admission' and e['cause']=='CityHeliosAdmissionError.unsupportedFootprint' and e['committedTick']==stop-1 and e['committed']==0 and e['discarded']==1 and e['footprint']['missing']==missing and e['footprint']['resident']==expected['resident'] and e['footprint']['required']==halo(*expected['before'][:2],9)
  same([e['x'],e['z'],e['altitude'],e['azimuth'],e['speed']],expected['before'][:5])
 pearl=north['actualPearlRefusals'];assert pearl['actualOwner']==45 and pearl['actualJoinRefusals']==130 and pearl['actualFloorRefusals']==36 and pearl['solidSamples']==194 and pearl['actualLeaseRetired'] and not pearl['ridgeGameplayGranted'] and pearl['maxResidual']<=2e-12
 bm,meshes,street,streetData=assets;frames=north['actualSharedSceneDraws'];assert north['actualDrawCount']==len(frames)==146
 results=[];seen=set();visibleCenter=set();actualPearlKinds=set();allColor=set();allDepth=set();sourceStreet=set();centerRaw={}
 for n in ['east','west']:
  route='north-'+n;recipe=rec['routes'][n];actualRoute=next(x for x in north['actualRoutes'] if x['route']==route);draws=[q for q in frames if q['route']==route]
  assert actualRoute['sourceTicks']==recipe['sourceTicks'] and actualRoute['actualDraws']==len(draws)==len(recipe['frames']) and actualRoute['centerEntries']==recipe['centerEntries'] and actualRoute['wrapTick']==recipe['actualWrap']['toTick'] and actualRoute['postWrapTicks']==recipe['postWrapTicks'] and actualRoute['sourceWords']==18*recipe['sourceTicks'] and actualRoute['sourceCallbacks']==recipe['sourceTicks']+1 and actualRoute['duplicateSourceRefusals']==len(draws) and actualRoute['priorStaleSourceRefusals']>0 and actualRoute['actualStaleGPURefusals']==1
  assert actualRoute['typedNamedArrival']==('vault' if n=='west' else 'orbital-original-start')
  assert [q['tick'] for q in draws]==[f['tick'] for f in recipe['frames']]
  for q,expected in zip(draws,recipe['frames']):
   t=q['tick'];assert q['owner']==expected['owner'] and q['physics']==expected['resident'] and q['actualTerminal']
   p=q['planes'];assert (p['width'],p['height'])==(986,455)
   for key in ['color','depth']:
    name=p[key];assert name==f'{route}-{t}-{key}.bin' and name not in seen;seen.add(name)
   color=pinned(root/p['color'],p['colorSHA']);depth=pinned(root/p['depth'],p['depthSHA']);assert len(color)==len(depth)==986*455*4 and any(color[3::4])
   z=array.array('f');z.frombytes(depth)
   if sys.byteorder!='little':z.byteswap()
   assert all(math.isfinite(x) and 0<=x<=1 for x in z) and any(x<1 for x in z);allColor.add(H(color));allDepth.add(H(depth))
   name=q['packet'];assert name==f'{route}-{t}-packet.json' and name not in seen;seen.add(name);packet=json.loads(pinned(root/name,q['packetSHA']))
   assert packet['tick']==t and packet['owner']==q['owner'] and packet['physics']==q['physics'] and packet['counts']==q['drawCounts'] and len(packet['counts'])==31
   same([packet['x'],packet['z'],packet['bodyAltitude']],expected['state'][:3]);assert len(packet['palette'])==16 and len(packet['rawMasks'])==9 and len(packet['material'])==64
   close(packet['rawMasks'][-1],expected['wet']['depth']);trace=packet['actualDrawTrace'];assert trace['source']==packet['sourceID'] and trace['camera']==packet['cameraID'] and trace['tick']==t
   counts=packet['counts'];oc=trace['opaqueCounts'];assert len(oc)==11 and [oc[6]+oc[8],oc[2]+oc[7],oc[4],oc[5],oc[9],oc[0],oc[10],oc[1]]==[counts[i] for i in (0,1,2,3,4,7,8,10)]
   assert len(packet['terrainBins'])==8 and sum(bool(b['rows']) for b in packet['terrainBins'])==counts[0]>0
   for b in packet['terrainBins']:
    for patch,tile,wx,wz,finish in b['rows']:assert 0<=patch<1296 and 0<=tile<324 and finish in [0,1] and 0<=wx<2**32 and 0<=wz<2**32
   source=expected_facades(bm,packet);actualRows=packet['facadeRows'];assert len(source)==len(actualRows)==counts[1]
   for ar,er in zip(actualRows,source):
    mid,start,stop,inner,tx,tz,clip=er;lane,geo,mesh=meshes[mid]
    assert (ar['owner'],ar['start'],ar['count'],ar['inner'],ar['offset'])==(mid,start,stop-start,inner,[tx,tz]) and ar['lane']==lane and ar['actualDrawRange']==[start,stop];close(ar['clipZ'],clip)
    assert all(ar[k]==mesh[k] for k in ['vertices','indices','vertexOffset','indexOffset','indexStride'])
    assert 0<=start<stop<=mesh['indices'] and start%3==stop%3==0
    if mid==45:
     # Original Pearl rails/portal/sign triangles in actual submitted
     # source-selected range, NOT an isolated per-pixel attribution.
     fmt='<H' if mesh['indexStride']==2 else '<I'
     for ix in range(start,stop,3):
      vi=[struct.unpack_from(fmt,geo,mesh['indexOffset']+(ix+j)*mesh['indexStride'])[0] for j in range(3)]
      assert max(vi)<mesh['vertices'];k={geo[mesh['vertexOffset']+v*16+15] for v in vi};assert len(k)==1
      actualPearlKinds.update(k & {11,32,43})
   if packet['owner'] in NEW:
    visibleCenter.add(packet['owner'])
    if f"interior-center-{packet['owner']}" in expected['reasons']:centerRaw[packet['owner']]=H(color+depth)
   batches=trace['streetRows'];ids=[i for b in batches for i in b['ids']];assert len(ids)==len(set(ids)) and sum(b['drawCalls'] for b in batches)==counts[2] and all(b['drawCalls']==(len(b['ids'])+41)//42 for b in batches)
   for b in batches:
    for i in b['ids']:assert street[i][0]==('lamp' if b['kind']=='farLamp' else b['kind']);sourceStreet.add(i)
   glows=trace['streetGlowIDs'];assert len(glows)==len(set(glows)) and (len(glows)+127)//128==counts[5]
   expectedBatches,expectedGlows=expected_street(streetData,packet)
   assert batches==expectedBatches and glows==expectedGlows,('actual original source street selection',route,t)
   assert len(set(trace['movingSedanIDs']+trace['movingTruckIDs']))==len(trace['movingSedanIDs'])+len(trace['movingTruckIDs'])
   assert len(trace['parkedBatches'])==4 and len(set(trace['palmIDs']))==len(trace['palmIDs']) and len(set(trace['pineIDs']))==len(trace['pineIDs'])
   assert oc[3]==counts[9]+counts[17]==len(trace['forestOrder']) and len(set(trace['forestOrder']))==len(trace['forestOrder'])
   w=expected['wet'];g=w['gates'];fx=trace['effects'];assert fx['source']==packet['sourceID'] and fx['camera']==packet['cameraID'] and fx['tick']==t
   assert counts[18]==int(g['pressureWall']) and counts[23]==int(g['shoalOuter']) and counts[24]==int(g['gardenParticulate']) and counts[21]==int(fx['farCount']>0) and counts[22]==int(fx['nearCount']>0)
   assert fx['dustCount']==(87 if g['shoalOuter'] else 0) and fx['planktonVisible']==g['gardenParticulate'] and fx['planktonPoints']==(118 if g['gardenParticulate'] else 0) and fx['planktonOrder']==(['plankton'] if g['gardenParticulate'] else [])
   if g['shoalOuter']:same(fx['wraithOrigin'],[packet['x']-wrap(packet['x']),0,packet['z']]);close(fx['wraithStation'],math.fmod(1015-wrap(packet['z']+840),92.0))
   else:assert fx['wraithOrigin'] is None
   close(fx['wraithTime'],packet['clock']*.31);ga=fx['garden'];close(ga['depth'],w['depth']);close(ga['seconds'],packet['clock']);assert ga['visible']==g['gardenParticulate'] and len(ga['counts'])==7 and ga['matrixBytes']==sum(ga['counts'])*64 and len(ga['matrixSHA'])==64
   order=ga['order'];assert [o['count'] for o in order]==[ga['counts'][o['id']] for o in order] and len(order)==len(set(o['id'] for o in order)) and {o['id'] for o in order}=={i for i,c in enumerate(ga['counts']) if c} and counts[19]==sum(o['id']<6 for o in order) and counts[20]==sum(o['id']==6 for o in order)
   fa=packet['motion']['trace'];assert counts[25]==int(fa['whaleCount']>0) and counts[26]==int(fa['shoalCount']>0)
   results.append({'route':route,'tick':t,'owner':q['owner'],'coveredDepthPixels':sum(f<1 for f in z),'facadeRows':len(actualRows),'streetRows':len(ids),'depthSHA':H(depth),'colorSHA':H(color)})
 # Every new physical owner actually appears as a selected current source
 # center with terminal real shared scene evidence; this is not a map grant.
 assert visibleCenter==set(NEW) and len(results)==146 and set(centerRaw)==set(NEW) and len(set(centerRaw.values()))==8
 # Authentic Pearl indexed authored type selection; camera/frustum not a
 # fabricated overhead view. Do not equate selected indices with pixels.
 assert {11,32,43}<=actualPearlKinds,('actual natural Pearl approach did not select all authored original kinds',sorted(actualPearlKinds))
 result={'schema':1,'graph':graph,'privatePhysicalScene':144,'productSelection':136,'actualAppleSharedScene':True,'actualFrames':results,'all8ActualCenterOwners':sorted(visibleCenter),'pearlActualAuthoredIndexedKinds':sorted(actualPearlKinds),'perPixelPearlAttribution':False,'originalStreetIDsSelected':len(sourceStreet),'priorActualRefusals':neg,'pearlActualRefusals':pearl,'actualRawPlaneLeaves':292,'physicalIPhone':False,'automaticProductFlagGrant':False}
 out.write_text(json.dumps(result,sort_keys=True,indent=2)+'\n');print('NORTH144_ACTUAL_SHARED_SCENE_PASS',len(results),'all8 center owners',sorted(visibleCenter),'product=false')
def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('resources',type=Path);ap.add_argument('tapes',type=Path);ap.add_argument('--check-plan',action='store_true');ap.add_argument('--actual',type=Path);ap.add_argument('--out',type=Path);ap.add_argument('--expected-graph');a=ap.parse_args()
 rec,tapes,pins=read_plan(a.resources,a.tapes);assets=load_assets(a.resources,pins,rec)
 if a.check_plan: print('NORTH144_SOURCE_RECIPE_PASS 14100 real captured host ticks 146 frame recipes all 8 source centers exact assets; actualAppleGPU=false');return
 assert a.actual and a.out and not a.out.exists();actual(a.actual,a.resources,a.tapes,a.out,a.expected_graph,rec,tapes,pins,assets)
if __name__=='__main__':main()
