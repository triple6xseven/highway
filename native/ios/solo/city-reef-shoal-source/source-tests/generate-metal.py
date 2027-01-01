#!/usr/bin/env python3
"""Source material active branch (actual non-WHALE define), no GPU proof."""
import re,hashlib
from pathlib import Path
D=Path(__file__).resolve().parents[1]
pins={'shoal.vert.glsl':'3110a87dfbb2b6c6bca1c80e8a391902588c70a1522460ff87b9306e94b3cdba','shoal.frag.glsl':'ba281d08b1e5ae50b5cc6c49b9ece19744727ea268f387734ee97f7b41ccdc69'}
def body(n):
 b=(D/'captures'/n).read_bytes();assert hashlib.sha256(b).hexdigest()==pins[n]
 s=b.decode().split('void main(){',1)[1].rsplit('}',1)[0]
 # Exact original material defines {}: inactive WHALE branch never used.
 s=re.sub(r'#ifdef WHALE(.*?)#else(.*?)#endif',lambda q:q.group(2),s,flags=re.S)
 s=re.sub(r'#ifdef WHALE.*?#endif','',s,flags=re.S)
 s=re.sub(r'\bvec([234])\b',r'float\1',s)
 s=re.sub(r'(?<![A-Za-z0-9_])(?:[0-9]+\.[0-9]*|\.[0-9]+)(?:e[+-]?[0-9]+)?(?![A-Za-z0-9_])',lambda m:m.group(0)+'f',s,flags=re.I)
 return s
v=body('shoal.vert.glsl').replace('gl_InstanceID','instanceID').replace('gl_Position=','float4 glPosition=')
f=body('shoal.frag.glsl').replace('discard;','discard_fragment();').replace('gl_FragColor=','return ')
header='''// Exact original non-WHALE small reef fish source at 9c9b6057e748332cb172de3b7a96a4158debb9c6.
// Source-only MSL candidate, no texture, pass, Apple GPU or live order claim.
#include <metal_stdlib>
using namespace metal;
struct CityReefShoalUniform {
    float4x4 modelViewMatrix,projectionMatrix;
    float4 clockDepth;
};
struct ReefShoalVertex {
    float3 position [[attribute(0)]];
    float2 uv [[attribute(1)]];
    float3 pigment [[attribute(2)]];
};
struct ReefShoalVarying {
    float4 position [[position]];
    float3 vPaint,local;
    float2 skin;
    float horizonFade;
};
static float4 sRGBTransferEOTF(float4 c){
    // Exact Three r187 source branch.
    return float4(select(pow(c.rgb*.9478672986f+float3(.0521327014f),float3(2.4f)),c.rgb*.0773993808f,c.rgb<=float3(.04045f)),c.a);
}
vertex ReefShoalVarying cityReefShoalVertex(ReefShoalVertex in [[stage_in]],uint instanceID [[instance_id]],
    constant CityReefShoalUniform& src [[buffer(1)]],device const float4x4* matrices [[buffer(2)]]){
    const float clock=src.clockDepth.x,depthMix=src.clockDepth.y;
    const float4x4 modelViewMatrix=src.modelViewMatrix,projectionMatrix=src.projectionMatrix,instanceMatrix=matrices[instanceID];
    const float3 position=in.position,pigment=in.pigment;
    const float2 uv=in.uv;
    float3 vPaint,local;float2 skin;float horizonFade;
    // BEGIN shoal vertex body
'''
mid='''    // END shoal vertex body
    ReefShoalVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.vPaint=vPaint;out.local=local;out.skin=skin;out.horizonFade=horizonFade;return out;
}
fragment float4 cityReefShoalFragment(ReefShoalVarying in [[stage_in]]){
    const float3 vPaint=in.vPaint;const float horizonFade=in.horizonFade;
    // BEGIN shoal fragment body
'''
end='''    // END shoal fragment body
}
'''
s=header+v+'\n'+mid+f+'\n'+end
(D/'CityReefShoal.metal').write_text(s)
print('SHOAL_SOURCE_METAL_GENERATED',len(s.encode()),hashlib.sha256(s.encode()).hexdigest())
