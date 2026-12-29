#include <metal_stdlib>
using namespace metal;

// Transliteration of the exact LENS_OPTICS wide branch in src/lens-optics.js.
// The fullscreen triangle uses Metal's top-left texture convention. The
// original radial lookup is symmetric in y, so no extra flip in the mapping.
struct HighwayWideLensVaryings { float4 position [[position]]; float2 uv; };
vertex HighwayWideLensVaryings highwayWideLensVertex(uint id [[vertex_id]]) {
    const float2 p[3]={float2(-1,1),float2(-1,-3),float2(3,1)};
    float2 q=p[id];
    return {float4(q,0,1),float2((q.x+1)*0.5,(1-q.y)*0.5)};
}
fragment float4 highwayWideLensFragment(HighwayWideLensVaryings in [[stage_in]],
                 texture2d<float> scene [[texture(0)]],constant float4& sensorBarrel [[buffer(0)]]) {
    float2 p=(2.0f*in.uv-1.0f)*sensorBarrel.xy;
    float r2=dot(p,p), k=sensorBarrel.z;
    float scale=(1.0f-k)/(1.0f-k*r2);
    float2 uv=0.5f+(in.uv-0.5f)*scale;
    constexpr sampler linearSampler(coord::normalized,address::clamp_to_edge,filter::linear);
    // BGRA8Unorm_srgb decodes/filter/encodes via the Metal texture/target.
    // No tint, exposure, quality change, chromatic fringe or HUD sampling.
    return scene.sample(linearSampler,uv);
}
