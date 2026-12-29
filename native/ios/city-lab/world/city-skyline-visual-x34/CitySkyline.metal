// Original City distantCity, source 9c9b6057/Three r187.
// GLSL 1d5354bafa81758f374ef6d493191a382a01d4679efda2fab4df439264e6b455 / 51f40f5de8ff51a99ac79c0a42309e085c805a562d48e80f63a3e0dd1861c9bf. CPU/source proof, no Apple driver claim.
#include <metal_stdlib>
using namespace metal;
struct CitySkylineUniforms {float4x4 projection,view;float4 eye,zenith,haze,accent,range;};
struct CitySkylineInstance {float4 scale,center;};
struct CitySkylineVarying {float4 position [[position]];float3 world,normal;};
inline float skylineSRGB(float x){return x<=0.04045f?x*0.0773993808f:pow(x*0.9478672986f+0.0521327014f,2.4f);}
float coverageThreshold(float2 glFragCoord){
    return fract(52.982f*fract(dot(glFragCoord,float2(.06711056f,.00583715f))));
  }
bool dissolve(float distanceM,float start,float end,float2 glFragCoord){
    return distanceM>start && (distanceM>=end || smoothstep(start,end,distanceM)>coverageThreshold(glFragCoord));
  }
float3 skylinePaint(float3 n,float d,constant CitySkylineUniforms& u){
    float facing=.48f+.14f*n.z-.1f*n.x+.16f*n.y;
    float3 base=u.zenith.xyz*.62f+float3(.023f,.011f,.078f)+u.accent.xyz*.065f;
    return mix(base,u.haze.xyz,mix(facing,1.f,smoothstep(.59f*u.range.x,u.range.y,d)));
  }
vertex CitySkylineVarying citySkylineVertex(uint id [[vertex_id]],uint instanceID [[instance_id]],
        device const packed_float3* positions [[buffer(0)]],device const packed_float3* normals [[buffer(1)]],
        constant CitySkylineUniforms& u [[buffer(2)]],constant CitySkylineInstance* instances [[buffer(3)]]){
    CitySkylineVarying out;const CitySkylineInstance b=instances[instanceID];
    out.world=float3(positions[id])*b.scale.xyz+b.center.xyz;
    out.world.xz+=2160.f*floor((u.eye.xz-b.center.xz)/2160.f+0.5f);
    out.normal=float3(normals[id]);
    out.position=u.projection*u.view*float4(out.world,1.f);
    // Original WebGL clip converted to Metal's depth convention only.
    out.position.z=(out.position.z+out.position.w)*0.5f;return out;
}
fragment float4 citySkylineFragment(CitySkylineVarying in [[stage_in]],constant CitySkylineUniforms& u [[buffer(0)]]){
    float dist=length(in.world-u.eye.xyz);
    // OpenGL gl_FragCoord is lower left; Metal position is upper left.
    float2 glFragCoord=float2(in.position.x,u.range.w-in.position.y);
    if(dist<u.range.x*0.55f||dissolve(dist,0.76f*u.range.y,u.range.y,glFragCoord))discard_fragment();
    float3 c=mix(skylinePaint(in.normal,dist,u),u.haze.xyz,0.88f*u.range.z);
    return float4(skylineSRGB(c.x),skylineSRGB(c.y),skylineSRGB(c.z),1.f);
}
