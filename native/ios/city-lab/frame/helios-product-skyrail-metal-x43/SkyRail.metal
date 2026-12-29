#include <metal_stdlib>
using namespace metal;

// Exact dry+clear stock facadeMaterial(false,false) specialization of
// SkyRailVertex/Fragment.glsl (X42 source hashes retained by leaf loader).
// Original mesh contains only kind 0 and 2, checked before GPU allocation.
// NO support for PC surface, storm/squall, abyss/tide texture, other kinds.
struct RailVaryingX43 {
    float4 position [[position]];
    float3 world;
    float3 paint;
    float kind [[flat]];
};
vertex RailVaryingX43 cityX43SkyRailVertex(uint vid [[vertex_id]],uint iid [[instance_id]],
        device const packed_float3* xyz [[buffer(0)]],device const uchar4* tint [[buffer(1)]],
        constant float4* instances [[buffer(2)]],constant float4x4& projection [[buffer(3)]],
        constant float4x4& view [[buffer(4)]]) {
    uint i=iid*5;
    float4 local=float4x4(instances[i],instances[i+1],instances[i+2],instances[i+3])*float4(float3(xyz[vid]),1);
    float4 clip=projection*(view*local);
    clip.z=(clip.z+clip.w)*.5f; // GL to Metal clip depth ONLY
    float4 src=float4(tint[vid]);
    float3 paint=src.rgb/255.f;
    if(src.w==2.f)paint*=instances[i+4].rgb; // already linear source color words
    return {clip,local.xyz,paint,src.w};
}
inline float3 railEOTFX43(float3 rgb){
    return select(pow(rgb*.9478672986f+.0521327014f,float3(2.4f)),rgb*.0773993808f,rgb<=.04045f);
}
fragment float4 cityX43SkyRailFragment(RailVaryingX43 in [[stage_in]],constant float4* u [[buffer(0)]]) {
    float3 v=in.world,eye=u[0].xyz,zenith=u[1].xyz,haze=u[2].xyz;
    float reach=u[3].x,horizonRange=u[3].y;
    float dist=length(v-eye);
    // GLSL dFdy is upward in framebuffer coordinates. Metal screen Y faces
    // downward; negate its derivative, not the normal for backfaces.
    float3 n=normalize(cross(dfdx(v),-dfdy(v)));
    bool solid=in.kind<1.5f;
    float cutoff=solid?reach:.88f*reach;
    float2 glFrag=float2(in.position.x,u[0].w-in.position.y);
    float threshold=fract(52.982f*fract(dot(glFrag,float2(.06711056f,.00583715f))));
    if(dist>cutoff*.76f && (dist>=cutoff || smoothstep(cutoff*.76f,cutoff,dist)>threshold))discard_fragment();
    float3 color=in.paint;
    if(in.kind<.5f)color*=.54f+.3f*n.y+.18f*n.z-.12f*n.x;
    else color*=1.22f;
    float facing=.48f+.14f*n.z-.1f*n.x+.16f*n.y;
    float3 base=zenith*.62f+float3(.023f,.011f,.078f)+u[4].xyz*.065f;
    float3 silhouette=solid?mix(base,haze,mix(facing,1.f,smoothstep(.59f*reach,horizonRange,dist))):haze;
    float3 lit=mix(color,silhouette,smoothstep(reach*.22f,cutoff*.94f,dist));
    // The original fragment explicitly outputs sRGBTransferEOTF(lit).
    // Attachment applies exactly one sRGB OETF; no double instance decode.
    return float4(railEOTFX43(lit),1.f);
}
