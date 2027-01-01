#!/usr/bin/env python3
"""Conservative proof of exact invariant vertex samples, not a shipping pack."""
from pathlib import Path
import struct,hashlib,json,math,sys
H=lambda b:hashlib.sha256(b).hexdigest()
root,out=map(Path,sys.argv[1:]);base=root/'CityComposedVisualAssetsV1';p=base/'CityTerrainVisualContextV1';tex=base/'CityPracticeAssets/textures'
def pin(p,h,n):b=p.read_bytes();assert H(b)==h and len(b)==n,p;return b
manifest=json.loads(pin(p/'TerrainVisualContextManifest.json','72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4',14286))
textures={x['id']:x for x in manifest['material']['textures']}
for id,shape,fmt,filter in [('heightField',(720,720),'r32float-le','nearest'),('bendField',(720,1),'r32float-le','nearest'),('gardens',(96,96),'rgba8-linear','linear')]:
 t=textures[id]
 assert (t['width'],t['height'])==shape and t['format']==fmt and t['wrap']=='repeat' and t['mag']==filter and t['min']==filter and not t['mipmaps']
region=pin(p/'TerrainRegions.bin','912ba4b2fd1c625fe6912b44eabd4887d0339d74f445833035da418495f64e82',1296*32)
vertices=pin(p/'TerrainLODVertices.bin','cfe1d11375359f9700effba0e4695316277788a90e5eb2850a068767678785ee',9048)
height=pin(p/'HeightField.r32f','d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090',720*720*4)
bend=pin(tex/'bendField.bin','2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8',720*4)
garden=pin(tex/'gardens.bin','59790a051863bedef15a2a70223479bac5169ed77722017b94e3944d8c1adff0',96*96*4)
V=list(struct.iter_unpack('<3f',vertices));assert all(-30<=v[0]<=30 and -30<=v[2]<=30 and v[0]==int(v[0]) and v[2]==int(v[2]) for v in V)
h=list(struct.iter_unpack('<I',height));b=list(struct.iter_unpack('<I',bend));g=list(struct.iter_unpack('<I',garden));rr=list(struct.iter_unpack('<ffddII',region));assert len(rr)==1296
# All source coordinates are exact integers, +/-30, and source periodic
# origin centres are integers. Certificate is accepted only in the bounded
# Float32 unwrapped domain +/-4320 by future host. Axis support below safely
# overbounds nearest sample index and both bilinear taps by >=1 full texel.
def nearest_span(v):return range(math.floor((v-30+1081.5)/3)-1,math.floor((v+30+1081.5)/3)+2)
def linear_span(v):return range(math.floor((v-30)/2160*96+48-.5)-1,math.floor((v+30)/2160*96+48-.5)+3)
def exact_constant(seq):
 it=iter(seq);a=next(it)[0]
 val=struct.unpack('<f',struct.pack('<I',a))[0]
 # Keep unknown negative zero, denormal and nonfinite cases on original
 # sampling path; never assume signed-zero canonicalization or FTZ.
 if not math.isfinite(val) or a==0x80000000 or (val!=0 and abs(val)<2**-126):return None
 return a if all(x[0]==a for x in it) else None
def wrap_spans(c):
 # Include boundary image on either side of seam; expanded one metre
 # ensures original Float wrap/division cannot enter a rejected trail.
 a=c-31;b=c+31
 if a< -1080:return [(a+2160,1080),(-1080,b)]
 if b>=1080:return [(a,1080),(-1080,b-2160)]
 return [(a,b)]
def intersects(x,z,rect):
 return any(a<=rect[1] and b>=rect[0] and c<=rect[3] and d>=rect[2] for a,b in wrap_spans(x) for c,d in wrap_spans(z))
trails=[(-1057,-983,359,1080),(-577,-503,-1080,-359),(143,217,359,721)]
mask=[];counts=[0]*4;records=[]
for j in range(1296):
 x=j%36*60-1050;z=j//36*60-1050;xs=nearest_span(x);zs=nearest_span(z);gx=linear_span(x);gz=linear_span(z)
 hc=exact_constant(h[(jz%720)*720+jx%720] for jz in zs for jx in xs);bc=exact_constant(b[jz%720] for jz in zs);gz0=all(g[(jz%96)*96+jx%96][0]==0 for jz in gz for jx in gx)
 noTrail=not any(intersects(x,z,r) for r in trails)
 expectedDistrict=(abs(x)<104 and abs(z)<104) or (abs(x-480)<249 and abs(z-480)<280) or (abs(x+480)<50.43 and abs(z)<278)
 assert expectedDistrict==bool(rr[j][4]&4)
 flags=(1 if hc is not None else 0)|(2 if bc is not None else 0)|(4 if gz0 else 0)|(8 if noTrail else 0)|(16 if expectedDistrict else 0)
 for i in range(4):counts[i]+=bool(flags&(1<<i))
 records.append(struct.pack('<III',flags,hc or 0,bc or 0));mask.append({'patch':j,'flags':flags,'heightWord':hc,'bendWord':bc,'gardenZero':gz0,'noTrail':noTrail,'districtFinish':expectedDistrict,'supportNearestTexels':len(xs)*len(zs),'supportGardenTexels':len(gx)*len(gz)})
raw=b''.join(records);assert len(raw)==1296*12
(out/'terrain-tile-certificates.bin').write_bytes(raw);(out/'terrain-tile-certificate.json').write_text(json.dumps({'sourcePinned':True,'boundsDomainLimit':4320,'tileCount':1296,'flagsCount':dict(zip(['constantHeight','constantBend','zeroGarden','noTrail'],counts)),'payloadSHA':H(raw),'payloadBytes':len(raw),'tiles':mask},sort_keys=True,indent=2)+'\n')
print('TERRAIN_TILE_CERTIFICATES',counts,'payload',H(raw),'sourceOnly=true')

eligible=sum((1<<x['patch']) for x in mask if (x['flags']&14)==14 and x['bendWord']==0)
bits=eligible.to_bytes(168,'little');assert eligible.bit_count()==532 and H(bits)=='47cae1b230e4ca3e7b96d6e4a180a27a65f63dce6525c078189e457a1af6b4d3'
(out/'eligible-bits.bin').write_bytes(bits)
print('TERRAIN_EXACT_COMBINED',eligible.bit_count(),H(bits))
