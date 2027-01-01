#!/usr/bin/env python3
"""Locate the failed full-frame parity check in actual stored Apple output.
Usage: python3 localize.py GLOW_ARTIFACT.zip TERRAIN_ARTIFACT.zip BUILD58_ARTIFACT.zip
Read-only, Python 3 + NumPy. Does not grant qualification or touch product code.
"""
import hashlib, io, json, math, sys, struct, tarfile, zipfile
from pathlib import Path
import numpy as np
W,H=986,455
def sha(x): return hashlib.sha256(x).hexdigest()
def require(value, message):
    if not value: raise ValueError(message)
def loadzip(p,h):
    b=Path(p).read_bytes(); require(sha(b)==h,'incorrect artifact: '+str(p)); return zipfile.ZipFile(io.BytesIO(b))
def readtail(z,s):
    matches=[n for n in z.namelist() if n.endswith(s)]
    require(len(matches)==1,'ambiguous or missing '+s); return z.read(matches[0])
def word(p):
    require(len(p)==W*H*4,'invalid plane extent'); return np.frombuffer(p,'<u4')
def changes(a,b):
    i=np.flatnonzero(word(a)!=word(b))
    return [(int(k)%W,int(k)//W,a[4*k:4*k+4].hex(),b[4*k:4*k+4].hex()) for k in i]
def main(ga,ta,da):
    g=loadzip(ga,'88bed78b07782d7b33b0feb9f60673a34562ef9cd50ff42f26616c26fd1505fc')
    t=loadzip(ta,'9caf3fbac284575b2b11c0b6bc9484d77bc69693a87d3a1d305939bb1936d7ec')
    dz=loadzip(da,'9b7825bcf2105e48ddd5350407770962bdd99e06c7be2e7e24cc2f1b5ea9fc43')
    db=readtail(dz,'.ipa');require(sha(db)=='ccfa3507dcd68d36fd5f387414fa1e519bd689a9e0cac51c38c1cfa91d6bb2d1','wrong donor')
    donor=zipfile.ZipFile(io.BytesIO(db))
    q=json.loads(readtail(g,'ACTUAL-GLOW-PIXEL-RESULT.json'))
    require(q['passed'] is False and q['actualSceneCommands']==4 and q['physicalIPhone'] is False and all(p['sourceEqual'] and p['planEqual'] and p['drawsEqual'] for p in q['pairs']), 'full-scene report')
    rgb={arm:readtail(g,'/'+arm+'.bgra') for arm in ('A1','B1','B2','A2')}
    depth=readtail(g,'/A1.depth32f');require(all(readtail(g,'/'+a+'.depth32f')==depth for a in rgb),'depth changed')
    require(rgb['A1']==rgb['B1']==rgb['A2'],'original A/A or initial A/B changed')
    gd=changes(rgb['A1'],rgb['B2'])
    require(gd==[(60,189,'361c22ff','371d23ff'),(61,189,'361c22ff','371d23ff')],'unexpected glow mask')
    raw=tarfile.open(fileobj=io.BytesIO(readtail(t,'raw-frames.tar.gz')),mode='r:gz')
    orig=raw.extractfile('frames/0/A1.bgra').read()
    require(orig==rgb['A1'],'independent full-frame stock output not identical')
    for arm in ('A1','A2','B1','B2','O1','O2'):
        require(raw.extractfile('frames/0/'+arm+'.depth').read()==depth,'independent depth not identical')
    td=changes(orig,raw.extractfile('frames/0/A2.bgra').read())
    require(td==[(58,189,'361c22ff','371d23ff'),(59,189,'361c22ff','371d23ff')],'unexpected original terrain A/A mask')
    samples=sorted((x,y) for x,y,_,_ in td+gd)
    src=json.load(raw.extractfile('frames/0/source.json'))
    def clipwords(x):return np.array(x,dtype='<u4').view('<f4')
    cpu=np.array([struct.unpack('>d',bytes.fromhex(u))[0] for u in src['cameraDoubleBits']]).reshape(4,4).T
    # Perspective, rigid camera; row 3 is -view.z, cf. CityStreetDrawUniforms.
    fx=np.linalg.norm(cpu[0,:3]);fy=np.linalg.norm(cpu[1,:3])
    view=np.stack([cpu[0]/fx,cpu[1]/fy,-cpu[3],np.array([0,0,0,1.])]); proj=cpu@np.linalg.inv(view)
    require(np.max(np.abs(cpu-proj@view))<1e-12,'view decomposition')
    eye=np.linalg.inv(view)[:3,3];require(np.array_equal(eye.astype('<f4'),clipwords(src['sourceMaterial'])[:3]),'camera eye differs')
    def glowBounds(rows):
        # Superset: all packaged points, before source selector. Use original point_size and
        # billboard clip-center math in double AND Float32; include a pixel raster guard.
        # This is geometric attribution, not an actual GPU fragment-coverage receipt.
        margins=[]; winners=[]
        for typ in (np.float64,np.float32):
            V=view.astype(typ);P=proj.astype(typ);E=eye.astype(typ);best=(1e10,None)
            for i,x,y,z,e in rows:
                a=np.array([x,y,z,1],dtype=typ)
                for k in (0,2):a[k]+=typ(2160)*np.floor((E[k]-a[k])/typ(2160)+typ(.5))
                v=V@a; dist=np.linalg.norm(v[:3])
                # Slightly expand fade admission to avoid an edge-rounding exclusion.
                if dist>typ(.64*305.76+.02) or v[2]>=0:continue
                size=np.clip(typ(H)*P[1,1]*typ(.5)*typ(e)/(-v[2]),1,128)
                v[2]+=min(typ(1.13),typ(e)*typ(.2)); c=P@v
                if c[3]<=0:continue
                x0=(.5+.5*float(c[0]/c[3]))*W; y0=(.5-.5*float(c[1]/c[3]))*H
                for sx,sy in samples:
                    distance=max(abs(x0-(sx+.5)),abs(y0-(sy+.5)))-float(size)*.5
                    if distance<best[0]:best=(distance,i)
            margins.append(best[0]);winners.append(best[1])
        require(winners[0]==winners[1],'float sensitivity at closest point')
        return dict(allPoints=len(rows),nearestID=winners[0],minChebyshevPixelGap=round(min(margins),5),minusOnePixelGuard=math.floor(min(margins)-1))
    street=readtail(donor,'/StreetPlacements.native.bin');build=readtail(donor,'/BuildingGlow.native.bin')
    require(sha(street)=='e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960' and sha(build)=='e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764','point packs')
    sb=glowBounds([struct.unpack_from('<Hxx4f',street,32+324*56+9807*64+i*24) for i in range(2497)])
    bb=glowBounds([(i,*struct.unpack_from('<4f',build,24+i*20)) for i in range(3943)])
    require(sb['minusOnePixelGuard']>=46 and bb['minusOnePixelGuard']>=6,'glow support intersects disputed pixels')
    cf=clipwords(src['clipFloatBits']).reshape(4,4).T
    facade=readtail(donor,'/BuildingTiles.native.bin');require(sha(facade)=='57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585','facade pack')
    mats=clipwords(src['dynamicFloatBits']).reshape(-1,4,4);require(np.all(mats==np.eye(4)),'pose not initial identity')
    hits={xy:[] for xy in samples}
    for r in src['rows']:
        require(r['lane']=='base' and r['offsetX']==r['offsetZ']==0 and r['indexStride']==2,'unknown source row')
        v=np.frombuffer(facade,dtype=[('p','<f4',(3,)),('rgba','u1',(4,))],count=r['vertices'],offset=r['vertexOffset'])
        ix=np.frombuffer(facade,'<u2',r['count'],r['indexOffset']+r['start']*2).reshape(-1,3)
        clip=(cf@np.column_stack([v['p'],np.ones(len(v),dtype='<f4')]).T).T.astype(float)
        # Eye -> ray intersects a homogeneous triangle iff projected affine weights divided
        # by clip.w are all nonnegative and their sum positive (works for eye-crossing faces).
        tri=clip[ix];require(np.all(tri[:,:,3]!=0),'vertex at eye')
        ndc=tri[:,:,:3]/tri[:,:,3,None]; sx=(ndc[:,:,0]+1)*(W/2);sy=(1-ndc[:,:,1])*(H/2)
        x0,x1,x2=sx.T; y0,y1,y2=sy.T; den=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
        for xy in samples:
            x,y=xy[0]+.5,xy[1]+.5
            with np.errstate(divide='ignore',invalid='ignore'):
                u=((x-x0)*(y2-y0)-(y-y0)*(x2-x0))/den; v1=((y-y0)*(x1-x0)-(x-x0)*(y1-y0))/den
                weights=np.stack([1-u-v1,u,v1],axis=1); perspective=weights/tri[:,:,3]
            for j in np.nonzero(np.all(np.isfinite(perspective)&(perspective>=0),axis=1))[0]:
                d=(np.dot(weights[j],ndc[j,:,2])+1)*.5
                if 0<=d<=1:hits[xy].append((float(d),r['mesh'],int(j+r['start']//3),v['rgba'][ix[j]].tolist()))
    chosen=[]
    for xy in samples:
        h=min(hits[xy]);actual=struct.unpack_from('<f',depth,4*(W*xy[1]+xy[0]))[0]
        ulp=abs(h[0]-actual)/np.spacing(np.float32(actual));require(h[1:3]==(170,446) and h[3]==[[52,43,82,4]]*3 and ulp<1,'face/depth did not match')
        chosen.append(dict(x=xy[0],y=xy[1],mesh=h[1],triangle=h[2],rgba8=h[3][0],observedDepth=actual,projectionErrorULP=round(float(ulp),5)))
    print(json.dumps(dict(schema='orbital-cold-frame-mismatch-localization-v1',actualAppleRun=53087335177,independentAppleRun=53086820818,glowA1A2B1Exact=True,glowA1B2=gd,independentStockA1A2=td,sharedBaselineColorSHA=sha(orig),sharedDepthSHA=sha(depth),streetGlow=sb,buildingGlow=bb,nearestFacadeDepthCandidates=chosen,identifiedGPUPrimitive=False,establishedShaderCause=False,relaxedTolerance=False,qualifiesBuild59=False),sort_keys=True,indent=2))
if __name__=='__main__':main(*sys.argv[1:])
