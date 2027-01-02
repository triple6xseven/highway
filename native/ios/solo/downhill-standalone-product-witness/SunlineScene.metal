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

  float3 sunlineSunAxis(){return normalize(float3(0.025,0.145,-1.0));}
  float sunlineCut(float y,float middle,float thick,float aa){
    return 1.-smoothstep(thick-aa,thick+aa,abs(y-middle));
  }
  float sunlineRoof(float angle,float axis,float halfWidth){
    return 1.-smoothstep(halfWidth-.005,halfWidth+.005,abs(angle-axis));
  }
  float3 sunlineFarCoast(float3 sky,float y,float az,float facing){
    if(y>.126)return sky;
    // Wash the extended water into the same horizon as the distant
    // peninsula, not into a mesh edge or a full-width opaque mountain.
    float3 tide=mix(float3(.292,.266,.432),float3(.577,.347,.481),.63*facing);
    sky=mix(sky,tide,(1.-smoothstep(-.116,-.038,y))*.79);
    float cape=0.,roof=0.,bank=0.;
    if(az<-.22&&az>-1.58){
      // Broad west salt shelf, stepped hotel crowns, then a short pier.
      cape=sunlineRoof(az,-.85,.56);
      bank=-.021+.019*sunlineRoof(az,-.80,.36)+.012*sunlineRoof(az,-.52,.17);
      roof=max(.047*sunlineRoof(az,-.87,.20),.059*sunlineRoof(az,-.56,.117));
      roof=max(roof,.075*sunlineRoof(az,-.93,.085));
      roof=max(roof,.093*sunlineRoof(az,-.548,.061));
      roof=max(roof,.103*sunlineRoof(az,-.527,.036));
      roof=max(roof,.039*sunlineRoof(az,-1.19,.13));
    }else if(az>.33&&az<1.53){
      // East marina: a long shoulder beneath one tapering centre tower
      // and a lower uneven terrace. The gap around the sun stays open.
      cape=sunlineRoof(az,.90,.53);
      bank=-.024+.018*sunlineRoof(az,.85,.39)+.013*sunlineRoof(az,.61,.16);
      roof=max(.046*sunlineRoof(az,.69,.24),.040*sunlineRoof(az,1.08,.22));
      roof=max(roof,.068*sunlineRoof(az,.82,.16));
      roof=max(roof,.100*sunlineRoof(az,.827,.079));
      roof=max(roof,.114*sunlineRoof(az,.843,.043));
      roof=max(roof,.063*sunlineRoof(az,1.195,.089));
    }
    float distant=cape*smoothstep(-.095,-.027,y)*(1.-smoothstep(bank+.67*roof-.004,bank+.67*roof+.003,y));
    float headland=cape*smoothstep(-.105,-.043,y)*(1.-smoothstep(bank-.012,bank-.003,y));
    sky=mix(sky,mix(float3(.469,.314,.509),float3(.571,.342,.504),facing),distant*.86);
    return mix(sky,float3(.351,.285,.46),headland*.67);
  }
  float3 sunlineSky(float3 r,float3 low,float3 high){
    float3 pole=sunlineSunAxis();
    float toward=dot(r,pole);
    float facing=smoothstep(-.40,.94,dot(r.xz,pole.xz));
    float y=r.y,az=atan2(r.x,-r.z);
    float3 horizon=mix(float3(.20,.20,.43),float3(.87,.41,.58),.41+.45*facing);
    float3 sky=mix(horizon,mix(high,float3(.103,.082,.30),.57),smoothstep(-.033,.50,y));
    sky=mix(sky,float3(.079,.067,.216),smoothstep(.25,.90,y));
    float haze=exp(-abs(y-.017)*22.)*(.19+.23*facing);
    sky=mix(sky,mix(low,float3(1.,.64,.52),.54),haze);
    // Hand-composed long stratocumulus shelves leave the sun unobscured.
    // Azimuth repeats at the rear seam; no grain texture or new GPU objects.
    float wing=.36+.64*(1.-smoothstep(.48,.985,facing));
    float top=y-(.192+.023*sin(3.*az-.4)+.011*cos(9.*az+.93));
    float mid=y-(.093+.017*cos(5.*az+1.6)+.006*sin(13.*az));
    float body=smoothstep(-.025,-.016,top)*(1.-smoothstep(.001,.043,top));
    float rim=exp(-abs(top+.014)*124.)*.36;
    sky=mix(sky,float3(.34,.20,.43),wing*.59*body);
    sky+=float3(.536,.156,.208)*rim*(.28+.47*facing);
    sky+=float3(.45,.21,.25)*exp(-abs(mid)*77.)*wing*.36;
    float band=y-(.004+.005*sin(17.*az)+.009*cos(4.*az));
    sky=mix(sky,float3(.319,.198,.39),.37*exp(-abs(band)*45.));
    if(toward>.80){
      float3 right=normalize(cross(pole,float3(0.,1.,0.)));
      float3 up=cross(right,pole);
      float2 uv=float2(dot(r,right),dot(r,up))/(toward*0.215);
      float radius=length(uv);
      float edge=max(.0017,.70*fwidth(radius));
      float disk=1.-smoothstep(1.-edge,1.+edge,radius);
      // Narrow cuts approach the equator and grow toward the lower edge.
      // Cut fragments retain the sky behind them, including the soft halo.
      float aa=max(.0017,.68*fwidth(uv.y));
      float gaps=max(sunlineCut(uv.y,-.122,.013,aa),sunlineCut(uv.y,-.267,.020,aa));
      gaps=max(gaps,sunlineCut(uv.y,-.411,.029,aa));
      gaps=max(gaps,sunlineCut(uv.y,-.575,.040,aa));
      gaps=max(gaps,sunlineCut(uv.y,-.761,.047,aa));
      gaps=max(gaps,sunlineCut(uv.y,-.919,.038,aa));
      float3 gold=float3(1.,.759,.568);
      float3 tint=mix(float3(0.987,0.396,0.624),float3(1.0,0.565,0.445),smoothstep(-.83,.56,uv.y));
      tint=mix(tint,gold,.34*smoothstep(.56,1.,uv.y));
      // One faint upper aperture rim, with a much softer broad glow.
      float rim=exp(-abs(radius-1.228)*105.)*smoothstep(-.26,.32,uv.y);
      sky+=float3(.19,.084,.093)*exp(-1.78*radius*radius)+float3(.063,.028,.049)*rim;
      sky=mix(sky,tint,disk*(1.-gaps));
    }
    return sunlineFarCoast(sky,y,az,facing);
  }

