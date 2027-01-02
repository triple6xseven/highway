#include <metal_stdlib>
using namespace metal;
// Original touge-sky.js route 3 `pearl()` branch for stock clear rendering.
// This candidate explicitly uses original stock pcAerialFx=0; the PC cloud
// canopy, other weather and post effects are not qualified by this shader.
// Existing Canyon body and shared Saffron road/ridge/halo code remain intact.
struct SceneU {float4x4 vp;float4 centerDepth,eyeRange,tintAngle,lowClock,highHeight;};
struct SkyOut {float4 position [[position]];float3 ray;};
constexpr sampler pearlRoughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
static inline float3 pearlSRGBEOTF(float3 c){return select(pow(max(c*.9478672986+float3(.0521327014),float3(0)),float3(2.4)),c*.0773993808,c<=float3(.04045));}
fragment float4 pearlSkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]],texture2d<float> rough [[texture(0)]]) {
    float3 r=normalize(in.ray),sun=normalize(float3(.48,.16,-1.));
    float dawn=smoothstep(-.76,.97,dot(r.xz,sun.xz));
    float air=smoothstep(-.04,.59,r.y);
    float3 sea=mix(float3(.53,.69,.76),u.lowClock.xyz,dawn*.83);
    float3 sky=mix(sea,u.highHeight.xyz,air);
    float grains=rough.sample(pearlRoughSampler,float2(dot(r.xz,float2(.65,-.76))*1.51,r.y*3.1)).g;
    float bank=r.y-.084-.037*r.x+.048*(grains-.5);
    float mist=1.-smoothstep(.022,.13,abs(bank));
    sky=mix(sky,mix(float3(.63,.76,.82),float3(.99,.88,.79),dawn),mist*(.33+.52*grains));
    float d=distance(r,sun);
    sky+=float3(.12,.068,.018)*exp(-5.*d);
    return float4(pearlSRGBEOTF(mix(sky,float3(1.,.96,.84),1.-smoothstep(.037,.042,d))),1);
}
