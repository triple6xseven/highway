#!/usr/bin/env python3
import json,pathlib,sys,re,hashlib,base64,zlib
n=pathlib.Path(sys.argv[1]);s=pathlib.Path(sys.argv[2]);H=lambda b:hashlib.sha256(b).hexdigest();source=json.loads((s/'SOURCE-VERIFICATION.json').read_bytes());assert H((s/'SOURCE-VERIFICATION.json').read_bytes())=='285bcfc64873daa19304b21819abe14934cc5067a2efe58aed28d986253fcb8e';routes={r['index']:r for r in source['routes']};assert set(routes)=={8,9,10,11,12,13,16};logs=[n/'host-r2.log',n/'others.log'];lines='\n'.join(x.read_text() for x in logs).splitlines();assert not any('FAIL' in x or 'BLOCKED' in x for x in lines),[x for x in lines if 'FAIL' in x or 'BLOCKED' in x]
T={};N={};G={};P={};F=None
for l in lines:
 if not l.startswith('LAYOUT2_'):continue
 numbers={k:v for k,v in re.findall(r'(\w+)=([^\s]+)',l)}
 if l.startswith('LAYOUT2_ACTUAL_TRIAL_PASS '):
  case=l.split()[1];i=int(case.split('-')[0][5:]);kind=case.split('-',1)[1];assert (i,kind) not in T;x=routes[i]['trial'][kind];assert tuple(int(numbers[k]) for k in ['ticks','hits','score','best','corrected'])==(x['rawTicks'],x['hits'],x['score'],x['bestChain'],x['rawTicks'] if kind.startswith('slide') else x['penalizedTicks']);T[i,kind]=numbers
 elif l.startswith('LAYOUT2_TRIAL_ACTUAL_REJOIN_REFUSAL '):
  i=int(numbers['route']);x=routes[i]['negative']['rejoin'];assert int(numbers['at'])==x['firstInvalid'] and int(numbers['ticks'])==x['prefixIncluding4Later'];N[i]=numbers
 elif l.startswith('LAYOUT2_TRIAL_ACTUAL_FLIGHT_ATOMIC_REFUSAL '):
  assert F is None and (numbers['route'],numbers['tick'],numbers['committed'],numbers['noGhost'],numbers['noScore'])==('16','2532','2531','true','true');F=numbers
 elif l.startswith('LAYOUT2_ACTUAL_GHOST_PAIR_PASS '):
  i=int(numbers['route']);x=routes[i]['ghost'];assert tuple(int(numbers[k]) for k in ['ticks','rawFreeze','raw','corrected'])==(x['candidate'],x['freezeRows'],x['raw'],x['penalized']);G[i]=numbers
 elif l.startswith('LAYOUT2_ACTUAL_PRACTICE_PB_PASS '):
  i=int(numbers['route']);kind=l.split()[2];x=routes[i]['practice'][kind];assert tuple(int(numbers[k]) for k in ['ticks','time','drift','hits'])==(x['ticks'],x['timeMS'],x['drift'],x['hits']);change=next(c for c in routes[i]['pbChanges'] if c['kind']==kind)['changed'];assert json.loads(re.search(r'changed=(\[.*?\]) filmImported=',l).group(1))==change;assert numbers['filmImported']==str(bool(change)).lower();assert int(numbers['sourceCounterChecks'])==6*(x['ticks']-1);P[i,kind]=numbers
 else:raise AssertionError(l)
assert len(T)==28 and len(N)==7 and len(G)==7 and len(P)==21 and F is not None
assert sum(int(x['ticks']) for x in T.values())==311231 and sum(int(x['ticks']) for x in G.values())==78359 and sum(int(x['ticks']) for x in P.values())==232907
assert sum(int(x['ticks']) for x in N.values())==9108 and sum(int(x['rawFreeze']) for x in G.values())==1027
# Independently re-read actual synthetic local store envelopes after the entire mixed route run; no real user data accessed.
files={};expectedNames=set()
for i,r in routes.items():
 p=(n/'host-r2/store' if i==8 else n/'others-store')/'Highway.SoloRecords.v1';k=f'touge_v4_pass{i}_layout2_1';keys=[k+'_attack',k+'_slide',f'highway.descent2.layout2/all/standard/{i}'];expectedNames.update(keys)
 for key in keys:
  f=p/(key.replace('/','_')+'.hgsr');b=f.read_bytes();assert b[:4]==b'HGSR' and int.from_bytes(b[4:8],'big')==zlib.crc32(b[8:]);a=json.loads(b[8:]);assert a['key']==key and a['version']==1;v=a['value'];files[key]=H(b)
  if key.endswith('_attack'):
   attack=min((x for name,x in r['trial'].items() if name.startswith('attack')),key=lambda x:x['penalizedTicks']);t=json.loads(base64.b64decode(v['bytes']));assert t['index']==i and t['layout']==2 and t['ticks']==attack['rawTicks'] and t['hits']==attack['hits'];assert H(base64.b64decode(t['inputs']))==attack['wireSHA256']
  elif key.endswith('_slide'):assert v['score']==r['trial']['slide-drift']['score']
  else:
   c=r['pbChanges'][-1];assert v['board']['time'][0]['time']==c['bestTime'] and v['board']['drift'][0]['drift']==c['bestDrift'];assert len(v['films'])==2
   for film in v['films']:
    x=next(x for x in r['practice'].values() if (x['timeMS'],x['drift'])==(film['finish']['time'],film['finish']['drift']));assert H(base64.b64decode(film['data']))==x['localFilmSHA256']
