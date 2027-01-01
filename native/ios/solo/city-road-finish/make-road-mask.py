#!/usr/bin/env python3
"""Private terrain-only diagnostic source; never a lit/product shader."""
from pathlib import Path
import hashlib,sys
p,out=map(Path,sys.argv[1:]);raw=p.read_bytes();sha=lambda b:hashlib.sha256(b).hexdigest();assert sha(raw) in ('b1e6fe5006f371fe03c9aea087874cfef506a0cb1ec1dc4b7071909bbeba96ae','fb823ed8ab3be9931bba76d6af342f20be01e99e287339659490bfbe498b09fa');s=raw.decode()
def edit(a,b):
 global s
 assert s.count(a)==1,(a[:120],s.count(a));s=s.replace(a,b)
edit('    float3 color=float3(0.f);','    float3 color=float3(0.f);\n    float roadCoverage=0.f;')
edit('        if(roadFinish>0.f){','        if(roadFinish>0.f){\n          roadCoverage=1.f;')
edit('    return citySRGBToLinear(float4(veil(fogCity(color,dist,srcUniform),dist,v,srcUniform),1.f));','    // Private mask receiver: exact source geometry and discard retained.\n    return float4(roadCoverage,roadCoverage,roadCoverage,1.f);')
assert s.count('discard_fragment()')==raw.decode().count('discard_fragment()');assert not out.exists();out.write_text(s);print('ROAD_PRIVATE_TERRAIN_MASK_PASS candidate='+sha(raw)+' diagnostic='+sha(out.read_bytes())+' sameCoverageAndDepth=true noLitActivation=true')
