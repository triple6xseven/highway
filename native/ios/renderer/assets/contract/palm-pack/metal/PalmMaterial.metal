#include <metal_stdlib>
using namespace metal;

// Exact packed authored Palm: .float3 at 0, .ushort4Normalized at 12,
// stride 20, UInt16 original triangle indices. Stage input fetch performs
// the only color conversion (raw unorm16 -> linear float), not sRGB.
struct PalmPackedVertex {
    float3 position [[attribute(0)]];
    float4 color [[attribute(1)]];
};
struct PalmMaterialUniforms {
    float4x4 viewProjection;
    float4 eyeReach;   // world eye; source reach
    float4 hazeHeight; // display-space haze; full attachment height in pixels
    float4 weather;    // submerged, abyss, storm.z, reserved
};
struct PalmStockOut {
    float4 clip [[position]];
    float3 hue;
    float3 world;
};
struct PalmPCOut {
    float4 clip [[position]];
    float3 hue;
    float3 world;
    float blade [[flat]];
    float leafDepth [[centroid_perspective]];
};

vertex PalmStockOut palmCityStockVertex(PalmPackedVertex in [[stage_in]],
                                     uint instanceID [[instance_id]],
                                     constant float4x4 *models [[buffer(1)]],
                                     constant PalmMaterialUniforms &u [[buffer(2)]]) {
    const float4 world=models[instanceID]*float4(in.position,1.0f);
    PalmStockOut o;
    o.clip=u.viewProjection*world;
    o.world=world.xyz;
    o.hue=in.color.rgb;
    return o;
}

vertex PalmPCOut palmCityPCVertex(PalmPackedVertex in [[stage_in]],
                               uint vertexID [[vertex_id]], uint instanceID [[instance_id]],
                               constant float4x4 *models [[buffer(1)]],
                               constant PalmMaterialUniforms &u [[buffer(2)]]) {
    const float4 world=models[instanceID]*float4(in.position,1.0f);
    PalmPCOut o;
    o.clip=u.viewProjection*world;
    o.world=world.xyz;
    o.hue=in.color.rgb;
    // Original supportsPalmBlades and cityLeafMaterial. Every authored
    // quad shares its mask. Draw with original indices and baseVertex=0.
    o.blade=(vertexID>=704u && (vertexID-704u)%12u>=4u) ? 1.0f:0.0f;
    o.leafDepth=mix(0.23f,0.82f,float(vertexID%4u<2u));
    return o;
}

// Pinned Three r187 colorspace_pars_fragment.glsl.js, applied to source
// display-space haze only. Do not decode the packed mesh colors twice.
static float3 palmHazeLinear(float3 display) {
    return select(pow(display*0.9478672986f+float3(0.0521327014f),float3(2.4f)),
                  display*0.0773993808f,display<=float3(0.04045f));
}
static float palmCoverageThreshold(float2 metalPixel,float framebufferHeight) {
    // GL gl_FragCoord originates at the framebuffer's lower left; Metal
    // fragment position at its upper left. Both use physical pixel centers.
    float2 glPixel=float2(metalPixel.x,framebufferHeight-metalPixel.y);
    return fract(52.982f*fract(dot(glPixel,float2(0.06711056f,0.00583715f))));
}
static bool palmDissolve(float d,float reach,float2 pixel,float framebufferHeight) {
    const float start=0.37f*reach,end=0.61f*reach;
    return d>start && (d>=end || smoothstep(start,end,d)>palmCoverageThreshold(pixel,framebufferHeight));
}
static float3 palmFog(float3 hue,float d,float4 hazeHeight,float reach) {
    return mix(hue,palmHazeLinear(hazeHeight.rgb),0.88f*smoothstep(0.03f*reach,0.64f*reach,d));
}

// Original City leafTransmissionGLSL, Palm lane only. No extra lights,
// normals, textures, fir atlas, wind deformation or guessed material.
static float3 palmLeafTransmission(float3 hue,float3 world,float3 face,float dry,
                                   float thicknessMm,float3 eyePosition) {
    float n2=dot(face,face);
    float3 eye=eyePosition-world;
    float v2=dot(eye,eye);
    if(!(n2>1.e-14f && n2<1.e12f && v2>1.e-8f && v2<1.e12f && dry>0.0f && thicknessMm>0.0f))return hue;
    float3 n=face*rsqrt(n2),v=eye*rsqrt(v2);
    n*=dot(n,v)>=0.0f ? 1.0f:-1.0f;
    float3 sun=normalize(float3(-0.171f,0.19f,-1.0f));
    float back=clamp(-dot(n,sun),0.0f,1.0f);
    if(back<=0.0f)return hue;
    float outgoing=clamp(dot(n,v),0.0f,1.0f);
    float facing=clamp(dot(-v,sun),0.0f,1.0f);
    float3 pigment=sqrt(clamp(hue,0.0f,1.0f));
    float3 extinction=mix(float3(2.55f,2.40f,2.75f),float3(0.40f,0.37f,0.49f),pigment);
    float path=0.5f*clamp(thicknessMm,0.18f,2.0f)*(1.0f/max(0.18f,back)+1.0f/max(0.25f,outgoing));
    float3 transport=exp(-extinction*min(path,10.0f));
    float3 scattered=mix(float3(0.22f),pigment,0.78f)*transport;
    float illumination=back*(0.32f+0.68f*facing*facing)*clamp(dry,0.0f,1.0f);
    return hue+illumination*scattered;
}

fragment float4 palmCityStockFragment(PalmStockOut in [[stage_in]],constant PalmMaterialUniforms &u [[buffer(2)]]) {
    float d=distance(in.world,u.eyeReach.xyz);
    if(palmDissolve(d,u.eyeReach.w,in.clip.xy,u.hazeHeight.w))discard_fragment();
    return float4(palmFog(in.hue,d,u.hazeHeight,u.eyeReach.w),1.0f);
}
fragment float4 palmCityPCFragment(PalmPCOut in [[stage_in]],constant PalmMaterialUniforms &u [[buffer(2)]]) {
    // Derivatives evaluated in the original order, before discard or
    // per-primitive leaf branch. Flip y to the original GL screen axis.
    float3 face=cross(dfdx(in.world),-dfdy(in.world));
    float d=distance(in.world,u.eyeReach.xyz);
    if(palmDissolve(d,u.eyeReach.w,in.clip.xy,u.hazeHeight.w))discard_fragment();
    float3 lit=in.hue;
    if(in.blade>0.5f){
        float dry=(1.0f-u.weather.x)*(1.0f-u.weather.y)*(1.0f-0.78f*u.weather.z);
        lit=palmLeafTransmission(in.hue,in.world,face,dry,in.leafDepth,u.eyeReach.xyz);
    }
    return float4(palmFog(lit,d,u.hazeHeight,u.eyeReach.w),1.0f);
}
