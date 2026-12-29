#include "../VinylProjection.metal"
struct VinylProbe {float4 p,q;};
kernel void verifyVinylProjection(device const VinylProbe *in [[buffer(0)]],device float4 *out [[buffer(1)]],uint i [[thread_position_in_grid]]) {
    float4 p=in[i].p, q=in[i].q;
    float3 base=float3(.11f,.42f,.67f),relief=float3(1);
    float4 uv=float4(-9);
    if(highwayVinylEligible(q.w,p.xy,p.z,false)) {
        uv=float4(highwayVinylUV(p.xy,q.xyz),1,1);
        const float4 ink=float4(.8f,.24f,.63f,.73f);
        base=highwayVinylBlend(base,ink,p.w);
        relief=highwayVinylRelief(relief,ink.w);
    }
    out[2*i]=uv;out[2*i+1]=float4(base,relief.x);
}

// Exercise the actual bound sRGB texture, not only analytical input constants.
kernel void verifyVinylAtlas(texture2d<float> atlas [[texture(0)]],device float4 *result [[buffer(0)]]) {
    constexpr sampler samp(address::clamp_to_edge,filter::nearest,mip_filter::none);
    // Flank UV (0.5, 64.5/512), interior of the source fixture's opaque disc.
    float2 panel=float2(-1,1.28f-1.2f*(64.5f/128.f));
    float3 printPanel=float3(0,0,0),base=float3(0),relief=float3(1);
    highwayVinylApply(atlas,samp,1,panel,printPanel,.4f,1,false,base,relief);
    result[0]=float4(base,relief.x);
    base=float3(.1f,.2f,.3f);relief=float3(1);
    highwayVinylApply(atlas,samp,1,panel,printPanel,.4f,1,true,base,relief);
    result[1]=float4(base,relief.x);
}
