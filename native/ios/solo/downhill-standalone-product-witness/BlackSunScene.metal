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

  float calderaCrest(float turns,float cells,float seed){
    float cell=turns*cells;
    float i=floor(cell);
    float a=restHash(float2(glmod(i,cells),seed));
    float b=restHash(float2(glmod(i+1.,cells),seed));
    return mix(a,b,fract(cell));
  }
  float blackSunDust(float2 p){
    float2 i=floor(p), f=fract(p);
    float2 w=f*f*(3.-2.*f);
    return mix(mix(restHash(i),restHash(i+float2(1.,0.)),w.x),
      mix(restHash(i+float2(0.,1.)),restHash(i+1.),w.x),w.y);
  }
  float2 blackSunDisc(float3 r,float3 pole,float toward,float radius){
    float3 right=normalize(cross(pole,float3(0.,1.,0.)));
    float3 up=cross(right,pole);
    return float2(dot(r,right),dot(r,up))/(toward*radius);
  }
  float3 blackSunGalaxy(float3 r,float3 sky){
    // A tilted great-circle galactic plane, extended around both ends of
    // the track. The rift is part of the Milky Way, not a row of sprites.
    const float3 normal=float3(-.349121,.902013,.254001);
    float band=dot(r,normal);
    float2 field=float2(dot(r,float3(.872,.131,.461)),dot(r,float3(-.369,-.341,.863)));
    float core=0.;
    if(abs(band)<.36){
      float2 p=float2(field.x+.47*field.y,band);
      float grain=blackSunDust(p*17.1);
      float islands=blackSunDust(p*32.1+float2(grain*.72,field.y));
      float bass=.38+.46*smoothstep(-.65,.67,field.y+.38*field.x)+.16*grain;
      float width=.08+.07*grain;
      float plume=(1.-smoothstep(.014,width*2.15,abs(band-.033*(islands-.5))));
      float dust=pow(max(0.,.29+.50*grain+.39*islands),1.6);
      float rift=1.-.80*exp(-64.*abs(band-.012-.032*(grain-.5)));
      core=plume*dust*rift*(.51+.65*bass);
      float3 nebula=mix(float3(.35,.25,.71),float3(.94,.49,.79),smoothstep(.18,.74,grain));
      float3 gas=mix(nebula,float3(.25,.68,.94),smoothstep(.39,.76,islands)*.65);
      sky+=gas*(.67*core)+float3(.225,.179,.488)*exp(-15.*abs(band))*.52;
      // A broken pale spine through the high-density cloud, not a
      // solid luminous stripe: this establishes the apparent far scale.
      sky+=float3(.69,.66,.97)*plume*.42*smoothstep(.62,.95,.56*islands+.44*grain)*rift;
    }
    float2 st=(r.xy+r.z*float2(.217,.351))*float2(157.,163.);
    float2 id=floor(st);
    float h=restHash(id);
    float2 delta=fract(st)-float2(.17+.64*h,.19+.60*fract(17.37*h));
    float dist=length(delta);
    float crisp=.045+.057*h;
    float star=1.-smoothstep(crisp*.27,crisp+.028,dist);
    float sparks=step(.876-.10*core,h)*(star+.16*exp(-16.*dist));
    float3 ice=mix(float3(.68,.75,1.),float3(1.,.72,.60),fract(h*78.23));
    sky+=ice*sparks*(.51+.58*fract(17.2*h))*smoothstep(-.046,.10,r.y);
    return sky;
  }
  float3 blackSunPlanet(float3 r,float3 sky){
    float3 pole=normalize(float3(.61,.203,-1.));
    float facing=dot(r,pole);
    if(facing<.958)return sky;
    float2 u=blackSunDisc(r,pole,facing,.104);
    float radius=length(u);
    float aa=max(.002,.56*fwidth(radius));
    float disk=1.-smoothstep(1.-aa,1.+aa,radius);
    float2 q=float2(dot(u,float2(.940,-.342)),dot(u,float2(.342,.940)));
    float orbit=length(float2(q.x,q.y/.30));
    float ring=(smoothstep(1.19,1.30,orbit)-smoothstep(1.96,2.25,orbit))*
      (1.-.62*(smoothstep(1.56,1.62,orbit)-smoothstep(1.72,1.78,orbit)));
    float3 rings=mix(float3(.349,.40,.74),float3(.74,.58,.96),.56+.44*sin(orbit*47.));
    float shade=.68+.32*smoothstep(-1.35,1.50,q.x);
    sky+=float3(.19,.16,.51)*exp(-max(0.,radius-1.)*7.);
    sky=mix(sky,rings,ring*shade*.66);
    float3 n=float3(u,sqrt(max(0.,1.-radius*radius)));
    float noon=smoothstep(-.35,.76,dot(n,float3(-.578,.526,.624)));
    float wind=q.y+n.z*.12+.042*sin(q.x*10.);
    float clouds=.46+.20*sin(wind*24.)+.09*cos(wind*48.)+.063*sin(wind*97.);
    float3 sphere=mix(float3(.072,.038,.187),float3(.47,.33,.79),noon);
    sphere=mix(sphere,mix(float3(.23,.18,.51),float3(.84,.55,.84),clouds),.43*noon);
    sphere+=float3(.46,.43,.90)*pow(smoothstep(.35,1.,radius),3.)*noon*.28;
    sky=mix(sky,sphere,disk);
    return mix(sky,rings,ring*shade*.76*step(q.y,0.)*disk);
  }
  float3 blackSunMoon(float3 r,float3 sky,float3 pole,float size,float3 hue){
    float facing=dot(r,pole);
    if(facing<.979)return sky;
    float2 q=blackSunDisc(r,pole,facing,size);
    float radius=length(q);
    float aa=max(.002,.54*fwidth(radius));
    float face=1.-smoothstep(1.-aa,1.+aa,radius);
    float limb=smoothstep(.13,.59,dot(float3(q,sqrt(max(0.,1.-radius*radius))),float3(.81,.29,.41)));
    float rock=.77+.23*blackSunDust(q*7.+.5);
    float3 shade=mix(float3(.024,.055,.129),hue,limb*rock);
    sky+=hue*.12*exp(-8.*max(0.,radius-1.));
    return mix(sky,shade,face);
  }
  float3 blackSunEclipse(float3 r,float3 sky,float3 pole){
    float toward=dot(r,pole);
    if(toward<.951)return sky;
    float2 uv=blackSunDisc(r,pole,toward,.153);
    float R=length(uv);
    float theta=atan2(uv.y,uv.x);
    float variation=.55+.19*cos(theta*3.-.9)+.13*sin(theta*7.+1.8)+.06*cos(theta*17.);
    float aa=max(.002,.58*fwidth(R));
    float shell=(1.-smoothstep(.019-aa,.034+aa,abs(R-1.025)));
    float spill=exp(-max(0.,R-1.)*8.);
    float jets=pow(.50+.50*cos(theta*3.0+.61*sin(theta*5.)),5.)*.26;
    float flames=pow(.5+.5*sin(theta*37.+sin(13.*theta)),4.);
    sky+=mix(float3(.32,.08,.096),float3(.47,.20,.11),variation)*spill*(.42+.45*variation+jets);
    sky=mix(sky,float3(.015,.012,.030),1.-smoothstep(1.-aa,1.+aa,R));
    sky+=shell*mix(float3(1.,.56,.36),float3(1.,.92,.76),variation);
    sky+=float3(.74,.30,.13)*exp(-abs(R-1.095)*36.)*smoothstep(.994,1.017,R)*(jets+.18*flames);
    float halo=abs(R-(1.26+.021*sin(theta*2.-.72)));
    sky+=float3(.66,.27,.54)*exp(-halo*45.)*(.09+.27*jets)*smoothstep(-.42,.42,sin(theta-1.0));
    return sky;
  }
  float3 blackSunSky(float3 r){
    float3 pole=normalize(float3(.065,.127,-1.));
    float az=atan2(r.x,-r.z);
    float y=r.y;
    float lit=.5+.5*dot(r.xz,pole.xz);
    float3 horizon=mix(float3(.18,.17,.35),float3(.365,.227,.49),lit);
    float3 sky=mix(horizon,float3(.062,.04,.16),smoothstep(-.09,.39,y));
    sky=mix(sky,float3(.031,.029,.105),smoothstep(.28,.74,y));
    float stream=y-.034+.017*sin(az*3.)-.014*cos(az*11.);
    sky+=float3(.125,.051,.157)*exp(-24.*abs(stream))*(.36+.44*lit);
    sky=blackSunGalaxy(r,sky);
    sky=blackSunMoon(r,sky,normalize(float3(-.532,.202,-1.)),.056,float3(.44,.91,.99));
    sky=blackSunMoon(r,sky,normalize(float3(-.685,.123,-1.)),.020,float3(.82,.59,.97));
    sky=blackSunPlanet(r,sky);
    sky=blackSunEclipse(r,sky,pole);

    // Distant caldera rims have the same angular lifetime as the galaxy.
    // Local geometry still owns the cliffs, bridge edges and collisions.
    float turn=(az+3.14159265)*.15915494;
    float flank=smoothstep(.22,.62,abs(r.x));
    float distant=-.091+.046*calderaCrest(turn,29.,11.)+
      .020*calderaCrest(turn,71.,9.)+.113*flank;
    float middle=-.145+.063*calderaCrest(turn+.031,23.,17.)+
      .024*calderaCrest(turn+.021,57.,15.)+.081*flank;
    float near=-.185+.058*calderaCrest(turn+.177,19.,31.)+
      .038*calderaCrest(turn+.011,61.,34.)+.059*flank;
    float3 outcrop=float3(.237,.157,.341)+.063*exp(-abs(y-distant)*22.)*lit;
    sky=mix(sky,outcrop,.91*(1.-smoothstep(distant-.004,distant+.004,y)));
    float3 ledge=mix(float3(.086,.08,.187),float3(.177,.102,.247),lit*.71);
    sky=mix(sky,ledge,1.-smoothstep(middle-.003,middle+.006,y));
    float3 floor=mix(float3(.062,.043,.125),float3(.125,.079,.186),lit);
    floor+=float3(.043,.021,.070)*exp(-abs(y-near+.012)*15.);
    return mix(sky,floor,1.-smoothstep(near-.004,near+.004,y));
  }