fragment float4 sunlineSkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]]) {return float4(srgbEOTF(sunlineSky(normalize(in.ray),u.lowClock.xyz,u.highHeight.xyz)),1.);}
fragment float4 sunlineRoadFragment(RoadOut in [[stage_in]],constant RoadU&u [[buffer(1)]],texture2d<float> rough [[texture(0)]]) {
    float x=in.uv.x,h=in.uv.y,a=abs(x),d=in.along,s=d+u.horizonDistance.w;
    float alongAA=.0005+.64*fwidth(d),eye=length(in.local-u.eyeRange.xyz),limit=u.eyeRange.w;
    float2 glCoord=float2(in.position.x,u.viewport.y-in.position.y);float t=threshold(glCoord);
    if(dissolve(abs(d),442.*.81,442.,t)||dissolve(eye,.82*limit,limit,t))discard_fragment();
    float fogEnd=.97*limit,fog=smoothstep(52.,fogEnd,eye),fogMargin=2.*fwidth(eye)+.05;
    if(fog>=1.&&eye>fogEnd+fogMargin)return float4(srgbEOTF(u.horizonDistance.xyz),1);
    float3 neon=mix(float3(1.,.26,.46),float3(.31,.91,1.),float(x>0.)),col;
    if(a>8.3999-3.2&&h>.0001){
        float seam=repeatStripe(s,4.,.044,alongAA);
col=float3(.16,.084,.173)*(1.-.33*seam);
        col+=neon*(.75*stripe(h-.64,.029)+.13*exp(-abs(h-.64)*8.));
        col+=float3(.94,.68,.77)*stripe(h-.11,.048)*repeatStripe(s,8.,.31,alongAA);
    }else{
        float2 uv=float2(x,s);float3 grain=rough.sample(roughSampler,uv*float2(.137,.1125)).rgb,grit=rough.sample(roughSampler,uv*float2(.32,.55)).rgb,puddles=rough.sample(roughSampler,uv*float2(.064,.0375)).rgb;
        float grooves=sin((x+grain.b*.045)*3.30693),wet=smoothstep(.22,.75,puddles.b*.57+puddles.g*.38+grain.g*.22-.08*grooves*grooves);
        float fleck=(grain.r-.5)*.8+(grit.r-.5)+(grain.g-.5);
        float curb=clamp(smoothstep(4.44,4.52,a),0.,1.),tire=1.-smoothstep(.1,.72,abs(abs(a-2.28)-.88));
        float reach=smoothstep(.2,3.8,d)*(1.-smoothstep(8.,39.,d)),light=0.;
        if(reach>0.){float r=abs(x-u.stationTail.z-sin(u.stationTail.w)*d*.42)/(2.3+.04*max(0.,d));light=exp(-r*r)*reach;}
// Analog expressway: two lanes per direction, dashed white ink
          // and separate cyan/rose shoulder strips. No extra texture taps.
          float contrast=.64+.32*wet+.16*grain.g;
          float3 pink=float3(.58,.14,.30)*exp(-abs(x+.72)*.66);
          float3 blueInk=float3(.16,.31,.52)*exp(-abs(x-3.)*.86);
          col=float3(.119,.081,.171)+float3(.095,.064,.107)*(grain.g+fleck*.50);
          col+=(pink*.32+blueInk*.47)*contrast+float3(.17,.135,.18)*light;
          col=mix(col,float3(.21,.132,.231)+.12*fleck,curb*.88);
          col+=neon*stripe(a-4.74,.083)*(.53+.26*wet);
          col+=neon*.31*exp(-abs(a-4.76)*2.65)*contrast;
          col+=float3(.86,.79,.87)*stripe(a-2.19,.041)*repeatStripe(s,16.,2.2,alongAA)*.88;
          col+=float3(.98,.65,.62)*stripe(a-.10,.036);
          col+=neon*curb*.22*repeatStripe(s,8.,1.4,alongAA);
          // Frosted ceramic margins and inlaid runway studs. These are
          // stripes on the existing road, not new meshes or tire surfaces.
          float joint=repeatStripe(s,6.,.055,alongAA);
          col-=curb*joint*float3(.125,.076,.134);
          col+=float3(.93,.65,.82)*stripe(a-4.39,.053)*repeatStripe(s,12.,.20,alongAA);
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
