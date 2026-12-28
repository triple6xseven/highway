// Generated from original stock opaque City facade 9c9b6057e748332cb172de3b7a96a4158debb9c6.
// Original vertex 94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db; fragment a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7.
// Only authenticated pack modes 0/2/4/7. This is not an Apple compile receipt.
#include <metal_stdlib>
using namespace metal;
struct PoolMaterialUniforms {float4 eyeReach,haze,zenith,accent,state,storm;};
struct PoolDrawUniforms {float4x4 clipFromWorld;float4 translation;};
struct PoolVertex {float3 position [[attribute(0)]];float4 tint [[attribute(1)]];float2 corner [[attribute(2)]];};
struct PoolVarying {float4 clip [[position]];float3 world;float3 paint;float2 streetUV;float2 tile;float kind [[flat]];};
constexpr sampler poolSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
inline float poolSRGBChannel(float x){return x<=0.04045f?x*0.0773993808f:pow(x*0.9478672986f+0.0521327014f,2.4f);}
inline float4 poolSRGBToLinear(float4 value){return float4(poolSRGBChannel(value.x),poolSRGBChannel(value.y),poolSRGBChannel(value.z),value.w);}
vertex PoolVarying heliosWestPoolVertex(PoolVertex vertex [[stage_in]],constant PoolDrawUniforms& draw [[buffer(1)]]) {
    PoolVarying out;
    out.kind=round(vertex.tint.w*255.0f); // raw source tint.w is integer kind, NOT alpha opacity
    float4 local=float4(vertex.position,1.0f);
    out.world=local.xyz+draw.translation.xyz; // positions already canonical world; no added canonicalRoot
    out.streetUV=local.xz;
    out.tile=vertex.corner; // exact gl_VertexID % 4 from pre-remap source
    out.paint=vertex.tint.rgb; // UInt8 normalized input = source tint.rgb/255
    out.clip=draw.clipFromWorld*float4(out.world,1.0f);
    return out;
}
float3 skylinePaint(float3 n,float d,constant PoolMaterialUniforms& srcUniform){
    float facing=.48f+.14f*n.z-.1f*n.x+.16f*n.y;
    float3 base=srcUniform.zenith.xyz*.62f+float3(.023f,.011f,.078f)+srcUniform.accent.xyz*.065f;
    return mix(base,srcUniform.haze.xyz,mix(facing,1.f,smoothstep(.59f*srcUniform.eyeReach.w,srcUniform.state.y,d)));
  }
float3 veil(float3 c, float range, float3 world,constant PoolMaterialUniforms& srcUniform){
    if(srcUniform.storm.z<.002f||srcUniform.state.z>.99f||range<=6.f)return c;
    // The veil starts at six metres. Its two moving waves displace the
    // top of the bank by at most 4+3 m. Above 26+7 m the layer is zero;
    // past the last tint band even its moving hue is entirely overwritten.
    bool above=world.y-srcUniform.eyeReach.y>=33.f;
    bool distant=range>=.82f*srcUniform.eyeReach.w;
    float current=0.f,bank=0.f;
    if(!above||!distant){
      float2 p=world.xz*.002908882f;
      current=sin(p.x*19.f+p.y*11.f+srcUniform.state.x*.081f);
      if(!above){
        float eddy=sin(p.y*33.f-p.x*8.f-srcUniform.state.x*.063f);
        float layer=1.f-smoothstep(1.f,26.f,world.y-srcUniform.eyeReach.y+current*4.f+eddy*3.f);
        bank=layer*(.62f+.23f*current+.15f*eddy);
      }
    }
    float reachFog=smoothstep(6.f,66.f,range);
    float thick=srcUniform.storm.z*(.25f+.75f*srcUniform.storm.z)*reachFog*(.26f+.54f*bank);
    float hot=smoothstep(.57f,1.18f,max(c.x,max(c.y,c.z)));
    float3 cloud=srcUniform.haze.xyz;
    if(!distant){
      float3 glow=mix(float3(.21f,.49f,.59f),float3(.53f,.19f,.53f),.5f+.5f*current);
      cloud=mix(srcUniform.haze.xyz,glow,.48f+.27f*bank);
      cloud=mix(cloud,srcUniform.haze.xyz,smoothstep(.44f*srcUniform.eyeReach.w,.82f*srcUniform.eyeReach.w,range));
    }
    return mix(c,cloud,thick*(1.f-.55f*hot)*(1.f-srcUniform.state.z));
  }
