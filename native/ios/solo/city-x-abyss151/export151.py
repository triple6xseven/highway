#!/usr/bin/env python3
"""Append exact source owner25 to City150, preserving cross-owner static 9. Source-only."""
from pathlib import Path
import base64, hashlib, json, sys, collections
assert __debug__
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
P150='35a781f26c87aa82456e9329acabb083de2ffe86c22f8032c77a701d1a9b6e71'
P151='95d37a0b0f739aef955208cf8345d14bf8b442250d87bb41a8b58e628b910b5f'
PINS={'collision-source.json':'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48','height.bin':'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a','height.json':'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'}
SRC='9c9b6057e748332cb172de3b7a96a4158debb9c6';TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
def load(path,pin):
 b=path.read_bytes();assert H(b)==pin,(path,'source drift');return b
def ser(a):return(json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode()
def wrap(x):return (x+1080)%2160-1080
def owner(q):return int((q['x']+1080)%2160//120)+18*int((q['z']+1080)%2160//120)
def main(prior,src,out):
 old=json.loads(load(prior,P150));f=json.loads(load(src/'collision-source.json',PINS['collision-source.json']));h=load(src/'height.bin',PINS['height.bin']);hm=json.loads(load(src/'height.json',PINS['height.json']))
 assert old['schema']==17 and old['sourceRevision']==f['sourceRevision']==SRC and old['sourceTree']==f['sourceTree']==TREE and h[:8]==b'HWYHGT01'
 keys={'tiles':'id','staticRecords':'serial','streetRecords':'id'};o={k:{v[field]:v for v in old[k]} for k,field in keys.items()};assert [len(o[k]) for k in keys]==[150,500,4862]
 t=f['tiles'][25];assert t['id']==25 and 25 not in o['tiles'] and t['region']==1 and [t['x'],t['z']]==[-240,-960] and t['pool'] is None and not t['floorRamps']
 assert t['staticOwned']==[7] and t['staticNearby']==[7,9] and 7 not in o['staticRecords'] and o['staticRecords'][9]==f['staticRecords'][9] and owner(f['staticRecords'][7])==25 and owner(f['staticRecords'][9])==26
 assert set(f['staticRecords'][7])==set(f['staticRecords'][9])=={'serial','kind','area','x','y','z','w','d','h','top'} and f['staticRecords'][7]['kind']=='pier' and f['staticRecords'][9]['kind']=='dome'
 assert o['tiles'][26]['staticOwned']==o['tiles'][26]['staticNearby']==[8,9]
 allstreet=set(t['streetOwned']);assert len(allstreet)==23 and len(t['contactBins'])==36 and set(sum(t['contactBins'],[]))==allstreet and not allstreet.intersection(o['streetRecords'])
 for i in allstreet:assert f['streetRecords'][i]['id']==i and owner(f['streetRecords'][i])==25 and f['streetRecords'][i].get('sibling') is None
 def height(i):
  b=h[16+i*6724:16+(i+1)*6724];assert len(b)==6724 and H(b)==hm['tiles'][i]['sha256'];return b
 a,b,c=height(25),height(26),height(43);assert H(a)=='14b8b59a3c23b27391f7e06b35f27361e0bcef74ff0583ed22b283b3059910b0'
 assert all(a[(j*41+40)*4:(j*41+41)*4]==b[j*41*4:(j*41+1)*4]for j in range(41)) and a[-164:]==c[:164]
 for q in (7,24):assert q not in o['tiles']
 u={k:dict(v)for k,v in o.items()};u['tiles'][25]=dict(t,heights=base64.b64encode(a).decode());u['staticRecords'][7]=f['staticRecords'][7];u['streetRecords'].update({i:f['streetRecords'][i]for i in allstreet})
 result=dict(old,schema=18)
 for k in keys:
  assert all(u[k][i]==q for i,q in o[k].items());result[k]=[u[k][i]for i in sorted(u[k])]
 assert [len(u[k])for k in keys]==[151,501,4885]
 # Independently re-derive native static membership, including shared 9;
 # no prior tile receives a hidden new member from the newly owned pier.
 for q in result['tiles']:
  cx=q['x']+60;cz=q['z']+60
  assert q['staticOwned']==[x['serial'] for x in result['staticRecords'] if owner(x)==q['id']]
  assert q['staticNearby']==[x['serial'] for x in result['staticRecords'] if abs(wrap(x['x']-cx))<x['w']*.5+65 and abs(wrap(x['z']-cz))<x['d']*.5+65]
  assert q['streetOwned']==[x['id'] for x in result['streetRecords'] if owner(x)==q['id']]
  # Prior rows were all already native-matched to this full-source bin table.
  assert q['contactBins']==f['tiles'][q['id']]['contactBins']
 raw=ser(result);assert len(raw)==2791069 and H(raw)==P151
 out.mkdir();(out/'terrain-city-x-abyss-151.json').write_bytes(raw)
 groups=collections.defaultdict(list)
 for i in sorted(allstreet):groups[f['streetRecords'][i]['kind']].append(i)
 receipt={'sourceRevision':SRC,'sourceTree':TREE,'base':P150,'candidate':P151,'schema':18,'bytes':len(raw),'tiles':151,'statics':501,'streets':4885,'newOwner':25,'newStaticOwned':[7],'sharedStaticNearby':[9],'newStreetIDs':sorted(allstreet),'streetGroups':dict(groups),'heightSHA':H(a),'edges':[[25,26,'x'],[25,43,'z']],'exactSeamWords':82,'priorRecordsUnchanged':True,'physicalAdmission':False,'visualAdmission':False,'productActivation':False}
 (out/'ARCHIVE.json').write_bytes(C(receipt));print(json.dumps(receipt,sort_keys=True))
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
