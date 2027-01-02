#include <metal_stdlib>
using namespace metal;
// Original Highway Free Ride mobile wide road. Original clear-weather
// branch, full mirror, actual lamp and plaza uniforms; not circuit or PC.
struct HWU {float4x4 clip;float4 eye,screen,view,atmos,route,quality,horizonColor,sunWorld,ridges,lampOrigin,lampSpread,tail,right,up,forward;};
constexpr sampler roughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
inline float modp(float a,float b){return a-b*floor(a/b);} inline float2 modp(float2 a,float b){return a-b*floor(a/b);}
inline float3 eotf(float3 c){return select(c*0.0773993808f,pow(max(c*0.9478672986f+0.0521327014f,0.f),float3(2.4f)),c>.04045f);} inline float4 eotf4(float4 c){return float4(eotf(c.xyz),c.w);}
inline float2 screen(float4 p,constant HWU &u){return float2(p.x,u.screen.y-p.y);}
inline float threshold(float4 p,constant HWU &u){return fract(52.982f*fract(dot(screen(p,u),float2(.06711056f,.00583715f))));}
inline float stripe(float x,float width){float aa=.0005f+.64f*fwidth(x);return 1.f-smoothstep(width-aa,width+aa,abs(x));}
inline float repeatStripe(float s,float period,float width,float aa){return 1.f-smoothstep(width-aa,width+aa,abs(modp(s,period)-.5f*period));}
inline float litArea(float x,float width){return floor(x)*width+min(fract(x),width);}
inline float bars(float x,float start,float width){float dx=max(.001f,fwidth(x));float a=x-start-.5f*dx;return clamp((litArea(a+dx,width)-litArea(a,width))/dx,0.f,1.f);}
inline float wire(float v,float width){float px=max(.0005f,fwidth(v));return (1.f-smoothstep(width-px*.5f,width+px*.5f,abs(v)))*min(1.f,width*2.5f/px);}
inline float noise(texture2d<float> rough,float2 p){return rough.sample(roughSampler,p).b;}
inline float sharp(texture2d<float> rough,float2 p){return rough.sample(roughSampler,p).g;}
  float3 rearLight(float2 surfacePoint, float fleck, float wet, float brake, float lift, constant HWU &u){
    float4 lampOrigin=u.lampOrigin;float3 lampSpread=u.lampSpread.xyz;
    float2 delta=surfacePoint-lampOrigin.xy;
    if(dot(delta,delta)>196.f)return float3(0.f);
    float back=dot(delta,float2(-lampOrigin.w,lampOrigin.z));
    float side=abs(dot(delta,lampOrigin.zw)+.07f*fleck);
    float lamp=side-lampSpread.x;
    float bounce=exp(-lamp*lamp*lampSpread.y);
    bounce=mix(bounce,max(bounce,1.f-smoothstep(.63f,1.08f,side)),lampSpread.z);
    bounce*=exp(-lift-abs(back)*.51f)*smoothstep(-.56f,.17f,back);
    // Only the actual tail lamps illuminate here. Fixed cyan rails at
    // +/-1m used to light the road even during an ordinary drift and
    // contradict custom exhaust colours. The nozzle-aligned, depth-tested
    // plume pass already reflects the displayed nitro's actual colour.
    return float3(1.f,.03f,.095f)*bounce*(.62f+.38f*wet+.4f*fleck+brake*.48f);
  }  float3 skyReflection(float2 screen,constant HWU &u){
    float sun=u.screen.w,aspect=u.view.x,horizon=u.screen.z,scale=u.view.y,submerged=u.atmos.x;
    float2 p=float2((screen.x-sun)*aspect,screen.y-horizon)/scale;
    float sunMask=1.f-smoothstep(.085f,.13f,length(p-float2(0.f,.047f)));
    float3 fill=mix(float3(.96f,.16f,.48f),float3(.076f,.03f,.35f),smoothstep(.0f,.29f,p.y));
    fill+=float3(.54f,.42f,.12f)*sunMask;
    return mix(fill,float3(.024f,.19f,.64f)+float3(.1f,.77f,.94f)*sunMask,submerged);
  }
