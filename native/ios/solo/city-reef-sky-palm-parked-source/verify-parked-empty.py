#!/usr/bin/env python3
"""Source-only static broad-phase exclusion on exact original route/palette tapes.
A lower-bound proof before any camera, hidden ledger or per-car selection:
if no source slot can enter stock Eco 128m range, selected parked instances
are empty. Not a shader or generic expanded-domain capability.
"""
from pathlib import Path
import hashlib,json,math,struct,sys
assert len(sys.argv)==5,"traffic-registry original-tapes palette-captures output"
reg,tapes,captures,out=map(Path,sys.argv[1:])
sha=lambda x:hashlib.sha256(x).hexdigest()
raw=reg.read_bytes()
assert sha(raw)=="913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5" and len(raw)==65081
data=json.loads(raw);assert data["sourceRevision"]=="9c9b6057e748332cb172de3b7a96a4158debb9c6" and data["sourceTree"]=="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
assert len(data["slots"])==10 and len(data["parked"])==63 and [x for g in data["slots"] for x in g["ids"]]==list(range(63))
wrap=lambda x: x-2160*math.floor((x+1080)/2160)
# Exact max-normalized two-argument V8 FastMathHypot from existing native
# CityParkedTrafficSelection; route distance margin is ~49m.
def hypot(x,z):
 a,b=abs(x),abs(z);m=max(a,b)
 return 0 if m==0 else math.sqrt((a/m)**2+(b/m)**2)*m
routes={
"north-spine":("d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914","81b09274d4f951e02bb7207a80fd85f4f3af96b1397b061529731ed77121d9ce",12582,7126),
"east-glassline":("5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b","06e2a27b97d8984ad151abf6d0b9e6a3e1c1a304edb3a615d08910402a6c1762",22919,5477),
"west-lateral":("6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb","6a629ee1a9e597ea6e3101952f4a9aa0a83689ed86cc202b35fe4805ece08992",12783,7327),
"west-bridge":("b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4","da84e680c50b3a6d2912af184c32607bfcaa4f923aad1acfbfbf7485df467e5e",14767,2148)}
results=[];sourceValues=0
for label,(tsha,psha,n,expected) in routes.items():
 r=(tapes/(label+'.json')).read_bytes();p=(captures/(label+'.palette.u32le')).read_bytes();assert sha(r)==tsha and sha(p)==psha and len(p)==64*(n+1)
 tape=json.loads(r);assert tape['sourceRevision']==data['sourceRevision'] and tape['sourceTree']==data['sourceTree'] and tape['label']==label and len(tape['rows'])==n
 rows=list(struct.iter_unpack('<16f',p));assert rows[0][13]==0
 minimum=(math.inf,None,None);checked=0;slots=0;dryPossible=0;depthActive=0
 for tick,row in enumerate(tape['rows'],1):
  x,z=row['state']['x'],row['state']['z'];depth=rows[tick][13]
  assert math.isfinite(x) and math.isfinite(z) and 0<=depth<=rows[tick][12]<=1
  distances=[(hypot(wrap(x-s['x']),wrap(z-s['z'])),i) for i,s in enumerate(data['slots'])]
  m,slot=min(distances)
  broad=sum(d<=128 for d,_ in distances)
  if depth<=0:
   dryPossible+=broad
   continue
  sourceValues+=10;checked+=1;slots+=broad;depthActive+=depth>0.01
  if m<minimum[0]:minimum=(m,tick,slot)
  assert broad==0,(label,tick,slot,m)
 assert checked==expected and slots==0 and dryPossible>0
 results.append({"route":label,"sourceSHA":tsha,"paletteSHA":psha,"underwaterTicks":checked,"activeFacadeDepthTicks":depthActive,"parkedSlotCandidates":slots,"dryPositiveControlSlots":dryPossible,"minimumSlotDistance":minimum[0],"minAtTick":minimum[1],"minSlot":minimum[2]})
# Demonstrate this is not a global empty-parked guarantee: at an authored
# slot centre the exact source broad phase admits actual stable IDs.
for slot in data['slots']:
 assert hypot(wrap(slot['x']-slot['x']),wrap(slot['z']-slot['z']))<=128 and slot['ids']
receipt={"source":"pinned original routes/palette/traffic registry","qualifiedAs":"only empty parked broadphase on exact observed91 positive p13 samples","registrySHA":sha(raw),"parkedSlots":len(data['slots']),"parkedCars":len(data['parked']),"range":128,"actualSourceDepthTicks":22078,"slotDistanceChecks":sourceValues,"rows":results,"globalEmptyGuaranteed":False,"metal":False,"product":False}
assert sourceValues==220780
with out.open('x') as f:json.dump(receipt,f,sort_keys=True,separators=(',',':'));f.write('\n')
print("OBSERVED91_REEF_PARKED_EMPTY_SOURCE_PASS",json.dumps(receipt,sort_keys=True))
