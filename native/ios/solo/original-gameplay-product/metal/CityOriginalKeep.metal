#include <metal_stdlib>
using namespace metal;

// Original pinned abbey.js + visibility.js DROWNED_COURT shader, source
// captures c2c95b43… / 33a0e0a7… . Same full non-indexed triangle order,
// Float32 source pos/normal/panel and Float32 original instance/opacity.
// One original shader variant; only reduced Eco source (detail0,bell0).
struct KeepVertex{packed_float3 p,n,panel;};
struct KeepInstance{float4 m0,m1,m2,m3,opacity;};
struct KeepUniform{float4x4 clip;float4 eyeRange,horizonClock,screenSource;};
static_assert(sizeof(KeepVertex)==36,"original position/normal/panel words");
static_assert(sizeof(KeepInstance)==80,"original instance and opacity words");
static_assert(sizeof(KeepUniform)==112,"actual shared camera/source uniforms");
struct KeepOut{float4 position [[position]];float3 pane,normalV,world;float hwVisible;};
vertex KeepOut cityOriginalKeepVertex(uint vid [[vertex_id]],uint iid [[instance_id]],device const KeepVertex *v [[buffer(0)]],device const KeepInstance *a [[buffer(1)]],constant KeepUniform& u [[buffer(2)]]){
  const KeepVertex p=v[vid];const KeepInstance row=a[iid];float4x4 model=float4x4(row.m0,row.m1,row.m2,row.m3);
  float3 world=(model*float4(float3(p.p),1.f)).xyz;
  float3 normalV=normalize(float3x3(row.m0.xyz,row.m1.xyz,row.m2.xyz)*float3(p.n));
  // Actual source camera clip in the shared Metal depth convention.
  return {u.clip*float4(world,1.f),float3(p.panel),normalV,world,row.opacity.x};
}
inline float3 keepLinear(float3 c){return select(pow(c*.9478672986f+.0521327014f,float3(2.4f)),c*.0773993808f,c<=.04045f);}
inline float keepMod(float a,float b){return a-b*floor(a/b);}
fragment float4 cityOriginalKeepFragment(KeepOut a [[stage_in]],bool front [[front_facing]],constant KeepUniform& u [[buffer(2)]],texture2d<float> rough [[texture(0)]]){
  // Source GL bottom-left gl_FragCoord, Metal top-left actual attachment.
  float2 glCoord=float2(a.position.x,u.screenSource.x-a.position.y);
  float threshold=fract(52.982f*fract(dot(glCoord,float2(.06711056f,.00583715f))));
  if(a.hwVisible<1.f&&a.hwVisible<=threshold)discard_fragment();
  float3 pane=a.pane,world=a.world,camera=u.eyeRange.xyz;
  float dist=length(world-camera),clock=u.horizonClock.w,range=u.eyeRange.w;
  float3 n=front?a.normalV:-a.normalV;
  if(dot(n,camera-world)<0.f)n=-n;
  float moon=max(0.f,dot(n,normalize(float3(-.69f,.55f,-.52f))));
  float rim=1.f-abs(dot(n,normalize(world-camera)));
  float3 gold=float3(1.f,.69f,.24f),aqua=float3(.11f,.92f,.97f);
  float3 color=float3(.028f,.039f,.096f)+moon*float3(.105f,.286f,.323f);
  color+=rim*rim*float3(.052f,.15f,.23f);
  constexpr sampler s(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
  if(pane.z<2.5f){
    float2 uv=float2(world.x+world.z,world.y);
    float stone=rough.sample(s,uv*.046f).g;
    color*=.62f+.77f*stone;
    if(pane.z>.5f)color+=float3(.04f,.081f,.12f);
    if(pane.z>1.5f)color=gold*(.31f+.46f*moon+.41f*rim);
    if(u.screenSource.y>.5f){
      float shimmer=rough.sample(s,uv*float2(.028f,.058f)+clock*.008f).g;
      color+=aqua*.115f*exp(-abs(shimmer-.52f)*31.f);
    }
  }else if(pane.z<3.5f)color=mix(gold,aqua,moon);
  else {
    float2 p=pane.xy;
    float footprint=length(fwidth(p));
    float aa=max(.013f,footprint),lead=0.f,hot=0.f,edge=0.f;
    if(pane.z<4.5f){
      float x=abs(p.x),l=length(float2(x+1.f,max(0.f,p.y-.69f)*5.59f));
      if(l>2.f)discard_fragment();
      float frame=2.f-l,yy=p.y*5.4f;
      float lozenge=abs(2.f*abs(fract(yy)-.5f)+abs(x-.5f)*1.8f-1.f);
      lead=min(min(x,abs(x-.63f)),lozenge);
      hot=smoothstep(.13f,.41f,.42f-abs(x-.36f))*pow(.5f+.5f*cos(yy*6.283f),2.f);
      edge=min(frame,p.y*5.f);
    }else{
      p.y=2.f*p.y-1.f;float r=length(p);
      if(r>1.f)discard_fragment();
      float b=atan2(p.y,p.x),petal=abs(sin(b*6.f)),star=.6f+.19f*cos(b*12.f);
      lead=min(abs(r-star),min(r*petal,abs(r-.31f)));
      hot=smoothstep(.1f,.91f,petal)+1.f-smoothstep(.0f,.28f,r);edge=1.f-r;
    }
    float pattern=1.f-smoothstep(.055f,.185f,footprint),paneLight=smoothstep(.025f-aa,.052f+aa,lead);
    color=mix(aqua,float3(.5f,.32f,1.f),.19f+.23f*sin(23.f*p.y));
    color=mix(color,gold,mix(.32f,min(1.f,hot),pattern));
    float glow=.64f+.33f*mix(.68f,paneLight,pattern);
    color*=glow;
    color=mix(color,float3(1.f,.89f,.51f),1.f-smoothstep(.015f,.065f+aa,edge));
    color*=mix(.78f,.39f+.61f*smoothstep(.014f-aa,.026f+aa,lead),pattern);
  }
  // Original DROWNED_COURT branch (not alternate lighting or MSL lookalike).
  float pulse=.5f+.5f*cos(.097f*world.y+clock*.4f);
  float lantern=pow(max(0.f,1.f-abs(world.y-3.f)/12.f),2.f)*(.54f+.46f*cos(world.z*.39269f));
  if(pane.z<2.5f){
    float2 uv=float2(world.x+world.z,world.y)*float2(.52f,.98f);
    uv.x+=.5f*keepMod(floor(uv.y),2.f);
    float2 edge=abs(fract(uv)-.5f);
    color*=1.f-.33f*smoothstep(.441f,.505f,max(edge.x,edge.y))*(1.f-smoothstep(16.f,65.f,dist));
    color+=float3(.11f,.031f,.13f)*rim+float3(.12f,.02f,.15f)*pulse*.39f;
    color+=float3(.33f,.145f,.041f)*lantern;
  }else if(pane.z>3.5f){
    float stain=.39f+.23f*cos(.097f*world.y);
    color=mix(color,float3(color.b,color.r*.43f,color.g),stain);
    color+=float3(.31f,.18f,.23f)*u.screenSource.z;
  }else color+=float3(.93f,.43f,.13f)*(.26f+u.screenSource.z);
  float fog=smoothstep(14.f,range,dist);
  float3 sky=mix(color,u.horizonClock.xyz,1.f-u.screenSource.w*(1.f-fog));
  return float4(keepLinear(sky),1.f);
}
