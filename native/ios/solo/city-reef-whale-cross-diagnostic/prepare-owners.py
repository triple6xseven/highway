#!/usr/bin/env python3
"""Exact root draft shader/owner, test-only format and depth mutants."""
import hashlib,sys
from pathlib import Path
src,out=map(Path,sys.argv[1:]);raw=src.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='5e0393a5bada5e45f8375d10467703ad4761d226837a2209fb772f62afee3fd5'
s=raw.decode()
assert s.count('CityReefWhaleMetal')==1 and s.count('.bgra8Unorm_srgb')==2 and s.count('ds.isDepthWriteEnabled=true')==1
assert s.count('a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha')==1
assert s.count('a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha')==1
out.mkdir(parents=True,exist_ok=False)
for name,linear,wrong in [('WhaleLinearMetal',True,False),('WhaleWrongDepthMetal',False,True),('WhaleLinearWrongDepthMetal',True,True)]:
 v=s.replace('CityReefWhaleMetal',name)
 if linear:v=v.replace('.bgra8Unorm_srgb','.rgba8Unorm')
 if wrong:v=v.replace('ds.isDepthWriteEnabled=true','ds.isDepthWriteEnabled=false')
 inverse=v.replace(name,'CityReefWhaleMetal')
 if linear:inverse=inverse.replace('.rgba8Unorm','.bgra8Unorm_srgb')
 if wrong:inverse=inverse.replace('ds.isDepthWriteEnabled=false','ds.isDepthWriteEnabled=true')
 assert inverse==s
 p=out/(name+'.swift');p.write_text(v);print(name,hashlib.sha256(p.read_bytes()).hexdigest())
print('REEF_WHALE_PRIVATE_OWNER_VARIANTS_PASS exactOriginalDrawABI=true onlyFormatOrNegativeDepthWrite=true')
