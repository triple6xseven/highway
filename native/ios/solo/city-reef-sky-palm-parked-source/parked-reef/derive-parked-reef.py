#!/usr/bin/env python3
"""Exact source-limited clear stock parked kinds 0/2/7 + original reef equations.
Adds a separate 160-byte source-only shader ABI. Old source untouched.
"""
from pathlib import Path
import hashlib,sys
assert len(sys.argv)==4
base,source,out=map(Path,sys.argv[1:]);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
core=base/'ParkedMaterialCore.h';metal=base/'CityParkedTraffic.metal'
assert sha(core)=='8c346c06018ab9e0f2c2b9985fa359b0283df999f1b22826bf5565fdb7a94c43'
assert sha(metal)=='4b38c1e02144de3366f3e5ff38b21240e1a77ff0328b82153786c13a11416089'
for p,expected in [('blocks-view.js','9a30f1e83b52a1b92f7f080adfb36b3062cfe2e40b53a61f65a6b12fa32ce931'),('ocean.js','0b2955de35225331cb22346bd54e2b587c9317c6ce97961947b0238d9b483d5d'),('paving.js','c3770d2665b8d207ad711841694759bce4375e0f164db9c2fd3c56b6e53ecba8')]:assert sha(source/p)==expected
ocean=(source/'ocean.js').read_text();paving=(source/'paving.js').read_text();facade=(source/'blocks-view.js').read_text()
assert 'float pattern=filteredSun(v+vec3(v.y*.44,0.,v.y*.07));\n      color+=abyss*vec3(.18,.79,1.)*pattern*(.3+.44*max(0.,n.y)+.38*rim);\n      color*=mix(vec3(1.),vec3(.61,.8,.97),abyss);\n      color=mix(color,fogCity(color,dist),abyss);' in facade
assert 'vec3 wave=waterPattern(world.xz-world.y*vec2(.52,-.22));\n    return (.85*wave.r+.34*wave.g)*(.41+.44*wave.b);' in ocean
assert 'float r=reach*(1.-.44*storm.z);' in paving
# Same source macro core compiled by Metal / original-source GLES pair.
# With PARKED_REEF undefined, original legacy function text exactly retained.
helper='''#ifdef PARKED_REEF
// Original ocean.js, stock repeat/trilinear texture; no extra auxiliary pass.
P3 parkedWaterPattern(P2 point,float tideTime,PARKED_TEX_DECL) {
    P2 current=P2(.007,-.009)*tideTime;
    P2 st=point/45.;
    P2 move=.019*P2(sin(st.y*12.56637+1.23*tideTime),cos(st.x*12.56637+tideTime));
    P3 wide=PARKED_RGB(tideMap,point.yx/30.+move-current);
    P3 fine=PARKED_RGB(tideMap,st+current+.041*wide.gb-move.yx);
    return fine*(.73+.43*wide.g)+wide*.36;
}
float parkedFilteredSun(P3 world,float tideTime,PARKED_TEX_DECL) {
    P3 wave=parkedWaterPattern(world.xz-world.y*P2(.52,-.22),tideTime,tideMap);
    return (.85*wave.r+.34*wave.g)*(.41+.44*wave.b);
}
// Original paving.js fogCity under the admitted original clear storm==0.
P3 parkedFogCity(P3 c,float range,P3 haze,float reach,float abyss) {
    float r=reach;
    P3 dry=mix(c,haze,smoothstep(r*.23,r*.91,range)*.85+smoothstep(r*.68,r,range)*.15);
    if(abyss<.001)return dry;
    P3 scatter=P3(.061,.48,.61)+.31*haze;
    float depth=1.-exp(-.009*max(range-5.,0.));
    P3 tinted=c*mix(P3(1.),P3(.21,.76,.92),depth);
    P3 wet=mix(tinted,mix(scatter,haze,smoothstep(59.,199.,range)),depth);
    return mix(dry,wet,abyss);
}
#endif
'''
params='''\n#ifdef PARKED_REEF
    ,float tideTime,float abyss,PARKED_TEX_DECL
#endif
'''
terms='''#ifdef PARKED_REEF
    // Exact original facade order: caustics then tint then nested fog then
    // normal skyline blend and EOTF. Do not double fog or alter alpha.
    if(abyss>.01&&dist<reach){
        float pattern=parkedFilteredSun(v+P3(v.y*.44,0.,v.y*.07),tideTime,tideMap);
        color+=abyss*P3(.18,.79,1.)*pattern*(.3+.44*max(0.,n.y)+.38*rim);
        color*=mix(P3(1.),P3(.61,.8,.97),abyss);
        color=mix(color,parkedFogCity(color,dist,haze,reach,abyss),abyss);
    }
#endif
'''
s=core.read_text();marker='P3 parkedSurface(';assert s.count(marker)==1;s=s.replace(marker,helper+marker)
old='float clock,float reach,float horizon) {';assert s.count(old)==1;s=s.replace(old,'float clock,float reach,float horizon'+params+') {')
old='    float facing=0.48+0.14*n.z-0.1*n.x+0.16*n.y;';assert s.count(old)==1;s=s.replace(old,terms+old)
assert s.replace(helper,'').replace(params,'').replace(terms,'')==core.read_text()
p=out/'ParkedMaterialCoreCandidate.h';p.write_text(s)
n=metal.read_text()
n=n.replace('#include "ParkedMaterialCore.h"','''constexpr sampler parkedTideSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
#define PARKED_REEF
#define PARKED_TEX_DECL texture2d<float> tideMap
#define PARKED_RGB(t,uv) t.sample(parkedTideSampler,uv).rgb
#include "ParkedMaterialCoreCandidate.h"
#undef PARKED_RGB
#undef PARKED_TEX_DECL
#undef PARKED_REEF''')
n=n.replace('ParkedUniforms','ParkedReefUniforms').replace('float4 eye,zenith,haze,accent,metrics;','float4 eye,zenith,haze,accent,metrics,reef;').replace('==144,"source clear facade uniform ABI"','==160,"source clear reef facade uniform ABI"')
n=n.replace('highwayCityParkedVertex','highwayCityParkedReefVertex').replace('highwayCityParkedFragment','highwayCityParkedReefFragment')
n=n.replace('constant ParkedReefUniforms& u [[buffer(2)]])','constant ParkedReefUniforms& u [[buffer(2)]],texture2d<float> tideMap [[texture(0)]])')
n=n.replace('u.metrics.x,u.metrics.y,u.metrics.z),1.0f);','u.metrics.x,u.metrics.y,u.metrics.z,u.reef.x,u.reef.z,tideMap),1.0f);')
assert '==160' in n and 'u.reef.z,tideMap' in n
(out/'CityParkedTrafficReef.metal').write_text(n)
print('PARKED_REEF_SOURCE_DERIVATION_PASS',sha(p),sha(out/'CityParkedTrafficReef.metal'),'legacyUnchanged=true')
