#!/usr/bin/env python3
"""Translate actual captured original opaque Garden + Manta GLSL source terms."""
from pathlib import Path
import hashlib,re
D=Path(__file__).resolve().parents[1]
pins={'garden.vert.glsl': '9ec9526d992e96ec193727bacf82bfbd6291d2f3b7966af13247cb9b832eb1a9', 'garden.frag.glsl': 'a2cef80931ab748ce78070f514329143be96c26f30731e33e1f4cbf4303440b1', 'manta.vert.glsl': '0f97ecb4b9a18b008cf79eecd517faa84615d800a81089f5840aa29fdb20f7ba', 'manta.frag.glsl': 'fe67cf6ee552f543937e6c711c03a4252b35096baa8ae8de964bb24270825bf1'}
def read(n):
 b=(D/'captures'/n).read_bytes();assert hashlib.sha256(b).hexdigest()==pins[n];return b.decode()
def body(s):return s[s.index('void main(){')+len('void main(){'):s.rindex('}')]
def fun(s,marker):
 p=s.index(marker);a=s.index('{',p);b=s.index('}',a)+1
 return s[p:b]
def tr(s):
 s=re.sub(r'\bvec([234])\b',r'float\1',s)
 s=re.sub(r'(?<![A-Za-z0-9_])(?:[0-9]+\.[0-9]*|\.[0-9]+)(?:e[+-]?[0-9]+)?(?![A-Za-z0-9_])',lambda m:m.group(0)+'f',s,flags=re.I)
 return s
def change(s,a,b):
 assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
gv=tr(body(read('garden.vert.glsl')));mv=tr(body(read('manta.vert.glsl')))
gv=change(gv,'gl_Position=projectionMatrix*viewMatrix*float4(v,1.f);','float4 glPosition=projectionMatrix*viewMatrix*float4(v,1.f);')
mv=change(mv,'gl_Position=projectionMatrix*viewMatrix*float4(v,1.f);','float4 glPosition=projectionMatrix*viewMatrix*float4(v,1.f);')
gf=tr(body(read('garden.frag.glsl')));mf=tr(body(read('manta.frag.glsl')))
for name in ['gf','mf']:
 s=globals()[name]
 s=change(s,'cross(dFdx(v),dFdy(v))','cross(dfdx(v),-dfdy(v))')
 s=change(s,'filteredSun(v)','filteredSun(v,src,tideMap)')
 s=change(s,'gl_FragColor=sRGBTransferEOTF(','return sRGBTransferEOTF(')
 s=change(s,'distance(v,cameraPosition)),1.f)','distance(v,cameraPosition),src),1.f)') if name=='mf' else change(s,'fogCity(tint,d)','fogCity(tint,d,src)')
 globals()[name]=s
