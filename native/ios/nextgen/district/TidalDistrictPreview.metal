#include <metal_stdlib>
#include "../lighting/AfterglowLighting.metalh"
using namespace metal;
struct Vertex {float4 positionMetal, normalRough, albedoAO;};
struct Camera {float4x4 clip;float4 eye, forward, right, up;};
struct Vary {float4 clip [[position]];float3 world;float3 normal;float4 material;float4 albedo;uint style [[flat]];};
vertex Vary tidalVertex(uint id [[vertex_id]],device const Vertex* v [[buffer(0)]],constant Camera& c [[buffer(1)]]) {
    Vertex p=v[id];Vary o;
    o.world=p.positionMetal.xyz;o.clip=c.clip*float4(o.world,1);
    o.normal=p.normalRough.xyz;uint style=uint(floor(p.albedoAO.w*0.5f));o.style=style;o.material=float4(p.normalRough.w,p.positionMetal.w,p.albedoAO.w-float(style)*2.f,1);
    o.albedo=p.albedoAO;return o;
}
vertex float4 tidalShadow(uint id [[vertex_id]],device const Vertex* v [[buffer(0)]],constant afterglow::Page& p [[buffer(1)]]) {
    return afterglow::casterClip(p,v[id].positionMetal.xyz);
}
inline float hash2(float2 p){float3 q=fract(float3(p.x,p.y,p.x)*.1031f);q+=dot(q,q.yzx+33.33f);return fract((q.x+q.y)*q.z);}
inline float grain(float2 p){float2 i=floor(p),f=fract(p);f=f*f*(3.f-2.f*f);return mix(mix(hash2(i),hash2(i+float2(1,0)),f.x),mix(hash2(i+float2(0,1)),hash2(i+1.f),f.x),f.y);}
fragment float4 tidalFragment(Vary in [[stage_in]],constant Camera& c [[buffer(0)]],constant afterglow::Frame& f [[buffer(1)]],
    constant afterglow::Page* pages [[buffer(2)]],constant uint& mask [[buffer(3)]],depth2d_array<float> atlas [[texture(0)]]) {
    float3 delta=c.eye.xyz-in.world,n=normalize(in.normal);
    // Bias uses the actual triangle's plane; shading retains the smooth
    // authored normal. Derivatives evaluated before any divergent branch.
    float3 plane=afterglow::unit(cross(dfdx(in.world),dfdy(in.world)),n);
    if(dot(plane,n)<0.f)plane=-plane;
    float visible=(mask&4u)!=0u ? afterglow::shadowVisibilityPlane(atlas,pages,mask&3u,in.world,length(delta),plane,dot(n,f.toSunExposure.xyz)):
        afterglow::shadowVisibility(atlas,pages,mask&3u,in.world,length(delta),dot(n,f.toSunExposure.xyz));
    // World-space, band-limited grain: small scale fades with the
    // actual pixel footprint. Not a repeating screen-space noise overlay.
    float2 uv=in.world.xz;float footprint=max(length(dfdx(uv)),length(dfdy(uv)));
    float3 albedo=in.albedo.rgb;float rough=in.material.x;
    if(in.style==1u||in.style==2u||in.style==3u||in.style==4u) {
        float coarse=grain(uv*.78f),fine=grain(uv*16.f);
        float fineWeight=1.f-smoothstep(.03f,.12f,footprint);
        float n0=mix(.5f,fine,fineWeight);
        float amplitude=in.style==3u ? .34f:in.style==4u ? .22f:.18f;
        albedo*=1.f+amplitude*(coarse-.5f)+amplitude*.5f*(n0-.5f);
        rough=clamp(rough+.06f*(coarse-.5f),.18f,1.f);
    }else if(in.style==5u){
        float2 wall=float2(abs(n.z)>.5f ? in.world.x:in.world.z,in.world.y);
        float2 q=wall*float2(1.8f,5.0f);
        q.x+=floor(q.y)*.5f;
        float2 edge=min(fract(q),1.f-fract(q));
        float w=max(.035f,min(.2f,footprint*4.f));
        float mortar=1.f-smoothstep(.024f,.024f+w,min(edge.x,edge.y));
        albedo=mix(albedo*(.86f+.23f*hash2(floor(q))),albedo*.61f,mortar);
    }
    float3 rgb=afterglow::shade(f,albedo,n,delta,rough,in.material.y,in.material.z,visible);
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