struct RoadOut{float4 position [[position]];float3 local;float2 crossSection;float along;};
vertex RoadOut highwayWideRoadV(const device float*vertices [[buffer(0)]],constant HWU &u [[buffer(1)]],const device float*station [[buffer(2)]],uint id [[vertex_id]]){
    uint i=id*5;float3 p=float3(vertices[i],vertices[i+1],vertices[i+2]);RoadOut o;o.position=u.clip*float4(p,1);o.local=p;o.crossSection=float2(vertices[i+3],vertices[i+4]);o.along=station[id];return o;
}
fragment float4 highwayWideRoadF(RoadOut in [[stage_in]],constant HWU &u [[buffer(1)]],texture2d<float> rough [[texture(0)]]){
    float x=in.crossSection.x,h=in.crossSection.y,a=abs(x),d=in.along,s=d+u.route.x,alongAA=.0005f+.64f*fwidth(d);
    float2 scr=screen(in.position,u)/u.screen.xy;float3 local=in.local,horizonColor=u.horizonColor.xyz,tail=u.tail.xyz;
    float horizon=u.screen.z,sun=u.screen.w,aspect=u.view.x,clock=u.view.z,dream=u.view.w,detail=u.quality.x,roadRange=u.quality.y,flow=u.quality.w;
    float deep=u.atmos.x,magic=u.atmos.y,nitro=u.atmos.w,plaza=u.route.z,lapPosition=0.f,direction=1.f,lift=u.tail.w,wide=1.f,circuit=0.f,fullMirror=1.f,finishIn=-200.f;float4 storm=float4(0.f);
    float beat=flow>0.f?sin(.327249235f*s-clock*4.5f):0.f;float dist=abs(d),end=roadRange;
    if(dist>end*.81f&&(dist>=end||smoothstep(end*.81f,end,dist)>threshold(in.position,u)))discard_fragment();
    float fog=smoothstep(52.f,.97f*roadRange,dist);float fogEnd=.97f*roadRange;
    if(fog>=1.f&&dist>fogEnd+2.f*fwidth(dist)+.05f)return eotf4(float4(horizonColor,1.f));
    float3 neon=mix(float3(1.f,.045f,.4f),float3(.035f,.87f,1.f),float(x>0.f));
    neon=mix(neon,mix(float3(.94f,.58f,.21f),float3(.11f,.99f,.84f),float(x>0.f)),magic);
    if(nitro>0.f){float lights=1.f-smoothstep(0.f,.32f,abs(sin(.9817477f*s)));neon+=nitro*(.2f+.65f*lights)*float3(.3f,.75f,1.f);}
    if(flow>0.f)neon=mix(neon,float3(.18f,1.f,.84f),flow*(.63f+.32f*beat));
    float3 col;
    if(a>15.9999f&&h>.0001f){float seam=repeatStripe(s,4.f,.044f,alongAA);
        col=float3(.105f,.077f,.202f)+.048f*sin(h*31.f);
        col+=float3(.34f,.18f,.25f)*smoothstep(.76f,.80f,h);
        col+=stripe(h-.325f,.02f)*float3(.5f,.32f,.6f);
        col+=neon*(.15f+.16f*flow)*exp(-abs(h-.64f)*6.f);
        col*=1.f-seam*.82f;
        col+=(.85f*neon+.26f)*stripe(h-.675f,.04f);
        col+=stripe(h-.11f,.048f)*repeatStripe(s,6.f,.36f,alongAA)*float3(.85f,.55f,.49f);
    }else{
      float2 uv=float2(x,s);
      float3 grain=rough.sample(roughSampler,uv*float2(.137f,.1125f)).rgb;
      float3 grit=rough.sample(roughSampler,uv*float2(.32f,.55f)).rgb;
      float3 puddles=rough.sample(roughSampler,uv*float2(.064f,.0375f)).rgb;
      float grooves=sin((x+grain.b*.045f)*3.30693f);
      float wet=smoothstep(.22f,.75f,puddles.b*.57f+puddles.g*.38f+grain.g*.22f-.08f*grooves*grooves);
      float fleck=(grain.r-.5f)*.8f+(grit.r-.5f)+(grain.g-.5f);
      wet=mix(wet,1.f,storm.y*.79f);

      float lane=abs(a-3.8f*clamp(floor(a/3.8f+.5f),1.f,1.f+2.f*wide));
        float glare=exp(-abs(scr.x-sun)*aspect*5.f);
        float2 reflected=float2(scr.x+(grit.g-.5f)*.12f+(grain.g-.5f)*.047f,
          2.f*horizon-scr.y+.084f*fleck);
        float3 reflection=fullMirror>.5f?skyReflection(reflected,u):horizonColor*(.56f+.21f*glare);
        col=float3(.069f,.065f,.139f)+float3(.073f,.071f,.105f)*grain.g;
        col+=float3(.06f,.046f,.09f)*(grooves*.27f+fleck+grit.g);
        float gleam=.085f+.33f*wet+.285f*max(.0f,1.f-(horizon-scr.y)*5.f);
        col+=reflection*gleam*float3(.93f,.73f,1.f)*(.76f+fleck*.55f);
        col+=glare*float3(.73f,.18f,.08f)*(.12f+wet*.28f+fleck*.18f);
        col=mix(col,col*float3(.38f,.82f,1.15f)+float3(.0f,.075f,.16f)*wet,deep);
        if(deep>0.f)col+=deep*float3(.08f,.47f,.69f)*pow(1.f-abs(grit.b+grain.b-1.f),17.f)*.46f;
        if(magic>.001f){
          // Moving caustic lace with violet shadows, a silver path to the moon
          // and a second interference pattern that opens up under boost.
          float2 water=float2(x*.065f,s*.0375f)+.043f*(puddles.gb-.5f);
          float ripple=rough.sample(roughSampler,water+float2(.023f,-.012f)*dream).g;
          float crossWave=rough.sample(roughSampler,water.yx*1.5f+float2(.004f,.019f)*dream).b;
          float crest=abs(ripple+.83f*crossWave-.92f);
          float focus=exp(-crest*27.f);
          float glint=exp(-abs(scr.x-sun+.031f*fleck)*aspect*8.f);
          float3 moonlight=mix(float3(.018f,.032f,.097f),float3(.014f,.22f,.25f),wet);
          moonlight+=float3(.024f,.68f,.61f)*focus*(.36f+.56f*wet+.25f*nitro);
          moonlight+=float3(.38f,.095f,.64f)*smoothstep(.19f,.42f,crest);
          moonlight+=float3(.46f,.79f,.92f)*glint*(.16f+.56f*wet+.4f*fleck);
          moonlight+=neon*exp(-abs(a-6.82f-7.6f*wide)*1.48f)*(.2f+.26f*wet);
          col=mix(col,moonlight,magic);
        }
        col+=neon*exp(-abs(a-8.06f-7.6f*wide)*1.12f)*(.27f+.67f*wet+.35f*fleck);
        // Resolve metallic flecks and the streaks cast by roadside windows.
        if(detail>.5f){
          float fine=rough.sample(roughSampler,uv*float2(.65f,.9375f)).r;
          float shimmer=smoothstep(.72f,.93f,fine+.096f*grit.b);
          col+=float3(.54f,.42f,.32f)*shimmer*wet;
          float bands=rough.sample(roughSampler,float2(.37f*x+grain.g*.046f,s*.00625f)).g;
          float glass=pow(smoothstep(.41f,.78f,bands),2.f)*wet;
          col+=neon*glass*(.17f+.34f*deep)*smoothstep(1.3f,7.8f,a);
          float tire=1.f-smoothstep(.03f,.16f,abs(abs(modp(x,3.8f)-1.9f)-.89f));
          col*=1.f-tire*.13f;
        }
        float dash=repeatStripe(s+5.f,10.f,1.89f,alongAA);
        float marks=max(stripe(min(a,lane),.072f)*dash,stripe(a-7.66f-7.6f*wide,.08f));
        col=mix(col,float3(.97f,.82f,.8f)+.22f*fleck+.16f*neon,marks*(.84f+.16f*wet)*(1.f-circuit));        if(plaza>.5f && s<28.f){
          float rear=1.f-smoothstep(3.2f,3.8f,abs(s));
          float tile=abs(modp(x,3.8f)-1.9f);
          float outer=stripe(tile-1.54f,.038f)*rear;
          float bracket=(1.f-smoothstep(1.48f,1.58f,tile))*stripe(abs(s)-3.21f,.055f)*smoothstep(.42f,.51f,tile);
          float3 hue=mix(float3(.99f,.16f,.52f),float3(.16f,.91f,.93f),step(0.f,x));
          float3 deck=float3(.069f,.061f,.14f)+.065f*fleck+grit.g*.08f;
          float grid=max(stripe(modp(s,2.f)-1.f,.017f),stripe(modp(x,1.9f)-.95f,.016f));
          deck*=1.f-.52f*grid;
          deck+=hue*(.14f+.26f*wet+.08f*fleck)*exp(-abs(tile-1.54f)*2.1f);
          deck+=float3(.75f,.31f,.48f)*(.3f+.23f*fleck)*exp(-abs(abs(s)-6.f)*1.35f);
          deck+=hue*(.64f+.27f*grain.r)*(bracket+outer);
          deck+=hue*stripe(abs(s)-10.f,.082f)*.65f;
          float arrows=stripe(modp(s+tile*.65f,3.f)-1.5f,.115f);
          deck+=arrows*(.21f+.53f*max(0.f,sin(s*.7f-clock*2.7f)))*hue*smoothstep(5.f,6.f,s)*(1.f-smoothstep(.96f,1.01f,tile));
          col=mix(deck,col,smoothstep(12.f,28.f,abs(s)));
        }
      col+=neon*stripe(a-7.99f-7.6f*wide,.052f)*.95f;
      if(finishIn>-200.f && abs(d-finishIn)<1.6f){
        float checker=modp(floor(1.5f*x)+floor((d-finishIn)*1.5f),2.f);
        col=mix(float3(.069f,.026f,.153f),float3(1.f),checker);
        col+=float3(.03f,1.f,.75f)*step(1.33f,abs(d-finishIn));
      }
      if(flow>0.f)col+=neon*flow*exp(-abs(lane-1.10f)*5.f)*max(beat,0.f)*.29f;
      // Wet tarmac catches the two tail lamps and the underbody.
      if(storm.y>.001f){
        float spark=pow(max(0.f,grain.b-.16f),3.f);
        float3 reflections=neon*exp(-abs(a-4.32f-7.6f*wide)*.53f);
        col=mix(col,col*.76f+reflections*(.16f+.2f*wet)+float3(.19f,.47f,.74f)*spark,storm.y);
      }
      col+=rearLight(local.xz,fleck,wet,tail.z,lift,u);
      // The rear camera sees the pair of lights spilling onto wet asphalt.
      if(direction<0.f && d>1.8f && d<8.f){
        float offset=abs(x-tail.x-sin(tail.y)*d+.09f*fleck)-.61f;
        float beam=exp(-offset*offset*11.f-(d-1.8f)*.72f-lift);
        col+=float3(.77f,.94f,1.f)*beam*(.27f+.54f*wet+.25f*fleck);
      }
    }return eotf4(float4(mix(col,horizonColor,fog),1.f));
}


