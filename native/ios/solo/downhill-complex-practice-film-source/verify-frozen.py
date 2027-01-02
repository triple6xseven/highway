#!/usr/bin/env python3
import json,sys,pathlib,hashlib,math,struct
root=pathlib.Path(sys.argv[1]);H=lambda b:hashlib.sha256(b).hexdigest();j=lambda n:json.loads((root/n).read_bytes());m=j('MANIFEST.json');assert H((root/'MANIFEST.json').read_bytes())=='bd0aefca5c6bfa2796fc118855cb18a4bdee77917e38f2756964591c658fefe8';assert not m['productActivation'] and not m['nativeAdmission'] and not m['sourceAudioAccess']
for n,v in m['artifacts'].items():
 b=(root/n).read_bytes();assert len(b)==v['bytes'] and H(b)==v['sha256']
def rnd(x):return math.floor(x+.5)
def clip(x,k):return max(-k,min(k,rnd(x)))
def write(w):
 yaw=math.atan2(math.sin(w['yaw']),math.cos(w['yaw']));roll=w['separateRoll']+(w['bank'] or 0);r=bytearray(16)
 for i,v,n in [(0,rnd(w['station']*100),3),(3,rnd(w['x']*100),3),(6,clip(w['airY']*100,32767),2),(8,rnd(yaw*32767/math.pi),2),(10,clip(w['v']*100,65535),2),(12,clip(w['airPitch']*96,127),1),(13,clip(roll*96,127),1),(14,clip(w['rack']*128,127),1),(15,(64 if w['nitro']>.1 else 0)|clip(w['brake']*63,63),1)]:r[i:i+n]=(v&((1<<(8*n))-1)).to_bytes(n,'big')
 return bytes(r)
def cm(b,off):return int.from_bytes(b[off:off+3],'big',signed=True)*.01
stats={};total={'actualSourceCases':0,'actualSourceTicks':0,'filmBytes':0,'localFilmBytes':0,'actualKnots':0,'actualSampleControls':0,'recordedWriteControls':0,'decimations':0,'stopTrims':0,'actualMissingSampleStopInsertion':0,'independentSourcePoseBytes':0,'bankChangesRawRollByte':0,'sourceSplitNonLinearSamples':0}
for x in m['cases']:
 o=j(x['summary']['file']);q=o['info'];assert q=={k:x[k] for k in q};assert q['actualSourceTwin'] and q['air']==q['roll']==0 and q['receipt']['valid'];raw=(root/x['film']['file']).read_bytes();local=(root/x['localFilm']['file']).read_bytes();commands=(root/x['commands']['file']).read_bytes();assert len(commands)==5*x['sourceTicks'];assert raw[:4]==b'HWG1' and raw[5]==x['index'] and raw[6]==31 and raw[24]==0x47 and raw[25]==x['layout'];assert local[:24]==raw[:24] and local[24]==0x4c and local[25:]==raw[25:];t,points,period=struct.unpack_from('>IIH',raw,8);assert (t,points,period)==(x['receipt']['time'],x['receipt']['drift'],x['step']);assert len(raw)==32+16*x['knots'];assert x['knots']==1+math.ceil(t/period);assert x['starts'][0]['committedTick']==4 and len(x['starts'])==1
 rows=[];p=50;bankDiff=0;dec=[];trim=0
 for w in o['writes']:
  if w['period']!=p:
   assert w['period']==p*2 and len(rows)==4000;rows=rows[::2];p*=2;dec.append((w['committedTick'],w['elapsed'],p))
  if w['knot']<len(rows):assert w['station']==2400 and x['finish']['trimmed'];rows=rows[:w['knot']];trim+=1
  assert w['knot']==len(rows);rows.append(write(w));bankDiff+=clip(w['separateRoll']*96,127)!=clip((w['separateRoll']+(w['bank'] or 0))*96,127)
 assert len(rows)==x['knots'] and b''.join(rows)==raw[32:];assert dec==[(d['committedTick'],d['elapsed'],d['new']) for d in x['decimations']];assert trim==int(x['finish']['trimmed'])
 nonlinear=0;mx=0.0
 for e in o['samples']:
  ms=e['ms'];tq=max(0,min(t,ms));f=min(x['knots']-2,int(tq//period));u=1 if tq==t else (tq-f*period)/min(period,t-f*period);a=cm(raw,32+16*f+3);b=cm(raw,32+16*(f+1)+3);difference=abs(e['raw'][1]-(a+(b-a)*u))
  if e['split'] and difference>1e-10:nonlinear+=1;mx=max(mx,difference)
  assert all(isinstance(z,(int,float)) and math.isfinite(z) for z in e['raw']+e['world'])
 if x['index']==14:assert bankDiff>1000 and not nonlinear
 else:assert bankDiff==0 and nonlinear>2000
 assert o['samples'][0]['ms']==0 and o['samples'][0]['raw'][0]==0
 assert any(a['ms']<0 and a['raw'][0]==0 for a in o['samples'])
 assert any(a['ms']==t and a['raw'][0]==2400 for a in o['samples'])
 assert any(a['ms']>t and a['raw'][0]==2400 for a in o['samples'])
 s={'actualSourceTicks':x['sourceTicks'],'filmBytes':len(raw),'localFilmBytes':len(local),'actualKnots':x['knots'],'actualSampleControls':len(o['samples']),'recordedWriteControls':len(o['writes']),'decimations':len(dec),'stopTrims':trim,'actualMissingSampleStopInsertion':int(x['finish']['inserted']),'independentSourcePoseBytes':len(raw)-32,'bankChangesRawRollByte':bankDiff,'sourceSplitNonLinearSamples':nonlinear};stats[x['id']]={**s,'sourceMaximumNonlinearLateralDeviation':mx};total['actualSourceCases']+=1
 for k,v in s.items():total[k]+=v
bank=j('BANK-PLAYBACK-CONTROLS.json');assert bank['sourceSamples']==37924 and bank['nonzeroBankSamples']==30315 and bank['originalWriteRowsWhereBankChangesRawRollByte']==13820;assert total['bankChangesRawRollByte']==13820
assert (total['actualSourceCases'],total['actualSourceTicks'],total['filmBytes'],total['actualKnots'],total['actualSampleControls'],total['decimations'],total['stopTrims'],total['actualMissingSampleStopInsertion'])==(12,232648,360304,22495,90018,6,1,0)
print(json.dumps({'sourceRevision':m['sourceRevision'],'sourceTree':m['sourceTree'],'sourceOnly':True,'nativeAdmission':False,'productActivation':False,'sourceAudioAccess':False,'exactSourceFilmBytesReconstructedIndependentlyFromActualObservedPhysicalWrites':True,'sourceBankOrientationSamples':bank['sourceSamples'],'sourceBankNonzeroSamples':bank['nonzeroBankSamples'],'totals':total,'cases':stats},indent=2,sort_keys=True))
