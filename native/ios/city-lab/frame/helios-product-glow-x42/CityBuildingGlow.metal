#include <metal_stdlib>
using namespace metal;

// Original City nightlife.js lights() ShaderMaterial math. These points
// are independent from street light impact animation, facade triangles or
// collision. Point source bytes remain the original Float32 + RGB8 values.
struct GlowPoint { float x,y,z,extent; uchar r,g,b,pad; };
struct GlowUniforms { float4x4 view,projection; float4 eye,metrics; };
static_assert(sizeof(GlowPoint)==20,"original compact point stride");
static_assert(sizeof(GlowUniforms)==160,"original camera uniform stride");
struct GlowEvaluation { float4 clip; float size; float3 hue; };
struct GlowVertex { float4 position [[position]]; float size [[point_size]]; float3 hue; };

inline GlowEvaluation buildingGlowEvaluate(GlowPoint p,constant GlowUniforms& u) {
    float3 q=float3(p.x,p.y,p.z);
    q.xz+=2160.f*floor((u.eye.xz-q.xz)/2160.f+.5f);
    float4 pos=u.view*float4(q,1.f);
    float d=length(pos.xyz),reach=u.metrics.x;
    float fade=(1.f-smoothstep(.21f*reach,.64f*reach,d))*smoothstep(1.f,5.f,d);
    GlowEvaluation out;
    if(fade==0.f||pos.z>=0.f){
        out.clip=float4(3.f,3.f,3.f,1.f);out.size=1.f;out.hue=float3(0.f);
    }else{
        float scale=u.metrics.z*u.projection[1][1]*.5f/(-pos.z);
        out.size=clamp(scale*p.extent,1.f,128.f);
        pos.z+=min(1.13f,p.extent*.2f);
        out.clip=u.projection*pos;
        float3 tint=float3(p.r,p.g,p.b)/255.f;
        out.hue=tint*tint*fade;
    }
    return out;
}
inline float buildingGlowAlpha(float2 point){
    float r=2.f*length(point-.5f);
    return .78f*exp(-r*7.f)+.12f*(1.f-smoothstep(.15f,.96f,r));
}
vertex GlowVertex cityX42BuildingGlowVertex(uint id [[vertex_id]],device const GlowPoint* points [[buffer(0)]],constant GlowUniforms& u [[buffer(1)]]){
    GlowEvaluation v=buildingGlowEvaluate(points[id],u);
    // Exact GL [-w,w] -> Metal [0,w] clip-depth conversion only.
    v.clip.z=(v.clip.z+v.clip.w)*.5f;
    return {v.clip,v.size,v.hue};
}
fragment float4 cityX42BuildingGlowFragment(GlowVertex v [[stage_in]],float2 point [[point_coord]]){
    return float4(v.hue,buildingGlowAlpha(point));
}
// Isolated proof entry calls the SAME original material evaluator as draw.
kernel void cityX42BuildingGlowProbe(device const GlowPoint* points [[buffer(0)]],constant GlowUniforms& u [[buffer(1)]],device const ushort* ids [[buffer(2)]],device float4* out [[buffer(3)]],constant uint& count [[buffer(4)]],uint id [[thread_position_in_grid]]){
    if(id>=count)return;GlowEvaluation v=buildingGlowEvaluate(points[ids[id]],u);
    out[2*id]=v.clip;out[2*id+1]=float4(v.hue,v.size);
}
