#!/usr/bin/env python3
"""Conservative source leaf envelopes; original authored tiles, not camera/draw permission."""
import json,math,hashlib,sys
from pathlib import Path
r=Path(sys.argv[1])
def read(n,h):
 b=(r/n).read_bytes();assert hashlib.sha256(b).hexdigest()==h,n;return json.loads(b)
base=read('CityPopulationAssetsV1/Buildings/buildings.v1.json','a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7')
p=read('CityAsterionFacadePrior/SupplementReceipt.v1.json','9e70f88d562f99051ededddf8fe9ae6092dd3b03b8cb211a0ede834508e37226')
a=read('CityAsterionFacades/AsterionFacadeReceipt.json','1f960c5123837cfc3d4b81702f0ac4e92642c0e5cb4ba0910ab4c5360648e76c')
full=read('CityHeliosPhysicalAssetsX44/terrain-observed-134.json','868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1')
old=read('CityHeliosPhysicalAssetsX44/terrain-asterion-48.json','1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949')
packed={u['id'] for u in base['rows']if u['packed']}|{u['id'] for u in p['records']}|{u['id'] for u in a['records']}
assert len(packed)==177
out={}
for id in [223,241,259,277]:
 x0=id%18*120-1080;z0=id//18*120-1080;x1=x0+120;z1=z0+120
 possible=[]
 for m in base['rows']:
  near=False
  for tx in [-2160,0,2160]:
   for tz in [-2160,0,2160]:
    if near:continue
    for j in range(0,len(m['window']),6):
     w=m['window'];dx=max(0,w[j]+tx-.035-x1,x0-w[j+3]-tx-.035);dz=max(0,w[j+2]+tz-.035-z1,z0-w[j+5]-tz-.035)
     if math.hypot(dx,dz)<=305.76+6.14+1e-8:near=True;break
  if near:possible.append(m['id'])
 missing=sorted(set(possible)-packed)
 t=next(t for t in full['tiles'] if t['id']==id)
 count={k:len(t[k])for k in ['staticOwned','staticNearby','streetOwned']}
 streetRefs=sorted(set(t['streetOwned']).union(*map(set,t['contactBins'])))
 sc=[u for u in full['staticRecords']if u['serial'] in t['staticNearby']]
 st=[u for u in full['streetRecords']if u['id'] in streetRefs]
 out[id]={'bounds':[x0,z0,x1,z1],'reefSDFMin':770-z1,'reefSDFMax':770-z0,'candidateLeafOwners':possible,'missing':missing,'missingVertexCount':sum(base['rows'][i]['vertices']for i in missing),'missingIndexCount':sum(base['rows'][i]['indices']for i in missing),'missingEncodedBytes':sum(base['rows'][i]['vertices']*16+((base['rows'][i]['indices']*base['rows'][i]['indexStride']+3)//4)*4 for i in missing),'physics':{'counts':count,'staticSourceIDs':[u['serial']for u in sc],'streetRefs':len(st),'palmIDs':[u['id']for u in st if u['kind']=='palm'],'streetKinds':{k:sum(u['kind']==k for u in st)for k in sorted({u['kind']for u in st})},'newBlocked':[(u['id'],u['kind'])for u in st if u['kind']in ('urn','crates','cone','timber') and u['id']not in {v['id']for v in old['streetRecords']}]}}
union=sorted(set(out[223]['missing'])|set(out[241]['missing']))
data={'sourceManifestSHA':'a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7','previousCombinedFacadeOwners':177,'conservativeClosedOwnerLeafEnvelope':out,'requestedDrySouthUnion':union,'unionBytes':sum(base['rows'][i]['vertices']*16+((base['rows'][i]['indices']*base['rows'][i]['indexStride']+3)//4)*4 for i in union)}
blob=(json.dumps(data,sort_keys=True,indent=2)+'\n').encode()
assert hashlib.sha256(blob).hexdigest()=='2591d67033bf66c65ac5524a9019383558b7b09e8e1a813c51b71180df145a6d'
Path(sys.argv[2]).write_bytes(blob)
print('DRY_SOUTH_LEAF_ENVELOPE_PASS',union,data['unionBytes'])
