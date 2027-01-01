#!/usr/bin/env python3
"""All authenticated template positions, all legal periodic images; expanded support conservative."""
import sys,json,hashlib,struct
from pathlib import Path
import numpy as np
H=lambda b:hashlib.sha256(b).hexdigest()
here=Path(__file__).parent
root=Path(sys.argv[1])/'CityComposedVisualAssetsV1'
t=root/'CityTerrainVisualContextV1';p=root/'CityPracticeAssets/textures'
def pin(path,sha):
 b=path.read_bytes();assert H(b)==sha,path;return b
vv=np.frombuffer(pin(t/'TerrainLODVertices.bin','cfe1d11375359f9700effba0e4695316277788a90e5eb2850a068767678785ee'),'<f4').reshape(-1,3)
g=np.frombuffer(pin(p/'gardens.bin','59790a051863bedef15a2a70223479bac5169ed77722017b94e3944d8c1adff0'),'<u4').reshape(96,96)
b=np.frombuffer(pin(p/'bendField.bin','2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8'),'<u4')
m=json.loads(pin(t/'TerrainVisualContextManifest.json','72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4'))
fmt={v['id']:v for v in m['material']['textures']};assert fmt['bendField']['mipmaps']==False and fmt['bendField']['width']==720 and fmt['bendField']['height']==1 and fmt['bendField']['format']=='r32float-le';assert fmt['gardens']['mipmaps']==False and fmt['gardens']['width']==fmt['gardens']['height']==96 and fmt['gardens']['format']=='rgba8-linear'
assert len(vv)==754 and np.equal(vv[:,[0,2]],np.trunc(vv[:,[0,2]])).all() and (abs(vv[:,[0,2]])<=30).all()
r=(here/'terrain-tile-certificates.bin').read_bytes();assert H(r)=='17b7fed4604b338d8cb8dbdd627e1d88021d1556991ba07df4374860a966bc19'
rows=list(struct.iter_unpack('<III',r))
bitset=(here/'eligible-bits.bin').read_bytes();assert H(bitset)=='47cae1b230e4ca3e7b96d6e4a180a27a65f63dce6525c078189e457a1af6b4d3'
bits=int.from_bytes(bitset,'little')
good=[];bad=[]
for i,(fl,_,be) in enumerate(rows):
 ok=(fl&14)==14 and be==0;assert ((bits>>i)&1)==ok
 (good if ok else bad).append(i)
assert len(good)==532 and bits>>1296==0
coords=vv[:,[0,2]]
calls=0;worstUV=0;worstGarden=0;vNegative=0;origins=0
for tile in range(1296):
 x=(tile%36)*60-1050;z=(tile//36)*60-1050
 q=np.array([(x+a*2160,z+c*2160) for a in range(-3,4) for c in range(-3,4) if abs(x+a*2160)<=4320 and abs(z+c*2160)<=4320],dtype=np.float32)
 p=(coords[None,:,:]+q[:,None,:])
 # Each x/z is exact Float32 sum of integers; sampled coordinates are
 # explicitly normalized, LOD=0; conservatively include any adjacent taps.
 assert np.array_equal(p.astype(np.float64),coords.astype(np.float64)[None,:,:]+q.astype(np.float64)[:,None,:])
 uv=(p+np.float32(1080)+np.float32(1.5))/np.float32(2160)
 ideal=(p.astype(np.float64)+1081.5)/2160
 garden=p/np.float32(2160)+np.float32(.5)
 idealG=p.astype(np.float64)/2160+.5
 worstUV=max(worstUV,float(np.max(abs(uv.astype(np.float64)-ideal))))
 worstGarden=max(worstGarden,float(np.max(abs(garden.astype(np.float64)-idealG))))
 n=np.floor(uv[:,:,1].astype(np.float64)*720).astype(np.int32)
 l=np.floor(garden.astype(np.float64)*96-.5).astype(np.int32)
 wrap=p+np.float32(1080);a=wrap-np.float32(2160)*np.floor(wrap/np.float32(2160))-np.float32(1080)
 # Exact original wrap in Float32, even negative images and the seam.
 assert np.array_equal(a.astype(np.float64),((p.astype(np.float64)+1080)%2160)-1080)
 ax,az=a[:,:,0],a[:,:,1]
 trail=((abs(ax+1020)<36)&(az<=1080)&(az>=360))|((abs(ax+540)<36)&(az<=-360)&(az>=-1080))|((abs(ax-180)<36)&(az<=720)&(az>=360))
 if (bits>>tile)&1:
  # Source coarse proof includes margin even farther than these actual
  # nearest and bilinear taps; +/-1 here catches boundary ambiguities.
  # At most 0.0007/0.0001 texel respectively from shader float normalization.
  assert all((b[(n+d)%720]==0).all() for d in (-1,0,1))
  assert all((g[(l[:,:,1]+y)%96,(l[:,:,0]+x)%96]==0).all() for y in (-1,0,1,2) for x in (-1,0,1,2))
  assert not trail.any()
  calls+=p.shape[0]*p.shape[1];origins+=len(q)
 else:
  # Confirm actual source negative taps/trail in rejected cells; exact
  # overbounding may legitimately reject some invariant patches.
  if (b[n%720]!=0).any() or any((g[(l[:,:,1]+y)%96,(l[:,:,0]+x)%96]!=0).any() for y in (0,1) for x in (0,1)) or trail.any():vNegative+=1
assert worstUV<2**-20 and worstGarden<2**-20 and vNegative>0
result={'sourceManifestSHA':H((t/'TerrainVisualContextManifest.json').read_bytes()),'allSourceTemplates':len(vv),'eligiblePatches':len(good),'eligibleLegalOrigins':origins,'eligibleSourceVertexImages':calls,'negativePatchesWithActualVariableSamplesOrTrail':vNegative,'rejectedPatches':len(bad),'maxFloat32BendUVNormError':worstUV,'maxFloat32GardenUVNormError':worstGarden,'allPossibleInterpolatingTapsZero':True,'exactSourceFloatWrapAtLegalCoordinates':True,'actualGPU':False}
o=here/'coordinate-proof.json';o.write_text(json.dumps(result,sort_keys=True,indent=2)+'\n');print('COORDINATE_PROOF_PASS',H(o.read_bytes()),result)
