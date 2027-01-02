#include <metal_stdlib>
using namespace metal;
// Exact original standalone mobile pass sky and authored paint.
// No legacy skyline geometry; source default pcAerialFx=0.
struct SceneU {float4x4 vp;float4 centerDepth,eyeRange,tintAngle,lowClock,highHeight;};
struct SkyOut {float4 position [[position]];float3 ray;};
static inline float3 srgbEOTF(float3 c){return select(pow(max(c*.9478672986+float3(.0521327014),float3(0)),float3(2.4)),c*.0773993808,c<=float3(.04045));}
static inline float hashStar(float2 p){float3 a=fract(float3(p.x,p.y,p.x)*float3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
struct RoadU {
    float4x4 clipFromRoad;  // source road-local → native world/camera clip
    float4 eyeRange;       // exact source local eye + original valley range
    float4 horizonDistance;// source sRGB fog/horizon, original distanceM=s%960
    float4 stationTail;   // lapPosition, finishIn, actual body lateral and relative yaw
    float4 lampOrigin;    // true original ZXC source lamp owner
    float4 lampSpreadBrake;// source lampSpread xyz, actual brake
    float4 viewport;      // width,height; other lanes reserved at 0
};
constexpr sampler roughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
struct RoadOut {float4 position [[position]];float3 local;float2 uv;float along;};
static inline float glmod(float x,float y){return x-y*floor(x/y);}
static inline float stripe(float x,float width){float aa=.0005+fwidth(x)*.64;return 1.-smoothstep(width-aa,width+aa,abs(x));}
static inline float repeatStripe(float s,float period,float width,float aa){return 1.-smoothstep(width-aa,width+aa,abs(glmod(s,period)-.5*period));}
static inline float threshold(float2 q){return fract(52.982*fract(dot(q,float2(.06711056,.00583715))));}
static inline bool dissolve(float d,float start,float end,float t){return d>start&&(d>=end||smoothstep(start,end,d)>t);}
static inline float3 rearLight(float2 p,float fleck,float wet,float brake,float4 origin,float3 spread){
    float2 delta=p-origin.xy;if(dot(delta,delta)>196.)return float3(0);
    float back=dot(delta,float2(-origin.w,origin.z));float side=abs(dot(delta,origin.zw)+.07*fleck);float lamp=side-spread.x;
    float bounce=exp(-lamp*lamp*spread.y);bounce=mix(bounce,max(bounce,1.-smoothstep(.63,1.08,side)),spread.z);
    bounce*=exp(-abs(back)*.51)*smoothstep(-.56,.17,back);return float3(1.,.03,.095)*bounce*(.62+.38*wet+.4*fleck+brake*.48);
}
static inline float restHash(float2 p){return hashStar(p);}
  float3 lanternRestSky(float3 r){
    float angle=atan2(r.x,-r.z);
    float y=r.y;
    float east=.5+.5*dot(r.xz,normalize(float2(.28,-1.)));
    float3 low=mix(float3(.12,.22,.26),float3(.39,.48,.47),east);
    float3 sky=mix(low,float3(.039,.065,.132),smoothstep(-.018,.33,y));
    sky=mix(sky,float3(.019,.032,.069),smoothstep(.20,.80,y));
    // Broad, nearly still layers of valley fog with no tiled sky texture.
    float banks=sin(angle*5.+.8)*.011+sin(angle*13.)*.005;
    sky+=float3(.093,.126,.118)*exp(-abs(y-.044-banks)*24.)*east;
    float2 grid=float2((angle+3.14159265)*81.48733,y*100.);
    float seed=restHash(floor(grid));
    float size=.045+.115*seed;
    float star=1.-smoothstep(size*.32,size,length(fract(grid)-.5));
    sky+=float3(.74,.80,.71)*star*step(.938,seed)*smoothstep(.094,.22,y)*(.46+.44*seed);
    // Two distant banks, with irregular breaks and different crown sizes.
    // The local meshes carry real silhouettes; these are low-cost silhouettes
    // behind the mist, not a row of evenly repeated triangles.
    float turn=(angle+3.14159265)*.15915494;
    float g=turn*137.;
    float cell=floor(g),f=fract(g);
    float h0=restHash(float2(glmod(cell,137.),31.));
    float h1=restHash(float2(glmod(cell+1.,137.),31.));
    float fringe=mix(h0,h1,smoothstep(.04,.96,f));
    float farBank=.011+.018*sin(angle*2.0+.4)+.007*cos(angle*8.)+.013*fringe;
    float nearG=turn*91.;
    float nearCell=glmod(floor(nearG),91.);
    float nearNoise=restHash(float2(nearCell,9.));
    float crown=max(0.,1.-abs(fract(nearG)-.43-.13*nearNoise)*(1.7+1.5*nearNoise));
    float nearBank=-.005+.008*cos(angle*3.0-.6)+.012*crown*crown*nearNoise;
    float3 water=mix(float3(.067,.106,.129),low*.63,exp(-abs(y+.012)*19.));
    float3 far=mix(float3(.094,.151,.173),sky,smoothstep(farBank-.008,farBank+.005,y));
    float3 back=mix(float3(.052,.098,.112),far,smoothstep(nearBank-.004,nearBank+.004,y));
    return mix(water,back,smoothstep(-.017,-.004,y));
  }

fragment float4 lanternRestSkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]]) {return float4(srgbEOTF(lanternRestSky(normalize(in.ray))),1.);}
fragment float4 lanternRestRoadFragment(RoadOut in [[stage_in]],constant RoadU&u [[buffer(1)]],texture2d<float> rough [[texture(0)]]) {
    float x=in.uv.x,h=in.uv.y,a=abs(x),d=in.along,s=d+u.horizonDistance.w;
    float alongAA=.0005+.64*fwidth(d),eye=length(in.local-u.eyeRange.xyz),limit=u.eyeRange.w;
    float2 glCoord=float2(in.position.x,u.viewport.y-in.position.y);float t=threshold(glCoord);
    if(dissolve(abs(d),442.*.81,442.,t)||dissolve(eye,.82*limit,limit,t))discard_fragment();
    float fogEnd=.97*limit,fog=smoothstep(52.,fogEnd,eye),fogMargin=2.*fwidth(eye)+.05;
    if(fog>=1.&&eye>fogEnd+fogMargin)return float4(srgbEOTF(u.horizonDistance.xyz),1);
    float3 neon=float3(.81,.59,.35),col;
    if(a>8.3999-3.2&&h>.0001){
        float seam=repeatStripe(s,4.,.044,alongAA);
col=(float3(.134,.161,.163)+.037*sin(h*40.))*(1.-.50*seam);
        col+=float3(.78,.65,.46)*stripe(h-.24,.035)*repeatStripe(s,12.,.41,alongAA);
        col+=float3(.106,.111,.094)*stripe(h-.71,.033);
    }else{
        float2 uv=float2(x,s);float3 grain=rough.sample(roughSampler,uv*float2(.137,.1125)).rgb,grit=rough.sample(roughSampler,uv*float2(.32,.55)).rgb,puddles=rough.sample(roughSampler,uv*float2(.064,.0375)).rgb;
        float grooves=sin((x+grain.b*.045)*3.30693),wet=smoothstep(.22,.75,puddles.b*.57+puddles.g*.38+grain.g*.22-.08*grooves*grooves);
        float fleck=(grain.r-.5)*.8+(grit.r-.5)+(grain.g-.5);
        float curb=clamp(smoothstep(4.44,4.52,a),0.,1.),tire=1.-smoothstep(.1,.72,abs(abs(a-2.28)-.88));
        float reach=smoothstep(.2,3.8,d)*(1.-smoothstep(8.,39.,d)),light=0.;
        if(reach>0.){float r=abs(x-u.stationTail.z-sin(u.stationTail.w)*d*.42)/(2.3+.04*max(0.,d));light=exp(-r*r)*reach;}
// Worn mineral pavement, paired roadside reflectors and headlight
          // spill. Warm guidance never floods the cold foreground.
          col=float3(.119,.156,.168)+float3(.085,.090,.079)*(grain.g+fleck*.45);
          col*=1.-.15*tire;
          col+=float3(.068,.102,.127)*(.32+.45*wet)+float3(.29,.25,.16)*light;
          col+=float3(.65,.57,.40)*stripe(a-4.16,.045)*.68;
          col+=float3(.81,.71,.50)*stripe(x,.045)*repeatStripe(s,15.,1.72,alongAA)*.83;
          col=mix(col,float3(.235,.235,.216)+.12*fleck,.79*curb);
          col+=float3(.64,.42,.20)*stripe(a-4.79,.079)*repeatStripe(s,12.,.20,alongAA);
        if(abs(d+u.stationTail.x)<1.||abs(d+u.stationTail.x-2400.)<1.)col=mix(float3(.05),float3(.99),glmod(floor(2.*x)+floor(2.*s),2.));
        col+=neon*stripe(a-7.99,.052)*.95;
        float finish=u.stationTail.y;if(finish>-200.&&abs(d-finish)<1.6){float checker=glmod(floor(1.5*x)+floor((d-finish)*1.5),2.);col=mix(float3(.069,.026,.153),float3(1.),checker);col+=float3(.03,1.,.75)*step(1.33,abs(d-finish));}
        col+=rearLight(in.local.xz,fleck,wet,u.lampSpreadBrake.w,u.lampOrigin,u.lampSpreadBrake.xyz);
    }
    return float4(srgbEOTF(mix(col,u.horizonDistance.xyz,fog)),1);
}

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