inline bool poolMode(float kind){return kind==0.0f||kind==2.0f||kind==4.0f||kind==7.0f;}
float4 heliosPoolShade(float3 v,float3 paint,float kind,float3 n,float roughGreen,constant PoolMaterialUniforms& srcUniform) {
float dist=length(v-srcUniform.eyeReach.xyz);
bool solidFace=kind<1.5f||kind==4.f||kind==5.f;
float cutoff=solidFace?srcUniform.eyeReach.w:.88f*srcUniform.eyeReach.w;
float3 color=paint;
float light=.54f+.3f*n.y+.18f*n.z-.12f*n.x;
float rim=1.f-abs(dot(n,srcUniform.eyeReach.xyz-v))/max(.001f,dist);
if(kind<.5f)color*=light;
else if(kind==2.f)color*=1.22f;
else if(kind==4.f){color*=light+.19f*roughGreen;}
else if(kind==7.f){
float flash=.14f*sin(2.7f*srcUniform.state.x+.31f*v.y);
color*=(.65f+rim*.54f+abs(n.x)*.22f+flash);
color+=float3(.22f,.2f,.26f)*pow(rim,2.f);
}
float3 silhouette=solidFace?skylinePaint(n,dist,srcUniform):srcUniform.haze.xyz;
float3 lit=mix(color,silhouette,smoothstep(srcUniform.eyeReach.w*.22f,cutoff*.94f,dist));
if(srcUniform.storm.z>.001f){
float bright=smoothstep(.64f,1.07f,max(lit.x,max(lit.y,lit.z)));
lit=mix(lit,srcUniform.haze.xyz,srcUniform.storm.z*smoothstep(26.f,.55f*srcUniform.eyeReach.w,dist)*(.87f-.39f*bright));
lit=veil(lit,dist,v,srcUniform);
}
return poolSRGBToLinear(float4(lit,1.f));
}
fragment float4 heliosWestPoolFragment(PoolVarying in [[stage_in]],constant PoolMaterialUniforms& srcUniform [[buffer(0)]],texture2d<float> rough [[texture(0)]]) {
    // GL dFdy is lower-left; Metal dfdy is upper-left. Preserve original
    // source derivative-facing normal, double sided, not a guessed normal.
    float3 face=cross(dfdx(in.world),-dfdy(in.world));
    float len2=dot(face,face);
    if(!poolMode(in.kind)||len2<=0.0f)discard_fragment();
    float3 n=normalize(face);
    float2 wall=float2(abs(n.z)>.5f?in.streetUV.x:in.streetUV.y,in.world.y);
    float roughGreen=in.kind==4.0f?rough.sample(poolSampler,wall/24.0f).g:0.0f;
    return heliosPoolShade(in.world,in.paint,in.kind,n,roughGreen,srcUniform);
}
struct PoolProbe {float4 worldKind,canonicalUV,normal,paint;};
kernel void heliosWestPoolProbe(device const PoolProbe* probe [[buffer(0)]],device float4* color [[buffer(1)]],constant PoolMaterialUniforms& srcUniform [[buffer(2)]],constant uint& count [[buffer(3)]],texture2d<float> rough [[texture(0)]],uint id [[thread_position_in_grid]]) {
    if(id>=count)return;
    PoolProbe p=probe[id];
    float2 wall=float2(abs(p.normal.z)>.5f?p.canonicalUV.x:p.canonicalUV.y,p.worldKind.y);
    float roughGreen=p.worldKind.w==4.0f?rough.sample(poolSampler,wall/24.0f,level(0.0f)).g:0.0f;
    color[id]=heliosPoolShade(p.worldKind.xyz,p.paint.xyz,p.worldKind.w,p.normal.xyz,roughGreen,srcUniform);
}
