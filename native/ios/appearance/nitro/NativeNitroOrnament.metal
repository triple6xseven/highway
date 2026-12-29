// Original ornament-only branch of src/effects.js, for the existing pooled spark
// pass. No vertex/index buffer generation, owner, or render pipeline is installed.
#include <metal_stdlib>
using namespace metal;
namespace highway_nitro {
inline float distanceToGlyph(uint shape, float2 p) {
    float2 a = abs(p);
    if (shape == 1) return abs(length(p) - .60f) - .085f;
    if (shape == 2) {
        float2 q = float2(a.x, p.y);
        float fore = length((q - float2(.36f,.20f)) * float2(1.05f,1.21f)) - .36f;
        float hind = length((q - float2(.29f,-.29f)) * float2(1.37f,1.19f)) - .29f;
        return min(min(fore,hind), max(a.x - .075f, a.y - .46f));
    }
    if (shape == 3) {
        float top = length(float2(a.x-.255f,p.y-.25f))-.342f;
        float point = max(p.y-.20f,max(-p.y-.69f,a.x-(p.y+.69f)*.59f));
        return min(top, point);
    }
    return max(a.x,a.y)+2.78f*min(a.x,a.y)-.77f;
}
inline float coverage(uint shape, float2 uv, float distance, float width) {
    const float aa = clamp(width * .62f, .023f, .20f);
    float mask = 1.f - smoothstep(-aa,aa,distance);
    if (shape == 1) mask = max(mask, .78f*(1.f-smoothstep(.085f,.20f,length(uv-float2(-.26f,.37f)))));
    return mask;
}
}
// Caller selects original emberStreak instead for shape 0. Keep depth test,
// additive RGB, zero alpha and existing batch; positions/tint come from owner.
struct HighwayNitroOrnamentVaryings { float4 position [[position]]; float2 uv; float3 tint; };
fragment float4 highwayNitroOrnament(HighwayNitroOrnamentVaryings f [[stage_in]], constant uint &shape [[buffer(0)]]) {
    if (shape < 1 || shape > 4) return float4(0.f);
    float d = highway_nitro::distanceToGlyph(shape, f.uv);
    return float4(f.tint * highway_nitro::coverage(shape,f.uv,d,fwidth(d)), 0.f);
}
