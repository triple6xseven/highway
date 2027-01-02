#include <metal_stdlib>
using namespace metal;
// Exact original route7 classic clear-sky shader; stock pcAerialFx=0.
struct SceneU {float4x4 vp;float4 centerDepth,eyeRange,tintAngle,lowClock,highHeight;};
struct SkyOut {float4 position [[position]];float3 ray;};
static inline float3 srgbEOTF(float3 c) {
    // Three r187 colorspace_pars_fragment sRGBTransferEOTF, vector-select.
    return select(pow(max(c*.9478672986+float3(.0521327014),float3(0)),float3(2.4)),c*.0773993808,c<=float3(.04045));
}
static inline float hashStar(float2 p){float3 a=fract(float3(p.x,p.y,p.x)*float3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
constexpr sampler roughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
fragment float4 auroraSkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]],texture2d<float> rough [[texture(0)]]) {
    // Exact active original route7 animated aurora branch of passSky classic shader. All
    // generic moon/veil/rough/star source operations before its route branch
    // are intentionally present, even when the subsequent .82 mix attenuates them.
    float3 r=normalize(in.ray);float y=max(0.,r.y),clock=u.lowClock.w;
    float2 st=float2(atan2(r.x,-r.z)*.15915494,r.y);
    float3 sky=mix(float3(.94,.28,.52),float3(.32,.23,.55),smoothstep(-.045,.16,r.y));
    sky=mix(sky,float3(.039,.042,.17),smoothstep(.055,.32,y));sky=mix(sky,float3(.006,.009,.054),smoothstep(.24,.84,y));
    float2 a=st*float2(7.,2.);float n=rough.sample(roughSampler,a+float2(.0016*clock,0)).g;
    float b=rough.sample(roughSampler,float2(a.x,5.*a.y+.018*n)).b;
    float veil=exp(-abs(r.y-.32-.12*sin(st.x*12.5663706+clock*.033)+.08*(b-.5))*15.);
    sky+=mix(float3(.074,.36,.51),float3(.46,.114,.45),smoothstep(.12,.78,n))*veil*(n*.86+b*.43);
    float2 stars=st*float2(638.,112.);float h=hashStar(floor(stars));float dotStar=1.-smoothstep(.027,.16,length(fract(stars)-.5));
    sky+=float3(.8,.92,1.)*step(.928,h)*dotStar*(.55+.45*sin(clock*1.6+120.*h))*smoothstep(.06,.3,y);
    float3 axis=normalize(float3(.071,.192,-1.));float d=distance(axis,r);float rim=exp(-abs(d-.113)*205.);
    sky+=float3(.41,.44,.68)*exp(-9.*d)+float3(.29,.12,.32)*rim;
    float2 q=(r.xy-axis.xy)*4.45+.5,q1=q*.33,q2=q*.64;
    float2 mx1=dfdx(q1),my1=dfdy(q1),mx2=dfdx(q2),my2=dfdy(q2);
    if(d<.112){float maria=rough.sample(roughSampler,q1,gradient2d(mx1,my1)).b*.7+rough.sample(roughSampler,q2,gradient2d(mx2,my2)).g*.3;
        float3 moon=mix(float3(1.,.58,.65),float3(.91,.97,1.),q.y)*(.89+.22*maria);moon-=float3(.08,.14,.08)*smoothstep(.52,.75,maria);sky=mix(sky,moon,1.-smoothstep(.110,.112,d));}
    sky+=float3(.56,.26,.38)*exp(-abs(d-.143)*530.)*.83;
    float cloud=rough.sample(roughSampler,float2(st.x*4.+.002*clock,st.y*2.35)).b;
    float silk=smoothstep(.57,.76,.62*cloud+.38*b)*(1.-smoothstep(.11,.34,y));sky=mix(sky,float3(.61,.36,.64)+.25*cloud,silk*.69);
    float3 atmosphere=mix(u.lowClock.xyz,u.highHeight.xyz,smoothstep(-.05,.42,y));sky=mix(sky,atmosphere,.82)+.12*n;
    float ribbon=abs(y-.26+.12*sin(27.*st.x+clock*.1)+.12*(n-.5));
    sky+=mix(float3(.04,1.,.53),float3(.6,.24,1.),b)*exp(-5.*ribbon)*(.33+.67*n);
    sky+=float3(.72,.86,1.)*step(.956,h)*dotStar;
    return float4(srgbEOTF(sky),1);
}
