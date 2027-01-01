#!/usr/bin/env python3
"""Read-only authenticated 324-owner frontier data audit; not qualification.
Keeps exact source records and raw shape family distinctions.
"""
from pathlib import Path
import json, hashlib, collections, struct, itertools, math
import sys
BASE,A,C,O=map(Path,sys.argv[1:]);assert O.is_dir()
def read(p,expected):
 b=p.read_bytes();assert hashlib.sha256(b).hexdigest()==expected,(p,hashlib.sha256(b).hexdigest());return b
src=json.loads(read(BASE/'collision-source.json','cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48'))
prior=json.loads(read(A,'3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'))
h=read(BASE/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a')
hm=json.loads(read(BASE/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'))
cm=json.loads(read(C/'collision.json','64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6'))
cb=(C/'collision.bin').read_bytes()
assert h[:16]==b'HWYHGT01'+struct.pack('<II',324,6724) and cb[:16]==b'HWYCOL01'+struct.pack('<II',324,1)
assert len(h)==2178592 and len(cb)==1775144
H=[];CW=[];end=16
for i in range(324):
 ht=h[16+6724*i:16+6724*(i+1)]
 assert hm['tiles'][i]['id']==i and hashlib.sha256(ht).hexdigest()==hm['tiles'][i]['sha256']
 d=cm['tiles'][i];assert d['id']==i and d['offset']==end;end+=d['bytes']
 assert hashlib.sha256(cb[d['offset']:end]).hexdigest()==d['sha256']
 H.append(struct.unpack('<1681I',ht));CW.append(d['bytes'])
assert end==len(cb)
T=src['tiles'];S=src['staticRecords'];P=src['streetRecords']
assert [t['id'] for t in T]==list(range(324))
assert [s['serial'] for s in S]==list(range(1369)) and [p['id'] for p in P]==list(range(11310))
D={t['id'] for t in prior['tiles']}
assert len(D)==41
baseS={s['serial']for s in prior['staticRecords']};baseP={s['id']for s in prior['streetRecords']}
assert len(baseS)==172 and len(baseP)==1519
assert {i for t in prior['tiles']for i in t['staticNearby']}==baseS
assert {i for t in prior['tiles']for i in t['streetOwned']+sum(t['contactBins'],[])}==baseP
plainKinds={'tower','sceneProp','marble','column','house'}
otherRect={'atrium','crown','dome','fir','keep','lodge','orbit','pier','portal','rail','roof','spire','support'}
baseKeys={'serial','kind','x','y','z','w','d','h','top','area'}
legacyStreet={'board','pot','palm','bollard','lamp','railing','bin','bench','signal','phone','hedge','kiosk','post','table','fountain','shelter'}
boundedStreet={'cone','crates','pine','urn','timber'} # generic rectangular cone/crate/pine; existing urn/fence primitive new ID
gates={255:'canyon',184:'ridge1',75:'ridge2',45:'ridge3',283:'ridge4',178:'ridge5',254:'ridge6',69:'ridge7',242:'ridge8',77:'ridge9',287:'ridge10',207:'ridge11',181:'ridge12',232:'ridge13',189:'ridge14',282:'ridge15',30:'ridge16'}
trailDefs=[('cinder',-1020,1080,720),('orchid',-540,-360,720),('siren',180,720,360)]
def nb(i,wrap=False):
 c,r=i%18,i//18
 return sorted([j for dc,dr in [(-1,0),(1,0),(0,-1),(0,1)] if wrap or (0<=c+dc<18 and 0<=r+dr<18) for j in [((r+dr)%18)*18+(c+dc)%18]])
def counts(values):return dict(sorted(collections.Counter(values).items()))
def family(s):
 k=s['kind'];flags=set(s)-baseKeys
 if s.get('mouthRail'):return 'rotated-mouth:'+s['mouthRail']['g']['id']
 if k in ('rock','canopy','rib','deck'):return 'special:'+k
 for flag in ['orchidStem','copperStem','galleryLamp','tapeBeachShelter','stage']:
  if flag in flags:return 'special:'+flag
 if flags:return 'flagged-rect:'+k+':'+','.join(sorted(flags))
 if k in plainKinds:return 'same-rect:'+k
 if k in otherRect:return 'new-rect:'+k
 return 'unknown:'+k
def tileReport(i):
 t=T[i];x,z=t['x'],t['z'];stat=[S[j]for j in t['staticNearby']];props=sorted(set(t['streetOwned'])|{j for row in t['contactBins'] for j in row})
 ff=counts(family(s)for s in stat);pc=counts(P[j]['kind']for j in props)
 blockers=[];notes=[]
 if t['pool']:blockers.append('pool:'+str(t['pool']['index']))
 if t['floorRamps']:blockers+=['ramp:'+str(j) for j in t['floorRamps']]
 if i==166:blockers.append('dawn-octagon-floor')
 if i==192:blockers.append('parking-floor')
 if i in gates and i!=189:blockers.append('gate-curb:'+gates[i])
 if x+60<-300 and z+60>250:blockers.append('unpaved-curb')
 for n,cx,top,length in trailDefs:
  if x<=cx+32 and x+120>=cx-32 and z<=top and z+120>=top-length and x<cx+32 and x+120>cx-32 and z<top and z+120>top-length:blockers.append('loose-trail:'+n)
 # Source gate, turf and exact road/verges authority.
 if z<240 and z+120>-272 and any(x<a+13 and x+120>a-13 for a in [480,600]):blockers.append('stunt-tune')
 if (x< -300 and x+120>-660):
  if i not in D:notes.append('hairpin-owner/recover')
 for name,n in ff.items():
  if name.startswith(('special:','rotated-mouth:','unknown:')):blockers.append(name)
  elif name.startswith(('new-rect:','flagged-rect:')):notes.append(name)
 for kind in sorted(set(pc)-legacyStreet):
  notes.append('street:' + kind)
 if any(P[j].get('sibling') is not None and j not in baseP for j in props):blockers.append('new-sibling')
 if any(P[j]['kind']=='palm' and j not in baseP for j in props):notes.append('physical-palm-ID-set')
 # Source typed field/geometry constraints may differ from existing DTO;
 # retain category and exact record IDs even for compatible geometry.
 for s in stat:
  if not(-1080<=s['x']<1080 and -1080<=s['z']<1080 and -100<=s['y']<=200 and .001<=s['w']<=160 and .001<=s['d']<=160 and .001<=s['h']<=200 and -100<=s['top']<=400 and s['top']==s['y']+s['h']):
   blockers.append('legacy-static-numeric:'+str(s['serial']))
 for j in props:
  p=P[j]
  if not(-1080<=p['x']<1080 and -1080<=p['z']<1080 and -100<=p['y']<=200 and .001<=p['w']<=20 and .001<=p['d']<=20 and .001<=p['h']<=50 and .001<=p['mass']<=2000 and -1<=p['sn']<=1 and -1<=p['cs']<=1 and abs(p['sn']**2+p['cs']**2-1)<1e-12 and p['queryRange']==(5.31 if p['kind']in('railing','timber')else 5) and p['sound']in ('glass','stone','wood','tin')):
   blockers.append('legacy-street-numeric:'+str(j))
 tier='selected' if i in D else ('blocked-shape-or-physics' if blockers else ('rect-cohort-extension' if any(n.startswith(('flagged-rect:','new-rect:')) or n=='hairpin-owner/recover' for n in notes) else 'same-primitives'))
 return dict(id=i,x=x,z=z,region=t['region'],tier=tier,staticFamilies=ff,statics=t['staticNearby'],streetKinds=pc,street=props,newStatic=sorted(set(t['staticNearby'])-baseS),newStreet=sorted(set(props)-baseP),sourceFlags={s['serial']:sorted(set(s)-baseKeys)for s in stat if set(s)-baseKeys},pool=t['pool'],ramps=t['floorRamps'],blockers=sorted(set(blockers)),bounded=sorted(set(notes)),collisionBytes=CW[i],heightBytes=6724)
R=[tileReport(i)for i in range(324)]
front=sorted({n for i in D for n in nb(i)if n not in D})
def components(ids,wrap=False):
 unseen=set(ids);out=[]
 while unseen:
  a=min(unseen);unseen.remove(a);g=[a]
  for i in g:
   for j in nb(i,wrap):
    if j in unseen:unseen.remove(j);g.append(j)
  out.append(sorted(g))
 return sorted(out,key=lambda a:(-len(a),a))
# Height seam exact all toroidal and local physical owner pairs.
seams=[]
for i in range(324):
 for axis,j in [('E',(i//18)*18+(i%18+1)%18),('S',((i//18+1)%18)*18+i%18)]:
  if axis=='E':av=H[i][40::41];bv=H[j][::41]
  else:av=H[i][-41:];bv=H[j][:41]
  assert av==bv,(i,j,axis)
  assert len(av)==41
  values=[struct.unpack('<f',struct.pack('<I',w))[0]for w in av]
  seams.append(dict(a=i,b=j,axis=axis,wrap=not j in nb(i),words=41,maxGrade=max(abs(a-b)/3 for a,b in zip(values,values[1:])),heightRange=[min(values),max(values)]))
assert len(seams)==648
def summarize_group(ids):
 ids=sorted(set(ids));st=set().union(*(set(R[i]['statics'])for i in ids));ps=set().union(*(set(R[i]['street'])for i in ids));ss=[q for q in seams if not q['wrap'] and q['a'] in set(ids) and q['b']in set(ids)]
 allids=set(ids)|D
 join=[q for q in seams if not q['wrap'] and q['a']in allids and q['b']in allids and (q['a']in ids or q['b']in ids)]
 sh=sorted(set(x for i in ids for x in R[i]['bounded']))
 return dict(ids=ids,count=len(ids),regionCounts=counts(R[i]['region']for i in ids),staticRecords=len(st),newStatic=len(st-baseS),newStaticFamilies=counts(family(S[j])for j in st-baseS),streetRecords=len(ps),newStreet=len(ps-baseP),newStreetKinds=counts(P[j]['kind']for j in ps-baseP),newPalmIDs=sorted(j for j in ps-baseP if P[j]['kind']=='palm'),newStreetVariants={k:sorted(j for j in ps-baseP if P[j]['kind']==k)for k in sorted(boundedStreet) if any(P[j]['kind']==k for j in ps-baseP)},boundarySeams=[(q['a'],q['b'])for q in join if (q['a']in D) != (q['b']in D)],internalSeams=len(ss),addedSeams=len(join),addedSeamWords=41*len(join),candidateCollisionBytes=sum(CW[i]for i in ids),candidateHeightBytes=6724*len(ids),notes=sh)
simple=[r['id']for r in R if r['tier']=='same-primitives']
rect=[r['id']for r in R if r['tier']in ('same-primitives','rect-cohort-extension')]
out=dict(sourceSHA='cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48',verifiedHeightTiles=324,verifiedCollisionTiles=324,totalPolygons=1369,totalStreet=11310,old41=sorted(D),frontier=front,frontierReports=[R[i]for i in front],classes=counts(r['tier']for r in R),components={ 'same': [summarize_group(g) for g in components(simple)], 'rect': [summarize_group(g)for g in components(rect)]},allTiles=R,seams=seams)
(O/'inventory.json').write_text(json.dumps(out,indent=2,sort_keys=True))
print('verified all 324/324 height+collision; 648 local/toroidal seams,',648*41,'exact words')
print('classes',out['classes'],'frontier',len(front))
for k,groups in out['components'].items():
 print(k)
 for g in groups:
  if g['boundarySeams']:
   print('  ',g['count'],g['ids'],'seams',g['boundarySeams'],'records',g['newStatic'],g['newStreet'],'regions',g['regionCounts'],'notes',g['notes'])
