#!/usr/bin/env python3
"""Translate the actual captured original GLSL bodies, preserving source terms."""
from pathlib import Path
import hashlib,re
D=Path(__file__).resolve().parents[1]
pins={'medusa.vert.glsl':'769439ccf00365eee5364150f2bd2f34669156a352459e453ba9f7368b7b6e3f',
'medusa.frag.glsl':'d29e9df6958f82394404165b861d53b997d4bed498731d0eed6cdb3aa88f58e5',
'dust.vert.glsl':'57df59c5ede17755ed20ff6e5fb176bebbe0106b06ec73ad3cdf076e7b27d85a',
'dust.frag.glsl':'a78c9e5f1bbef9236c29dfa58118d4e0f4b17aa6056fa9658a62626141e334a3'}
def read(name):
 b=(D/'captures'/name).read_bytes();assert hashlib.sha256(b).hexdigest()==pins[name];return b.decode()
def body(s):
 a=s.index('void main(){')+len('void main(){');b=s.rindex('}');assert a<b
 return s[a:b]
def translate(s):
 s=re.sub(r'\bvec([234])\b',r'float\1',s)
 s=re.sub(r'(?<![A-Za-z0-9_])(?:[0-9]+\.[0-9]*|\.[0-9]+)(?:e[+-]?[0-9]+)?(?![A-Za-z0-9_])',lambda m:m.group(0)+'f',s,flags=re.I)
 return s
def change(s,a,b):
 assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
mv=translate(body(read('medusa.vert.glsl')))
mv=change(mv,'mat3(instanceMatrix)*n','float3x3(instanceMatrix[0].xyz,instanceMatrix[1].xyz,instanceMatrix[2].xyz)*n')
mv=change(mv,'gl_Position=projectionMatrix*mv;','float4 glPosition=projectionMatrix*mv;')
mf0=read('medusa.frag.glsl');a=mf0.index('float wire(');b=mf0.index('void main(){',a)
wire=translate(mf0[a:b])
mf=translate(body(mf0))
mf=change(mf,'gl_FrontFacing','frontFacing')
mf=change(mf,'gl_FragColor=float4(light,alpha)*pigment.z;','return float4(light,alpha)*pigment.z;')
dv=translate(body(read('dust.vert.glsl')))
dv=change(dv,'mod(p.z-station,92.f)','sourceMod(p.z-station,92.f)')
dv=change(dv,'gl_PointSize=','float pointSize=')
dv=change(dv,'gl_Position=projectionMatrix*mv;','float4 glPosition=projectionMatrix*mv;')
df=translate(body(read('dust.frag.glsl')))
df=change(df,'gl_PointCoord','pointCoord')
df=change(df,'gl_FragColor=float4(mote.rgb,mote.a*glint);','return float4(mote.rgb,mote.a*glint);')
header='''// Exact original source 9c9b6057e748332cb172de3b7a96a4158debb9c6.
// Original wraiths.js 96c7f8f5ec0b7d60658d0a8852fdcbf01c8d25e89d32f074ac6b2a78caa27ab2.
// Keep original procedural surface, near/far geometry and dust point source.
// No new textures, passes, refraction or alternate material. Source shader
// semantics verified; Apple SDK/GPU execution remains unqualified.
#include <metal_stdlib>
using namespace metal;
struct CityReefWraithUniform {
    float4x4 modelView;
    float4x4 glProjection;
    float4 eyeClock;
    float4 originStrength;
    float4 parameters;
};
struct CityReefWraithVarying {
    float4 position [[position]];
    float2 coord;
    float4 pigment;
    float kind [[flat]];
    float edge;
};
struct CityReefWraithDustVarying {
    float4 position [[position]];
    float4 mote;
    float pointSize [[point_size]];
};
static inline float sourceMod(float x,float y){return x-y*floor(x/y);}
vertex CityReefWraithVarying cityReefWraithVertex(uint vertexID [[vertex_id]],uint instanceID [[instance_id]],
    device const float* vertices [[buffer(0)]],constant CityReefWraithUniform& src [[buffer(1)]],device const float4x4* matrices [[buffer(2)]]) {
    const uint base=vertexID*5;
    const float3 position=float3(vertices[base],vertices[base+1],vertices[base+2]);
    const float2 strand=float2(vertices[base+3],vertices[base+4]);
    const float4x4 instanceMatrix=matrices[instanceID];
    const float4x4 modelMatrix=float4x4(float4(1,0,0,0),float4(0,1,0,0),float4(0,0,1,0),float4(src.originStrength.xyz,1));
    const float4x4 modelViewMatrix=src.modelView,projectionMatrix=src.glProjection;
    const float3 cameraPosition=src.eyeClock.xyz;
    const float clock=src.eyeClock.w,strength=src.originStrength.w,farLimit=src.parameters.x;
    const float pi=3.14159265f;
    float kind,edge;float2 coord;float4 pigment;
    // BEGIN exact GLSL medusa vertex body
'''
middle='''    // END exact GLSL medusa vertex body
    CityReefWraithVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.coord=coord;out.pigment=pigment;out.kind=kind;out.edge=edge;
    return out;
}
// BEGIN exact GLSL wire helper
'''
fragHeader='''// END exact GLSL wire helper
fragment float4 cityReefWraithFragment(CityReefWraithVarying in [[stage_in]],bool frontFacing [[front_facing]]) {
    const float2 coord=in.coord;const float4 pigment=in.pigment;
    const float kind=in.kind,edge=in.edge;
    // BEGIN exact GLSL medusa fragment body
'''
dustHeader='''    // END exact GLSL medusa fragment body
}
vertex CityReefWraithDustVarying cityReefWraithDustVertex(uint vertexID [[vertex_id]],
    device const float* vertices [[buffer(0)]],constant CityReefWraithUniform& src [[buffer(1)]]) {
    const uint base=vertexID*3;
    const float3 position=float3(vertices[base],vertices[base+1],vertices[base+2]);
    const float4x4 modelViewMatrix=src.modelView,projectionMatrix=src.glProjection;
    const float clock=src.eyeClock.w,strength=src.originStrength.w,station=src.parameters.y;
    const float2 resolution=src.parameters.zw;
    float4 mote;
    // BEGIN exact GLSL dust vertex body
'''
dustFragHeader='''    // END exact GLSL dust vertex body
    CityReefWraithDustVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.mote=mote;out.pointSize=pointSize;return out;
}
fragment float4 cityReefWraithDustFragment(CityReefWraithDustVarying in [[stage_in]],float2 pointCoord [[point_coord]]) {
    const float4 mote=in.mote;
    // BEGIN exact GLSL dust fragment body
'''
end='''    // END exact GLSL dust fragment body
}
'''
msl=header+mv+'\n'+middle+wire+'\n'+fragHeader+mf+'\n'+dustHeader+dv+'\n'+dustFragHeader+df+'\n'+end
(D/'CityReefWraith.metal').write_text(msl)
print('GENERATED_SOURCE_WRAITH_METAL',len(msl.encode()),hashlib.sha256(msl.encode()).hexdigest())
