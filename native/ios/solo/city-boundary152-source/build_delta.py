"""Generate one sealed, non-playable physical district delta from the exact Build58 and original world.
No scope, runtime or bundle edits. Output refuses overwrite.
"""
import base64, hashlib, json, struct, sys
from pathlib import Path
from collections import Counter
sha=lambda b:hashlib.sha256(b).hexdigest()
OLD='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
FULL='cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48'
HEIGHT='0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'
MAN='2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'
def read(p,pin):
    b=Path(p).read_bytes()
    if sha(b)!=pin: raise ValueError(f'not the qualified input: {Path(p).name}')
    return b
def build(old,full,heights,manifest):
    a=json.loads(read(old,OLD)); f=json.loads(read(full,FULL)); h=read(heights,HEIGHT); m=json.loads(read(manifest,MAN))
    oldtiles={r['id']:r for r in a['tiles']}; t=f['tiles'][152]
    assert len(oldtiles)==48 and not 152 in oldtiles and a['schema']==9 and len(f['tiles'])==324
    assert a['sourceRevision']==f['sourceRevision'] and a['sourceTree']==f['sourceTree']
    assert [t[k] for k in ('id','region','x','z')]==[152,4,-120,-120]
    assert t['pool']=={'index':3,'x':-56,'z':-94,'y':0,'r':9} and t['floorRamps']==[]
    solids=t['staticNearby']; props=t['streetOwned']
    assert solids==t['staticOwned']==[379,1257,1258,1259,1260,1261] and len(t['wallRows'])==16
    assert len(props)==len(set(props))==29 and len(t['contactBins'])==36
    assert set.union(set(props),*(set(b) for b in t['contactBins']))==set(props)
    assert not set(solids).intersection(r['serial'] for r in a['staticRecords'])
    assert not set(props).intersection(r['id'] for r in a['streetRecords'])
    stat=[f['staticRecords'][i] for i in solids];street=[f['streetRecords'][i] for i in props]
    assert [r['serial'] for r in stat]==solids and [r['id'] for r in street]==props
    assert [r['kind'] for r in stat]==['tower']+['sceneProp']*5 and all(r['heliosPost'] is True for r in stat[1:])
    assert [r['id'] for r in street if r['kind']=='palm']==[6560,6563,6565,6568,6571]
    heights152=h[16+152*6724:16+153*6724]; assert len(heights152)==41*41*4 and sha(heights152)==m['tiles'][152]['sha256']
    def word(b,x,z): return b[(z*41+x)*4:(z*41+x+1)*4]
    edges=[(134,[(x,0,x,40) for x in range(41)]),(151,[(0,z,40,z) for z in range(41)]),(170,[(x,40,x,0) for x in range(41)])]
    assert 153 not in oldtiles
    for i,coords in edges:
        other=base64.b64decode(oldtiles[i]['heights'],validate=True)
        assert all(word(heights152,x,z)==word(other,ox,oz) for x,z,ox,oz in coords)
    return dict(schema='private-build58-owner-152-delta-v1',baseSHA256=OLD,collisionSourceSHA256=FULL,
                tile={**t,'heights':base64.b64encode(heights152).decode()},staticRecords=stat,streetRecords=street,
                sourceHeightSHA256=sha(heights152),seamWords={str(i):len(coords) for i,coords in edges})
def encode(d):return (json.dumps(d,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode()
if __name__=='__main__':
    old,full,heights,manifest,out=sys.argv[1:]
    b=encode(build(old,full,heights,manifest))
    with open(out,'xb') as fp:fp.write(b)
    print(f'OWNER152_DELTA_PASS bytes={len(b)} sha256={sha(b)} seams=123 addedOwners=1 statics=6 street=29 release=false')
