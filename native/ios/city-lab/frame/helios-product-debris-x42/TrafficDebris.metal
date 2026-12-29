#include <metal_stdlib>
using namespace metal;

// Exact source IcosahedronGeometry position stream and original Three
// white MeshBasicMaterial times the actual linear instanceColor. The
// validated source projection clips before City's first fog sample (1600).
// Stock renderer uses no tone mapping; sRGB transfer occurs once at the
// caller's BGRA8Unorm_srgb attachment, not in this fragment function.
struct DebrisVaryingX42 { float4 position [[position]]; float3 color; };
vertex DebrisVaryingX42 highwayCityDebrisVertexX42(uint vid [[vertex_id]],uint iid [[instance_id]],
    device const packed_float3* xyz [[buffer(0)]],constant float4* instance [[buffer(1)]],
    constant float4x4& projection [[buffer(2)]],constant float4x4& view [[buffer(3)]]) {
    uint i=iid*5;
    float4x4 world=float4x4(instance[i],instance[i+1],instance[i+2],instance[i+3]);
    float4 p=projection*(view*(world*float4(float3(xyz[vid]),1)));
    p.z=(p.z+p.w)*0.5;
    return {p,instance[i+4].xyz};
}
fragment float4 highwayCityDebrisFragmentX42(DebrisVaryingX42 in [[stage_in]]) {
    return float4(in.color,1);
}
