#include <metal_stdlib>
using namespace metal;
// Synthetic control markers, not original game assets or source gameplay.
// Same geometry/color/depth values as the actual original GLSL test harness.
vertex float4 reefWhaleControlVertex(uint id [[vertex_id]],constant float4& info [[buffer(0)]]) {
    const float2 p[3]={float2(-1.f,-1.f),float2(3.f,-1.f),float2(-1.f,3.f)};
    return float4(p[id],info.x,1.f);
}
fragment float4 reefWhaleControlFragment(constant float4& ink [[buffer(0)]]) { return ink; }
