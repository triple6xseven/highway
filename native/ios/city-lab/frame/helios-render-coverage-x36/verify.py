"""Offline cross-check using archived Swift reader inputs, not JS draw output."""
import gzip, hashlib, json, math, struct, tarfile
from pathlib import Path
from collections import Counter

HERE=Path(__file__).resolve().parent
OLD=HERE.parent.parent/'world/city-buildings-visual-x34/assets/BuildingTiles.source.tar.gz'
digest=lambda b:hashlib.sha256(b).hexdigest()
IDS={133,134,135,136,151,154,169,170,171,187,188,189,190}
NEW={133,134,135,136,151,154,190}
PIN='9c9b6057e748332cb172de3b7a96a4158debb9c6'
PAYLOAD='7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7'
ROWS='3e8614d1f456e6939e7028ebbcf959639364213b6d48707d4cce16b40551203a'
REACH=305.76
doc=json.loads((HERE/'coverage.json').read_bytes())
assert set(doc['ids'])==IDS and set(doc['newIDs'])==NEW and set(doc['excluded'])=={152,153,172} and doc['sourceRevision']==PIN
with tarfile.open(OLD,'r:gz') as f:
    mb=f.extractfile('buildings.v1.json').read()
    assert digest(mb)=='a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7'
    old=f.extractfile('BuildingTiles.native.bin').read()
m=json.loads(mb)
assert digest(old)==m['geometrySHA256']=='57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585'
assets=m['rows']
def verify_pack(data, recs):
    assert digest(data)==PAYLOAD
    cursor=0
    for r in recs:
        t=assets[r['id']]
        assert not t['packed'] and (r['vertices'],r['indices'],r['indexStride'])==(t['vertices'],t['indices'],t['indexStride'])
        assert r['vertexOffset']==cursor and r['indexOffset']==cursor+16*t['vertices']
        vb=data[cursor:r['indexOffset']]; end=r['indexOffset']+r['indexStride']*r['indices'];ib=data[r['indexOffset']:end]
        assert digest(vb)==r['vertexSHA256'] and digest(ib)==r['indexSHA256']
        assert all(math.isfinite(x) for vertex in struct.iter_unpack('<fff4x',vb) for x in vertex)
        cursor=(end+3)//4*4
        assert data[end:cursor]==bytes(cursor-end)
    assert cursor==len(data)
new=gzip.decompress((HERE/'MissingFacades.bin.gz').read_bytes())
recs=doc['supplement']['records']; verify_pack(new,recs)
def reject(fn):
    try:fn()
    except (AssertionError,ValueError,KeyError):return
    raise AssertionError('negative control did not reject')
reject(lambda:verify_pack(new[:-1],recs))
reject(lambda:verify_pack(new[:100]+bytes([new[100]^1])+new[101:],recs))
reject(lambda:verify_pack(new,recs[:-1]))
supp={r['id']:r for r in recs}
assert set(supp)==set(range(77,85))

# Include every possible periodic translation the original can select from
# the central player domain; with c and player canonical, round lies in -1..1.
# For the lower bound we project onto X/Z, ignore frustum & height and expand
# the closed source-tile rectangle by the camera's maximum offset.
def envelope(rect,t):
    rx,rz=rect['x'],rect['z'];a=t['window']
    for tx in [-2160,0,2160]:
        for tz in [-2160,0,2160]:
            for j in range(0,len(a),6):
                d0=max(0,a[j]+tx-.035-(rx+60),rx-60-a[j+3]-tx-.035)
                d1=max(0,a[j+2]+tz-.035-(rz+60),rz-60-a[j+5]-tz-.035)
                if math.hypot(d0,d1)<=REACH+6.14+1e-8:return True
    return False
