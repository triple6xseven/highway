#include <metal_stdlib>
using namespace metal;
// Exact original late passSky named-route branch, stock mobile.
// Per-route separate compiled library, no generic sky alias.
struct SceneU {float4x4 vp;float4 centerDepth,eyeRange,tintAngle,lowClock,highHeight;};
struct SkyOut {float4 position [[position]];float3 ray;};
static inline float3 srgbEOTF(float3 c){return select(pow(max(c*.9478672986+float3(.0521327014),float3(0)),float3(2.4)),c*.0773993808,c<=float3(.04045));}
static inline float hashStar(float2 p){float3 a=fract(float3(p.x,p.y,p.x)*float3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
fragment float4 kestrelSkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]],texture2d<float> rough [[texture(0)]]) {
    float3 r=normalize(in.ray);float2 st=float2(atan2(r.x,-r.z)*.15915494,r.y),stars=st*float2(638.,112.);
    float h=hashStar(floor(stars)),dotStar=1.-smoothstep(.027,.16,length(fract(stars)-.5));
    constexpr sampler authoredRough(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
    float n=rough.sample(authoredRough,st*float2(7.,2.)+float2(.0016*u.lowClock.w,0.)).g;
    float shelf=exp(-abs(r.y-.047)*18.)*(.46+.33*n);
    float3 sky=mix(float3(.53,.67,.75),u.highHeight.xyz,smoothstep(-.07,.60,r.y));
    sky=mix(sky,float3(.79,.87,.91),.47*shelf);
    sky+=float3(.72,.86,1.)*step(.956,h)*dotStar;
    return float4(srgbEOTF(sky),1.);
}
struct PackedPaint {packed_float3 xyz,rgb;};
struct PaintOut {float4 position [[position]];float3 color;};
// Original shared ridge vertices; exact typed authored y scale + route rotation.
// SceneU.highHeight.w is ridge scale only on this vertex pass. Halo sets
// it back to viewport height before using the existing shared halo shader.
vertex PaintOut layout2ScaledRidgeVertex(uint i [[vertex_id]],constant SceneU&u [[buffer(1)]],const device PackedPaint*v [[buffer(0)]]) {
    float3 q=float3(v[i].xyz);float c=cos(u.tintAngle.w),s=sin(u.tintAngle.w);
    float3 world=float3(c*q.x+s*q.z,q.y*u.highHeight.w,c*q.z-s*q.x)+u.centerDepth.xyz;
    PaintOut o;o.position=u.vp*float4(world,1);o.position.z=o.position.w*u.centerDepth.w;o.color=float3(v[i].rgb)*u.tintAngle.xyz;return o;
}
fragment float4 layout2RidgeFragment(PaintOut in [[stage_in]]){return float4(in.color,1.);}
// Exact original makeFarHorizon default opaque depth-tested material. This
// batch owns true per-primitive authored anchors, not body-scene distances
// or a camera-fixed decorative strip. Input 10 floats from the exact route-specific schema3 payload.
struct FarU {float4x4 vp;float4 eyeReach,lap, mistHeight;};
struct PackedFar {packed_float3 xyz,rgb,anchor;float wet;};
struct FarOut {float4 position [[position]];float3 world,color;float wet;};
vertex FarOut layout2FarVertex(uint i [[vertex_id]],constant FarU&u [[buffer(1)]],const device PackedFar*v [[buffer(0)]]){
    float3 a=float3(v[i].anchor),lap=u.lap.xyz;
    float cycle=floor(dot(u.eyeReach.xyz-a,lap)/dot(lap,lap)+.5);
    FarOut o;o.world=float3(v[i].xyz)+cycle*lap;o.position=u.vp*float4(o.world,1.);o.color=float3(v[i].rgb);o.wet=v[i].wet;return o;
}
fragment float4 layout2FarFragment(FarOut in [[stage_in]],constant FarU&u [[buffer(1)]]){
    float d=distance(in.world,u.eyeReach.xyz),reach=u.eyeReach.w;
    // WebGL fragment coordinate origin is lower left. Metal position uses
    // upper left; converting height exactly matches source pixel dither.
    float2 glCoord=float2(in.position.x,u.mistHeight.w-in.position.y);
    float rings=fract(52.982*fract(dot(glCoord,float2(.06711056,.00583715))));
    if(d>390. && smoothstep(390.,reach,d)>rings)discard_fragment();
    if(in.wet<.5 && d<167. && smoothstep(126.,167.,d)<rings)discard_fragment();
    return float4(mix(in.color,u.mistHeight.xyz,smoothstep(126.,reach,d)*.58),1.);
}
