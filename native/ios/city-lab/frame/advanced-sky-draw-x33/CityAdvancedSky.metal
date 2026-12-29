// Exact original City air.js sky translation (9c9b6057/Three r187).
// Shader source SHA da6cf47ed14ddbcda9acd0cd3720e030ec118848fe4c016c5c72bfad93965b00. Not an Apple compile or GPU receipt.
#include <metal_stdlib>
using namespace metal;
struct CitySkyVertexUniforms {float4x4 projection,modelView;};
struct CitySkyFragmentUniforms {float4 eye,zenith,haze,accent,time,optics,storm,squall;};
struct CitySkyVarying {float4 position [[position]];float3 world;};
constexpr sampler skyMipSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
inline float skySRGBChannel(float x){return x<=0.04045f?x*0.0773993808f:pow(x*0.9478672986f+0.0521327014f,2.4f);}
inline float4 skySRGBToLinear(float4 x){return float4(skySRGBChannel(x.x),skySRGBChannel(x.y),skySRGBChannel(x.z),x.w);}
vertex CitySkyVarying cityAdvancedSkyVertex(uint id [[vertex_id]],device const packed_float3* positions [[buffer(0)]],constant CitySkyVertexUniforms& u [[buffer(1)]]) {
    CitySkyVarying out;out.world=float3(positions[id]);
    out.position=u.projection*u.modelView*float4(out.world,1.0f);
    out.position.z=out.position.w; // Original GL and Metal far depth = w.
    return out;
}


  // 45 m and 30 m both divide the circumference. Crossing the map seam
  // therefore keeps wave illumination continuous.
  float3 waterPattern(float2 point,constant CitySkyFragmentUniforms& src,texture2d<float> tideMap){
    float2 current=float2(.007f,-.009f)*src.time.y;
    float2 st=point/45.f;
    float2 move=.019f*float2(sin(st.y*12.56637f+1.23f*src.time.y),cos(st.x*12.56637f+src.time.y));
    float3 wide=tideMap.sample(skyMipSampler,point.yx/30.f+move-current).rgb;
    float3 fine=tideMap.sample(skyMipSampler,st+current+.041f*wide.gb-move.yx).rgb;
    return fine*(.73f+.43f*wide.g)+wide*.36f;
  }
  float filteredSun(float3 world,constant CitySkyFragmentUniforms& src,texture2d<float> tideMap){
    float3 wave=waterPattern(world.xz-world.y*float2(.52f,-.22f),src,tideMap);
    return (.85f*wave.r+.34f*wave.g)*(.41f+.44f*wave.b);
  }






  
  float pcCloudField(float2 world,float time){
    // Integer cycles divide the 2160m City wrap. World-space warping
    // breaks up the broad billows without a noise texture in the fog pass.
    float2 p=world*.002908882f+float2(.004f,-.003f)*time;
    float warp=.74f*sin(2.f*p.x-2.f*p.y)+.36f*cos(3.f*p.y+p.x);
    return .50f+.24f*sin(3.f*p.x+2.f*p.y+warp)+.16f*cos(p.x-4.f*p.y-.56f*warp)+
      .10f*sin(5.f*p.x+3.f*p.y+1.23f*warp);
  }
  float pcCloudClearance(float3 world,float3 sun,float time,float travel){
    float2 hit=world.xz+(420.f-world.y)*sun.xz/max(.025f,sun.y)-float2(0.f,travel);
    return 1.f-smoothstep(.42f,.72f,pcCloudField(hit,time));
  }

  float3 pcCloudCanopy(float3 base,float3 ray,float3 sun,float time,float travel,float night,float weather,constant CitySkyFragmentUniforms& src,texture2d<float> rough){
    if(src.optics.z<.5f||ray.y<.045f||src.eye.y>400.f)return base;
    // Two different world-space planes, with lower clouds darkening their
    // undersides and upper wisps softly catching light. One existing noise
    // atlas tap per layer adds fine volume-like breakup; no new sampler.
    float2 h0=src.eye.xz+ray.xz*(420.f-src.eye.y)/ray.y-float2(0.f,travel);
    float2 h1=src.eye.xz+ray.xz*(680.f-src.eye.y)/ray.y-float2(0.f,travel);
    float field0=pcCloudField(h0,time);
    float field1=pcCloudField(h1+float2(177.f,-83.f),time*.74f);
    float threshold=mix(.50f,.37f,weather);
    // Mapped detail lies in [-.5f,.5f]. Outside these intervals the
    // coverage and silver edge are both already exactly settled; skip
    // texture fetches and all lighting on completely clear sky.
    if(field0<=threshold-.28f&&field1<=.435f)return base;
    if(field0>threshold-.28f&&field0<threshold+.38f)
      field0+=(rough.sample(skyMipSampler,h0*.0032f,level(2.f)).g-.5f)*.32f;
    if(field1>.435f&&field1<.895f)
      field1+=(rough.sample(skyMipSampler,h1*.0021f,level(2.f)).b-.5f)*.27f;
    float lower=smoothstep(threshold,threshold+.22f,field0);
    float upper=smoothstep(.57f,.76f,field1);
    float edge=smoothstep(threshold-.12f,threshold+.08f,field0)*(1.f-lower);
    float fade=smoothstep(.045f,.15f,ray.y);
    float toward=max(0.f,dot(ray,sun));
    float glow=pow(toward,5.f)*(1.f-night);
    // Keep an authored sun disk legible rather than a solid sky stencil.
    float solarClear=1.f-.78f*smoothstep(.969f,.9997f,toward);
    float3 neutral=mix(float3(.12f,.12f,.19f),float3(.39f,.27f,.25f),1.f-night);
    float3 lowerTint=mix(base*.54f,neutral,.56f)+float3(.39f,.25f,.13f)*glow*.42f;
    float3 upperTint=mix(base,float3(.66f,.53f,.49f),.22f*(1.f-night))*.94f;
    float3 outColor=mix(base,upperTint,upper*.43f*fade*solarClear);
    outColor=mix(outColor,lowerTint,lower*.72f*fade*solarClear);
    outColor+=float3(.62f,.39f,.19f)*edge*glow*.36f*fade*solarClear;
    return outColor;
  }

  constant float hazeFloor=-.075f;
  float skyNoise(float2 p,texture2d<float> rough){return rough.sample(skyMipSampler,p).b;}
  float star(float2 uv){
    float2 h=floor(uv);
    float n=fract(52.982f*fract(dot(h,float2(.06711056f,.00583715f))));
    // Almost every lattice cell has identically zero star weight.
    if(n<=.986f)return 0.f;
    float l=length(fract(uv)-.5f);
    return smoothstep(.986f,1.f,n)*(1.f-smoothstep(.012f,.205f,l));
  }
  float3 weatherHaze(float3 col,float h,float clouds,constant CitySkyFragmentUniforms& src){
    if(src.storm.z+src.squall.w>.001f){
      float sea=1.f-smoothstep(.0f,.39f,h);
      col=mix(col,src.haze.xyz,(.77f*src.storm.z*sea+.13f*src.squall.w)*(.91f+.14f*clouds));
      col*=1.f-src.squall.w*(.14f+.24f*clouds);
    }
    return col;
  }
