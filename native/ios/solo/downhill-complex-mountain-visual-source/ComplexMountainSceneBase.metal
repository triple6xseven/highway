#include <metal_stdlib>
using namespace metal;
// Exact admitted original route14/15 clear grounded source paint/geometry;
// active original shader equations only. No PC effects, Stage or UI policy.
struct ComplexSceneU {
    float4x4 vp;
    float4 translate,eyeRange,fogNear,screen,lap,stationFlags;
    float4 posePairs[5];
    float4 blend;
};
// screen xy = actual drawable width/height, z = fogFar, w = projection coefficient.
// stationFlags x=source lap station,y=physical direction,z=Eclipse,w=Earth ready.
struct ComplexRoadU {
    float4x4 clipFromRoad;
    float4 eyeRange,horizonDistance,stationTail,lampOrigin,lampSpreadBrake,viewport,paintStationDirection;
};
struct PackedRoad { packed_float3 xyz; packed_float2 uv; float along; };
static inline float3 srgbEOTF(float3 c){return select(pow(max(c*.9478672986+float3(.0521327014),float3(0)),float3(2.4)),c*.0773993808,c<=float3(.04045));}
static inline float glmod(float x,float y){return x-y*floor(x/y);}
static inline float stripe(float x,float width){float aa=.0005+fwidth(x)*.64;return 1.-smoothstep(width-aa,width+aa,abs(x));}
static inline float repeatStripe(float s,float period,float width,float aa){return 1.-smoothstep(width-aa,width+aa,abs(glmod(s,period)-.5*period));}
static inline float threshold(float2 q){return fract(52.982*fract(dot(q,float2(.06711056,.00583715))));}
static inline bool dissolve(float d,float start,float end,float t){return d>start&&(d>=end||smoothstep(start,end,d)>t);}
constexpr sampler roughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
constexpr sampler earthSampler(coord::normalized,s_address::repeat,t_address::clamp_to_edge,filter::linear,mip_filter::linear);
static inline float2 poseFor(constant ComplexSceneU&u,uint id){float4 p=u.posePairs[id/2];return (id&1)==0?p.xy:p.zw;}
struct BodyOut {float4 position [[position]];float3 color,eye;float depth,clear;float2 lod;};
vertex BodyOut complexBodyVertex(uint i [[vertex_id]],constant ComplexSceneU&u [[buffer(1)]],const device packed_float3*p [[buffer(0)]],const device packed_float3*rgb [[buffer(2)]],const device uchar*ids [[buffer(3)]]){
    float3 pos=float3(p[i]);BodyOut o;o.clear=1000.;o.lod=float2(1.,0.);
    if(u.stationFlags.z>.5){uint id=uint(ids[i]),slot=id&15,code=id/16;float2 pose=poseFor(u,slot);if(slot!=0)o.clear=pos.y-pose.x-pose.y;pos.y-=pose.x;if(code!=0)o.lod=float2(u.blend[(code-1)/2],(code&1)!=0?1.:-1.);}
    float3 world=pos+u.translate.xyz;o.position=u.vp*float4(world,1.);o.eye=world-u.eyeRange.xyz;o.depth=o.position.w;o.color=float3(rgb[i]);return o;
}
fragment float4 complexBodyFragment(BodyOut i [[stage_in]],constant ComplexSceneU&u [[buffer(1)]]){
    float t=threshold(float2(i.position.x,u.screen.y-i.position.y)),d=length(i.eye),range=u.eyeRange.w;float3 c=i.color;
    if(u.stationFlags.z>.5){if(i.clear<0.)discard_fragment();if(i.lod.y!=0. && (i.lod.y>0.?t>=i.lod.x:t<i.lod.x))discard_fragment();if(dissolve(d,.94*range,.995*range,t))discard_fragment();c=mix(c,float3(.026,.019,.046),.62*smoothstep(.56*range,.99*range,d));}
    else if(dissolve(d,.72*range,range,t))discard_fragment();
    // Same native linear, unlit authored paint/fog attachment convention as
    // qualified CanyonScenery.metal. No generic texture or extra light.
    return float4(mix(c,u.fogNear.xyz,smoothstep(u.fogNear.w,u.screen.z,i.depth)),1.);
}
struct HaloOut {float4 position [[position]];float pointSize [[point_size]];float3 hue;};
vertex HaloOut complexHaloVertex(uint i [[vertex_id]],constant ComplexSceneU&u [[buffer(1)]],const device packed_float3*p [[buffer(0)]],const device float*extent [[buffer(2)]],const device packed_float3*tint [[buffer(3)]],const device uchar*ids [[buffer(4)]]){
    float3 pos=float3(p[i]);float clear=1000.;if(u.stationFlags.z>.5){uint slot=uint(ids[i])&15;float2 pose=poseFor(u,slot);if(slot!=0)clear=pos.y-pose.x-pose.y;pos.y-=pose.x;}
    pos+=u.translate.xyz;float4 clip=u.vp*float4(pos,1.);float fade=1.-smoothstep(66.,.92*u.eyeRange.w,length(pos-u.eyeRange.xyz));if(u.stationFlags.z>.5)fade*=smoothstep(0.,.65,clear);HaloOut o;o.hue=float3(tint[i])*fade;
    if(fade<=0.){o.pointSize=1.;o.position=float4(0.,0.,2.,1.);return o;}o.pointSize=clamp(u.screen.y*extent[i]*u.screen.w*.5/max(.05,clip.w),1.,86.);o.position=clip;return o;
}
fragment float4 complexHaloFragment(HaloOut i [[stage_in]],float2 coord [[point_coord]]){float d=distance(coord,float2(.5));float glow=exp(-d*10.)*(1.-smoothstep(.45,.5,d))+.17*(1.-smoothstep(0.,.47,d));return float4(i.hue,glow);}
struct FarOrbitalOut {float4 position [[position]];float3 eye,band;float along;};
vertex FarOrbitalOut complexOrbitalFarVertex(uint i [[vertex_id]],constant ComplexSceneU&u [[buffer(1)]],const device packed_float3*p [[buffer(0)]],const device short*profile [[buffer(2)]],const device packed_float3*anchor [[buffer(3)]]){
    float cycle=floor(dot(u.eyeRange.xyz-float3(anchor[i]),u.lap.xyz)/dot(u.lap.xyz,u.lap.xyz)+.5);float3 world=float3(p[i])+cycle*u.lap.xyz;FarOrbitalOut o;o.position=u.vp*float4(world,1.);o.eye=world-u.eyeRange.xyz;o.band=float3(profile[3*i],profile[3*i+1],profile[3*i+2]);o.along=(o.band.x+2400.*cycle-u.stationFlags.x)*u.stationFlags.y;return o;
}
static inline float repeatBand(float at,float period,float width,float aa){return 1.-smoothstep(width-aa,width+aa,abs(glmod(at,period)-.5*period));}
fragment float4 complexOrbitalFarFragment(FarOrbitalOut i [[stage_in]],constant ComplexSceneU&u [[buffer(1)]]){
    float depth=length(i.eye),t=threshold(float2(i.position.x,u.screen.y-i.position.y));float3 band=i.band;
    if(band.z>5.5){if(dissolve(depth,574.,710.,t))discard_fragment();return float4(srgbEOTF((band-float3(0.,0.,6.))/255.),1.);}
    if(i.along>-31.8 && !dissolve(abs(i.along),358.02,442.,t) && !dissolve(depth,.82*u.eyeRange.w,u.eyeRange.w,t))discard_fragment();
    if(dissolve(depth,574.,710.,t))discard_fragment();float at=band.x,wide=abs(band.y-.5),aa=min(1.,.04+.62*fwidth(at)),age=smoothstep(169.,710.,depth),joint=repeatBand(at,15.,.26,aa);float3 paint;
    if(band.z<.5){paint=mix(float3(.107,.162,.237),float3(.170,.225,.301),.77-1.42*wide);paint-=joint*float3(.030,.043,.045);paint+=repeatBand(at,16.,1.86,aa)*(1.-smoothstep(.006,.013,wide))*float3(.17,.22,.26);}
    else if(band.z<2.5){float frame=repeatBand(at+(band.y-.5)*8.,24.,.85,aa),beam=smoothstep(.56,.69,band.y)-smoothstep(.79,.92,band.y);paint=float3(.054,.075,.112)+frame*float3(.045,.054,.072)+beam*float3(.024,.060,.074);}
    else if(band.z<4.5){float lamp=repeatBand(at,30.,1.73,aa);paint=float3(.087,.173,.221)+lamp*float3(.154,.310,.339)*(1.-.52*age);}
    else paint=float3(.049,.064,.089)+repeatBand(at,24.,.68,aa)*float3(.034,.051,.056);
    paint=mix(paint,float3(.043,.067,.097),age*.57);return float4(srgbEOTF(paint),1.);
}
struct FarEclipseOut {float4 position [[position]];float3 eye,color;};
vertex FarEclipseOut complexEclipseFarVertex(uint i [[vertex_id]],constant ComplexSceneU&u [[buffer(1)]],const device packed_float3*p [[buffer(0)]],const device packed_float3*rgb [[buffer(2)]],const device float*anchor [[buffer(3)]]){
    float3 a=float3(anchor[4*i],anchor[4*i+1],anchor[4*i+2]);float cycle=floor(dot(u.eyeRange.xyz-a,u.lap.xyz)/dot(u.lap.xyz,u.lap.xyz)+.5);float3 world=float3(p[i])+cycle*u.lap.xyz;FarEclipseOut o;o.position=u.vp*float4(world,1.);o.eye=world-u.eyeRange.xyz;o.color=float3(rgb[i]);return o;
}
fragment float4 complexEclipseFarFragment(FarEclipseOut i [[stage_in]]){float d=length(i.eye);if(d>=505.)discard_fragment();return float4(mix(i.color,float3(.03954623527052923,.02217388478862708,.08228270712149792),.40+.49*smoothstep(115.,505.,d)),1.-smoothstep(392.,505.,d));}
struct SkyOut {float4 position [[position]];float3 ray;};
vertex SkyOut complexSkyVertex(uint i [[vertex_id]],constant ComplexSceneU&u [[buffer(1)]],const device packed_float3*p [[buffer(0)]]){SkyOut o;o.ray=float3(p[i]);o.position=u.vp*float4(o.ray+u.eyeRange.xyz,1.);o.position.z=o.position.w;return o;}
struct RoadOut {float4 position [[position]];float3 local;float2 uv;float along;};
vertex RoadOut complexRoadVertex(uint i [[vertex_id]],constant ComplexRoadU&u [[buffer(1)]],const device PackedRoad*v [[buffer(0)]]){RoadOut o;o.local=float3(v[i].xyz);o.uv=float2(v[i].uv);o.along=v[i].along;o.position=u.clipFromRoad*float4(o.local,1.);return o;}
static inline float3 rearLight(float2 p,float fleck,float wet,float brake,float4 origin,float3 spread){float2 delta=p-origin.xy;if(dot(delta,delta)>196.)return float3(0.);float back=dot(delta,float2(-origin.w,origin.z)),side=abs(dot(delta,origin.zw)+.07*fleck),lamp=side-spread.x,bounce=exp(-lamp*lamp*spread.y);bounce=mix(bounce,max(bounce,1.-smoothstep(.63,1.08,side)),spread.z);bounce*=exp(-abs(back)*.51)*smoothstep(-.56,.17,back);return float3(1.,.03,.095)*bounce*(.62+.38*wet+.4*fleck+brake*.48);}
// Exact active source orbital-road.js metallic deck material.
static inline float3 orbitalDeck(float x,float s,float grain,float mineral,float fleck,float wet,float light,float tire,float curb,float aa,float3 beacon){
    float a=abs(x),joint=repeatStripe(s,8.,.055,aa),seamPitch=repeatStripe(s,8.,.16,aa),inductionStrip=smoothstep(3.92,4.04,a)*(1.-smoothstep(4.44,4.51,a)),contact=repeatStripe(s,8.,.44,aa)*stripe(a-4.28,.071),socket=repeatStripe(s,8.,.69,aa)*stripe(a-4.28,.125),rivet=repeatStripe(s,8.,.083,aa)*stripe(a-3.85,.071),center=1.-smoothstep(.15,4.35,a),inlay=repeatStripe(s,16.,.53,aa),shine=.26+wet*.39;
    float3 seam=float3(.078,.087,.148),panel=mix(float3(.082,.114,.204),float3(.161,.221,.335),.46*grain+.54*center);
    panel+=float3(.061,.083,.15)*mineral+float3(.162,.181,.258)*(shine*center)+float3(.17,.18,.222)*light;panel*=1.-.12*tire;panel=mix(panel,seam,joint*.79);panel+=float3(.049,.064,.088)*clamp(seamPitch-joint,0.,1.)*(.44+.56*center);panel=mix(panel,float3(.107,.123,.179)+.035*grain,inductionStrip*.92);panel=mix(panel,float3(.048,.056,.084),socket*.82);panel+=contact*float3(.79,.43,.13)*.52+rivet*float3(.59,.66,.76)*.40;panel=mix(panel,float3(.255,.326,.403)+.05*fleck,curb*.86);panel-=curb*seamPitch*.14;panel+=float3(.72,.79,.87)*stripe(x,.054)*repeatStripe(s,16.,2.55,aa)*.73;panel+=float3(.49,.69,.87)*stripe(a-3.98,.039)*.52;panel+=beacon*(.48*stripe(a-4.55,.064)+.13*exp(-abs(a-4.57)*2.1));panel+=float3(.96,.61,.262)*stripe(a-4.91,.094)*inlay*.87;panel+=float3(.30,.70,.76)*stripe(a-2.96,.053)*repeatStripe(s,8.,.12,aa)*.35;return panel;
}
fragment float4 complexRoadFragment(RoadOut in [[stage_in]],constant ComplexRoadU&u [[buffer(1)]],texture2d<float> rough [[texture(0)]]){
    bool eclipse=u.paintStationDirection.x>4.5;float x=in.uv.x*(eclipse?10./19.:1.),h=in.uv.y,a=abs(x),d=in.along,s=d+u.horizonDistance.w,alongAA=.0005+.64*fwidth(d),eye=length(in.local-u.eyeRange.xyz),limit=u.eyeRange.w,t=threshold(float2(in.position.x,u.viewport.y-in.position.y));
    if(dissolve(abs(d),442.*.81,442.,t)||dissolve(eye,.82*limit,limit,t))discard_fragment();float fogEnd=.97*limit,fog=smoothstep(52.,fogEnd,eye),margin=2.*fwidth(eye)+.05;if(fog>=1.&&eye>fogEnd+margin)return float4(srgbEOTF(u.horizonDistance.xyz),1.);
    float3 neon=eclipse?(x< -5.?float3(.77,.52,.24):x>5.?float3(.28,.65,.95):float3(.91,.25,.58)):float3(.30,.73,.96),col;
    if((eclipse||a>8.3999-3.2)&&h>.0001){float seam=repeatStripe(s,4.,.044,alongAA);if(eclipse){col=float3(.067,.041,.086)*(1.-.52*seam)+float3(.04,.035,.057)*h;col+=neon*(.55*stripe(h-.64,.035)+.08*exp(-abs(h-.64)*11.));col+=float3(.72,.58,.47)*stripe(h-.17,.04)*repeatStripe(s,10.,.38,alongAA);}else{col=float3(.127,.196,.277)*(1.-.58*seam)+float3(.055,.078,.112)*h;col+=neon*(.68*stripe(h-.68,.033)+.13*exp(-abs(h-.67)*8.));col+=float3(.94,.64,.31)*stripe(h-.19,.041)*repeatStripe(s,8.,.36,alongAA);}}
    else{float2 uv=float2(x,s);float3 grain=rough.sample(roughSampler,uv*float2(.137,.1125)).rgb,grit=rough.sample(roughSampler,uv*float2(.32,.55)).rgb,puddles=rough.sample(roughSampler,uv*float2(.064,.0375)).rgb;
        float grooves=sin((x+grain.b*.045)*3.30693),wet=smoothstep(.22,.75,puddles.b*.57+puddles.g*.38+grain.g*.22-.08*grooves*grooves),fleck=(grain.r-.5)*.8+(grit.r-.5)+(grain.g-.5),curb=clamp(smoothstep(4.44,4.52,a),0.,1.),tire=1.-smoothstep(.1,.72,abs(abs(a-2.28)-.88)),reach=smoothstep(.2,3.8,d)*(1.-smoothstep(8.,39.,d)),light=0.;if(reach>0.){float r=abs(x-u.stationTail.z-sin(u.stationTail.w)*d*.42)/(2.3+.04*max(0.,d));light=exp(-r*r)*reach;}
        if(eclipse){float center=x< -5.?-10.:x>5.?10.:0.,lane=abs(x-center),dash=repeatStripe(s,18.,2.8,alongAA),seam=repeatStripe(s,8.,.065,alongAA);
            if(x< -5.){float joint=repeatStripe(s,2.7,.045,alongAA),across=repeatStripe(x+floor(s/2.7)*.34,.83,.035,.64*fwidth(x));col=float3(.103,.082,.114)+float3(.093,.074,.092)*(grain.g+.23*fleck);col*=1.-.19*max(joint,across);col+=float3(.16,.12,.17)*wet+float3(.32,.23,.22)*light;col+=float3(.86,.61,.34)*stripe(lane-4.15,.048)*.43;col+=float3(.73,.65,.56)*stripe(x-center,.045)*dash*.75;}
            else if(x>5.){float facets=repeatStripe(s,8.,.04,alongAA);col=float3(.045,.054,.107)+float3(.065,.067,.117)*(grain.g+.40*fleck);col*=1.-.22*seam;col+=float3(.101,.104,.178)*wet+float3(.25,.22,.35)*light;col+=float3(.43,.64,.98)*stripe(lane-4.15,.072)*(.46+.25*wet);col+=float3(.69,.77,.98)*stripe(x-center,.035)*dash*.54;col+=float3(.60,.42,.90)*stripe(lane-3.68,.038)*facets*.66;}
            else{col=float3(.070,.073,.131)+float3(.074,.081,.128)*(grain.g+.36*fleck);col*=1.-.17*seam;col+=float3(.13,.11,.21)*wet+float3(.27,.20,.31)*light;col+=float3(.78,.80,.89)*stripe(x-center,.038)*dash*.72;float3 tint=x<center?float3(.22,.90,.96):float3(.97,.31,.72);col+=tint*(.48*stripe(lane-4.12,.061)+.09*exp(-abs(lane-4.12)*2.8));col+=tint*stripe(lane-3.65,.041)*repeatStripe(s,10.,.65,alongAA)*.49;}
            col+=neon*.20*stripe(lane-4.65,.07)*repeatStripe(s,14.,.44,alongAA);float physical=glmod(u.paintStationDirection.y+d*u.paintStationDirection.z,2400.);bool warning=(physical>=120.&&physical<254.)||(physical>=966.&&physical<1100.)||(physical>=1280.&&physical<1414.)||(physical>=2106.&&physical<2240.);if(warning&&(center==0.||(x-center)*center<0.)){float guide=stripe(lane-4.61,.14),hatch=stripe(lane-4.20,.12)*repeatStripe(physical,8.,1.7,alongAA);col=mix(col,float3(.99,.78,.26),max(guide,hatch)*.92);}
        }else col=orbitalDeck(x,s,grain.g,grit.r,fleck,wet,light,tire,curb,alongAA,neon);
        if(abs(d+u.stationTail.x)<1.||abs(d+u.stationTail.x-2400.)<1.)col=mix(float3(.05),float3(.99),glmod(floor(2.*x)+floor(2.*s),2.));col+=neon*stripe(a-7.99,.052)*.95;float finish=u.stationTail.y;if(finish>-200.&&abs(d-finish)<1.6){float checker=glmod(floor(1.5*x)+floor((d-finish)*1.5),2.);col=mix(float3(.069,.026,.153),float3(1.),checker);col+=float3(.03,1.,.75)*step(1.33,abs(d-finish));}
        col+=rearLight(in.local.xz,fleck,wet,u.lampSpreadBrake.w,u.lampOrigin,u.lampSpreadBrake.xyz);
        if(u.paintStationDirection.w<0.&&d>1.8&&d<8.){float offset=abs(x-u.stationTail.z-sin(u.stationTail.w)*d+.09*fleck)-.61,beam=exp(-offset*offset*11.-(d-1.8)*.72);col+=float3(.77,.94,1.)*beam*(.27+.54*wet+.25*fleck);}
    }
    return float4(srgbEOTF(mix(col,u.horizonDistance.xyz,fog)),1.);
}
