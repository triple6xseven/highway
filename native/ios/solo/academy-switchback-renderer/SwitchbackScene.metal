#include <metal_stdlib>
using namespace metal;
// Source-specific Switchback mobile clear-weather branch only. No generic
// mountain/Arcade/plaza/PC shader paths. Actual source geometry and texture.
struct SBU {float4x4 clip;float4 eye,screen,view,atmos,route,quality,horizonColor,sunWorld,ridges,lampOrigin,lampSpread,tail,right,up,forward;};
constexpr sampler roughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
inline float modp(float a,float b){return a-b*floor(a/b);} inline float2 modp(float2 a,float b){return a-b*floor(a/b);}
inline float3 eotf(float3 c){return select(c/12.92f,pow(max((c+.055f)/1.055f,0.f),float3(2.4f)),c>.04045f);} inline float4 eotf4(float4 c){return float4(eotf(c.xyz),c.w);}
inline float2 screen(float4 p,constant SBU &u){return float2(p.x,u.screen.y-p.y);}
inline float threshold(float4 p,constant SBU &u){return fract(52.982f*fract(dot(screen(p,u),float2(.06711056f,.00583715f))));}
inline float stripe(float x,float width){float aa=.0005f+.64f*fwidth(x);return 1.f-smoothstep(width-aa,width+aa,abs(x));}
inline float repeatStripe(float s,float period,float width,float aa){return 1.f-smoothstep(width-aa,width+aa,abs(modp(s,period)-.5f*period));}
inline float litArea(float x,float width){return floor(x)*width+min(fract(x),width);}
inline float bars(float x,float start,float width){float dx=max(.001f,fwidth(x));float a=x-start-.5f*dx;return clamp((litArea(a+dx,width)-litArea(a,width))/dx,0.f,1.f);}
inline float wire(float v,float width){float px=max(.0005f,fwidth(v));return (1.f-smoothstep(width-px*.5f,width+px*.5f,abs(v)))*min(1.f,width*2.5f/px);}
inline float noise(texture2d<float> rough,float2 p){return rough.sample(roughSampler,p).b;}
inline float sharp(texture2d<float> rough,float2 p){return rough.sample(roughSampler,p).g;}
  float3 rearLight(float2 surfacePoint, float fleck, float wet, float brake, float lift, constant SBU &u){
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
  }  float3 skyReflection(float2 screen,constant SBU &u){
    float sun=u.screen.w,aspect=u.view.x,horizon=u.screen.z,scale=u.view.y,submerged=u.atmos.x;
    float2 p=float2((screen.x-sun)*aspect,screen.y-horizon)/scale;
    float sunMask=1.f-smoothstep(.085f,.13f,length(p-float2(0.f,.047f)));
    float3 fill=mix(float3(.96f,.16f,.48f),float3(.076f,.03f,.35f),smoothstep(.0f,.29f,p.y));
    fill+=float3(.54f,.42f,.12f)*sunMask;
    return mix(fill,float3(.024f,.19f,.64f)+float3(.1f,.77f,.94f)*sunMask,submerged);
  }
