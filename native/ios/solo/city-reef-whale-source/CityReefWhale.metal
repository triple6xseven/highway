#include <metal_stdlib>
using namespace metal;

// Original Three r187 fixed reef whale shader, private candidate.
// Source bindings split immutable position/uv/pigment and instance matrices.
// viewModel includes the exact periodic shoal Group translation, and
// metalProjection is the actual camera projection with GL→Metal Z conversion.
// No runtime authority or pipeline registration in this source.
struct ReefWhaleUniforms {
    float4x4 viewModel;
    float4x4 metalProjection;
    float4 clockDepth; // x original tide clock, y original presence * .88
};
struct ReefWhaleVarying {
    float4 position [[position]];
    float3 paint;
    float3 local;
    float2 skin;
    float horizonFade;
};
vertex ReefWhaleVarying reefWhaleVertex(
    uint vertexID [[vertex_id]], uint instanceID [[instance_id]],
    device const packed_float3 *positions [[buffer(0)]],
    device const packed_float2 *uv [[buffer(1)]],
    device const packed_float3 *pigment [[buffer(2)]],
    device const float4x4 *instances [[buffer(3)]],
    constant ReefWhaleUniforms &u [[buffer(4)]]) {
    ReefWhaleVarying o;
    float3 p=float3(positions[vertexID]);
    const float clock=u.clockDepth.x, depthMix=u.clockDepth.y;
    o.local=p; o.skin=float2(uv[vertexID]); o.paint=float3(pigment[vertexID]);
    float4x4 instanceMatrix=instances[instanceID];
    const float t=clamp(.41f-p.x*.0535f,0.f,1.f);
    const float phase=clock*2.15f+p.x*.235f+instanceMatrix[3].x*.032f;
    p.z+=t*t*(2.44f*sin(phase)+.31f*sin(phase*1.7f));
    p.x+=t*t*.6f*cos(phase)*cos(phase);
    p.y+=smoothstep(1.75f,6.f,abs(p.z))*.73f*sin(clock*1.64f);
    o.paint+=.095f*float3(.2f,.8f,1.f)*sin(clock*1.32f+p.x*1.14f+p.z*2.1f);
    const float4 mv=u.viewModel*instanceMatrix*float4(p,1.f);
    o.horizonFade=(1.f-smoothstep(46.f,158.f,length(mv.xyz)))*smoothstep(.05f,.76f,depthMix);
    o.position=u.metalProjection*mv;
    return o;
}
static float3 reefWhaleEOTF(float3 value) {
    // Exact Three r187 sRGBTransferEOTF RGB; alpha unchanged.
    return select(pow(value*.9478672986f+float3(.0521327014f),float3(2.4f)),
                  value*.0773993808f,value<=float3(.04045f));
}
fragment float4 reefWhaleFragment(ReefWhaleVarying in [[stage_in]],
                                  constant ReefWhaleUniforms &u [[buffer(4)]]) {
    if(in.horizonFade<.003f) discard_fragment();
    float3 c=in.paint;
    if(in.skin.x>.5f) {
        float2 grid=float2(1.87f*in.local.x,in.skin.y*18.f);
        grid.y+=.21f*sin(in.local.x*1.04f+grid.y*.25f);
        grid.x+=.32f*floor(grid.y)+.11f*sin(grid.y*2.f);
        const float2 d=fract(grid)-.5f;
        const float radius=.148f+.042f*cos(floor(grid.x)*4.7f+floor(grid.y)*1.46f);
        const float aa=min(.24f,.54f*length(fwidth(grid)));
        const float dots=1.f-smoothstep(radius-aa,radius+aa+.015f,length(d));
        const float back=smoothstep(-.76f,.26f,in.local.y);
        const float shine=.85f+.15f*sin(u.clockDepth.x*2.f+.72f*in.local.x);
        c+=back*shine*(dots*float3(.76f,1.f,1.f)+exp(-dot(d,d)*19.f)*float3(0.f,.32f,.43f));
        const float line=abs(fract(in.local.x*.95f+.1f*in.local.y)-.5f);
        c+=back*(1.f-smoothstep(0.f,.058f,line))*float3(.03f,.11f,.14f);
        const float slit=abs(fract((in.local.x-3.68f)*3.04f-in.local.y*in.local.y*.29f)-.5f);
        const float gillMask=step(3.68f,in.local.x)*step(in.local.x,5.31f)*(1.f-smoothstep(.54f,.93f,abs(in.local.y)));
        c=mix(c,float3(.015f,.07f,.19f),gillMask*(1.f-smoothstep(.056f,.2f,slit)));
    }
    return float4(reefWhaleEOTF(c),in.horizonFade);
}
