#include <metal_stdlib>
using namespace metal;

// Optional helpers for the EXISTING non-instanced painted fragment path. Pass panel and coat
// alpha from that shader; printPanel is interpolated float3(position.z, abs(localNormal.yz)).
// Store straight-alpha texels in RGBA8Unorm_sRGB, row 0 at V=0, sampler clamp-to-edge.
// Sample before final environment/lighting, after stripe; never apply to stock wheels/optics.
static float2 highwayVinylUV(float2 panel, float3 printPanel) {
    float z = printPanel.x;
    if (printPanel.z > 0.63f && abs(z) > 1.86f) {
        return float2((z > 0.f ? 0.75f : 0.25f) + sign(z)*panel.x/4.64f,
                      0.875f + 0.125f*clamp((1.05f-panel.y)/0.97f,0.012f,0.988f));
    } else if (printPanel.y > 0.59f && panel.y > 0.33f) {
        return float2(0.5f+z/4.9f,0.6875f-0.375f*panel.x/2.36f);
    }
    return float2(0.5f-sign(panel.x)*z/4.9f,
                  (panel.x < 0.f ? 0.f : 0.25f)+0.25f*clamp((1.28f-panel.y)/1.2f,0.008f,0.992f));
}
static bool highwayVinylEligible(float inked,float2 panel,float coatAlpha,bool instanced) {
    return !instanced && inked > 0.5f && panel.y > 0.f && coatAlpha >= 0.f;
}
static float3 highwayVinylBlend(float3 base,float4 ink,float normalY) {
    return mix(base,ink.rgb*(0.64f+0.34f*abs(normalY)),ink.a);
}
static float3 highwayVinylRelief(float3 paintRelief,float inkAlpha) { return paintRelief*(1.f-inkAlpha); }

// Call after stripe and before environment lighting, with interpolated original local-space fields.
// The same compiled helper accepts ZXC's PERIOD_COAT "painted" panel and the legacy Kaido panel.
static void highwayVinylApply(texture2d<float> atlas, sampler printSampler,
                              float inked,float2 panel,float3 printPanel,float coatAlpha,float normalY,bool instanced,
                              thread float3& base,thread float3& paintRelief) {
    if (!highwayVinylEligible(inked,panel,coatAlpha,instanced)) return;
    float4 ink=atlas.sample(printSampler,highwayVinylUV(panel,printPanel));
    base=highwayVinylBlend(base,ink,normalY);
    paintRelief=highwayVinylRelief(paintRelief,ink.a);
}
