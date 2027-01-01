#!/usr/bin/env python3
"""Translate actual captured original tide particulate GLSL source terms."""
import re,hashlib
from pathlib import Path
D=Path(__file__).resolve().parents[1]
pins={'plankton.vert.glsl':'103a8c72d25b84830db2b94bb37fbce0d90d9d6188f574e2f872d4a84d384c67','plankton.frag.glsl':'482a4246e5b14ca3099da684091687ec70d294a8de4f4e978990e36b15737c23','shafts.vert.glsl':'91e079b9550b87ba3eebe8491c65adc911d2c7b5ca950811952c6faf82f0affb','shafts.frag.glsl':'64b193c57a1324a5a700c0382914d6928db53dc6a3e18a4c3b1ba037fb2b1f1c'}
def body(n):
 b=(D/'captures'/n).read_bytes();assert hashlib.sha256(b).hexdigest()==pins[n]
 s=b.decode().split('void main(){',1)[1].rsplit('}',1)[0]
 s=re.sub(r'\bvec([234])\b',r'float\1',s)
 s=re.sub(r'(?<![A-Za-z0-9_])(?:[0-9]+\.[0-9]*|\.[0-9]+)(?:e[+-]?[0-9]+)?(?![A-Za-z0-9_])',lambda m:m.group(0)+'f',s,flags=re.I)
 return s
pv=body('plankton.vert.glsl').replace('gl_Position=','float4 glPosition=').replace('gl_PointSize=','float pointSize=')
pf=body('plankton.frag.glsl').replace('gl_PointCoord','pointCoord').replace('gl_FragColor=','return ')
sv=body('shafts.vert.glsl').replace('gl_Position=','float4 glPosition=').replace('gl_VertexID','vertexID')
sf=body('shafts.frag.glsl').replace('gl_FragColor=','return ')
header='''// Exact original tide.js source at 9c9b6057e748332cb172de3b7a96a4158debb9c6.
// Source-only candidate: no textures, no extra pass, no GPU qualification.
#include <metal_stdlib>
using namespace metal;
struct CityReefParticulateUniform {
    float4x4 viewMatrix,projectionMatrix;
    float4 eyeTide,resolutionDepthChoir,sonar;
};
struct ReefPlanktonVertex {
    float3 position [[attribute(0)]];
};
struct ReefShaftVertex {
    float3 position [[attribute(0)]];
    float2 uv [[attribute(1)]];
};
struct ReefPlanktonVarying {
    float4 position [[position]];
    float pointSize [[point_size]];
    float3 hue;
    float bubble;
};
struct ReefShaftVarying {
    float4 position [[position]];
    float2 tile;
    float strength;
};
vertex ReefPlanktonVarying cityReefPlanktonVertex(ReefPlanktonVertex in [[stage_in]],constant CityReefParticulateUniform& src [[buffer(1)]]){
    const float3 position=in.position,cameraPosition=src.eyeTide.xyz;
    const float tideTime=src.eyeTide.w,abyss=src.resolutionDepthChoir.z,choirChord=src.resolutionDepthChoir.w;
    const float4 sonar=src.sonar;
    const float2 resolution=src.resolutionDepthChoir.xy;
    const float4x4 viewMatrix=src.viewMatrix,projectionMatrix=src.projectionMatrix;
    float3 hue;float bubble;
    // BEGIN plankton vertex body
'''
pfh='''    // END plankton vertex body
    ReefPlanktonVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.pointSize=pointSize;out.hue=hue;out.bubble=bubble;return out;
}
fragment float4 cityReefPlanktonFragment(ReefPlanktonVarying in [[stage_in]],float2 pointCoord [[point_coord]]){
    const float3 hue=in.hue;const float bubble=in.bubble;
    // BEGIN plankton fragment body
'''
svh='''    // END plankton fragment body
}
vertex ReefShaftVarying cityReefShaftVertex(ReefShaftVertex in [[stage_in]],uint vertexID [[vertex_id]],
    constant CityReefParticulateUniform& src [[buffer(1)]]){
    const float3 position=in.position,cameraPosition=src.eyeTide.xyz;
    const float2 uv=in.uv;
    const float tideTime=src.eyeTide.w;
    const float4x4 viewMatrix=src.viewMatrix,projectionMatrix=src.projectionMatrix;
    float2 tile;float strength;
    // BEGIN shafts vertex body
'''
sfh='''    // END shafts vertex body
    ReefShaftVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.tile=tile;out.strength=strength;return out;
}
fragment float4 cityReefShaftFragment(ReefShaftVarying in [[stage_in]],constant CityReefParticulateUniform& src [[buffer(1)]]){
    const float2 tile=in.tile;const float strength=in.strength,abyss=src.resolutionDepthChoir.z;
    // BEGIN shafts fragment body
'''
end='''    // END shafts fragment body
}
'''
s=header+pv+'\n'+pfh+pf+'\n'+svh+sv+'\n'+sfh+sf+'\n'+end
(D/'CityReefParticulate.metal').write_text(s)
print('REEF_PARTICULATE_MSL_GENERATED',len(s.encode()),hashlib.sha256(s.encode()).hexdigest())