struct RoadOut{float4 position [[position]];float3 local;float2 crossSection;float along;};
vertex RoadOut switchbackRoadV(const device float*vertices [[buffer(0)]],constant SBU &u [[buffer(1)]],const device float*station [[buffer(2)]],uint id [[vertex_id]]){
    uint i=id*5;float3 p=float3(vertices[i],vertices[i+1],vertices[i+2]);RoadOut o;o.position=u.clip*float4(p,1);o.local=p;o.crossSection=float2(vertices[i+3],vertices[i+4]);o.along=station[id]*u.route.w;return o;
}
fragment float4 switchbackRoadF(RoadOut in [[stage_in]],constant SBU &u [[buffer(1)]],texture2d<float> rough [[texture(0)]]){
    float x=in.crossSection.x,h=in.crossSection.y,a=abs(x),d=in.along,s=d+u.route.x,alongAA=.0005f+.64f*fwidth(d);
    float2 scr=screen(in.position,u)/u.screen.xy;float3 local=in.local,horizonColor=u.horizonColor.xyz,tail=u.tail.xyz;
    float horizon=u.screen.z,sun=u.screen.w,aspect=u.view.x,clock=u.view.z,dream=u.view.w,detail=u.quality.x,roadRange=u.quality.y,flow=u.quality.w;
    float deep=u.atmos.x,magic=u.atmos.y,nitro=u.atmos.w,lapPosition=u.route.z,direction=u.route.w,lift=0.f,wide=0.f,circuit=1.f,fullMirror=1.f,finishIn=-200.f;float4 storm=float4(0.f);
    float beat=flow>0.f?sin(.327249235f*s-clock*4.5f):0.f;float dist=abs(d),end=roadRange;
    if(dist>end*.81f&&(dist>=end||smoothstep(end*.81f,end,dist)>threshold(in.position,u)))discard_fragment();
    float fog=smoothstep(52.f,.97f*roadRange,dist);float fogEnd=.97f*roadRange;
    if(fog>=1.f&&dist>fogEnd+2.f*fwidth(dist)+.05f)return eotf4(float4(horizonColor,1.f));
    float3 neon=mix(float3(1.f,.045f,.4f),float3(.035f,.87f,1.f),float(x>0.f));
    neon=mix(neon,mix(float3(.94f,.58f,.21f),float3(.11f,.99f,.84f),float(x>0.f)),magic);
    if(nitro>0.f){float lights=1.f-smoothstep(0.f,.32f,abs(sin(.9817477f*s)));neon+=nitro*(.2f+.65f*lights)*float3(.3f,.75f,1.f);}
    if(flow>0.f)neon=mix(neon,float3(.18f,1.f,.84f),flow*(.63f+.32f*beat));
    float3 col;
    if(a>8.3999f&&h>.0001f){float seam=repeatStripe(s,4.f,.044f,alongAA);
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
        col=mix(col,float3(.97f,.82f,.8f)+.22f*fleck+.16f*neon,marks*(.84f+.16f*wet)*(1.f-circuit));        if(circuit>.5f){
          float edge=smoothstep(7.11f,7.16f,a);
          float3 curb=mix(float3(.99f,.06f,.33f),float3(.98f,.95f,1.f),stripe(modp(s,4.f)-2.f,1.f));
          col=mix(col,curb*(.75f+fleck*.12f),edge*.95f);
          col+=float3(.9f,.91f,.85f)*stripe(a-6.93f,.074f);
          col*=1.f-.225f*stripe(abs(a-4.4f),.15f);
          float flag=modp(floor(2.f*x)+floor(2.f*s),2.f);
          if(abs(d+lapPosition)<1.f||abs(d+lapPosition-1680.f)<1.f)col=mix(float3(.05f),float3(.99f),flag);
        }      col+=neon*stripe(a-7.99f-7.6f*wide,.052f)*.95f;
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

struct EnvOut{float4 position [[position]];float3 vWorld;};
vertex EnvOut switchbackHorizonV(const device packed_float3*vertices [[buffer(0)]],constant SBU &u [[buffer(1)]],constant uint &kind [[buffer(2)]],uint id [[vertex_id]]){
    float3 p=float3(vertices[id]);float planeDepth=0.f;
    if(kind==0||kind==1){p.x+=kind==0?u.ridges.x:u.ridges.y;p.z=(-290.f+float(kind)*47.f)*u.route.w;planeDepth=kind==0?.9999875f:.999978f;}
    else if(kind==2){p+=u.eye.xyz;planeDepth=1.f;}
    else if(kind==3){p=p*u.sunWorld.w+u.sunWorld.xyz;planeDepth=.999995f;}
    else {p.z-=204.f*u.route.w;float t=p.z-u.route.y;p.y=-3.6f+sin(t*.58904862f+u.view.z*1.54f+p.x*.18f)*.28f+sin(t*.19634954f+p.x*.45f-u.view.z*1.2f)*.31f;}
    EnvOut o;o.vWorld=p;o.position=u.clip*float4(p,1.f);if(kind!=4)o.position.z=planeDepth*o.position.w;return o;
}
fragment float4 switchbackHorizonF(EnvOut in [[stage_in]],constant SBU &u [[buffer(1)]],constant uint &kind [[buffer(2)]],texture2d<float> rough [[texture(0)]]){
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

struct PropV {float4 position,normal,color,uv,aux;};struct PropI{float4x4 transform;float4 fade;};
struct PropOut {float4 position [[position]];float3 local,normal,world,center;float4 color;float2 uv;float depth,fade;};
vertex PropOut switchbackPropV(const device PropV*vertices [[buffer(0)]],constant SBU &u [[buffer(1)]],const device PropI*instances [[buffer(2)]],constant uint &kind [[buffer(3)]],uint id [[vertex_id]],uint iid [[instance_id]]){
    PropV v=vertices[id];PropI i=instances[iid];float3 p=v.position.xyz;PropOut o;
    o.local=p;o.uv=v.uv.xy;o.center=i.transform[3].xyz;o.fade=i.fade.x;o.color=v.color;
    o.normal=float3x3(i.transform[0].xyz,i.transform[1].xyz,i.transform[2].xyz)*v.normal.xyz;
    if(kind==1){float span=abs(p.x)*.2f,phase=u.view.z*1.83f-span*1.8f+i.transform[3].x*.027f;p.y+=span*span*(2.f*sin(phase)+.42f);p.y+=max(0.f,p.z-2.f)*.19f*sin(phase-p.z);}
    else if(kind==4)p.x+=.027f*sin(u.view.z*1.1f+o.uv.y*6.28f);
    else if(kind==5)p.y+=.043f*sin(8.f*p.z+u.view.z*2.35f);
    if(kind==9){o.local=v.aux.xyz;o.normal=normalize(o.normal);}
    if(kind==10||kind==11){float clock=u.view.z,n=float(iid);o.color.xyz=v.aux.xyz;
        if(kind==10){float t=clamp(.41f-p.x*.0535f,0.f,1.f),phase=clock*2.15f+p.x*.235f+i.transform[3].x*.032f;p.z+=t*t*(2.44f*sin(phase)+.31f*sin(phase*1.7f));p.x+=t*t*.6f*cos(phase)*cos(phase);p.y+=smoothstep(1.75f,6.f,abs(p.z))*.73f*sin(clock*1.64f);o.color.xyz+=.095f*float3(.2f,.8f,1.f)*sin(clock*1.32f+p.x*1.14f+p.z*2.1f);}
        else{float t=clamp(.45f-p.x*.7f,0.f,1.f);p.z+=t*t*.27f*sin(n*3.2f+p.x*3.1f+clock*12.f);o.color.xyz=mix(o.color.xyz,o.color.zxy,fract(n*.618f)*.74f);o.color.xyz*=1.f+.32f*cos(n+clock*3.f);}
    }
    float4 world=i.transform*float4(p,1.f);o.world=world.xyz;o.position=u.clip*world;o.depth=o.position.w;
    if(kind==10||kind==11)o.fade=(1.f-smoothstep(46.f,158.f,length(o.world-u.eye.xyz)))*smoothstep(.05f,.76f,max(0.f,u.atmos.x-u.atmos.y));
    return o;
}
fragment float4 switchbackPropF(PropOut in [[stage_in]],constant SBU &u [[buffer(1)]],constant uint &kind [[buffer(3)]],texture2d<float> rough [[texture(0)]],bool front [[front_facing]]){
    float clock=u.view.z,submerged=u.atmos.x,nitro=u.atmos.w,detail=u.quality.x,roadRange=u.quality.y;
    float3 horizonColor=u.horizonColor.xyz,center=in.center,vLocal=in.local,normalV=in.normal,cameraPosition=u.eye.xyz;
    float2 coord=in.uv;float depth=in.depth;
    if(kind<10&&in.fade<1.f&&in.fade<=threshold(in.position,u))discard_fragment();
    if(kind<=1){
        // Same source MeshBasicMaterial linear Fog as the existing native
        // OriginalShowroom shader, including actual district colour weights.
        float3 fogColor=mix(eotf(float3(244.f,120.f,163.f)/255.f),eotf(float3(38.f,54.f,121.f)/255.f),u.atmos.x);
        fogColor=mix(fogColor,eotf(float3(6.f,52.f,82.f)/255.f),u.atmos.y);
        return float4(mix(in.color.xyz,fogColor,smoothstep(45.f,u.quality.y*(.98f-.19f*u.atmos.x),in.depth)),1.f);
    }
    else if(kind==2){float2 p=in.uv;

        float2 q=float2(p.x,abs(p.y-.5f));
        float a=q.x*3.f+q.y*.87f;
        float aa=fwidth(a);
        float mark=1.f-smoothstep(.17f-aa,.17f+aa,abs(fract(a)-.70f));
        float3 chevron=mix(float3(.02f,.84f,1.f),float3(1.f,.34f,.04f),front?1.f:0.f);
        float flash=.78f+.22f*sin(9.f*p.x-clock*6.f);
        float3 color=mix(float3(.014f,.007f,.062f),chevron*flash,mark);
        if(q.y>.455f||abs(q.x-.5f)>.49f)color=chevron;
        return float4(color,1.f);
      
}else if(kind==3){
      float3 color=float3(0.f);
      
    float3 n=normalize(normalV);
    float lit=dot(n,normalize(float3(.64f,.37f,.45f)))*.5f+.5f;
    color=mix(float3(.077f,.035f,.23f),float3(.385f,.075f,.39f),lit);
    color+=float3(.58f,.14f,.19f)*pow(lit,6.f);
    float terrace=smoothstep(.115f,.24f,vLocal.y);
    color=mix(color,float3(.045f,.15f,.27f)+lit*float3(.07f,.26f,.23f),terrace);
    color+=float3(.03f,.61f,.89f)*smoothstep(.213f,.231f,vLocal.y);
  
      float haze=smoothstep(33.f,roadRange,depth);
      return eotf4(float4(mix(color,horizonColor,haze),1.f));
    
}else if(kind==4){
      float3 color=float3(0.f);
      
  float2 q=float2(coord.x*.67f,coord.y*.062f+clock*.18f);
  float foam=rough.sample(roughSampler,q).g;
  float spray=rough.sample(roughSampler,q*float2(.45f,1.4f)).b;
  float shine=smoothstep(.43f,.69f,foam*.5f+spray*.5f);
  color=mix(float3(.13f,.21f,.56f),float3(.06f,.91f,.98f),.17f+.77f*shine);
  color+=float3(.91f,.42f,.71f)*pow(1.f-coord.x,3.f);
  color+=float3(.62f,.54f,.67f)*smoothstep(.59f,.72f,foam);
  color+=.31f*pow(coord.y,6.f);
  float waterThread=rough.sample(roughSampler,q*float2(2.2f,.65f)+float2(.1f*spray,clock*.13f)).g;
  color+=float3(.21f,.56f,.57f)*smoothstep(.48f,.71f,waterThread);
  color*=float3(.68f,1.f,1.f);
  color+=float3(.21f,.36f,.53f)*smoothstep(.67f,.84f,abs(coord.x-.5f)*2.f);
  if(detail>.5f){
    float froth=rough.sample(roughSampler,coord*float2(.85f,.51f)+float2(.0f,clock*.25f)).g;
    color+=float3(.51f,.68f,.69f)*smoothstep(.55f,.79f,.58f*froth+.42f*waterThread);
  }

    if(foam+.2f<abs(coord.x-.5f)*.98f)discard_fragment();
  
      float haze=smoothstep(33.f,roadRange,depth);
      return eotf4(float4(mix(color,horizonColor,haze),1.f));
    
}else if(kind==5){
      float3 color=float3(0.f);
      
  float2 q=float2(coord.x*.67f,coord.y*.062f+clock*.18f);
  float foam=rough.sample(roughSampler,q).g;
  float spray=rough.sample(roughSampler,q*float2(.45f,1.4f)).b;
  float shine=smoothstep(.43f,.69f,foam*.5f+spray*.5f);
  color=mix(float3(.13f,.21f,.56f),float3(.06f,.91f,.98f),.17f+.77f*shine);
  color+=float3(.91f,.42f,.71f)*pow(1.f-coord.x,3.f);
  color+=float3(.62f,.54f,.67f)*smoothstep(.59f,.72f,foam);
  color+=.31f*pow(coord.y,6.f);
  float waterThread=rough.sample(roughSampler,q*float2(2.2f,.65f)+float2(.1f*spray,clock*.13f)).g;
  color+=float3(.21f,.56f,.57f)*smoothstep(.48f,.71f,waterThread);
  color*=float3(.68f,1.f,1.f);
  color+=float3(.21f,.36f,.53f)*smoothstep(.67f,.84f,abs(coord.x-.5f)*2.f);
  if(detail>.5f){
    float froth=rough.sample(roughSampler,coord*float2(.85f,.51f)+float2(.0f,clock*.25f)).g;
    color+=float3(.51f,.68f,.69f)*smoothstep(.55f,.79f,.58f*froth+.42f*waterThread);
  }

    float lip=rough.sample(roughSampler,float2(coord.x*.31f+clock*.009f,.0f)).g;
    float froth=rough.sample(roughSampler,coord*float2(.76f,.19f)+float2(0.f,-.06f*clock)).g;
    float edge=.71f+.27f*lip+froth*.12f-coord.y;
    if(edge<0.f)discard_fragment();
    color*=float3(.67f,.96f,1.f)*(.92f+.83f*froth);
    color+=float3(.71f,.91f,1.f)*smoothstep(.59f,.83f,froth+.16f*(1.f-smoothstep(.0f,.32f,edge)));
    color+=float3(.73f,.65f,.95f)*exp(-23.f*edge);
    color+=float3(.63f,.5f,.5f)*smoothstep(.65f,.97f,coord.y);
    color*=.62f+.54f*coord.y;
  
      float haze=smoothstep(33.f,roadRange,depth);
      return eotf4(float4(mix(color,horizonColor,haze),1.f));
    
}else if(kind==6){
      float3 color=float3(0.f);
      
    float face=step(abs(normalV.z),.1f);
    float3 glow=mix(float3(.07f,.93f,.99f),float3(1.f,.04f,.59f),step(.0f,center.x));
    float edge=abs(coord.x-.5f)*2.f;
    float2 facade=coord*float2(5.f,20.f);
    float facadeLevel=fract(facade.y);
    float port=fract(facade.x);
    float window=bars(facade.y,.51f,.49f)*bars(facade.x,.38f,.62f);
    float off=rough.sample(roughSampler,floor(facade)*.045f,level(0.f)).g;
    float fade=smoothstep(.35f,1.12f,length(fwidth(facade)));
    color=float3(.035f,.024f,.134f)+float3(.025f,.055f,.12f)*face;
    color+=glow*window*mix(step(.47f,off),.6f,fade)*.59f;
    if(detail>.5f){
      color+=glow*mix(exp(-abs(port-.41f)*21.f),.095f,fade)*.28f;
      color+=glow*mix(pow(max(0.f,1.f-abs(facadeLevel-.805f)*3.25f),3.f)*off,.074f,fade)*.51f;
      float2 grid=float2(16.f,62.f)*coord;
      float w=rough.sample(roughSampler,floor(grid)*.0195f,level(0.f)).r;
      float lamp=mix(step(.66f,w),.34f,smoothstep(.24f,.9f,length(fwidth(grid))));
      color+=float3(.26f,.26f,.45f)*lamp*bars(grid.y,.54f,.46f)*bars(grid.x,.34f,.66f);
    }
    color+=glow*(smoothstep(.937f,.96f,edge)+step(.982f,coord.y));
    color+=float3(.83f,.38f,.84f)*bars(facade.y,.966f,.034f)*.48f;
    color+=glow*exp(-abs(coord.y-.86f)*47.f);
  
      float haze=smoothstep(33.f,roadRange,depth);
      return eotf4(float4(mix(color,horizonColor,haze),1.f));
    
}else if(kind==7){
      float3 color=float3(0.f);
      
    float2 p=coord-.5f;
    float3 glow=mix(float3(1.f,.028f,.45f),float3(.11f,.91f,1.f),step(.0f,center.x));
    color=float3(.047f,.014f,.134f)+glow*.19f;
    float frame=max(abs(p.x),abs(p.y));
    float chevrons=(p.y+.15f*abs(p.x))*4.3f+clock*1.8f;
    float aa=max(.001f,fwidth(frame)*.6f);
    color+=glow*bars(chevrons,.37f,.31f)*(1.f-smoothstep(.352f-aa,.352f+aa,frame));
    color+=glow*(1.f-smoothstep(.028f-aa,.028f+aa,abs(frame-.452f)));
    color+=glow*nitro*.33f;
  
      float haze=smoothstep(33.f,roadRange,depth);
      return eotf4(float4(mix(color,horizonColor,haze),1.f));
    
}else if(kind==8){
      float3 color=float3(0.f);
      
    float3 n=normalize(normalV);
    color=mix(float3(.086f,.38f,.68f),float3(.37f,1.f,1.f),1.f-abs(n.z));
    color+=float3(.8f,.19f,.41f)*pow(max(0.f,n.y),5.f);
  
      float haze=smoothstep(33.f,roadRange,depth);
      return eotf4(float4(mix(color,horizonColor,haze),1.f));
    
}else if(kind==9){float3 pane=in.local,world=in.world;float strength=u.atmos.y,range=u.quality.z;
    float dist=length(world-cameraPosition);
    float3 n=front?normalV:-normalV;
    if(dot(n,cameraPosition-world)<0.f)n=-n;
    float moon=max(0.f,dot(n,normalize(float3(-.69f,.55f,-.52f))));
    float rim=1.f-abs(dot(n,normalize(world-cameraPosition)));
    float3 gold=float3(1.f,.69f,.24f),aqua=float3(.11f,.92f,.97f);
    float3 color=float3(.028f,.039f,.096f)+moon*float3(.105f,.286f,.323f);
    color+=rim*rim*float3(.052f,.15f,.23f);
    if(pane.z<2.5f){
      float2 uv=float2(world.x+world.z,world.y);
      float stone=rough.sample(roughSampler,uv*.046f).g;
      color*=.62f+.77f*stone;
      if(pane.z>.5f)color+=float3(.04f,.081f,.12f);
      if(pane.z>1.5f)color=gold*(.31f+.46f*moon+.41f*rim);
      if(detail>.5f){
        float shimmer=rough.sample(roughSampler,uv*float2(.028f,.058f)+clock*.008f).g;
        color+=aqua*.115f*exp(-abs(shimmer-.52f)*31.f);
      }
    }else if(pane.z<3.5f)color=mix(gold,aqua,moon);
    else {
      float2 p=pane.xy;
      float footprint=length(fwidth(p));
      float aa=max(.013f,footprint);
      float lead=0.f,hot=0.f,edge=0.f;
      if(pane.z<4.5f){
        float x=abs(p.x);
        float a=length(float2(x+1.f,max(0.f,p.y-.69f)*5.59f));
        if(a>2.f)discard_fragment();
        float frame=2.f-a;
        float yy=p.y*5.4f;
        float lozenge=abs(2.f*abs(fract(yy)-.5f)+abs(x-.5f)*1.8f-1.f);
        lead=min(min(x,abs(x-.63f)),lozenge);
        hot=smoothstep(.13f,.41f,.42f-abs(x-.36f))*pow(.5f+.5f*cos(yy*6.283f),2.f);
        edge=min(frame,p.y*5.f);
      }else{
        p.y=2.f*p.y-1.f;
        float r=length(p);
        if(r>1.f)discard_fragment();
        float a=atan2(p.y,p.x);
        float petal=abs(sin(a*6.f));
        float star=.6f+.19f*cos(a*12.f);
        lead=min(abs(r-star),min(r*petal,abs(r-.31f)));
        hot=smoothstep(.1f,.91f,petal)+1.f-smoothstep(.0f,.28f,r);
        edge=1.f-r;
      }
      // When tracery is smaller than a pixel, converge to the tint of the
      // panel instead of alternating between individual lead lines.
      float pattern=1.f-smoothstep(.055f,.185f,footprint);
      float paneLight=smoothstep(.025f-aa,.052f+aa,lead);
      color=mix(aqua,float3(.5f,.32f,1.f),.19f+.23f*sin(23.f*p.y));
      color=mix(color,gold,mix(.32f,min(1.f,hot),pattern));
      float glow=.64f+.33f*mix(.68f,paneLight,pattern);
      
        glow+=.14f*sin(clock*1.21f+world.y*.82f);
      
      color*=glow;
      color=mix(color,float3(1.f,.89f,.51f),1.f-smoothstep(.015f,.065f+aa,edge));
      color*=mix(.78f,.39f+.61f*smoothstep(.014f-aa,.026f+aa,lead),pattern);
    }
    
    float fog=smoothstep(14.f,range,dist);
    float3 sky=mix(color,horizonColor,1.f-strength*(1.f-fog));
    return eotf4(float4(sky,1.f));
  
}else if(kind==10||kind==11){float3 vPaint=in.color.xyz,local=in.local;float2 skin=in.uv;float horizonFade=in.fade;
        if(horizonFade<.003f)discard_fragment();
        float3 c=vPaint;
        if(kind==10){
          if(skin.x>.5f){
            // Fine dotted rows bend with the body instead of sliding over it.
            float2 grid=float2(1.87f*local.x,skin.y*18.f);
            grid.y+=.21f*sin(local.x*1.04f+grid.y*.25f);
            grid.x+=.32f*floor(grid.y)+.11f*sin(grid.y*2.f);
            float2 d=fract(grid)-.5f;
            float radius=.148f+.042f*cos(floor(grid.x)*4.7f+floor(grid.y)*1.46f);
            float aa=min(.24f,.54f*length(fwidth(grid)));
            float dots=1.f-smoothstep(radius-aa,radius+aa+.015f,length(d));
            float back=smoothstep(-.76f,.26f,local.y);
            float shine=.85f+.15f*sin(clock*2.f+.72f*local.x);
            c+=back*shine*(dots*float3(.76f,1.f,1.f)+exp(-dot(d,d)*19.f)*float3(.0f,.32f,.43f));
            float line=abs(fract(local.x*.95f+.1f*local.y)-.5f);
            c+=back*(1.f-smoothstep(.0f,.058f,line))*float3(.03f,.11f,.14f);
            float slit=abs(fract((local.x-3.68f)*3.04f-local.y*local.y*.29f)-.5f);
            float gillMask=step(3.68f,local.x)*step(local.x,5.31f)*(1.f-smoothstep(.54f,.93f,abs(local.y)));
            c=mix(c,float3(.015f,.07f,.19f),gillMask*(1.f-smoothstep(.056f,.2f,slit)));
          }
        }
        return eotf4(float4(c,horizonFade));
      
} discard_fragment();return float4(0.f);}

struct WraithOut{float4 position [[position]];float2 coord;float4 pigment;float kind [[flat]];float edge;};
vertex WraithOut switchbackWraithV(const device PropV*vertices [[buffer(0)]],constant SBU &u [[buffer(1)]],const device PropI*instances [[buffer(2)]],constant uint &unused [[buffer(3)]],uint id [[vertex_id]],uint iid [[instance_id]]){
    PropV v=vertices[id];PropI i=instances[iid];float clock=u.view.z,strength=u.atmos.y,farLimit=u.ridges.w;float3 cameraPosition=u.eye.xyz;const float pi=3.14159265f;

    float x=v.position.x, t=v.position.y;
    float kind=v.position.z;
    float2 coord=float2(x,t);
    float edge=0.f;
    float size=length(i.transform[0].xyz);
    float seed=size*7.451f;
    float wave=clock*(1.46f+.128f*size)+seed;
    float pulse=.5f+.5f*sin(wave);
    float spread=.955f+.086f*sin(wave-.91f);
    float hue=.5f+.5f*sin(seed*1.365f);
    float width=0.f;
    float2 card=float2(0.f);
    float3 p=float3(0.f);
    if(kind<.5f || kind==4.f){
      p.y=kind<.5f?.24f:.012f;
      card=float2(x,2.f*t-1.f)*(kind<.5f?float2(1.8f,1.46f):float2(.72f,.79f));
    }else if(kind<=2.f){
      float a=v.aux.x;
      bool veil=kind>1.5f;
      float fall=t*v.aux.y;
      float ripple=wave*1.35f+6.f*a+fall*4.f;
      float r=(veil?.33f:.79f)*spread;
      r+=t*(.09f+.13f*sin(ripple*.72f));
      a+=t*(.53f*sin(wave*.65f+a)-.45f);
      float2 radial=float2(cos(a),sin(a));
      float2 drift=float2(.46f*sin(wave*.48f+fall*1.7f),.29f*cos(wave*.78f+fall*1.3f));
      p.xz=radial*r+t*(drift+float2(.37f,.04f))+.08f*t*float2(sin(ripple),cos(1.43f*ripple));
      p.y=.12f-fall*(1.f+.072f*sin(wave+fall));
      float taper=1.f-.84f*t;
      width=veil ? taper*(.108f+.062f*cos(ripple*1.45f)) : .0125f*taper;
      width+=.014f*smoothstep(.957f,1.f,t);
      edge=sin(12.f*fall+wave*2.7f+a);
    }else if(kind==3.f){
      float a=pi*x;
      float petal=cos(10.f*a);
      float rim=smoothstep(.54f,1.f,t);
      float outer=sin(t*1.88f);
      float r=outer*(1.f+rim*(spread-1.f+.039f*petal));
      p.xz=r*float2(cos(a),sin(a));
      p.y=(.84f+.13f*pulse)*cos(t*1.79f)+.088f;
      p.y+=rim*(.061f*petal+.045f*sin(a*5.f+wave)+.027f*sin(20.f*a+wave));
      float3 n=normalize(float3(p.x,1.14f*cos(t*1.79f),p.z));
      float3 toward=normalize(cameraPosition-i.transform[3].xyz);
      edge=1.f-abs(dot(normalize(float3x3(i.transform[0].xyz,i.transform[1].xyz,i.transform[2].xyz)*n),toward));
    }else if(kind==5.f){
      float a=pi*x+.27f*wave;
      float r=.176f*sin(pi*t)*(.93f+.19f*cos(a*5.f));
      p=float3(cos(a)*r,.42f-.82f*t,sin(a)*r);
      edge=.5f+.5f*sin(pi*x*5.f+wave*.47f);
    }else{
      // Small beads follow the same breathing rhythm as the bell.
      float a=v.aux.x+wave*.18f;
      p=float3(.69f*cos(a),-.19f*v.aux.y+.12f*sin(2.f*a+wave),.69f*sin(a));
      card=float2(x,2.f*t-1.f)*.079f;
      edge=.5f+.5f*sin(a*5.f+wave*1.9f);
    }
    float4 world=i.transform*float4(p,1.f);
    float d=dot(world.xyz-cameraPosition,u.forward.xyz);
    float fade=smoothstep(3.f,11.f,d)*(1.f-smoothstep(farLimit*.42f,farLimit,d));
    if(kind==1.f || kind==2.f){
      // Give distant thread filaments subpixel coverage without a giant halo.
      float visible=max(width,.00145f*max(0.f,d)/size);
      fade*=min(1.f,.24f+width/visible);
      card.x=x*visible;
    }
    world.xyz+=size*(card.x*u.right.xyz+card.y*u.up.xyz);
    float4 pigment=float4(hue,pulse,strength*fade,wave);
    WraithOut o;o.position=u.clip*world;o.coord=coord;o.pigment=pigment;o.kind=kind;o.edge=edge;return o;
  
}
fragment float4 switchbackWraithF(WraithOut in [[stage_in]],constant SBU &u [[buffer(1)]],bool front [[front_facing]]){float2 coord=in.coord;float4 pigment=in.pigment;float kind=in.kind,edge=in.edge;

    float t=coord.y, x=coord.x;
    float glow=pigment.y, phase=pigment.w;
    float3 ice=float3(.027f,.91f,1.f);
    float3 violet=float3(.53f,.108f,1.f);
    float3 gold=float3(1.f,.52f,.092f);
    float3 silk=mix(ice,violet,.09f+.77f*pigment.x);
    float3 pearl=mix(float3(.29f,1.f,.86f),float3(.78f,.45f,1.f),pigment.x);
    float3 light;
    float alpha=0.f;
    // The part ID is constant across the triangle. Perspective interpolation
    // can otherwise turn a halo (4) into the opaque jewel on some mobile GPUs.
    if(kind<.5f || kind==4.f || kind>5.5f){
      float2 q=float2(x,2.f*t-1.f);
      float r=dot(q,q);
      if(kind<.5f){
        light=silk*(.115f+.038f*glow)*exp(-4.84f*r);
      }else if(kind<5.f){
        light=gold*(.45f+.23f*glow)*exp(-6.3f*r);
        light+=gold*.33f*exp(-abs(q.y)*49.f-abs(x)*3.3f);
      }else{
        light=(.23f+.72f*edge)*(gold*exp(-5.f*r)+float3(1.f,.88f,.5f)*exp(-27.f*r));
      }
      light*=1.f-smoothstep(.64f,1.f,r);
    }else if(kind<=2.f){
      float f=1.f-x*x;
      float w=smoothstep(.86f,1.f,edge);
      float fade=1.f-smoothstep(.76f,1.f,t);
      float3 tip=mix(pearl,gold,smoothstep(.8f,1.f,t));
      if(kind<1.5f){
        light=f*tip*((.5f+w*.54f)*(.2f+.8f*fade)+.85f*smoothstep(.956f,1.f,t));
      }else{
        float curl=.43f+.31f*cos(x*9.f+edge*3.f);
        light=(silk*curl+pearl*.24f*w)*f*fade*.91f;
        light+=gold*.43f*wire(x-.54f*edge,.043f)*fade;
        alpha=f*fade*.23f;
      }
    }else if(kind<3.5f){
      float a=x*31.4159265f;
      float rib=abs(sin(a*.5f));
      float petals=cos(a);
      float tips=wire(t-.978f,.014f)+.52f*wire(t-.91f,.008f);
      float arch=wire(t-.74f-.108f*petals,.009f);
      float leaf=wire(rib-.43f*sin(t*4.15f),.041f);
      float vein=wire(rib,.023f);
      float lace=wire(t-.53f-.13f*cos(a*2.f),.006f);
      float pearlDot=wire(t-.743f,.025f)*wire(rib-.59f,.115f);
      float ray=.5f+.5f*sin(16.f*t-phase*2.f);
      float fresnel=edge*edge*edge;
      light=silk*(.057f+.09f*ray+.24f*fresnel+.13f*petals*petals);
      light+=pearl*(.37f*leaf+.63f*vein+.28f*lace+.93f*tips+.17f*ray*ray);
      light+=gold*(.59f*arch+.86f*pearlDot);
      light+=float3(.35f,.76f,.83f)*fresnel*fresnel*.43f;
      alpha=.32f+.3f*fresnel;
      if(!front){light*=.29f;alpha*=.37f;}
    }else{
      float gem=1.f-abs(t-.42f);
      light=gold*(.75f+edge*.72f)+float3(1.f,.91f,.54f)*pow(gem,6.f);
      alpha=.76f;
    }
    return float4(light,alpha)*pigment.z;
  
}

struct PointOut{float4 position [[position]];float size [[point_size]];float4 mote;};
vertex PointOut switchbackPointV(const device PropV*vertices [[buffer(0)]],constant SBU &u [[buffer(1)]],constant uint &kind [[buffer(3)]],uint id [[vertex_id]]){
    float3 origin=vertices[id].position.xyz,p=origin;PointOut o;float clock=u.view.z;
    if(kind==13){p.z=10.f-modp(p.z-u.route.x,96.f);p.x+=sin(clock*.79f+p.y);p.y+=cos(clock*.38f+p.x);float glint=.56f+.39f*sin(clock*1.5f+origin.y*91.f);o.position=u.clip*float4(p,1.f);o.size=clamp(.065f*u.screen.y/max(1.f,o.position.w),1.f,6.f);o.mote=float4(1.f,.75f,.51f,glint);}
    else{float phase=clock*.83f+origin.z*7.f;p.x+=.62f*sin(phase)+.27f*cos(phase*1.31f);p.y+=.86f*cos(phase*.66f)+.2f*sin(phase*1.28f);p.z=6.f-modp(p.z-u.ridges.z,92.f);float d=dot(p-u.eye.xyz,u.forward.xyz);float brightness=.24f+.72f*pow(.5f+.5f*sin(phase*2.f),3.f);o.position=u.clip*float4(p,1.f);o.size=clamp(.19f*u.screen.y/max(1.f,d),1.f,15.f);o.mote=float4(mix(float3(.048f,.89f,.95f),float3(1.f,.64f,.21f),step(.31f,sin(origin.x*71.f))),brightness*u.atmos.y*smoothstep(1.f,8.f,d)*(1.f-smoothstep(42.f,87.f,d)));}return o;
}
fragment float4 switchbackPointF(PointOut in [[stage_in]],float2 uv [[point_coord]],constant uint &kind [[buffer(3)]]){
    if(kind==13)return float4(in.mote.rgb,in.mote.a*(1.f-smoothstep(.15f,.5f,length(uv-.5f))));
    float2 p=uv*2.f-1.f;float r=dot(p,p);float glint=.42f*exp(-4.f*r)+.76f*exp(-21.f*r);return float4(in.mote.rgb,in.mote.a*glint);
}
