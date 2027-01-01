#include <metal_stdlib>
using namespace metal;
// Exact active original route==2 early return from touge-sky.js classic.
// Shared original road/halo/ridge primitives are supplied by existing
// SaffronScene.metallib; no Saffron geometry or palette is used for Foxfire.
struct SceneU {
    float4x4 vp;
    float4 centerDepth,eyeRange,tintAngle,lowClock,highHeight;
};
struct SkyOut {float4 position [[position]];float3 ray;};
static inline float3 foxSRGBEOTF(float3 c) {
    return select(pow(max(c*.9478672986+float3(.0521327014),float3(0)),float3(2.4)),c*.0773993808,c<=float3(.04045));
}
static inline float foxHash(float2 p){float3 a=fract(float3(p.x,p.y,p.x)*float3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
constexpr sampler foxRoughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
fragment float4 foxfireSkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]],texture2d<float> rough [[texture(0)]]) {
    const float3 r=normalize(in.ray);
    const float y=max(0.,r.y),clock=u.lowClock.w;
    const float2 st=float2(atan2(r.x,-r.z)*.15915494,r.y);
    const float wind=rough.sample(foxRoughSampler,float2(4.*st.x+clock*.0006,2.4*r.y)).g;
    const float lee=smoothstep(-.68,.94,dot(r.xz,float2(.65,-.76)));
    const float3 horizon=mix(float3(.23,.36,.39),u.lowClock.xyz,.12+.30*lee);
    float3 sky=mix(horizon,float3(.225,.179,.335),smoothstep(-.04,.36,r.y));
    sky=mix(sky,u.highHeight.xyz,smoothstep(.15,.80,y));
    const float bank=r.y-.125-.055*r.x+.034*(wind-.5);
    sky+=float3(.072,.129,.107)*(1.-smoothstep(.01,.12,abs(bank)))*lee*(.48+.52*wind);
    const float2 cell=st*float2(240.,42.);
    const float seed=foxHash(floor(cell));
    const float star=1.-smoothstep(.05,.24,length(fract(cell)-.5));
    sky+=float3(.36,.36,.42)*star*step(.977,seed)*smoothstep(.17,.43,y);
    const float3 pole=normalize(float3(.32,.276,-1.));
    const float d=distance(r,pole);
    sky+=float3(.107,.137,.129)*exp(-9.*d);
    const float lit=smoothstep(.059,.064,distance(r,normalize(float3(.346,.29,-1.))));
    const float3 moon=mix(float3(.29,.30,.39),float3(.96,.895,.72),lit);
    return float4(foxSRGBEOTF(mix(sky,moon,1.-smoothstep(.057,.061,d))),1);
}