// The original Free Ride horizon has the same source geometry but the
// actual original wide sea level -3.6 - 55, not Switchback -3.6.
struct EnvOut{float4 position [[position]];float3 vWorld;};
vertex EnvOut highwayWideHorizonV(const device packed_float3*vertices [[buffer(0)]],constant HWU &u [[buffer(1)]],constant uint &kind [[buffer(2)]],uint id [[vertex_id]]){
    float3 p=float3(vertices[id]);float planeDepth=0.f;
    if(kind==0||kind==1){p.x+=kind==0?u.ridges.x:u.ridges.y;p.z=(-290.f+float(kind)*47.f)*u.route.w;planeDepth=kind==0?.9999875f:.999978f;}
    else if(kind==2){p+=u.eye.xyz;planeDepth=1.f;}
    else if(kind==3){p=p*u.sunWorld.w+u.sunWorld.xyz;planeDepth=.999995f;}
    else {p.z-=204.f*u.route.w;float t=p.z-u.route.y;p.y=-58.6f+sin(t*.58904862f+u.view.z*1.54f+p.x*.18f)*.28f+sin(t*.19634954f+p.x*.45f-u.view.z*1.2f)*.31f;}
    EnvOut o;o.vWorld=p;o.position=u.clip*float4(p,1.f);if(kind!=4)o.position.z=planeDepth*o.position.w;return o;
}
fragment float4 highwayWideHorizonF(EnvOut in [[stage_in]],constant HWU &u [[buffer(1)]],constant uint &kind [[buffer(2)]],texture2d<float> rough [[texture(0)]]){
    float3 vWorld=in.vWorld,cameraPosition=u.eye.xyz,horizonColor=u.horizonColor.xyz;
    float2 resolution=u.screen.xy;float horizon=u.screen.z,sun=u.screen.w,aspect=u.view.x,scale=u.view.y,clock=u.view.z,dream=u.view.w;
    float submerged=u.atmos.x,magic=u.atmos.y,dusk=u.atmos.z,detail=u.quality.x,run=u.route.y;
if(kind<=1){
          float t=smoothstep(0.f,41.f,vWorld.y);
          float3 high=mix(float3(.29f,.067f,.38f),mix(float3(.055f,.078f,.27f),float3(.014f,.092f,.146f),magic),submerged);
          float3 col=mix(horizonColor,high,.14f+t*.86f);
          col+=.048f*sin(vWorld.x*.17f+vWorld.y*.3f);
          return eotf4(float4(col,1.f));
        
}else if(kind==2){
      float2 uv=screen(in.position,u)/resolution;
      float2 p=float2((uv.x-sun)*aspect,uv.y-horizon)/scale;
      float3 ray=normalize(vWorld-cameraPosition);
      float2 n=ray.xy/(.4f+abs(ray.z));
      // This is a draw-wide world blend, not screen-space coverage. Skip
      // the world with zero contribution without breaking mip gradients at
      // an edge or allocating another shader when the ride crosses water.
      float stars=0.f;
      if(submerged<1.f||magic>.001f)stars=rough.sample(roughSampler,1.08f*n,bias(-1.f)).r;
      float3 col=float3(0.f);
      if(submerged<1.f){
        float a=length(p-float2(0.f,.047f));
        float solar=exp(-6.9f*a);
        float y=max(0.f,p.y);
        col=mix(float3(.99f,.31f,.51f),float3(.69f,.055f,.47f),smoothstep(.0f,.148f,y));
        col=mix(col,float3(.17f,.035f,.43f),smoothstep(.09f,.236f,y));
        col=mix(col,float3(.023f,.018f,.17f),smoothstep(.17f,.34f,y));
        col+=solar*solar*float3(1.f,.51f,.02f);
        float2 q=float2(n.x*.25f+clock*.00084f,n.y*1.35f);
        float c=noise(rough,q)*.65f+sharp(rough,.68f*q)*.35f;
        float wisps=smoothstep(.43f,.64f,c)*smoothstep(.05f,.13f,a);
        col+=wisps*float3(.6f,.21f,.23f)*(.35f+1.6f*solar);
        col-=smoothstep(.59f,.76f,c)*float3(.42f,.17f,.13f);
        if(detail>.5f){
          float2 stretch=n*float2(.28f,3.8f)+float2(clock*.002f,0.f);
          float folds=noise(rough,stretch)+.5f*sharp(rough,stretch*1.14f)+.25f*sharp(rough,stretch*2.35f);
          col+=float3(.53f,.18f,.135f)*smoothstep(.915f,1.18f,folds)*smoothstep(.03f,.135f,a);
          col+=float3(.49f,.26f,.17f)*exp(-abs(folds-1.09f)*28.f)*smoothstep(.03f,.13f,a);
        }
        col+=smoothstep(.81f,.985f,stars)*smoothstep(.12f,.32f,y)*float3(.77f,.74f,1.f);
        col=mix(col,col*float3(.81f,.69f,1.14f)+float3(.04f,.015f,.11f),dusk*.56f);
        if(submerged==0.f){
          return eotf4(float4(col,1.f));
        }
      }
      float2 drift=n*float2(.73f,.081f);
      float rays=pow(smoothstep(.34f,.8f,noise(rough,drift+clock*.001f)),2.f);
      float3 deep=float3(0.f);
      if(magic<1.f){
        float depth=smoothstep(-.012f,.21f,p.y);
        deep=mix(float3(.13f,.065f,.37f),float3(.014f,.22f,.46f),depth);
        deep+=float3(.01f,.58f,.58f)*smoothstep(.15f,.43f,p.y);
        deep+=float3(.15f,.68f,.77f)*(depth+.18f)*rays*.52f;
        deep+=float3(.16f,.76f,.96f)*exp(-length((p-float2(0.f,.28f))*float2(1.7f,2.1f))*4.2f);
        deep+=float3(.55f,.02f,.54f)*exp(-abs(p.y)*17.f)*.42f;
        float2 ocean=ray.xz/(max(.03f,ray.y)+.07f);
        float surface=noise(rough,ocean*.13f+clock*.003f)+sharp(rough,ocean*.089f-clock*.004f);
        deep+=float3(.17f,.55f,.72f)*smoothstep(.17f,.72f,ray.y)*pow(1.f-min(1.f,abs(surface-1.f)),6.f);
        float shaft=noise(rough,float2(ray.x*.97f,ray.z*.192f)+float2(.006f*clock,.0f));
        deep+=float3(.028f,.12f,.19f)*smoothstep(.37f,.72f,shaft)*depth;
      }
      if(magic>.001f){
        // A rotating ocean seen from below. Ripples pull the light into a
        // vortex while the occultation and the stars stay in focus.
        float2 l=p-float2(0.f,.086f);
        float r=length(l);
        float phi=atan2(l.y,l.x);
        float turn=3.1f*sqrt(r)+dream*.036f;
        float2x2 spin=float2x2(float2(cos(turn),sin(turn)),float2(-sin(turn),cos(turn)));
        float2 v=spin*l;
        float2 bend=float2(noise(rough,v*1.41f+dream*.004f),noise(rough,v*1.83f-dream*.003f))-.5f;
        float w=noise(rough,v*1.25f+.39f*bend)+.56f*sharp(rough,2.15f*v-.16f*bend);
        w+=.21f*sharp(rough,4.7f*v+bend*.29f);
        float3 voidSky=mix(float3(.006f,.018f,.08f),float3(.024f,.23f,.38f),smoothstep(.48f,1.08f,w));
        voidSky+=float3(.02f,.61f,.57f)*smoothstep(.83f,1.19f,w);
        voidSky+=float3(.53f,.21f,.92f)*pow(1.f-smoothstep(.0f,.21f,abs(w-.69f)),4.f)*.43f;
        voidSky+=float3(.27f,.69f,.79f)*smoothstep(.75f,.963f,stars);
        voidSky+=float3(.025f,.24f,.25f)*rays;
        voidSky*=.55f+.45f*smoothstep(-.05f,.08f,p.y);
        voidSky+=float3(.06f,.68f,.94f)*exp(-r*14.f);
        voidSky+=float3(.64f,.94f,.98f)*exp(-abs(r-.047f)*61.f);
        // Brass orbits, mirrored glyphs and a refracted halo.
        float ring=abs(r-.071f-.0008f*sin(12.f*phi+dream*.3f));
        float jewel=pow(.5f+.5f*cos(phi*12.f+dream*.42f),84.f);
        float ticks=pow(.5f+.5f*cos(phi*84.f+dream*.18f),3.f);
        float3 gold=float3(1.f,.74f,.34f);
        voidSky+=gold*(exp(-ring*740.f)+exp(-abs(r-.075f)*360.f)*(.44f*ticks+1.6f*jewel));
        voidSky+=float3(.48f,.16f,.79f)*exp(-abs(r-.101f)*90.f)*pow(.5f+.5f*sin(phi*6.f-dream*.24f),3.f);
        voidSky+=float3(.55f,.38f,.16f)*exp(-abs(p.y)*38.f);
        deep=mix(deep,voidSky,magic);
      }
      return eotf4(float4(mix(col,deep,submerged),1.f));
    
}else if(kind==3){
      float2 uv=screen(in.position,u)/resolution;
      float y=(uv.y-horizon)/scale;
      if(magic>.5f){
        float2 q=float2((uv.x-sun)*aspect/scale,y-.086f)/.047f;
        float2 uvMoon=q*.13f+float2(.24f,.19f);
        float shell=noise(rough,uvMoon)+.59f*sharp(rough,q*.49f);
        float rim=smoothstep(.35f,1.05f,length(q));
        float shadow=smoothstep(.47f,1.02f,length(q-float2(-.42f,.39f)));
        float3 pearl=mix(float3(.028f,.088f,.21f),float3(.71f,.99f,1.f),shadow*.93f);
        pearl+=float3(.28f,.2f,.17f)*(shell-.71f);
        pearl+=float3(.48f,.8f,.82f)*rim*rim;
        pearl=mix(float3(.038f,.2f,.32f),pearl,smoothstep(.5f,.93f,magic));
        return eotf4(float4(pearl,1.f));
      }
      float cycle=(y+.002f)*73.f;
      float gap=clamp(.54f-y*6.8f,0.f,.66f);
      if(y<.066f && fract(cycle)<gap)discard_fragment();
      float3 disc=mix(float3(1.f,.04f,.45f),float3(1.f,.55f,.03f),smoothstep(.005f,.084f,y));
      disc=mix(disc,float3(1.f,.99f,.74f),smoothstep(.065f,.15f,y));
      disc=mix(disc,float3(.89f,.22f,.93f)+float3(.05f,.65f,.1f)*smoothstep(.025f,.16f,y),dusk*.31f);
      disc=mix(disc,float3(.22f,.85f,1.f),submerged*.92f);
      return eotf4(float4(disc,1.f));
    
}else{
        float2 uv=screen(in.position,u)/resolution;
        float2 p=float2(vWorld.x,vWorld.z-run);
        float a=noise(rough,p*float2(.004f,.015625f)+float2(0.f,clock*.004f));
        float b=sharp(rough,p*float2(.004f,.015625f)-float2(.002f*clock,.001f*clock));
        float c=sharp(rough,p*float2(.01f,.03125f));
        float blend=a*.54f+b*.28f+c*.18f;
        if(detail>.5f)blend+=.22f*(sharp(rough,p*float2(.021f,.0625f)-float2(.001f,.012f)*clock)-.5f);
        float light=exp(-max(0.f,abs(uv.x-sun)-.034f)*13.f);
        float d=distance(vWorld,cameraPosition);
        float3 col=mix(float3(.045f,.037f,.19f),float3(.38f,.09f,.43f),smoothstep(.27f,.61f,blend));
        col+=float3(.67f,.14f,.35f)*smoothstep(.52f,.595f,blend);
        col+=float3(.95f,.33f,.15f)*light*smoothstep(.23f,.61f,blend);
        col+=float3(.45f,.32f,.49f)*smoothstep(.63f,.75f,blend);
        float3 deep=float3(.008f,.025f,.17f)+float3(.035f,.46f,.64f)*pow(blend,3.f);
        if(magic>.0f){
          float lace=abs(a+b+.16f*c-1.071f);
          float foam=exp(-19.f*lace);
          float3 seaDark=float3(.012f,.053f,.102f)+float3(.0f,.35f,.37f)*blend;
          seaDark+=float3(.16f,.88f,.84f)*foam*(.32f+.68f*smoothstep(.35f,.68f,c));
          seaDark+=float3(.53f,.94f,1.f)*light*(.15f+.93f*foam);
          deep=mix(deep,seaDark,magic);
        }
        col=mix(col,deep,submerged);
        return eotf4(float4(mix(col,horizonColor,smoothstep(40.f,370.f,d)),1.f));
      
}}

// Standalone Apple GPU witness only: determine how this Metal viewport
// names the original GL CCW clip-space triangle. Not used by scene draws.
struct HighwayWindingProbeOut{float4 position [[position]];};
vertex HighwayWindingProbeOut highwayWindingProbeV(uint id [[vertex_id]]){
    float2 p=id==0 ? float2(-.65f,-.65f):id==1 ? float2(.65f,-.65f):float2(0.f,.65f);
    HighwayWindingProbeOut out;out.position=float4(p,.5f,1.f);return out;
}
fragment float4 highwayWindingProbeF(){return float4(1.f,0.f,0.f,1.f);}
