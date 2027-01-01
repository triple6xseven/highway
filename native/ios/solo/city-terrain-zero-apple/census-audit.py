#!/usr/bin/env python3
from pathlib import Path
import json,struct,hashlib,statistics,sys
D=lambda p: json.loads(Path(p).read_bytes())
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
here=Path(__file__).parent
src=here/'source-witness.json';old=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/tmp/hwy-city-palm-exact/source-witness.json')
S=D(src);P=D(old);assert h(src)=='144f449e4b30e0ae87b92647f5ab48d6798723c410c44cf0c2f2681e903946df'
assert h(old)=='a0146406a598b66bed30a0202aa789f1512172cb00ebc9d8f6e4e748f8cb4744'
assert all({k:v for k,v in x.items() if k!='census'}==y for x,y in zip(S['samples'],P['samples'])), 'exact prior same packet'
T=D(here/'terrain-opportunity.json')['samples'];flags=D(here/'terrain-tile-certificate.json')['tiles'];elig=[(x['flags']&14)==14 and x['bendWord']==0 for x in flags]
f=lambda n:struct.unpack('<f',struct.pack('<I',n))[0]
def axis(n):
 x=f(n);i=(int(x)+1080)%2160-30
 assert x==int(x) and abs(x)<=4320 and i%60==0 and 0<=i//60<36
 return i//60
out=[];N=[]
for x,y in zip(S['samples'],T):
 assert x['tick']==y['tick']
 c=x['census'];bs=[];verts=0;inds=0;eligibleV=0
 for b in c['terrain']:
  ids=[axis(z)*36+axis(v) for v,z in b['origins']]
  assert sorted(ids)==sorted(y['bins'][b['bin']])
  vv=b['vertices']*len(ids);ii=b['indices']*len(ids);ok=all(elig[t] for t in ids)
  verts+=vv;inds+=ii;eligibleV+=vv*ok
  bs.append(dict(bin=b['bin'],ids=ids,origins=b['origins'],vertices=b['vertices'],indices=b['indices'],eligible=ok,sourceVertexRows=vv))
 assert verts==y['uniqueSourceVertices'] and inds==y['indices'] and len(bs)==y['drawCalls']
 assert len(bs)>0 and eligibleV>0
 N.append({'tick':x['tick'],'owner':x['owner'],'batches':bs,'sourceVertexRows':verts,'sourceIndices':inds,'eligibleVertexRows':eligibleV,'nominalSamplesRemoved':eligibleV*2,'draws':len(bs)})
 out.append({'tick':x['tick'],'owner':x['owner'],'terrainIndices':inds,'terrainDraws':len(bs),'facadeIndices':sum(a['count'] for a in x['rows']),'facadeDraws':len(x['rows']),'parkedIndices':sum(b['indices']*len(b['ids']) for b in c['parked']),'parkedDraws':len(c['parked']),'streetDraws':c['streetDraws'],'streetPointDraws':c['streetPointDraws'],'skylineCount':c['skylineCount'],'trafficIndices':len(c['sedanIDs'])*c['sedanIndices']+len(c['truckIDs'])*c['truckIndices'],'playerIndices':c['playerOpaqueIndices']+c['playerOpticIndices'],'palmIndices':len(x['palmIDs'])*5034,'skyIndices':c['skyIndices'],'buildingGlowCount':len(c['buildingGlowIDs']),'railCount':c['railCount'],'relicCount':c['relicCount'],'airCount':c['airCount']})
summ=lambda x:{k:{'min':min(r[k] for r in x),'median':statistics.median(r[k] for r in x),'max':max(r[k] for r in x),'sum':sum(r[k] for r in x)} for k in x[0] if k not in ('tick','owner','batches')}
report={'sourceWitnessSHA':h(src),'priorSamePacketWitnessSHA':h(old),'graphSHA':'04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f','samePriorPacketAndIndependentTerrainSelection':True,'eligiblePatches':sum(elig),'sourceTerrainOpportunity':summ(N),'eligibleDraws':sum(b['eligible'] for n in N for b in n['batches']),'sourceCensus':summ(out),'samples':N,'fullCensus':out,'actualGPU':False}
p=here/'census-audit.json';p.write_text(json.dumps(report,indent=2,sort_keys=True)+'\n')
print('CENSUS_PASS',h(p),report['eligiblePatches'],report['eligibleDraws'],report['sourceTerrainOpportunity'])
for n in N:
 if n['tick'] in [0,60,120,300,360,1983,3047,3945,4170]:print('tick',n['tick'],n['nominalSamplesRemoved'],[(b['bin'],b['eligible'],b['sourceVertexRows']) for b in n['batches']])
