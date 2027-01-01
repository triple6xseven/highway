#include <metal_stdlib>
using namespace metal;
vertex float4 shoalControlVertex(uint id [[vertex_id]],constant float4& info [[buffer(0)]]) {
    const float2 p[3]={float2(-1,-1),float2(3,-1),float2(-1,3)};
    return float4(p[id],info.x,1);
}
fragment float4 shoalControlFragment(constant float4& ink [[buffer(0)]]) {
    return ink;
}
