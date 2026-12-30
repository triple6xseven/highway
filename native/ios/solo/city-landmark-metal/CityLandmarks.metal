#include <metal_stdlib>
using namespace metal;
struct X34BuildingVary {float4 position [[position]];float3 world,paint;float2 streetUV,tile;float kind [[flat]];};
struct X34BuildingUniform {float4x4 clip;float4 words[16];};
struct RailVertex {packed_float3 p;uchar4 tint;};
struct RailInstance {float4x4 transform;float4 color;};
struct RelicVertex {packed_float3 p;packed_float3 color;};
struct RelicVary {float4 position [[position]];float3 color;};
static_assert(sizeof(RailVertex)==16,"original carriage vertex layout");
static_assert(sizeof(RailInstance)==80,"bounded instance layout");
static_assert(sizeof(RelicVertex)==24,"original badge vertex and linear RGB");
vertex X34BuildingVary cityLandmarkRailVertex(uint id [[vertex_id]],uint instanceID [[instance_id]],
    device const RailVertex* v [[buffer(0)]],constant X34BuildingUniform& u [[buffer(1)]],constant RailInstance* instances [[buffer(3)]]) {
    const RailVertex a=v[id];const RailInstance r=instances[instanceID];
    float4 local=r.transform*float4(float3(a.p),1.f),gl=u.clip*local;
    uint corner=id%4;
    X34BuildingVary q;
    q.position=float4(gl.xy,(gl.z+gl.w)*.5f,gl.w);
    q.world=local.xyz;q.streetUV=local.xz;
    q.tile=float2(corner==1||corner==2 ? 1.f:0.f,corner>1 ? 1.f:0.f);
    q.kind=float(a.tint.w);
    q.paint=float3(a.tint.xyz)/255.f;
    if(q.kind==2.f)q.paint*=r.color.xyz; // Source color already linear, do not decode again.
    return q;
}
// Rail uses the EXISTING cityX34BuildingFragment in Buildings.metallib:
// kind 0 and 2, original dissolve, fog and sRGB transfer, exact shared textures.
vertex RelicVary cityLandmarkRelicVertex(uint id [[vertex_id]],uint instanceID [[instance_id]],
    device const RelicVertex* v [[buffer(0)]],constant float4x4& clip [[buffer(1)]],constant float4x4* transforms [[buffer(3)]]) {
    float4 gl=clip*transforms[instanceID]*float4(float3(v[id].p),1.f);
    return {float4(gl.xy,(gl.z+gl.w)*.5f,gl.w),float3(v[id].color)};
}
fragment float4 cityLandmarkRelicFragment(RelicVary v [[stage_in]]) {
    // Default Three NoToneMapping; MeshBasicMaterial white * linear color.
    // City fog begins at view depth 1600, beyond the qualified far=915.
    // BGRA8Unorm_srgb performs output conversion once, not twice.
    return float4(v.color,1.f);
}
