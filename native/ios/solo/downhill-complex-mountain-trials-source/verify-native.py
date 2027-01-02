#!/usr/bin/env python3
import json,re,sys,pathlib,math
source=pathlib.Path(sys.argv[1]);trial=pathlib.Path(sys.argv[2]).read_text();replay=pathlib.Path(sys.argv[3]).read_text();m={i:json.loads((source/('orbital-r2' if i==14 else 'eclipse-r2')/'MANIFEST.json').read_text()) for i in [14,15]};cases={x['id']:x for v in m.values() for x in v['cases']};row=re.compile(r'^NATIVE_COMPLEX_CASE (\S+) rows=(\d+) comparisons=(\d+) max=([0-9.e+-]+) score=(\d+) pb=(-?\d+)/(-?\d+) refused=(-?\d+) firstInvalid=(-?\d+) wrongGlobalFirst=(-?\d+)$',re.M);found={};count=0;rows=0;mx=0
for line in row.finditer(trial):
 id,n,c,d,s,pbt,pbd,ref,invalid,wrong=line.groups();assert id in cases and id not in found;found[id]=True;n,c,s,pbt,pbd,ref,invalid,wrong=map(int,[n,c,s,pbt,pbd,ref,invalid,wrong]);x=cases[id];expectedRef=x['firstAir'] if x['flightUnsupportedNative'] else -1;assert ref==expectedRef and n==(ref-1 if ref>0 else x['ticks']);assert invalid==(x['firstInvalid'] or -1);assert wrong==(5459 if x['wrongGlobalCorridorScoring'] and x['name']=='drift-right' else -1);pb=x['practicePB'];assert (pbt,pbd)==((pb['time'],pb['drift']) if pb else (-1,-1));assert c>100*n and math.isfinite(float(d));count+=c;rows+=n;mx=max(mx,float(d));
 if x['event']!='practice' and ref==-1:assert s==x['score']
assert set(found)==set(cases) and rows==240659 and count==32114578
replayRow=re.compile(r'^NATIVE_COMPLEX_PHYSICAL_REPLAY (\S+) raw=(\d+) verified=(-?\d+) refused=(-?\d+)$',re.M);rs={};raw=0;verified=0
for line in replayRow.finditer(replay):
 id,n,v,r=line.groups();assert id in cases and id not in rs;rs[id]=True;x=cases[id];n,v,r=map(int,[n,v,r]);assert x['tape'];assert (n,v,r)==((x['firstAir']-1,-1,x['firstAir']) if x['flightUnsupportedNative'] else (x['ticks'],x['verifiedTicks'],-1));raw+=n;verified+=v>=0
assert set(rs)=={i for i,x in cases.items() if x['tape']} and raw==120375 and verified==11
ghostRow=re.compile(r'^NATIVE_COMPLEX_ATTACK_GHOST index=(\d+) candidateTicks=(\d+) targetRaw=(\d+) freezeRows=(\d+) comparisons=(\d+) max=([0-9.e+-]+) noPlayerPhysicsAuthority=true$',re.M);gc=0;gf=0;gmx=0;indices=set()
for l in ghostRow.finditer(replay):
 i,c,t,f,n,d=l.groups();i,c,t,f,n=map(int,[i,c,t,f,n]);x=m[i]['ghost'];assert i not in indices;indices.add(i);assert (c,t,f)==(x['candidateTicks'],x['incumbentRawTicks'],x['freezeRows']);assert n==39*c and math.isfinite(float(d));gc+=n;gf+=f;gmx=max(gmx,float(d))
assert indices=={14,15} and gc==835848 and gf==261
print(json.dumps({'actualNativePrivateTrialCases':len(found),'actualNativeCommittedTrialRows':rows,'actualNativeComparisons':count,'actualNativeReportedMaximumAbsoluteDelta':mx,'actualNativeGroundedAttackReplayQualified':verified,'actualNativeReplayCommittedRowsIncludingRefusedFlightPrefix':raw,'actualNativeGhostPoseLeadComparisons':gc,'actualNativeGhostRawFreezeRows':gf,'actualNativeGhostReportedMaximumAbsoluteDelta':gmx,'actualSourceFlightNativeRefusedTick':3360,'actualGroundedJudgeInvalidTicks':[1099,1617],'actualSourcePBFilmLocalizationOnly':8,'actualNativeFilmCapture':False,'actualNativeFilmPlayback':False,'actualNativeStage':False,'actualPhysicalIPhone':False,'productActivation':False},indent=2,sort_keys=True))
