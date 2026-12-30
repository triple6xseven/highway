#include <metal_stdlib>
using namespace metal;
struct BiomeAirUniform {
    float4x4 view,projection;
    float4 eyeClock,phaseFlickerFade,shade;
};
struct BiomeAirPoint {
    float4 position [[position]];
    float size [[point_size]];
    float alpha;
};
inline float3 airMod(float3 x,float3 y){return x-y*floor(x/y);}
inline BiomeAirPoint airPoint(float3 seed,constant BiomeAirUniform& u){
    float clock=u.eyeClock.w,phase=u.phaseFlickerFade.x,flicker=u.phaseFlickerFade.y;
    float3 eye=u.eyeClock.xyz;
    float3 p=seed*float3(54.f,24.f,54.f)-float3(27.f,12.f,27.f);
    p.x+=sin(clock+seed.y*60.f)*1.6f;p.y+=phase;
    p=airMod(p-eye+float3(27.f,12.f,27.f),float3(54.f,24.f,54.f))-float3(27.f,12.f,27.f);
    BiomeAirPoint o;
    o.alpha=(1.f-smoothstep(8.f,12.f,abs(p.y)))*(1.f-smoothstep(16.f,26.f,length(p.xz)));
    float4 gl=u.projection*(u.view*float4(eye+p,1.f));
    o.position=float4(gl.xy,(gl.z+gl.w)*.5f,gl.w);
    if(flicker>0.f)o.alpha*=mix(1.f,.6f+.4f*sin(2.4f*clock+seed.x*50.f),flicker);
    o.size=clamp(mix(36.f,61.f,flicker)/max(1.f,gl.w),1.f,6.f);
    return o;
}
vertex BiomeAirPoint cityBiomeAirVertex(uint id [[vertex_id]],device const packed_float3* seed [[buffer(0)]],constant BiomeAirUniform& u [[buffer(1)]]) {
    return airPoint(float3(seed[id]),u);
}
struct BiomeAirFragmentInput{float4 position [[position]];float alpha;};
fragment float4 cityBiomeAirFragment(BiomeAirFragmentInput in [[stage_in]],float2 uv [[point_coord]],constant BiomeAirUniform& u [[buffer(1)]]) {
    return float4(u.shade.rgb,in.alpha*u.phaseFlickerFade.z*(1.f-smoothstep(.2f,.5f,length(uv-.5f))));
}
// Independent numeric test uses the same vertex calculation, never part of
// the shipped renderer. Output has a fixed two-float4 ABI.
kernel void cityBiomeAirProbe(device const packed_float3* seeds [[buffer(0)]],constant BiomeAirUniform& u [[buffer(1)]],device float4* output [[buffer(2)]],constant uint& count [[buffer(3)]],uint id [[thread_position_in_grid]]){
    if(id>=count)return;
    BiomeAirPoint p=airPoint(float3(seeds[id]),u);
    output[id*2]=p.position;output[id*2+1]=float4(p.alpha,p.size,0.f,0.f);
}
