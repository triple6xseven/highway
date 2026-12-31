#include <metal_stdlib>
#include "../lighting/AfterglowLighting.metalh"
using namespace metal;
struct Vertex {float4 positionMetal, normalRough, albedoAO;};
struct Camera {float4x4 clip;float4 eye, forward, right, up;};
struct Vary {float4 clip [[position]];float3 world;float3 normal;float4 material;float4 albedo;};
vertex Vary tidalVertex(uint id [[vertex_id]],device const Vertex* v [[buffer(0)]],constant Camera& c [[buffer(1)]]) {
    Vertex p=v[id];Vary o;
    o.world=p.positionMetal.xyz;o.clip=c.clip*float4(o.world,1);
    o.normal=p.normalRough.xyz;o.material=float4(p.normalRough.w,p.positionMetal.w,p.albedoAO.w,1);
    o.albedo=p.albedoAO;return o;
}
vertex float4 tidalShadow(uint id [[vertex_id]],device const Vertex* v [[buffer(0)]],constant afterglow::Page& p [[buffer(1)]]) {
    return afterglow::casterClip(p,v[id].positionMetal.xyz);
}
fragment float4 tidalFragment(Vary in [[stage_in]],constant Camera& c [[buffer(0)]],constant afterglow::Frame& f [[buffer(1)]],
    constant afterglow::Page* pages [[buffer(2)]],constant uint& mask [[buffer(3)]],depth2d_array<float> atlas [[texture(0)]]) {
    float3 delta=c.eye.xyz-in.world,n=normalize(in.normal);
    float visible=afterglow::shadowVisibility(atlas,pages,mask,in.world,length(delta),dot(n,f.toSunExposure.xyz));
    float3 rgb=afterglow::shade(f,in.albedo.rgb,n,delta,in.material.x,in.material.y,in.material.z,visible);
    // Distance airlight, no post-process or independent legacy tonemap.
    float air=1.f-exp(-length(delta)*0.0009f);
    rgb=mix(rgb,float3(.27f,.25f,.31f),air);
    return float4(rgb,1);
}
struct SkyVary {float4 position [[position]];float2 xy;};
vertex SkyVary tidalSkyVertex(uint i [[vertex_id]]) {
    float2 p=float2(i==1 ? 3.f:-1.f,i==2 ? 3.f:-1.f);
    return {float4(p,1,1),p};
}
fragment float4 tidalSkyFragment(SkyVary in [[stage_in]],constant Camera& c [[buffer(0)]],constant afterglow::Frame& f [[buffer(1)]]) {
    float3 ray=normalize(c.forward.xyz+c.right.xyz*in.xy.x*c.right.w+c.up.xyz*in.xy.y*c.up.w);
    float height=saturate(ray.y);
    float3 sky=mix(float3(.55f,.34f,.23f),float3(.055f,.095f,.19f),smoothstep(0.f,.85f,height));
    float alignment=dot(ray,f.toSunExposure.xyz);
    sky+=float3(.7f,.28f,.10f)*pow(max(0.f,alignment),14.f)*.35f;
    sky+=float3(2.4f,1.35f,.48f)*smoothstep(.9988f,.9994f,alignment);
    return float4(afterglow::displayLinear(sky,1.f),1);
}
