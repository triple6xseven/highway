#include "../AfterglowLighting.metalh"
using namespace metal;
struct ProbeInput {float4 albedoRough, normalMetal, eyeAO, emissiveVisible;};
kernel void afterglowProbe(constant afterglow::Frame& frame [[buffer(0)]],
                           device const ProbeInput* input [[buffer(1)]],device float4* output [[buffer(2)]],
                           uint i [[thread_position_in_grid]]) {
    auto s=input[i];
    output[i]=float4(afterglow::shade(frame,s.albedoRough.xyz,s.normalMetal.xyz,s.eyeAO.xyz,
      s.albedoRough.w,s.normalMetal.w,s.eyeAO.w,s.emissiveVisible.w,s.emissiveVisible.xyz),1);
}
vertex float4 afterglowProbeVertex(uint i [[vertex_id]]) {
    constexpr float2 tri[3]={float2(-1,-1),float2(3,-1),float2(-1,3)};
    return float4(tri[i],0,1);
}
// Deliberately separates near-only, overlap, far-only and beyond the far band.
// Uses the same two live depth slices and compare sampler as receiver path.
fragment float4 afterglowProbeShadow(float4 pos [[position]],constant afterglow::Page* pages [[buffer(0)]],
                                    depth2d_array<float> atlas [[texture(0)]]) {
    uint i=uint(pos.x);float dist=(i==0)?10.f:((i==1)?38.f:((i==2)?50.f:180.f));
    return float4(afterglow::shadowVisibility(atlas,pages,3u,float3(0),dist,1.f));
}