assert len(files)==21 and len(expectedNames)==21
actualNames=[]
for p in [n/'host-r2/store',n/'others-store']:
 actualNames.extend(x.name for x in (p/'Highway.SoloRecords.v1').glob('*.hgsr'))
assert sorted(actualNames)==sorted(x.replace('/','_')+'.hgsr' for x in expectedNames)
sc=(n/'scope-r2/private-result.txt').read_text();df=(n/'scope-r2/default-result.txt').read_text();assert 'LAYOUT2_PRIVATE_EXPLICIT_SCOPE_PASS acceptedConstructors=21 wrongMode=21 wrongStockVehicle=21 specialAuthorityRefusals=63 topologyDirectionLayoutRefusals=17 forgedAliasRefused=true priorLayout1Accepted=true productActivation=false' in sc;assert 'LAYOUT2_MIXED_SCOPE_REFUSAL_PASS routes=7 refusals=35 flightBackingPureRollRefusals=21 topologyRefusals=3 layout1Accepted=true noTrialExecuted=true productActivation=false' in df
old=[l for l in (n/'old-ember-control/result.log').read_text().splitlines() if l.startswith('LAYOUT2_ACTUAL_TRIAL_PASS route6-')];assert len(old)==4;oldrows=[{k:v for k,v in re.findall(r'(\w+)=([^\s]+)',l)} for l in old];assert sum(int(x['ticks']) for x in oldrows)==48621
checks={'groundedTrialTicks':sum(int(x['ticks']) for x in T.values()),'nativeTrialStrictNumeric':sum(int(x['numeric']) for x in T.values()),'nativeTrialMaxAbs':max(float(x['max']) for x in T.values()),'negativeRejoinTicks':sum(int(x['ticks']) for x in N.values()),'negativeRejoinNumeric':sum(int(x['numeric']) for x in N.values()),'negativeRejoinMaxAbs':max(float(x['max']) for x in N.values()),'flightPrefixTicks':int(F['committed']),'flightPrefixNumeric':int(F['numeric']),'flightPrefixMaxAbs':float(F['max']),'ghostComparisonTicks':sum(int(x['ticks']) for x in G.values()),'ghostFreezeTicks':sum(int(x['rawFreeze']) for x in G.values()),'ghostStrictNumeric':sum(int(x['numeric']) for x in G.values()),'ghostMaxAbs':max(float(x['max']) for x in G.values()),'practicePBPhysicalTicks':sum(int(x['ticks']) for x in P.values()),'practiceCounterChecksBeforeTerminal':sum(int(x['sourceCounterChecks']) for x in P.values()),'practiceExactTerminalReceipts':len(P),'nativeImportedOriginalFilmTransactions':sum(x['filmImported']=='true' for x in P.values()),'nativeDiskScopeFiles':len(files),'preservedEmberTrials':len(old),'preservedEmberTicks':sum(int(x['ticks']) for x in oldrows),'preservedEmberStrictNumeric':sum(int(x['numeric']) for x in oldrows),'preservedEmberMaxAbs':max(float(x['max']) for x in oldrows)}
result={'schema':1,'nativeProductActivation':False,'nativeFilmRecordingClaim':False,'actualSourceScope':[8,9,10,11,12,13,16],'parentGraph':'58b980119d06001bf634d8d5b4e61321b366ef6bc85f46552d633756866e633b','candidateGraph':'f05bbf93b788123b02c7e9c2750026c5b69adb187805bdc8e941101c4f02122d','sourceVerificationSHA256':H((s/'SOURCE-VERIFICATION.json').read_bytes()),'counts':checks,'trials':[{'index':i,'case':k,**x} for (i,k),x in T.items()],'rejoins':N,'flightRefusal':F,'ghosts':G,'practicePB':[{'index':i,'kind':k,**x} for (i,k),x in P.items()],'testDiskRecords':files,'scopePrivate':sc.splitlines(),'scopeDefault':df.splitlines(),'oldEmberOnly':old,'logPins':{str(x.relative_to(n)):H(x.read_bytes()) for x in [*logs,n/'scope-r2/private-result.txt',n/'scope-r2/default-result.txt',n/'old-ember-control/result.log']}}
print(json.dumps(result,sort_keys=True,indent=2))
