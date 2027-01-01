#!/usr/bin/env python3
"""Source-locked north118 diagnostic catalogue. Never exports an active scope."""
from pathlib import Path
import sys,json,hashlib,struct,base64,collections,math
src,collision,height,old41,old48,corridors,inventory,out=map(Path,sys.argv[1:]); digest=lambda b:hashlib.sha256(b).hexdigest()
def read(p,expected):
 b=p.read_bytes();assert digest(b)==expected,(p,digest(b));return b
source=json.loads(read(src,'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48'))
cm=json.loads(read(collision/'collision.json','64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6'));cb=(collision/'collision.bin').read_bytes()
hm=json.loads(read(height/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'));hb=read(height/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a')
a=json.loads(read(old41,'3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'))
b=json.loads(read(old48,'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'))
c=json.loads(read(corridors,'1ee2a70bde738b42210f05ecdb74d70c758894415e69575f382f3de868ed349a'))
i=json.loads(read(inventory,'1b1d0fd8186addc47b7536aae20dfbc378d2a38aaf156cd2cc96d5c96ed6b17c'))
w=next(w for w in c['waves'] if w['name']=='north118-full'); w48=next(w for w in c['waves'] if w['name']=='first-wave48')
assert source['sourceRevision']==a['sourceRevision']==b['sourceRevision']==cm['sourceRevision']==hm['sourceRevision']=='9c9b6057e748332cb172de3b7a96a4158debb9c6'
assert source['sourceTree']==a['sourceTree']==b['sourceTree']==cm['sourceTree']==hm['sourceTree']=='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert cb[:16]==b'HWYCOL01'+struct.pack('<II',324,1) and hb[:16]==b'HWYHGT01'+struct.pack('<II',324,6724)
assert len(cb)==1775144 and len(hb)==2178592
T=source['tiles'];S=source['staticRecords'];P=source['streetRecords'];H=[];end=16
for tile in range(324):
 t=cm['tiles'][tile];h=hm['tiles'][tile];assert t['id']==h['id']==tile and t['offset']==end;end+=t['bytes'];raw=cb[t['offset']:end];assert digest(raw)==t['sha256'];d=hb[16+tile*6724:16+(tile+1)*6724];assert digest(d)==h['sha256'];H.append(struct.unpack('<1681I',d))
assert end==len(cb)
A={t['id']:t for t in a['tiles']};B={t['id']:t for t in b['tiles']};D=set(w['ids'])|set(A);N=set(w['ids']);W48=set(w48['ids']);assert len(D)==118 and N.isdisjoint(A) and set(B)==set(A)|W48 and len(N-set(B))==70
# Every old archive record and projected source row remains exact. MouthRail
# source has a richer exact source g gate than the old projected DTO.
keys={'tiles':'id','staticRecords':'serial','streetRecords':'id'};maps={name:({r[key]:r for r in a[name]},{r[key]:r for r in b[name]})for name,key in keys.items()}
for name,(aa,bb) in maps.items():
 assert all(bb[j]==r for j,r in aa.items()),name
 for j,r in bb.items():
  raw=dict(source[name][j]);q=r
  if name=='tiles':
   assert base64.b64decode(r['heights'],validate=True)==hb[16+j*6724:16+(j+1)*6724];q={k:v for k,v in r.items()if k!='heights'}
  if name=='staticRecords' and 'mouthRail' in raw:
   assert j in (1330,1331,1336,1337);rail=dict(raw.pop('mouthRail'));g=rail.pop('g');rail['gate']={k:g[k]for k in ('index','id','pose','layout','x','z','dir','roadWidth')};raw['rail']=rail
  assert raw==q,(name,j)
oldStat,oldStat48=map(set,maps['staticRecords']);oldStreet,oldStreet48=map(set,maps['streetRecords'])
statIDs={q for t in T if t['id'] in D for q in t['staticNearby']};streetIDs={q for t in T if t['id'] in D for q in t['streetOwned']+sum(t['contactBins'],[])}
newStat=statIDs-oldStat;newStreet=streetIDs-oldStreet
assert newStat==set(w['newStaticIDs']) and newStreet==set(w['newStreetIDs']) and len(statIDs)==439 and len(streetIDs)==4158 and len(newStat)==267 and len(newStreet)==2639
assert len(statIDs-oldStat48)==245 and len(streetIDs-oldStreet48)==2361
sOwner={};sRefs=collections.defaultdict(list);pOwner={};pRefs=collections.defaultdict(list)
for t in T:
 k=t['id']
 for x in t['staticOwned']:assert x not in sOwner;sOwner[x]=k
 for x in t['staticNearby']:sRefs[x].append(k)
 for x in t['streetOwned']:assert x not in pOwner;pOwner[x]=k
 for x in sorted(set(t['streetOwned']+sum(t['contactBins'],[]))):pRefs[x].append(k)
assert len(sOwner)==1369 and len(pOwner)==11310
baseS={'serial','kind','area','x','y','z','w','d','h','top'}
baseP={'id','kind','x','y','z','w','d','h','mass','sn','cs','queryRange','sound'}
words=lambda r,v:[struct.pack('>d',float(r[x])).hex() for x in v]
owner=lambda x,z:int(math.floor((x+1080)/120))+18*int(math.floor((z+1080)/120))
nulls=set(c['rockFamilies']['literal-rect-fallback']);assert set(w['newNullRockIDs'])<=nulls
staticRows=[];streetRows=[];stCount=collections.Counter();pCount=collections.Counter()
for q in sorted(newStat):
 r=S[q];flags={k:r[k]for k in sorted(set(r)-baseS)};k=r['kind'];srcOwner=sOwner[q];refs=sRefs[q]
 assert r['serial']==q and owner(r['x'],r['z'])==srcOwner and r['area']==T[srcOwner]['region'] and srcOwner in D
 if q in oldStat48:review='wave48FaceReceipt';assert q in w48['newStaticIDs'] and not flags
 elif k=='rock':review='nullRockComponent';assert q in nulls and not flags
 elif k=='tower':review='towerFacePrimitive';assert not flags
 elif flags:
  review='flaggedRectPlacementSkip';assert k=='sceneProp' and len(flags)==1 and set(flags)<= {'meetGate','vistaSupport','districtFixture'}
 else:review='ordinaryRectComponent';assert k in {'column','dome','fir','lodge','pier','sceneProp'}
 assert flags=={k:r[k]for k in w['newFlags'].get(str(q),[])}
 staticRows.append(dict(serial=q,owner=srcOwner,refs=refs,kind=k,area=r['area'],flags=flags,geometry=words(r,'x y z w d h top'.split()),review=review));stCount[review]+=1
optional=['yaw','radius','gx','gz','seed','delay','zone','across','sibling']
for q in sorted(newStreet):
 r=P[q];kind=r['kind'];srcOwner=pOwner[q];refs=pRefs[q];assert r['id']==q and owner(r['x'],r['z'])==srcOwner and set(r)-baseP<=set(optional)
 if kind in ('cone','crates','urn'):review='contactRefused'
 elif kind=='palm':review='wave48PalmReceipt';assert q in w48['newPhysicalPalms'] and q in oldStreet48
 elif kind=='post':review='invisibleLocalMarker'
 elif q in oldStreet48:review='wave48PrimitiveReceipt'
 else:review='existingPrimitiveCandidate';assert kind in {'bench','bin','board','bollard','fountain','hedge','kiosk','lamp','phone','pot','railing','shelter','signal','table'}
 mask=sum(1<<j for j,k in enumerate(optional) if k in r);assert not mask&256
 streetRows.append([q,srcOwner,kind,review,mask,refs]);pCount[review]+=1
assert stCount=={'wave48FaceReceipt':22,'towerFacePrimitive':141,'nullRockComponent':23,'ordinaryRectComponent':63,'flaggedRectPlacementSkip':18}
assert pCount['contactRefused']==439 and pCount['wave48PalmReceipt']==5 and pCount['invisibleLocalMarker']==27
ownerRows=[]
for k in sorted(D):
 t=T[k];scope='combined41' if k in A else 'wave48' if k in W48 else 'northPending'
 pool=t['pool']['index']if t['pool'] else None
 if k in N:
  assert not t['floorRamps'] and pool is None
  assert set(i['allTiles'][k]['blockers'])<= {'special:rock'}
  assert not any('hairpin' in note for note in i['allTiles'][k]['bounded'])
 ownerRows.append(dict(id=k,x=t['x'],z=t['z'],region=t['region'],seed=t['seed'],prior=scope,heightSHA=hm['tiles'][k]['sha256'],collisionSHA=cm['tiles'][k]['sha256'],collisionBytes=cm['tiles'][k]['bytes'],staticOwned=t['staticOwned'],staticNearby=t['staticNearby'],wallRows=t['wallRows'],streetOwned=t['streetOwned'],streetReferences=sorted(set(t['streetOwned']+sum(t['contactBins'],[]))),pool=pool,ramps=t['floorRamps']))
seams=[];falseAdj=[]
for k in sorted(D):
 for axis,other,wrap in [("E",k//18*18+(k%18+1)%18,k%18==17),("S",((k//18+1)%18)*18+k%18,k//18==17)]:
  if other not in D:continue
  left=H[k][40::41]if axis=='E'else H[k][-41:];right=H[other][::41]if axis=='E'else H[other][:41];assert left==right and len(left)==41
  seams.append([k,other,axis,wrap])
 if k%18==17 and k+1 in D:falseAdj.append([k,k+1,sum(x!=y for x,y in zip(H[k][40::41],H[k+1][::41]))])
assert falseAdj==[[125,126,0],[143,144,0]] and [q for q in seams if q[3]]==[[143,126,'E',True]]
lanes=[]
for row in w['allNewSeams']:
 assert row['clear'] and not any(row[k] for k in ('floorMiss','loose','solid','stunt')) and row['peak']<=4 and set(row['needed'])<=D
 assert [row['a'],row['b'],row['axis'],False] in seams
 lanes.append(dict(a=row['a'],b=row['b'],axis=row['axis'],offset=row['offset'],needed=row['needed'],peak=row['peak'],maxGrade=row['maxGrade'],sourceLabels=row['sourceLabels']))
assert len(lanes)==130
external=[[q,pOwner[q],pRefs[q]]for q in sorted(newStreet) if pOwner[q] not in D];assert external==[[7982,102,[102,103]],[7986,84,[84,85]],[7990,84,[84,85]]]
assert sum(len(pRefs[q])>1 for q in newStreet)==10 and sum(not set(pRefs[q])<=D for q in newStreet)==6
assert [(q,sOwner[q],sRefs[q])for q in sorted(newStat) if len(sRefs[q])>1]==[(9,26,[25,26]),(12,46,[45,46])]
result={'schema':1,'sourceRevision':source['sourceRevision'],'sourceTree':source['sourceTree'],'collisionSourceSHA':cm['sourceSHA'],'collisionManifestSHA':'64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6','heightManifestSHA':'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42','combined41SHA':'3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69','wave48SHA':'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949','corridorSHA':'1ee2a70bde738b42210f05ecdb74d70c758894415e69575f382f3de868ed349a','owners':ownerRows,'statics':staticRows,'streets':streetRows,'seams':seams,'sampledLanes':lanes,'falseLinearAdjacency':falseAdj,'externalStreetOwnerRefs':external}
encoded=(json.dumps(result,ensure_ascii=True,separators=(',',':'),allow_nan=False)+'\n').encode();out.write_bytes(encoded)
print(json.dumps({'bytes':len(encoded),'sha256':digest(encoded),'allOwners':118,'delta41':77,'delta48':70,'fullStatics':len(statIDs),'fullStreet':len(streetIDs),'newStatics':len(newStat),'newStreet':len(newStreet),'staticReviews':stCount,'streetReviews':pCount,'heightSeams':len(seams),'wrapSeams':sum(x[3]for x in seams),'wordComparisons':41*len(seams),'newRoadLanes':130,'old41Identity':True,'old48Identity':True,'externalStreetOwnerRefs':external,'falseLinearAdjacency':falseAdj},sort_keys=True))