env={i:{t['id'] for t in assets if envelope(assets[i],t)} for i in IDS}
assert env=={int(k):set(v) for k,v in doc['conservativeEnvelope'].items()}
poss=set.union(*env.values())
assert len(poss)==95 and {i for i in poss if not assets[i]['packed']}==set(supp)
assert {i for i in poss if assets[i]['packed']}==set(doc['existingVerifiedTiles'])
prefix={}
for i in poss:
    t=supp.get(i,assets[i]);b=new if i in supp else old
    vo=t['vertexOffset']; io=t['indexOffset']; stride=t['indexStride']; n=t['indices']
    index=struct.unpack_from('<'+('H' if stride==2 else 'I')*n,b,io)
    assert max(index)<t['vertices'] and min(index)>=0
    p=[0]
    for j in range(0,n,3):
        ks=[b[vo+index[w]*16+15] for w in [j,j+1,j+2]]
        k=ks[0];assert ks==[k]*3
        p.append(p[-1]+(0 if k<=23 or k==32 or 40<=k<=56 else 3))
    prefix[i]=p

def plan(r):
    x,z,eye,clip=r['x'],r['z'],r['eye'],r['glClip']
    assert math.hypot(eye[0]-x,eye[2]-z)<=6.14000001
    c=[clip[i::4] for i in range(4)]
    planes=[[c[3][j]+sign*c[axis][j] for j in range(4)] for axis,sign in [(0,-1),(0,1),(1,1),(1,-1),(2,-1),(2,1)]]
    def visible(b,radial=False):
        if radial:
            if sum(max(0,b[i]-eye[i],eye[i]-b[i+3])**2 for i in range(3))>=REACH**2:return False
        return all(q[0]*b[3 if q[0]>0 else 0]+q[1]*b[4 if q[1]>0 else 1]+q[2]*b[5 if q[2]>0 else 2]+q[3]>=0 for q in planes)
    result=[]
    # Exhaust all 324 physical metadata tiles, not a sampled list or the
    # native coarse neighbourhood. Unpacked metadata is deliberately kept.
    for t in assets:
        i=t['id'];tx=2160*math.floor((x-t['x'])/2160+.5);tz=2160*math.floor((z-t['z'])/2160+.5)
        sx,_,sz,sr=t['sphere']
        if (tx+sx-x)**2+(tz+sz-z)**2>=(REACH+sr+13)**2:continue
        off=(tx,0,tz,tx,0,tz);b=tuple(v+o for v,o in zip(t['bounds'],off))
        if not visible(b):continue
        w=t['window']
        def leaf(j):return visible([w[j+n]+off[n]+(-.035 if n<3 else .035) for n in range(6)],True)
        first=next((k for k in range(0,len(w),6) if leaf(k)),None)
        if first is None:continue
        last=next(k for k in range(len(w)-6,first-1,-6) if leaf(k))
        lo=first//6*192;hi=min((last//6+1)*192,t['indices'])
        omitted=prefix[i][hi//3]-prefix[i][lo//3]
        inner=int(sum(max(b[k+3]-eye[k],eye[k]-b[k])**2 for k in range(3))<(REACH*.88*.76-.05)**2)
        result.append([i,lo,hi-lo,omitted,inner,tx,tz])
    return result
raw=gzip.decompress((HERE/'sampled-views.ndjson.gz').read_bytes());assert digest(raw)==doc['sourceRowsSHA256']==ROWS
rows=list(map(json.loads,raw.splitlines()))
assert Counter(r['id'] for r in rows)=={i:64 for i in IDS}
missingViews=Counter();calls=0
for r in rows:
    tile=r['id'];assert (math.floor((r['x']+1080)/120)+18*math.floor((r['z']+1080)/120))==tile
    observed=sorted(r['detail']);assert plan(r)==observed
    if tile in NEW and any(i in supp for i,*_ in observed):missingViews[tile]+=1
    calls+=len(observed)
assert calls==9350 and dict(missingViews)=={133:12,134:11,135:11,136:11}
print(f'X36: {len(rows)} exact source views, {calls} matching native-window draws; {len(poss)}-tile conservative envelope, {len(supp)} additional original facades; negative controls passed.')
