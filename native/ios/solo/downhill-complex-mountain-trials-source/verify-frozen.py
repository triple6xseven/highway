#!/usr/bin/env python3
import json,sys,pathlib,hashlib,base64,struct,math
root=pathlib.Path(sys.argv[1]);H=lambda b:hashlib.sha256(b).hexdigest()
R='2bb35b1ea71b80acae63d5effbf8e616adc08274';T='bdbde5d7dbbece7035d350a02891de8e59e17daf'
def j(p):return json.loads(p.read_bytes())
def fnv(b):
 h=2166136261
 for n in b:h=((h^n)*16777619)&0xffffffff
 return h
out={'sourceRevision':R,'sourceTree':T,'routeChecks':{},'nativeAdmission':False,'productActivation':False,'sourceAudioAccess':False}
for i in [14,15]:
 layout=2 if i==14 else 3;previous=layout-1;p=root/('orbital-r2' if i==14 else 'eclipse-r2');m=j(p/'MANIFEST.json');assert(m['sourceRevision'],m['sourceTree'],m['route']['index'],m['route']['layout'],m['route']['previousLayout'])==(R,T,i,layout,previous);assert not m['nativeAdmission'] and not m['productActivation'] and not m['sourceAudioAccess'];assert m['stepSeconds']==1/120
 for name,x in m['artifacts'].items():
  b=(p/name).read_bytes();assert len(b)==x['bytes'] and H(b)==x['sha256']
 total=0;counts={'groundedFinishes':0,'physicalSourceAttackVerified':0,'slideFinishes':0,'practicePB':0,'invalidGroundedPrefix':0,'sourceFlightRollNegative':0,'originalFilmLocalizations':0,'ghostRawFrozenRows':0,'sourceRows':0,'sourceDigitalCommands':0,'wrongGlobalWidthDriftRows':0,'unchangedControlDriftRows':0,'pbNamespaceRefusals':0,'attackWrongScopeRefusals':0};byname={}
 for x in m['cases']:
  obj=j(p/x['data']['file']);assert obj['summary']=={k:x[k] for k in obj['summary']};r=obj['rows'];n=len(r);assert n==x['ticks'];b=(p/x['commands']['file']).read_bytes();assert len(b)==n*5;total+=n;counts['sourceDigitalCommands']+=n;counts['sourceRows']+=n;byname[(x['event'],x['name'])]=x
  for tick,row in enumerate(r,1):
   s=row[0];assert s['pass'][1]==tick;assert s['player'][0]>=0;cmd=b[(tick-1)*5:tick*5];assert cmd[0] in [0,127,254] and all(c in [0,255] for c in cmd[1:4]) and cmd[4] in [0,1] and not (cmd[1] and cmd[2]);assert isinstance(row[1]['touched'],bool) and isinstance(row[1]['newHit'],bool);assert isinstance(row[2]['angularProof'],bool)
   if i==15:assert row[2]['scoringCorridor'] is not None and row[3] is None
   else:assert row[2]['scoringCorridor'] is None and row[3] is not None
  assert r[-1][0]['player'][0]==x['station'] and r[-1][0]['history'][1]==x['hits'];assert bool(r[-1][0]['pass'][3])==x['invalid'];assert r[-1][0]['pass'][2]==x['finished']
  if x['sourceGroundedCandidate']:
   assert not x['air'] and not x['roll'] and not x['end'] and not x['invalid'];assert x['station']>=2400;counts['groundedFinishes']+=1
  if x['invalid']:
   t=x['firstInvalid'];assert t and n==t+4;assert not r[t-2][0]['pass'][3] and all(z[0]['pass'][3] for z in r[t-1:]);assert not x['tape'];counts['invalidGroundedPrefix']+=1
  if x['flightUnsupportedNative']:
   t=x['firstAir'];assert i==14 and t==3360 and not r[t-2][0]['player'][24] and r[t-1][0]['player'][24];assert x['roll']==249;counts['sourceFlightRollNegative']+=1
  if x['tape']:
   tape=j(p/x['tape']['file']);assert (tape['format'],tape['course'],tape['index'],tape['layout'],tape['direction'],tape['ticks'],tape['hits'])==(1,4,i,layout,1,n,x['hits']);assert base64.b64decode(tape['inputs'],validate=True)==b and fnv(b)==tape['check'];assert x['verifiedTicks']==x['ticks']+240*x['hits'];assert tape['profile']=={'variant':31,'paint':0,'rim':0,'stripe':False};counts['physicalSourceAttackVerified']+=1
  if x['event']=='slide':assert x['tape'] is None;counts['slideFinishes']+=1
  if x['event']=='practice':
   q=x['practicePB'];assert q['valid'] and q['index']==i and q['direction']==1;raw=(p/x['film']['file']).read_bytes();local=(p/x['film']['file'].replace('.hwg1','-local.hwg1')).read_bytes();assert raw[:4]==b'HWG1' and raw[5]==i and raw[6]==31 and raw[24]==0x47 and raw[25]==layout;assert local[24]==0x4c and local[25]==layout and local[:24]==raw[:24] and local[25:]==raw[25:];t,score,step=struct.unpack_from('>IIH',raw,8);assert (t,score)==(q['time'],q['drift']);assert len(raw)==32+16*(1+math.ceil(t/step));counts['practicePB']+=1;counts['originalFilmLocalizations']+=1
  w=x['wrongGlobalCorridorScoring'];
  if w:
   assert w['physicalPlayerEveryTickIdentical'] and w['correctCorridorAward']>0
   scoreIdx=obj['fields']['score'].index('score');actual=[z[0]['score'][scoreIdx] for z in r];different=[k+1 for k,z in enumerate(r) if z[4]!=actual[k]];assert len(different)==w['diffRows'];
   if x['name']=='drift-right':assert different[0]==5459 and len(different)==5235 and actual[-1]==5683 and r[-1][4]==5664;counts['wrongGlobalWidthDriftRows']+=len(different)
   else:assert x['name']=='drift-left' and not different and actual[-1]==6101;counts['unchangedControlDriftRows']+=len(r)
 ghost=j(p/m['ghost']['data']['file']);rows=ghost['rows'];q=m['ghost'];assert len(rows)==q['candidateTicks'];assert rows[q['incumbentRawTicks']-1][4];frozen=rows[q['incumbentRawTicks']-1][2]
 for k,r in enumerate(rows,1):
  assert r[0]==k and abs(r[1][0]-r[2][0]-r[3])<=1e-10;assert r[4]==(k>=q['incumbentRawTicks']) and r[5]==(k>=q['incumbentPenalizedTicks']);
  if k>q['incumbentRawTicks']:assert r[2]==frozen;counts['ghostRawFrozenRows']+=1
 assert counts['ghostRawFrozenRows']==q['freezeRows'];assert q['actualSourceNoAuthority'] and q['wrongRouteTicketIgnored'];counts['attackWrongScopeRefusals']=len(q['tapeNegatives']);assert all(r.get('rejected') is True or r.get('verified','none') is None for r in q['tapeNegatives'])
 pb=m['pbStorage'];assert pb['key']==f'highway.descent2.layout{layout}/all/standard/{i}';old=f'.layout{previous}' if previous>1 else '';assert pb['previousKey']==f'highway.descent2{old}/all/standard/{i}';assert all(r['rejected'] for r in pb['negatives']);counts['pbNamespaceRefusals']=len(pb['negatives']);assert counts['sourceRows']==total;out['routeChecks'][str(i)]=counts
