// Exact original non-WHALE small reef fish source at 9c9b6057e748332cb172de3b7a96a4158debb9c6.
// Source-only MSL candidate, no texture, pass, Apple GPU or live order claim.
#include <metal_stdlib>
using namespace metal;
struct CityReefShoalUniform {
    float4x4 modelViewMatrix,projectionMatrix;
    float4 clockDepth;
};
struct ReefShoalVertex {
    float3 position [[attribute(0)]];
    float2 uv [[attribute(1)]];
    float3 pigment [[attribute(2)]];
};
struct ReefShoalVarying {
    float4 position [[position]];
    float3 vPaint,local;
    float2 skin;
    float horizonFade;
};
static float4 sRGBTransferEOTF(float4 c){
    // Exact Three r187 source branch.
    return float4(select(pow(c.rgb*.9478672986f+float3(.0521327014f),float3(2.4f)),c.rgb*.0773993808f,c.rgb<=float3(.04045f)),c.a);
}
vertex ReefShoalVarying cityReefShoalVertex(ReefShoalVertex in [[stage_in]],uint instanceID [[instance_id]],
    constant CityReefShoalUniform& src [[buffer(1)]],device const float4x4* matrices [[buffer(2)]]){
    const float clock=src.clockDepth.x,depthMix=src.clockDepth.y;
    const float4x4 modelViewMatrix=src.modelViewMatrix,projectionMatrix=src.projectionMatrix,instanceMatrix=matrices[instanceID];
    const float3 position=in.position,pigment=in.pigment;
    const float2 uv=in.uv;
    float3 vPaint,local;float2 skin;float horizonFade;
    // BEGIN shoal vertex body

        float n=float(instanceID);
        float3 p=position;
        local=p;
        skin=uv;
        vPaint=pigment;
        
          float t=clamp(.45f-p.x*.7f,0.f,1.f);
          p.z+=t*t*.27f*sin(n*3.2f+p.x*3.1f+clock*12.f);
          vPaint=mix(vPaint,vPaint.brg,fract(n*.618f)*.74f);
          vPaint*=1.f+.32f*cos(n+clock*3.f);
        
        float4 mv=modelViewMatrix*instanceMatrix*float4(p,1.f);
        horizonFade=(1.f-smoothstep(46.f,158.f,length(mv.xyz)))*smoothstep(.05f,.76f,depthMix);
        float4 glPosition=projectionMatrix*mv;
      
    // END shoal vertex body
    ReefShoalVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.vPaint=vPaint;out.local=local;out.skin=skin;out.horizonFade=horizonFade;return out;
}
fragment float4 cityReefShoalFragment(ReefShoalVarying in [[stage_in]]){
    const float3 vPaint=in.vPaint;const float horizonFade=in.horizonFade;
    // BEGIN shoal fragment body

        if(horizonFade<.003f)discard_fragment();
        float3 c=vPaint;
        
        return sRGBTransferEOTF(float4(c,horizonFade));
      
    // END shoal fragment body
}
