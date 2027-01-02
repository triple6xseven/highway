#include <metal_stdlib>
using namespace metal;

// Authored tag4 quad packet + exact source Glyph UV/pitch/ink branch from
// cars.js, for the current City shader's original GL clip convention.
// Same old body model/view uniform, no alteration of body/optics/stripe.
struct OriginalPlateVertex {float4 position,normal,finish;};
struct OriginalPlateUniforms {float4x4 viewProjection,model;float4 eyeBrake,paint,rim;};
struct OriginalPlateGlyphs {float4 s0,s1,info;};
struct OriginalPlateOut {float4 position [[position]];float2 panel;};
vertex OriginalPlateOut zxcOriginalPlateVertex(uint id [[vertex_id]],const device OriginalPlateVertex* vertices [[buffer(0)]],constant OriginalPlateUniforms& u [[buffer(1)]],constant OriginalPlateGlyphs& g [[buffer(2)]]){
    const OriginalPlateVertex v=vertices[id];float4 p=v.position;
    float length=g.info.x,pitch=min(.068f,.392f/max(1.f,length));
    p.x=v.finish.x<length ? (v.finish.x+v.finish.y-length*.5f)*pitch:0.f;
    OriginalPlateOut out;
    out.position=u.viewProjection*u.model*p;out.position.z=.5f*(out.position.z+out.position.w);
    uint slot=uint(v.finish.x);float glyph=slot<4 ? g.s0[slot]:g.s1[slot-4];
    float2 uv=mix(float2(.02f,.035f),float2(.98f,.965f),v.finish.yz);
    out.panel=(float2(fmod(glyph,16.f),floor(glyph/16.f))+uv)/float2(16.f,8.f);
    return out;
}
fragment float4 zxcOriginalPlateFragment(OriginalPlateOut in [[stage_in]],texture2d<float> atlas [[texture(0)]],sampler plateSampler [[sampler(0)]]){
    // Original plate glyph coat.a=-1: source reflection term is zero,
    // the already authenticated Canvas alpha is sampled from R8 exactly.
    float ink=smoothstep(.15f,.79f,atlas.sample(plateSampler,in.panel).r);
    return float4(mix(float3(1.f,.865f,.68f),float3(.004f,.002f,.014f),ink),1.f);
}
