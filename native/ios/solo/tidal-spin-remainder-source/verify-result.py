"""Verify actual host output; never promote an incomplete source candidate."""
from pathlib import Path
import hashlib,json,math,re,sys
p,o=map(Path,sys.argv[1:]); raw=p.read_bytes(); s=raw.decode()
def line(prefix):
 a=[l for l in s.splitlines() if l.startswith(prefix+' ')];assert len(a)==1,(prefix,len(a));return a[0]
assert line('TIDAL_REMAINDER_INPUTS')=='TIDAL_REMAINDER_INPUTS 451 93fdc7529d72c942fdd3abca3ec6173c7e9df73b44dcdd6f7196f659762b1e1d 25 25673165bf9f12338c4a30124b684a9d47816c8634775e90951f37e796e7275d'
mid=line('HIDDEN_MIDPOINT_REJECTED').split();a,m,b=map(float,mid[1:4]);assert a>0 and b>0 and m<0 and mid[4:]==['oldAllowancePass','true','strictRefusal','true']
assert abs(a-.5e-6)<1e-10 and abs(b-.5e-6)<1e-10 and abs(m-(.5e-6-1.25*(1/960)**2))<1e-10
old=line('SPIN_AWARE_ONLY');assert 'exactOriginalTicks=272 exactPoseWords=10608 symmetricSource=256 braking=73 actualImpulses=3 asymmetric=2 varied=128 negatives=7 completeCandidateTicks=1 stockTicks=0 product=false' in old
assert line('ORIGINAL_WALL_GUARD_ATOMIC')=='ORIGINAL_WALL_GUARD_ATOMIC 294 294'
terminal=line('TERMINAL_SPIN');assert abs(float(re.search(r' t ([0-9.e+-]+)',terminal)[1])-.008449931939442955)<1e-11
res=line('REMAINDER_RESULT');fields={}
keys='advanced remaining steps trialsRejected seamClearSteps faces intervals obstacles contacts workResidual angularResidual rotorResidual maxCorrection totalCorrection'.split()
for k in keys: fields[k]=float(re.search(r'\b'+k+r' ([0-9.e+-]+)',res)[1]);assert math.isfinite(fields[k])
for k in ('steps','trialsRejected','seamClearSteps','faces','intervals','obstacles','contacts'): assert fields[k].is_integer();fields[k]=int(fields[k])
complete=res.split()[1]=='true';assert complete and abs(fields['remaining'])<1e-12
assert abs(fields['advanced']+fields['remaining']-.008216734727223712)<1e-12
assert fields['advanced']>.00821 and fields['seamClearSteps']==4 and fields['contacts']==3 and fields['steps']==10 and fields['trialsRejected']==0
assert fields['steps']<=128 and fields['trialsRejected']<=256 and fields['obstacles']==0
assert fields['workResidual']<=max(1,fields['steps'])*1e-6+1e-8 and fields['angularResidual']<1e-10 and fields['rotorResidual']<1e-10 and fields['maxCorrection']<=.000035001
for k in ('physical','rubber'):
 v=json.loads(re.search(r'\b'+k+r' (\[[^]]+\])',res)[1]);assert len(v)==4 and all(math.isfinite(x) and x>1e-9 for x in v);fields[k+'FiniteClearanceLowerBounds']=v
assert len([l for l in s.splitlines() if l.startswith('REMAINDER_IMPULSE ')])==fields['contacts']
reason=res.split(' reason ',1)[1]
# An authorized source-only experiment may stop at an unqualified new contact.
# Completing this isolated interval does NOT grant product or stock authority.
r={'baseSourceRevision':'36f770f121ae965b79af23f076882e91cd5ef241','build66Graph':'93fdc7529d72c942fdd3abca3ec6173c7e9df73b44dcdd6f7196f659762b1e1d','sourceHostProjection':'25673165bf9f12338c4a30124b684a9d47816c8634775e90951f37e796e7275d','completeRemainder270':complete,'completedNewModelTicks':2 if complete else 1,'actualNewStockTicks':0,'stockGuardPreserved294':True,'exactOriginalPoseWords':10608,'hiddenMidpointCounterexample':{'initialGap':a,'midpointGap':m,'terminalGap':b,'strictRefused':True},'result':fields,'reason':reason,'rawSHA256':hashlib.sha256(raw).hexdigest(),'productActivation':False,'physicalIPhone':False}
o.write_text(json.dumps(r,sort_keys=True,indent=2)+'\n');print('TIDAL_REMAINDER_SOURCE_ONLY_PASS',json.dumps(r,sort_keys=True,separators=(',',':')))