f=read('garden.frag.glsl')
water=tr(fun(f,'vec3 waterPattern('));water=change(water,'float3 waterPattern(float2 point)','float3 waterPattern(float2 point,constant CityReefGardenUniform& src,texture2d<float> tideMap)')
water=water.replace('tideTime','src.eyeTide.w').replace('texture2D(tideMap,','tideMap.sample(reefGardenTideSampler,')
sun=tr(fun(f,'float filteredSun('));sun=change(sun,'float filteredSun(float3 world)','float filteredSun(float3 world,constant CityReefGardenUniform& src,texture2d<float> tideMap)')
sun=change(sun,'waterPattern(world.xz-world.y*float2(.52f,-.22f))','waterPattern(world.xz-world.y*float2(.52f,-.22f),src,tideMap)')
fog=tr(fun(f,'vec3 fogCity('));fog=change(fog,'float3 fogCity(float3 c, float range)','float3 fogCity(float3 c,float range,constant CityReefGardenUniform& src)')
fog=fog.replace('storm.z','src.reachStorm.y').replace('reach*','src.reachStorm.x*').replace('haze','src.hazeAbyss.xyz').replace('abyss','src.hazeAbyss.w')
header='''// Exact original source 9c9b6057e748332cb172de3b7a96a4158debb9c6.
// Garden and original islands.glb Manta opaque material source only.
// Existing shared authenticated tide texture; no new light/texture/refraction pass.
// Source token qualification, not Apple SDK/GPU execution evidence.
#include <metal_stdlib>
using namespace metal;
struct CityReefGardenUniform {
    float4x4 viewMatrix,glProjection;
    float4 eyeTide,hazeAbyss,accentChoir,sonar,reachStorm;
};
struct ReefGardenVertex {
    float3 position [[attribute(0)]];
    uchar4 tone [[attribute(1)]];
};
struct ReefMantaVertex {
    float3 position [[attribute(0)]];
    float4 color [[attribute(1)]]; // exact ushort4Normalized source attribute
};
struct ReefGardenVarying {
    float4 position [[position]];
    float3 world,paint;
    float neon,ring;
};
struct ReefMantaVarying {
    float4 position [[position]];
    float3 world,hue;
    float glint;
};
constexpr sampler reefGardenTideSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
static float4 sRGBTransferEOTF(float4 c){
    // Exact Three r187 colorspace_pars_fragment.glsl source branch.
    return float4(select(pow(c.rgb*.9478672986f+float3(.0521327014f),float3(2.4f)),c.rgb*.0773993808f,c.rgb<=float3(.04045f)),c.a);
}
// BEGIN original waterPattern
'''
mid1='''// END original waterPattern
// BEGIN original filteredSun
'''
mid2='''// END original filteredSun
// BEGIN original fogCity
'''
gvh='''// END original fogCity
vertex ReefGardenVarying cityReefGardenVertex(ReefGardenVertex in [[stage_in]],uint instanceID [[instance_id]],
    constant CityReefGardenUniform& src [[buffer(1)]],device const float4x4* matrices [[buffer(2)]]) {
    const float4x4 instanceMatrix=matrices[instanceID],projectionMatrix=src.glProjection,viewMatrix=src.viewMatrix;
    const float3 position=in.position;
    const float4 tone=float4(in.tone),sonar=src.sonar;
    const float tideTime=src.eyeTide.w;
    float3 v,paint;float neon,ring;
    // BEGIN garden vertex body
'''
gfh='''    // END garden vertex body
    ReefGardenVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.world=v;out.paint=paint;out.neon=neon;out.ring=ring;return out;
}
fragment float4 cityReefGardenFragment(ReefGardenVarying in [[stage_in]],
    constant CityReefGardenUniform& src [[buffer(1)]],texture2d<float> tideMap [[texture(0)]]) {
    const float3 v=in.world,paint=in.paint,cameraPosition=src.eyeTide.xyz,accent=src.accentChoir.xyz;
    const float neon=in.neon,ring=in.ring;
    // GLSL framebuffer upward dFdy -> negate Metal downward derivative.
    // BEGIN garden fragment body
'''
mvh='''    // END garden fragment body
}
vertex ReefMantaVarying cityReefMantaVertex(ReefMantaVertex in [[stage_in]],uint instanceID [[instance_id]],
    constant CityReefGardenUniform& src [[buffer(1)]],device const float4x4* matrices [[buffer(2)]]) {
    const float4x4 instanceMatrix=matrices[instanceID],projectionMatrix=src.glProjection,viewMatrix=src.viewMatrix;
    const float3 position=in.position;const float4 color=in.color;
    const float tideTime=src.eyeTide.w,choirChord=src.accentChoir.w;
    float3 v,hue;float glint;
    // BEGIN manta vertex body
'''
mfh='''    // END manta vertex body
    ReefMantaVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.world=v;out.hue=hue;out.glint=glint;return out;
}
fragment float4 cityReefMantaFragment(ReefMantaVarying in [[stage_in]],
    constant CityReefGardenUniform& src [[buffer(1)]],texture2d<float> tideMap [[texture(0)]]) {
    const float3 v=in.world,hue=in.hue,cameraPosition=src.eyeTide.xyz,accent=src.accentChoir.xyz;
    const float glint=in.glint,choirChord=src.accentChoir.w;
    // BEGIN manta fragment body
'''
end='''    // END manta fragment body
}
'''
msl=header+water+'\n'+mid1+sun+'\n'+mid2+fog+'\n'+gvh+gv+'\n'+gfh+gf+'\n'+mvh+mv+'\n'+mfh+mf+'\n'+end
(D/'CityReefGardenManta.metal').write_text(msl)
print('GENERATED_SOURCE_GARDEN_MANTA_METAL',len(msl.encode()),hashlib.sha256(msl.encode()).hexdigest())
