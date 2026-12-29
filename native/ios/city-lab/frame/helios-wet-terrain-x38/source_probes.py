"""Reproducible original vertex probes for all 40 withheld X37 camera views."""
import argparse,gzip,hashlib,json,math,struct
from pathlib import Path
HERE=Path(__file__).resolve().parent
def sha(data):return hashlib.sha256(data).hexdigest()
def load(path,digest):
    b=path.read_bytes();assert sha(b)==digest,(path,sha(b));return b
def load_gzip(path,h):
    b=gzip.decompress(path.read_bytes());assert sha(b)==h;return b
def f32(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def nextf(x,step):return struct.unpack('<f',struct.pack('<I',struct.unpack('<I',struct.pack('<f',x))[0]+step))[0]
def build(root):
    ctx=root/'CityTerrainVisualContextV1';assets=root/'CityPracticeAssets'
    mb=load(ctx/'TerrainVisualContextManifest.json','72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4')
    m=json.loads(mb)
    assert m['sourceRevision']=='9c9b6057e748332cb172de3b7a96a4158debb9c6'
    heights=load(ctx/'HeightField.r32f','d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090')
    vertex=load(ctx/'TerrainLODVertices.bin',next(x['sha256'] for x in m['files'] if x['name']=='TerrainLODVertices.bin'))
    assert len(vertex)==9048 and len(heights)==720*720*4
    load(assets/'textures/rough.bin','23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3')
    templates=[]
    for t in m['templates']:
        b=vertex[t['vertexOffsetBytes']:t['vertexOffsetBytes']+12*t['vertexCount']]
        assert sha(b)==t['vertexSHA256']
        templates.append([(x,z) for x,y,z in struct.iter_unpack('<fff',b)])
    vr=load_gzip(HERE.parent/'helios-render-coverage-x36/sampled-views.ndjson.gz','3e8614d1f456e6939e7028ebbcf959639364213b6d48707d4cce16b40551203a')
    material=load_gzip(HERE.parent/'helios-material-camera-x37/SourceMaterial.v1.json.gz','199812199a01b324c1cb965796d7e0f4934a7659d612742d1b42eb9204cc47c6')
    rows=map(json.loads,vr.splitlines());mr=json.loads(material)['source']
    frames=[];probes=[]
    def pack(v,r,wet=None,abyss=None,time=None):
        raw=r['raw'];return [*v,raw[12][0] if time is None else time,*raw[0][:3],raw[12][2] if wet is None else wet,*raw[2][:3],raw[12][3] if abyss is None else abyss,raw[13][0],0,0,0]
    for n,(r,s) in enumerate(zip(rows,mr)):
        assert (r['x'],r['z'],r['eye'])==(s['x'],s['z'],s['eye'])
        if s['raw'][12][2]<=f32(.122):continue
        assert r['id']==190 and s['raw'][12][3]==0 and s['raw'][12][0]==0
        points={}
        for bin_id,patch in r['terrain']:
            px=(patch%36)*60-1050;pz=(patch//36)*60-1050
            tx=px+2160*math.floor((r['x']-px)/2160+.5);tz=pz+2160*math.floor((r['z']-pz)/2160+.5)
            for x,z in templates[bin_id%4]:
                x+=tx;z+=tz
                # Actual source vertex positions are integer multiples of 3m.
                # Source nearest height field uses the same canonical grid.
                ix=(x+1080)/3;iz=(z+1080)/3
                assert ix==int(ix) and iz==int(iz)
                y=struct.unpack_from('<f',heights,(int(iz)%720*720+int(ix)%720)*4)[0]
                v=(x,y,z)
                c=[sum(r['glClip'][j*4+k]*((*v,1)[j]) for j in range(4)) for k in range(4)]
                dist=math.dist(v,r['eye'])
                if c[3]<=0 or any(abs(c[k])>.92*c[3] for k in range(2)) or not -c[3]<c[2]<c[3] or dist>=305.76:continue
                points[v]=(dist,bin_id,patch)
        assert points,n
        # Deterministic representatives of real source-frustum vertices
        # across distances; these are not claimed to be visible pixels.
        samples=[]
        for lo,hi in [(0,18),(18,45),(45,90),(90,160),(160,240),(240,306)]:
            p=sorted(((d,v,b,i) for v,(d,b,i) in points.items() if lo<=d<hi))
            if not p:continue
            for j in sorted({len(p)//4,3*len(p)//4}):
                d,v,b,i=p[j];samples.append({'frame':n,'bin':b,'patch':i,'distance':d,'input':pack(v,s),'kind':'original'})
        assert samples and len(samples)>=4,(n,len(samples))
        frames.append({'frame':n,'wet':s['raw'][12][2],'heading':r['h'],'points':len(samples),'potentialVertices':len(points)})
        probes.extend(samples)
    assert len(frames)==40 and sum(f['wet']>f32(.15) for f in frames)==32
    original=len(probes)
    # Independent numeric counterexamples ONLY: clocks, periodic translated
    # images, exact Float32 threshold neighbours and unqualified reef fade.
    # No extra poses, gameplay claims or broadened runtime ABI.
    for f in frames:
        p=next(p for p in probes if p['frame']==f['frame'])
        for time in [7.125,123.5]:
            a=p['input'].copy();a[3]=time;probes.append({**p,'input':a,'kind':'clock-control'})
        a=p['input'].copy();a[0]+=2160;a[2]-=2160;a[4]+=2160;a[6]-=2160
        probes.append({**p,'input':a,'kind':'periodic-control'})
    p=next(p for p in probes if p['input'][7]>f32(.15))
    for wet in [0,.122,nextf(.15,-1),f32(.15),nextf(.15,1),.24,.327]:
        for abyss in [0,.006,nextf(.14,-1),f32(.14),.2,nextf(.38,-1),f32(.38),nextf(.38,1),.5]:
            a=p['input'].copy();a[7]=f32(wet);a[11]=f32(abyss)
            probes.append({**p,'input':a,'kind':'boundary-control'})
    assert len(probes)==original+120+63
    return {'schema':1,'sourceRevision':m['sourceRevision'],'sourceTree':m['sourceTree'],'sourceViewSHA256':sha(vr),'sourceMaterialSHA256':sha(material),'heightSHA256':sha(heights),'roughSHA256':'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3','originalCount':original,'frames':frames,'probes':probes}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('assets',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    o=build(a.assets);data=(json.dumps(o,separators=(',',':'))+'\n').encode()
    a.out.write_bytes(gzip.compress(data,compresslevel=9,mtime=0));print(len(o['frames']),o['originalCount'],len(o['probes']),sha(data))