fragment float4 blackSunSkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]]) {return float4(srgbEOTF(blackSunSky(normalize(in.ray))),1.);}

  float3 blackSunAsphalt(float x,float s,float grain,float mineral,float fleck,
    float wet,float light,float tire,float curb,float aa,float3 beacon){
    float a=abs(x);
    // Periods divide the road's 960 m texture phase. No jumping highlights
    // on long runs or as the sliding ribbon reaches a new absolute station.
    float slow=sin(s*.039269908+x*.37);
    float ribbon=x+1.12*slow+.52*sin(s*.078539816)-.48;
    float sheen=1.-smoothstep(.15,3.8,abs(ribbon));
    float layer=.5+.5*slow;
    float3 indigo=mix(float3(.085,.108,.29),float3(.39,.152,.57),layer);
    float3 teal=float3(.102,.253,.41);
    float polish=.32+.38*wet+.25*grain;
    float3 glass=float3(.074,.042,.148)+float3(.054,.039,.096)*grain;
    glass+=indigo*(.23+.72*sheen)*polish;
    glass+=teal*(.11+.28*wet)*smoothstep(.22,4.6,x+.38);
    // Mineral sparkle stays subordinated to the lane edges and uses the
    // existing mipmapped grit. Nothing twinkles or blinks with time.
    float crystals=smoothstep(.57,.84,mineral*.78+.23*grain);
    glass+=mix(float3(.46,.19,.53),float3(.25,.48,.72),layer)*crystals*(.07+.10*sheen)*(.40+wet*.6);
    glass+=float3(.234,.185,.294)*light;
    glass*=1.-.195*tire;
    glass=mix(glass,float3(.132,.073,.214)+.075*fleck,curb*.88);
    // Frosted silver paint and contrasting cyan/violet guard trim.
    // The effect never covers the timing line painted by the caller.
    glass+=float3(.72,.79,.91)*stripe(a-4.18,.047)*.66;
    glass+=float3(.88,.81,.94)*stripe(x,.053)*repeatStripe(s,12.,1.95,aa)*.73;
    glass+=beacon*.48*stripe(a-4.68,.083);
    glass+=beacon*.21*exp(-abs(a-4.66)*2.1)*(.51+.47*wet);
    glass+=float3(.87,.64,.41)*stripe(a-4.88,.079)*repeatStripe(s,16.,.31,aa);
    return glass;
  }