fragment float4 cityAdvancedSkyFragment(CitySkyVarying in [[stage_in]],constant CitySkyFragmentUniforms& src [[buffer(0)]],texture2d<float> rough [[texture(0)]],texture2d<float> tideMap [[texture(1)]]) {
    float3 v=in.world;
    float3 ray=normalize(v);
    float t=src.time.x;
    float deep=src.time.z;
    float h=max(.0f,ray.y);
    float3 col=mix(src.haze.xyz,src.zenith.xyz,smoothstep(.005f,.51f,h));
    float2 uv=ray.xz/(1.1f+h);
    float clouds=skyNoise(.36f*uv+float2(.001f*t,0.f),rough)+.5f*skyNoise(.92f*uv+float2(.0017f*t,0.f),rough);
    // Below hazeFloor all the sky detail is overwritten by src.haze.xyz. Keep the
    // implicit mip gradients of both cloud taps before the nonuniform exit.
    // The later wet/weather texture paths cannot run in the dry branch.
    if(src.eye.y>24.f&&ray.y<=hazeFloor&&deep<=.001f&&src.time.w<=.002f&&
        max(src.storm.x,max(src.storm.y,src.squall.x))<=.001f&&src.storm.z+src.squall.w<=.001f&&src.squall.y<=.002f){
      return skySRGBToLinear(float4(src.haze.xyz,1.f));
    }
    // These rays also become pure src.haze.xyz in wet weather before fog grading.
    // Keep the cloud taps and weather tint, not the overwritten stars,
    // sun, or halo. Active lightning and reef water still need the full sky.
    if(src.eye.y>24.f&&ray.y<=hazeFloor&&deep<=.001f&&src.time.w<=.002f&&src.squall.y<=.002f){
      return skySRGBToLinear(float4(weatherHaze(src.haze.xyz,h,clouds,src),1.f));
    }
    float glow=pow(max(0.f,1.f-1.59f*abs(.25f-h+clouds*.07f)),4.f);
    col+=mix(float3(.14f,.028f,.102f),float3(.04f,.17f,.22f),deep)*(clouds-.44f)*glow;
    if(h>.035f){
      float stars=star(uv*230.f)+.41f*star(uv*345.f);
      if(stars>0.f)col+=float3(.79f,.88f,1.f)*stars*(.61f+.28f*cos(t*1.3f+ray.x*900.f))*smoothstep(.035f,.31f,h);
    }
    float3 axis=normalize(float3(-.171f,.19f,-1.f));
    float r=length(ray-axis);
    if(deep<.05f&&src.time.w<.05f)col=pcCloudCanopy(col,ray,axis,src.time.x,0.f,smoothstep(.45f,.95f,src.optics.x),max(src.storm.z,.55f*src.storm.x),src,rough);
    // The dry halo is identically zero at full submersion; the cyan
    // eclipse below is independent. Outside the disk only its halo is lit.
    if(deep<1.f){
      col+=float3(1.f,.24f,.17f)*(.32f*exp(-5.f*r)+.52f*exp(-20.f*abs(r-.175f)))*(1.f-deep);
      if(r<.177f){
        float disk=1.f-smoothstep(.175f,.177f,r);
        float sunY=(ray.y-axis.y)*2.87f+.5f;
        float cut=mix(.54f,-.05f,smoothstep(.0f,.56f,sunY));
        float bars=smoothstep(cut-.026f,cut+.026f,fract(sunY*12.f));
        float3 sun=mix(float3(1.f,.017f,.38f),float3(1.f,.968f,.45f),smoothstep(.05f,.94f,sunY));
        col=mix(col,sun,disk*bars*(1.f-deep));
      }
    }
    // Cyan corona with a slowly circulating veil of suspended particles.
    if(deep>.001f){
      float phase=atan2(ray.y-axis.y,ray.x-axis.x);
      float a=skyNoise(float2(phase*.158f,.6f*r-.024f*t),rough);
      float b=skyNoise(float2(-phase*.32f,.94f*r-.017f*t),rough);
      float rim=abs(r-.166f+.004f*sin(phase*13.f+t)+.008f*(a-.6f));
      float3 corona=mix(float3(.07f,.55f,.98f),float3(.13f,1.f,.94f),a);
      float3 halo=corona*(.97f*exp(-rim*20.f)+(.32f+.55f*b)*exp(-rim*6.f));
      halo+=float3(.89f,1.f,1.f)*(.44f*exp(-rim*91.f)+1.24f*exp(-rim*370.f));
      halo+=float3(.27f,.65f,.99f)*smoothstep(.59f,.83f,b+a*.17f)*exp(-rim*4.f);
      float3 voidSky=mix(col,float3(.012f,.019f,.084f),1.f-smoothstep(.081f,.18f,r));
      float2 top=ray.xz/(.08f+abs(ray.y));
      float shafts=skyNoise(.23f*uv+.02f*float2(sin(t*.09f),cos(t*.16f)),rough);
      voidSky+=float3(.066f,.33f,.41f)*pow(max(0.f,shafts),3.f)*(.56f+.44f*clouds);
      voidSky+=float3(.13f,.5f,.56f)*smoothstep(.63f,.91f,skyNoise(top*.17f+float2(.006f*t,0.f),rough))*h;
      col=mix(col,voidSky+halo,deep);
    }
    // A second thin, inclined orbit runs across the entire sky dome.
    float lat=dot(ray,float3(.19f,1.f,.31f));
    float arc=abs(lat-.205f);
    col+=src.accent.xyz*(.38f*exp(-arc*77.f)+.64f*exp(-arc*710.f)+.73f*exp(-abs(arc-.014f)*650.f))*(.25f+.75f*src.optics.x);
    // The ridge cannot exceed .114f (sum of its amplitudes and offset).
    // Above .12f the original fade is exactly zero, including its AA margin.
    if(h<.12f){
      float ridge=sin(uv.x*52.f)*.011f+sin(uv.y*26.f)*.026f+sin(uv.x*19.f)*.038f+.039f;
      col=mix(col,src.haze.xyz*.69f,smoothstep(h-.004f,h+.004f,ridge)*.73f);
    }
    col=mix(src.haze.xyz,col,smoothstep(hazeFloor,.055f,ray.y));
    col=weatherHaze(col,h,clouds,src);
    if(src.squall.y>.002f&&deep<.7f){
      float2 bearing=float2(sin(src.squall.z),-cos(src.squall.z));
      float side=dot(ray.xz,float2(-bearing.y,bearing.x));
      float facing=max(0.f,dot(ray.xz,bearing));
      // A room-wide bearing. A thin hot trunk splits near the skyline.
      float fill=.23f+facing*facing*(.27f+.54f*clouds);
      float bolt=0.f;
      if(facing>.56f&&abs(side)<.36f){
        float kink=sin(21.f*h+src.squall.z)*.027f+sin(62.f*h)*.012f+sin(135.f*h)*.007f+sin(284.f*h)*.003f;
        float branch=.17f-h*.54f;
        float d=abs(side+kink);
        float fork=abs(side+kink*.72f+branch+.01f*sin(72.f*h));
        float hot=exp(-196.f*d)+.34f*exp(-49.f*d)+.57f*exp(-264.f*fork)*(1.f-smoothstep(.23f,.31f,h));
        bolt=hot*smoothstep(.04f,.1f,h)*(1.f-smoothstep(.38f,.57f,h));
      }
      col+=float3(.64f,.74f,1.f)*src.squall.y*(fill+1.6f*bolt);
    }
    if(src.time.w>.002f){
      // Project rays through the underside of a slowly heaving ceiling.
      float lift=1.f/max(.067f,h+.021f);
      float2 point=src.eye.xz+ray.xz*(39.f-min(30.f,src.eye.y))*lift;
      float3 warp=waterPattern(point*.64f,src,tideMap);
      float swell=skyNoise(point*.003f+float2(.01f,-.007f)*src.time.y,rough);
      float membrane=pow(clamp(.7f*warp.g+.36f*swell+.45f*warp.r,0.f,1.f),2.f);
      float through=smoothstep(.04f,.77f,h);
      float3 water=mix(float3(.015f,.092f,.225f),float3(.11f,.52f,.71f),through);
      water+=float3(.05f,.46f,.44f)*(.53f*swell+.65f*membrane);
      water+=float3(.23f,.71f,.87f)*membrane*through;
      float aperture=1.f-smoothstep(.067f,.18f,r);
      float tide=src.time.w*smoothstep(.045f,.32f,h)*(1.f-.78f*aperture);
      col=mix(col,water*float3(.67f,.69f,.8f),tide*.88f);
      col+=src.time.w*float3(.12f,.52f,.67f)*membrane*through;
      col+=src.time.w*float3(.1f,.51f,.57f)*exp(-17.f*abs(r-.175f));
    }
    return skySRGBToLinear(float4(col,1.f));
  }
