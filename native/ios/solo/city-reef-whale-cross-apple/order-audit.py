#!/usr/bin/env python3
"""Prior source-only controlled original order, not a live sort grant."""
import json,sys,hashlib
from pathlib import Path
src,compact=map(Path,sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest()
raw=src.read_bytes();assert H(raw)=='f6a51aff4704670cd43c90db76471d461b535abbb0f00db5d11b3776093bc8ce'
j=json.loads(raw);q=json.loads(compact.read_bytes())
assert H(compact.read_bytes())=='effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e'
assert j['sourceBytes']['base']==q['stageSHA'] and j['overlap']==46
for r in j['materialFacts']:
 w=next(x for x in r['materialFacts'] if x['layer']=='whale')
 assert w['order']==-5 and w['transparent'] and w['depthWrite'] and w['depthTest'] and w['side']==2 and w['forceSinglePass'] and w['blend']==1
f={(x['route'],x['tick']):x for x in j['frames']};out=[]
for s in q['samples']:
 x=f[s['label'],s['tick']];assert x['sourceCamera'] and not x['actualLiveSortProvenance'] and x['controlled']
 same=[r for r in x['transparent'] if r['order']==-5]
 whale=[r for r in same if r['layer']=='whale']
 assert len(whale)==(1 if s['count'] else 0)
 if whale:assert whale[0]['count']==s['count']
 order=[r['layer'] for r in same]
 out.append({'key':s['label']+'-'+str(s['tick']),'sourceCount':s['count'],'controlledOrderMinusFive':order,'cachedKeys':same,'actualLiveSortProvenance':False})
 print(out[-1]['key'],order)
assert any(x['controlledOrderMinusFive'][:2]==['whale','wraith.far'] for x in out)
assert any(x['controlledOrderMinusFive']==['wraith.far','shoal','whale'] for x in out)
(Path(__file__).parent/'compact-order.json').write_text(json.dumps({'sourceSHA':H(raw),'actualStageOverlap':46,'materialPolicyMatches':True,'actualLiveSortProvenance':False,'notShippingSortOrder':True,'compact':out},indent=2,sort_keys=True)+'\n')
print('REEF_WHALE_CONTROLLED_ORDER_AUDIT_PASS variableSort=true actualLiveSortProvenance=false')
