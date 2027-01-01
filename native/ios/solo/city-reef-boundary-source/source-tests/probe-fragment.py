#!/usr/bin/env python3
"""Numeric original fragment terms on real source surface/camera samples.
LOD0 linear texture witness only, no interpolation/raster/Metal timing claim.
"""
from pathlib import Path
import math,json,struct,hashlib,sys
D,frames,resources=map(Path,sys.argv[1:])
mesh=(D/'captures/ReefBoundary.mesh.bin').read_bytes()
assert hashlib.sha256(mesh).hexdigest()=='04565a53e10be1a34e96b0dd09cda51440bd79df39a21df6901ec7c2c2e6eb09'
verts=list(struct.iter_unpack('<4f',mesh[:1440]));outline=verts[::2];assert len(outline)==45
texture=(resources/'CityComposedVisualAssetsV1/CityPracticeAssets/textures/tideMap.bin').read_bytes()
assert hashlib.sha256(texture).hexdigest()=='50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06'
clamp=lambda x,a,b:max(a,min(b,x))
def smooth(a,b,x):
 t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)
mix=lambda a,b,t:a+(b-a)*t
def sample(u,v):
 x=u*192-.5;y=v*192-.5;i=math.floor(x);j=math.floor(y);fx=x-i;fy=y-j
 def at(a,b,c):return texture[((b%192)*192+(a%192))*4+c]/255
 return tuple(mix(mix(at(i,j,c),at(i+1,j,c),fx),mix(at(i,j+1,c),at(i+1,j+1,c),fx),fy)for c in range(3))
def water(s,y,t):
 # Original ocean.waterPattern point=(station+.89*height,height*.73).
 a,b=s+.89*y,y*.73
 cx,cy=.007*t,-.009*t;u,v=a/45,b/45
 mx,my=.019*math.sin(v*12.56637+1.23*t),.019*math.cos(u*12.56637+t)
 wide=sample(b/30+mx-cx,a/30+my-cy)
 fine=sample(u+cx+.041*wide[1]-my,v+cy+.041*wide[2]-mx)
 return tuple(fine[j]*(.73+.43*wide[1])+wide[j]*.36 for j in range(3))
def shade(s,y,t,d):
 if d>179:return None
 crest=40+1.2*math.sin(s*.073+t*.71)+.73*math.sin(s*.181-t*.92)
 if y>crest:return None
 w=water(s,y,t)
 seam=max(0,math.cos(s*.41+math.sin(y*.19+t*.64)*.63+t*.44))**11
 foam=(1-smooth(0,1.9,crest-y))*.64
 shore=math.exp(-abs(y-.21)*1.12)*(.47+.55*w[1])
 near=smooth(.65,3.8,d)
 fade=(1-smooth(102,179,d))*near
 ramp=clamp(w[0]*.76+foam+shore*.52,0,1)
 stream=.52+.48*math.cos(s*.16+y*.065+t*.42)
 rgb=tuple(mix(a,b,ramp)+c*(seam+.39*stream)for a,b,c in zip((.052,.31,.52),(.44,.94,1),(.12,.48,.60)))
 alpha=clamp(.39+.26*w[0]+.16*seam+foam+.43*shore,0,.93)*fade
 return rgb+(alpha,)
def origin(x,z):
 wrap=lambda a:a-2160*math.floor((a+1080)/2160)
 a=abs(wrap(x))-352+32;b=abs(wrap(z+840))-550+32
 d=math.hypot(max(a,0),max(b,0))+min(max(a,b),0)-32
 return None if abs(d)>=182 else (x-wrap(x),z-wrap(z+840)+840)
n=0;visibleFrames=0;hiddenFrames=0;visibleDry=0;hiddenReef=0;positive=0;transparent=0;discarded=0;overOne=0;maxAlpha=0;maxRGBA=0;seamChecks=0;maxSeamResidual=0
out=hashlib.sha256()
for frame in json.loads(frames.read_text()):
 o=origin(frame['x'],frame['z']);depth=frame['palette'][13]
 if o is None:
  hiddenFrames+=1;hiddenReef+=depth>0;continue
 visibleFrames+=1;visibleDry+=depth==0
 ex,ey,ez,_=frame['material'][0];t=frame['material'][12][1]
 for a,b in zip(outline,outline[1:]):
  dx=b[0]-a[0];dz=b[2]-a[2]
  # Endpoints plus actual nearest horizontal projection on this source quad.
  u=clamp(((ex-a[0]-o[0])*dx+(ez-a[2]-o[1])*dz)/(dx*dx+dz*dz),0,1)
  for q in [0,u,.5,1]:
   x=mix(a[0],b[0],q)+o[0];z=mix(a[2],b[2],q)+o[1];s=mix(a[3],b[3],q)
   for y in [-1.2,.21,5,39,40.5,43]:
    d=math.dist((ex,ey,ez),(x,y,z));v=shade(s,y,t,d);n+=1
    if v is None:discarded+=1;continue
    assert all(math.isfinite(a) for a in v) and 0<=v[3]<=.93
    if v[3]>0:positive+=1
    else:transparent+=1
    overOne+=any(a>1 for a in v[:3]);maxAlpha=max(maxAlpha,v[3]);maxRGBA=max(maxRGBA,*v)
    out.update(struct.pack('<4d',*v))
    # Move whole world+camera one torus period; original station/height/tide
    # wave lookup is unchanged, so any numeric drift is only double subtraction.
    shift=math.dist((ex+2160,ey,ez-2160),(x+2160,y,z-2160));v2=shade(s,y,t,shift)
    assert v2 is not None
    r=max(abs(a-b)for a,b in zip(v,v2));maxSeamResidual=max(maxSeamResidual,r)
    assert r<=5e-12;seamChecks+=1
# Exact scalar source discard/fade thresholds; no forced discard at alpha0.
for s in [outline[0][3],outline[9][3],outline[-1][3]]:
 for t in [0,.31,9.197,46.2]:
  crest=40+1.2*math.sin(s*.073+t*.71)+.73*math.sin(s*.181-t*.92)
  assert shade(s,crest, t,3.8) is not None
  assert shade(s,crest+1e-8,t,3.8) is None
  assert shade(s,0,t,.65)[3]==0
  assert shade(s,0,t,3.8)[3]>0
  assert shade(s,0,t,102)[3]>0
  assert shade(s,0,t,179)[3]==0
  assert shade(s,0,t,179+1e-8) is None
assert positive>0 and discarded>0
print("ORIGINAL_NUMERIC_FRAGMENT_WITNESS",json.dumps(dict(visibleFrames=visibleFrames,hiddenFrames=hiddenFrames,visibleDry=visibleDry,hiddenReef=hiddenReef,samples=n,positiveAlpha=positive,alphaZeroNotDiscard=transparent,discarded=discarded,linearRGBAboveOne=overOne,maxAlpha=maxAlpha,maxRGBA=maxRGBA,periodicChecks=seamChecks,maxSeamResidual=maxSeamResidual,rgbaDoubleSHA=out.hexdigest(),lod=0,gpu=False)))
