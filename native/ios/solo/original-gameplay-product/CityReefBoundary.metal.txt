// Exact source 9c9b6057e748332cb172de3b7a96a4158debb9c6,
// reef-boundary.js e59c0face..., ocean.js 0b2955de...
// Original transparent pressure meniscus: one double-sided, depth-tested,
// non-depth-writing indexed surface. No screen-space/refraction pass.
// Source scene target is linear, final lens sRGB-converts. The existing
// Metal shared sRGB attachment performs its linear-light blend and OETF.
// Real raster/Apple GPU parity remains a separate qualification.
#include <metal_stdlib>
using namespace metal;
struct CityReefBoundaryUniform {
    float4x4 glClipFromWorld;
    float4 eyeTide;
    float4 origin;
};
struct CityReefBoundaryVarying {
    float4 position [[position]];
    float3 world;
    float2 uvWall;
};
constexpr sampler reefTideSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
static float3 waterPattern(float2 point,float tideTime,texture2d<float> tideMap){
    float2 current=float2(.007f,-.009f)*tideTime;
    float2 st=point/45.f;
    float2 move=.019f*float2(sin(st.y*12.56637f+1.23f*tideTime),cos(st.x*12.56637f+tideTime));
    float3 wide=tideMap.sample(reefTideSampler,point.yx/30.f+move-current).rgb;
    float3 fine=tideMap.sample(reefTideSampler,st+current+.041f*wide.gb-move.yx).rgb;
    return fine*(.73f+.43f*wide.g)+wide*.36f;
}
vertex CityReefBoundaryVarying cityReefBoundaryVertex(uint vertexID [[vertex_id]],
    device const float4* vertices [[buffer(0)]],constant CityReefBoundaryUniform& src [[buffer(1)]]){
    const float4 vert=vertices[vertexID];
    CityReefBoundaryVarying result;
    result.world=vert.xyz+src.origin.xyz;
    result.uvWall=float2(vert.w,vert.y);
    result.position=src.glClipFromWorld*float4(result.world,1.f);
    result.position.z=.5f*(result.position.z+result.position.w);
    return result;
}
fragment float4 cityReefBoundaryFragment(CityReefBoundaryVarying in [[stage_in]],
    constant CityReefBoundaryUniform& src [[buffer(1)]],texture2d<float> tideMap [[texture(0)]]){
    float3 v=in.world;
    float2 uvWall=in.uvWall;
    float d=distance(v,src.eyeTide.xyz);
    if(d>179.f)discard_fragment();
    float t=src.eyeTide.w,s=uvWall.x,y=uvWall.y;
    float crest=40.f+1.2f*sin(s*.073f+t*.71f)+.73f*sin(s*.181f-t*.92f);
    if(y>crest)discard_fragment();
    float3 wave=waterPattern(float2(s+.89f*y,y*.73f),src.eyeTide.w,tideMap);
    float seam=pow(max(0.f,cos(s*.41f+sin(y*.19f+t*.64f)*.63f+t*.44f)),11.f);
    float foam=(1.f-smoothstep(.0f,1.9f,crest-y))*.64f;
    float shore=exp(-abs(y-.21f)*1.12f)*(.47f+.55f*wave.g);
    float nearGate=smoothstep(.65f,3.8f,d);
    float fade=(1.f-smoothstep(102.f,179.f,d))*nearGate;
    float3 color=mix(float3(.052f,.31f,.52f),float3(.44f,.94f,1.f),clamp(wave.r*.76f+foam+shore*.52f,0.f,1.f));
    float stream=.52f+.48f*cos(s*.16f+y*.065f+t*.42f);
    color+=float3(.12f,.48f,.60f)*(seam+.39f*stream);
    float alpha=clamp(.39f+.26f*wave.r+.16f*seam+foam+.43f*shore,.0f,.93f)*fade;
    return float4(color,alpha);
}
