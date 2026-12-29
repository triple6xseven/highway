"""Verify the actual original Three render-list witness against the exact
scope of the proposed X34 shared owner; no reconstructed source order.
The original witness generator and seal are separately owned.
"""
import hashlib,json,sys
from collections import Counter
from pathlib import Path
EXPECTED_SHA='a0e69d9a5519fbaf31599a124fffb3d49f63a9d25cac296138ec546cecd5cd56'
ORDER=['playerOpaque','parked','buildingsNear','palms','streetOpaque','movingTraffic','terrainInner','buildingsFade','terrainOuter','skyline','sky']
def layer(row):
    name,material,group,order,z=row
    if group!=0:raise ValueError('unsupported group order')
    if name.startswith('player.'):return 'playerOpaque'
    if name.startswith('parked.'):return 'parked'
    if name.startswith('building.tile.'):
        if (material,order)==('inner',0):return 'buildingsNear'
        if (material,order)==('facade',1):return 'buildingsFade'
        raise ValueError('unknown detailed building order')
    if name=='tree.palm':return 'palms'
    if name.startswith('street.'):return 'streetOpaque'
    if name.startswith('traffic.'):return 'movingTraffic'
    if name.startswith('terrain.'):
        n=int(name.split('.')[1])
        if n<4 and order==1:return 'terrainInner'
        if n>=4 and order==2:return 'terrainOuter'
        raise ValueError('invalid terrain order')
    if name=='building.skyline' and order==3:return 'skyline'
    if name=='sky' and order==90:return 'sky'
    return None
def check(o):
    counts=Counter();alpha=Counter();excluded=Counter()
    for r in o['rows']:
        q=[]
        for item in r['opaque']:
            l=layer(item)
            if l is None:excluded[item[0]]+=1;continue
            counts[l]+=1
            if not q or q[-1]!=l:q.append(l)
        if q!=[l for l in ORDER if l in q]:raise ValueError('source opaque order mismatch')
        pair=tuple(x[0] for x in r['transparent'] if x[0] in ('street.glow','player.optics'))
        if set(pair)!={'street.glow','player.optics'}:raise ValueError('invalid source transparent scope')
        alpha[pair]+=1
    if len(o['rows'])!=3080 or sum(alpha.values())!=3080:raise ValueError('source coverage mismatch')
    return counts,alpha,excluded
def main():
    data=Path(sys.argv[1]).read_bytes()
    if hashlib.sha256(data).hexdigest()!=EXPECTED_SHA:raise ValueError('unreviewed source witness bytes')
    o=json.loads(data)
    counts,alpha,excluded=check(o)
    print('X34 actual original scoped group order PASS; 3080 rows',dict(counts),dict(alpha),'excluded',dict(excluded))
    # Mutant swap distinct original group rows in the first actual frame,
    # check it is semantically rejected rather than just hash rejection.
    first=o['rows'][0]['opaque'];terrain=next(i for i,x in enumerate(first) if x[0].startswith('terrain.'));sky=next(i for i,x in enumerate(first) if x[0]=='sky')
    first[terrain],first[sky]=first[sky],first[terrain]
    try:check(o)
    except ValueError as e:
        if str(e)!='source opaque order mismatch':raise
        print('X34 actual order mutation rejected')
    else:raise ValueError('wrong source order accepted')
if __name__=='__main__':main()
