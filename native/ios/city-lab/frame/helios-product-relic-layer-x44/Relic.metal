#include <metal_stdlib>
using namespace metal;

// Original Three r187 extruded badge, per-vertex linear colors from its
// MeshBasicMaterial(vertexColors:true). Original source fog near1600/far2000
// cannot affect any fragment of the separately checked <=1000 far clips.
// White base material, no tone mapping, opacity1. The caller's sRGB color
// attachment performs the single display transfer; no double decode.
struct RelicVaryingX44 {float4 position [[position]];float3 color;};
vertex RelicVaryingX44 cityX44RelicVertex(uint vid [[vertex_id]],uint iid [[instance_id]],
        device const packed_float3* xyz [[buffer(0)]],device const packed_float3* tint [[buffer(1)]],
        constant float4x4* transforms [[buffer(2)]],constant float4x4& projection [[buffer(3)]],constant float4x4& view [[buffer(4)]]) {
    float4 p=projection*(view*(transforms[iid]*float4(float3(xyz[vid]),1.f)));
    p.z=(p.z+p.w)*.5f;
    float3 color=float3(tint[vid]);
    return {p,color};
}
fragment float4 cityX44RelicFragment(RelicVaryingX44 in [[stage_in]]) {return float4(in.color,1.f);}
