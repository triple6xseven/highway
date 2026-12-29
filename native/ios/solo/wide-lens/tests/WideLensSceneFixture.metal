#include <metal_stdlib>
using namespace metal
// Test-only original lens-wide-render.mjs plane fixture, not runtime geometry.
struct FixturePoint {float4 xyz; float4 color;};
struct FixtureVarying {float4 position [[position]];float4 color;};
vertex FixtureVarying wideFixtureVertex(uint id [[vertex_id]],uint instance [[instance_id]],
    constant FixturePoint* points [[buffer(0)]],constant float4x4& projection [[buffer(1)]]) {
    const float2 quad[6]={float2(-1,-1),float2(1,-1),float2(-1,1),float2(-1,1),float2(1,-1),float2(1,1)};
    FixturePoint point=points[instance];
    float4 world=point.xyz+float4(quad[id]*0.24f,0,0);
    return {projection*world,point.color};
}
fragment float4 wideFixtureFragment(FixtureVarying in [[stage_in]]) {return in.color;}
