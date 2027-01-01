#include <metal_stdlib>
using namespace metal;
#define P2 float2
#define P3 float3
constexpr sampler parkedTideSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
#define PARKED_REEF
#define PARKED_TEX_DECL texture2d<float> tideMap
#define PARKED_RGB(t,uv) t.sample(parkedTideSampler,uv).rgb
#include "ParkedMaterialCoreCandidate.h"
#undef PARKED_RGB
#undef PARKED_TEX_DECL
#undef PARKED_REEF
#undef P2
#undef P3
struct ParkedVertex {packed_float3 p;uchar4 tint;};
static_assert(sizeof(ParkedVertex)==16,"original parked vertex ABI");
struct ParkedReefUniforms {float4x4 glClip;float4 eye,zenith,haze,accent,metrics,reef;};
static_assert(sizeof(ParkedReefUniforms)==160,"source clear reef facade uniform ABI");
struct ParkedVary {float4 position [[position]];float3 world,paint;float kind [[flat]];};
vertex ParkedVary highwayCityParkedReefVertex(uint vid [[vertex_id]],uint iid [[instance_id]],
        device const ParkedVertex *vertices [[buffer(0)]],constant float4x4 *rows [[buffer(1)]],constant ParkedReefUniforms &u [[buffer(2)]]) {
    const ParkedVertex vert=vertices[vid];ParkedVary out;
    out.world=(rows[iid]*float4(float3(vert.p),1.0f)).xyz;
    out.paint=float3(vert.tint.xyz)/255.0f;out.kind=float(vert.tint.w);
    out.position=u.glClip*float4(out.world,1.0f);
    // Same exact post-projection GL depth conversion as shared X30 layers.
    out.position.z=0.5f*(out.position.z+out.position.w);return out;
}
fragment float4 highwayCityParkedReefFragment(ParkedVary v [[stage_in]],constant ParkedReefUniforms& u [[buffer(2)]],texture2d<float> tideMap [[texture(0)]]) {
    const float d=length(v.world-u.eye.xyz),cutoff=v.kind<1.5f?u.metrics.y:0.88f*u.metrics.y;
    // Original gl_FragCoord origin is bottom-left; shared Metal target
    // uses top-left raster coordinates. Height is the exact target height.
    if(parkedDissolve(d,cutoff,float2(v.position.x,u.metrics.w-v.position.y)))discard_fragment();
    const float3 n=normalize(cross(dfdx(v.world),-dfdy(v.world)));
    return float4(parkedSurface(v.world,n,v.paint,v.kind,u.eye.xyz,u.zenith.xyz,u.haze.xyz,u.accent.xyz,u.metrics.x,u.metrics.y,u.metrics.z,u.reef.x,u.reef.z,tideMap),1.0f);
}