s=j(root/'SOURCE-BOUNDARIES-FILM.json');assert len(s['boundaries'])==2
for x in s['boundaries']:
 assert [z['started'] for z in x['activation']]==[False,False,True];assert x['activation'][2]['consumed']['throttle']==3/255;assert not x['timeRows'][-2]['state']['invalid'] and x['timeRows'][-1]['state']['invalid'];assert x['timeRows'][-1]['tick']==43201
assert s['eclipseFilm']['midpointProbeCount']==1753 and s['eclipseFilm']['splitNonlinearRows']==751 and len(s['eclipseFilm']['negativeMutations'])==2 and all(r['rejected'] for r in s['eclipseFilm']['negativeMutations'])
out['sourceBoundaryRoutes']=2;out['sourceEclipseFilmSplitNonlinearRows']=751;out['sourceEclipseFilmMutantRefusals']=2;out['totals']={k:sum(r[k] for r in out['routeChecks'].values()) for k in out['routeChecks']['14']};assert out['totals']['sourceRows']==242538 and out['totals']['groundedFinishes']==22 and out['totals']['invalidGroundedPrefix']==2 and out['totals']['sourceFlightRollNegative']==1 and out['totals']['physicalSourceAttackVerified']==12 and out['totals']['practicePB']==8 and out['totals']['ghostRawFrozenRows']==261 and out['totals']['wrongGlobalWidthDriftRows']==10470
print(json.dumps(out,indent=2,sort_keys=True))
