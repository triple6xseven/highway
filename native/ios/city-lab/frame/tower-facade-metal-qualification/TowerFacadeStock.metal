// Actual source-only qualification of original tower-pack stock GLSL
// (94383cf3 vertex / a794120c fragment), only seven dry, near kinds.
// This diagnostic Metal pipeline is deliberately not an app draw authority.
#include "TowerFacadeKernel.h"

struct TowerPackedVertex { packed_float3 position; uchar4 tint; float2 sourceUV; };
static_assert(sizeof(TowerPackedVertex)==24,"original tower pack stride");
struct TowerUniforms {
    float4x4 model, clipFromWorldGL;
    float4 camera, zenithClock, hazeReach, accent;
    float4 weather; // abyss, rain, mist, squall (all zero for admitted witness)
    float4 probe;   // GL test clip z, debug pair index, unused, unused
};
struct TowerVarying {
    float4 position [[position]];
    float3 world,paint;
    float2 streetUV,tile;
    uint kind [[flat]];
};
constexpr sampler towerRoughSampler(coord::normalized,address::repeat,filter::linear);
constexpr sampler towerAtlasSampler(coord::normalized,address::clamp_to_edge,filter::linear);

inline TowerVarying tower_vertex(TowerPackedVertex in,constant TowerUniforms &u){
    TowerVarying o;
    float4 local=float4(float3(in.position),1.0f);
    float4 world=u.model*local;
    o.world=world.xyz;
    o.streetUV=local.xz; // source local metres, not translated/collision center
    o.tile=in.sourceUV; // original gl_VertexID%4 captured by pack before reindexing
    o.paint=float3(in.tint.xyz)/255.0f; // raw byte RGB display values, kind != alpha
    o.kind=uint(in.tint.w);
    o.position=tower_gl_to_metal_clip(u.clipFromWorldGL*float4(world.xyz,1.0f));
    return o;
}
vertex TowerVarying towerFacadeVertex(uint id [[vertex_id]],device const TowerPackedVertex* v [[buffer(0)]],constant TowerUniforms &u [[buffer(1)]]){
    return tower_vertex(v[id],u);
}
// Exact same diagnostic clip mapping as original GLES owner witness; only
// used by test harness on deindexed ORIGINAL triangles. Normal vertex
// entry above independently receives real source indexed geometry/projection.
vertex TowerVarying towerFacadeProbeVertex(uint id [[vertex_id]],device const TowerPackedVertex* v [[buffer(0)]],constant TowerUniforms &u [[buffer(1)]]){
    TowerVarying o=tower_vertex(v[id],u);
    float2 clip=id==0u?float2(-0.875f,-0.875f):id==1u?float2(0.875f,-0.875f):float2(-0.875f,0.875f);
    o.position=tower_gl_to_metal_clip(float4(clip,u.probe.x,1.0f));
    return o;
}
inline float4 tower_sample(int slot,float2 uv,texture2d<float> rough,texture2d<float> adverts,texture2d<float> stores){
    // Explicit level zero qualification matches the named original GLES
    // witness. Actual mip/anisotropy/browser raster is not qualified here.
    switch(slot){
        case 0:return rough.sample(towerRoughSampler,uv,level(0.0f));
        case 1:return adverts.sample(towerAtlasSampler,uv,level(0.0f));
        case 2:return stores.sample(towerAtlasSampler,uv,level(0.0f));
        default:return float4(0.0f);
    }
}
inline TowerFacadeProbe tower_raster_input(TowerVarying in,constant TowerUniforms &u){
    TowerFacadeProbe p={};
    float3 toEye=u.camera.xyz-in.world;
    float dist=length(toEye);
    // Real lower-left GLES derivative orientation. Metal framebuffer y
    // grows downward. fwidth remains orientation-independent.
    float3 normal=tower_gl_normal(dfdx(in.world),dfdy(in.world));
    if(tower_slot(int(in.kind)) == -2 || !all(u.weather==float4(0.0f)) ||
       !isfinite(dist) || dist<=0.0f || !all(isfinite(u.zenithClock)) || !all(isfinite(u.hazeReach)) || !all(isfinite(u.accent)) ||
       u.hazeReach.w<=0.0f || u.hazeReach.w>1000.0f ||
       dist>u.hazeReach.w*0.22f || !all(isfinite(normal))) discard_fragment();
    float2 wall=float2(abs(normal.z)>0.5f?in.streetUV.x:in.streetUV.y,in.world.y);
    float rim=1.0f-abs(dot(normal,toEye))/max(0.001f,dist);
    float2 wallAA=fwidth(wall),inkAA=float2(0.0f);
    if(in.kind==1u && abs(normal.y)<0.5f){
        float style=fract(dot(in.paint,float3(3.1f,7.3f,9.7f)));
        float2 bay=float2(1.7f+style*2.15f,3.1f+fract(style*5.0f)*1.5f);
        float2 uv=wall/bay+style*14.0f;
        inkAA=0.001f+0.51f*fwidth(uv); // before the source door/upper split
    }
    p.positionKind=float4(in.world,float(in.kind));p.normalDistance=float4(normal,dist);
    p.paintRim=float4(in.paint,rim);p.camera=u.camera;p.tileWall=float4(in.tile,wall);
    p.derivatives=float4(wallAA,inkAA);p.zenithClock=u.zenithClock;p.hazeReach=u.hazeReach;p.accent=u.accent;
    return p;
}
fragment float4 towerFacadeFragment(TowerVarying in [[stage_in]],constant TowerUniforms &u [[buffer(1)]],texture2d<float> rough [[texture(0)]],texture2d<float> adverts [[texture(1)]],texture2d<float> stores [[texture(2)]]){
    TowerFacadeProbe p=tower_raster_input(in,u);
    return tower_finish(p,tower_sample(tower_slot(int(p.positionKind.w)),tower_address(p),rough,adverts,stores));
}
struct TowerPair { float4 a [[color(0)]]; float4 b [[color(1)]]; };
fragment TowerPair towerFacadeProbeFragment(TowerVarying in [[stage_in]],constant TowerUniforms &u [[buffer(1)]],texture2d<float> rough [[texture(0)]],texture2d<float> adverts [[texture(1)]],texture2d<float> stores [[texture(2)]]){
    TowerFacadeProbe p=tower_raster_input(in,u);
    int slot=tower_slot(int(p.positionKind.w));float2 uv=tower_address(p);float4 tex=tower_sample(slot,uv,rough,adverts,stores);
    switch(uint(u.probe.y)){
        case 0u:return {tower_finish(p,tex),p.positionKind};
        case 1u:return {p.normalDistance,p.paintRim};
        case 2u:return {p.tileWall,p.derivatives};
        default:return {tex,float4(uv,float(slot),0.0f)};
    }
}
// The two genuine compute witnesses use the same material kernel as
// the fragment: all captured GLES lanes first, hardware base-level samples second.
kernel void towerFacadeSourceProbe(device const TowerFacadeProbe* input [[buffer(0)]],device TowerFacadeResult* output [[buffer(1)]],constant uint &count [[buffer(2)]],uint id [[thread_position_in_grid]]){
    if(id>=count)return;TowerFacadeProbe p=input[id];float2 uv=tower_address(p);int slot=tower_slot(int(p.positionKind.w));
    output[id]={tower_finish(p,p.sourceRGBA),float4(uv,float(slot),0.0f),p.sourceRGBA};
}
kernel void towerFacadeTextureProbe(device const TowerFacadeProbe* input [[buffer(0)]],device TowerFacadeResult* output [[buffer(1)]],constant uint &count [[buffer(2)]],texture2d<float> rough [[texture(0)]],texture2d<float> adverts [[texture(1)]],texture2d<float> stores [[texture(2)]],uint id [[thread_position_in_grid]]){
    if(id>=count)return;TowerFacadeProbe p=input[id];float2 uv=tower_address(p);int slot=tower_slot(int(p.positionKind.w));float4 tex=tower_sample(slot,uv,rough,adverts,stores);
    output[id]={tower_finish(p,tex),float4(uv,float(slot),0.0f),tex};
}