fragment float4 blackSunRoadFragment(RoadOut in [[stage_in]],constant RoadU&u [[buffer(1)]],texture2d<float> rough [[texture(0)]]) {
    float x=in.uv.x,h=in.uv.y,a=abs(x),d=in.along,s=d+u.horizonDistance.w;
    float alongAA=.0005+.64*fwidth(d),eye=length(in.local-u.eyeRange.xyz),limit=u.eyeRange.w;
    float2 glCoord=float2(in.position.x,u.viewport.y-in.position.y);float t=threshold(glCoord);
    if(dissolve(abs(d),442.*.81,442.,t)||dissolve(eye,.82*limit,limit,t))discard_fragment();
    float fogEnd=.97*limit,fog=smoothstep(52.,fogEnd,eye),fogMargin=2.*fwidth(eye)+.05;
    if(fog>=1.&&eye>fogEnd+fogMargin)return float4(srgbEOTF(u.horizonDistance.xyz),1);
    float3 neon=mix(float3(.67,.37,1.),float3(.20,.80,1.),step(0.,x)),col;
    if(a>8.3999-3.2&&h>.0001){
        float seam=repeatStripe(s,4.,.044,alongAA);
col=float3(.079,.045,.147)*(1.-.47*seam)+float3(.036,.024,.065)*h;
        col+=neon*(.68*stripe(h-.68,.025)+.13*exp(-abs(h-.66)*9.));
        col+=float3(.91,.67,.40)*stripe(h-.23,.036)*repeatStripe(s,12.,.40,alongAA);
    }else{
        float2 uv=float2(x,s);float3 grain=rough.sample(roughSampler,uv*float2(.137,.1125)).rgb,grit=rough.sample(roughSampler,uv*float2(.32,.55)).rgb,puddles=rough.sample(roughSampler,uv*float2(.064,.0375)).rgb;
        float grooves=sin((x+grain.b*.045)*3.30693),wet=smoothstep(.22,.75,puddles.b*.57+puddles.g*.38+grain.g*.22-.08*grooves*grooves);
        float fleck=(grain.r-.5)*.8+(grit.r-.5)+(grain.g-.5);
        float curb=clamp(smoothstep(4.44,4.52,a),0.,1.),tire=1.-smoothstep(.1,.72,abs(abs(a-2.28)-.88));
        float reach=smoothstep(.2,3.8,d)*(1.-smoothstep(8.,39.,d)),light=0.;
        if(reach>0.){float r=abs(x-u.stationTail.z-sin(u.stationTail.w)*d*.42)/(2.3+.04*max(0.,d));light=exp(-r*r)*reach;}
col=blackSunAsphalt(x,s,grain.g,grit.r,fleck,wet,light,tire,curb,alongAA,neon);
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
