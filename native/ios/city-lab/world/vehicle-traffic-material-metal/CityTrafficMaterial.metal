#include <metal_stdlib>
using namespace metal;
#define T3 float3
#include "TrafficMaterialCore.h"
#undef T3

struct TrafficVertex { packed_float3 p; uchar4 tint; };
static_assert(sizeof(TrafficVertex) == 16, "X28 traffic vertex ABI");
// All uniforms are display-space source colors, except for the returned
// linear fragment value. viewProjection is already in Metal clip space.
struct TrafficUniforms {
    float4x4 viewProjection;
    float4 eyeReach, zenithStorm, hazeAbyss, accent, palette[6];
};
static_assert(sizeof(TrafficUniforms) == 224, "traffic uniform ABI");
struct TrafficVaryings { float4 clip [[position]]; float3 v, paint; float lamp [[flat]]; };

vertex TrafficVaryings highwayCityTrafficVertex(uint vid [[vertex_id]], uint iid [[instance_id]],
        const device TrafficVertex* vertices [[buffer(0)]], constant float4x4* matrices [[buffer(1)]],
        constant TrafficUniforms& u [[buffer(2)]]) {
    const TrafficVertex vert=vertices[vid];
    const float3 p=float3(vert.p);
    const float4x4 model=matrices[iid];
    TrafficVaryings out;
    // The W channel carries metadata, not a perspective divisor.
    out.v=(model*float4(p,1.0f)).xyz;
    out.clip=u.viewProjection*float4(out.v,1.0f);
    const float mode=float(vert.tint.w);
    out.paint=trafficPaintInput(float3(vert.tint.xyz),mode,p.z,u.palette[uint(model[0].w)].xyz,model[1].w);
    out.lamp=mode==1.0f ? 0.0f : mode;
    return out;
}
fragment float4 highwayCityTrafficFragment(TrafficVaryings in [[stage_in]],constant TrafficUniforms& u [[buffer(2)]]) {
    // Match Three's derivative normal on a top-left-origin Metal viewport.
    const float3 n=normalize(cross(dfdx(in.v),-dfdy(in.v)));
    return float4(trafficSurface(in.v,n,in.paint,in.lamp,u.eyeReach.xyz,u.zenithStorm.xyz,
             u.hazeAbyss.xyz,u.accent.xyz,u.eyeReach.w,u.zenithStorm.w,u.hazeAbyss.w),1.0f);
}
