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


// Aggregate Apple offscreen semantic evidence only. Exact original shader
// source is the prefix above. Actual GPU Stage/product remains unchanged.
struct ReefWhaleSemanticRecord {
    float4 clip,paintHorizon,localSkinX,deformedSkinY;
    float4 phase,trig,paintPhase,mv;
};
static_assert(sizeof(ReefWhaleSemanticRecord)==128,"all original varying/intermediate words");
kernel void reefWhaleSemanticCapture(
    uint gid [[thread_position_in_grid]],
    device const packed_float3 *positions [[buffer(0)]],
    device const packed_float2 *uv [[buffer(1)]],
    device const packed_float3 *pigment [[buffer(2)]],
    device const float4x4 *instances [[buffer(3)]],
    constant ReefWhaleUniforms &u [[buffer(4)]],
    device ReefWhaleSemanticRecord *out [[buffer(5)]],
    constant uint &instanceCount [[buffer(6)]]) {
    if(gid>=890u*instanceCount)return;
    uint vertexID=gid%890u,instanceID=gid/890u;
    ReefWhaleVarying o;
    float3 p=float3(positions[vertexID]);
    const float clock=u.clockDepth.x, depthMix=u.clockDepth.y;
    o.local=p; o.skin=float2(uv[vertexID]); o.paint=float3(pigment[vertexID]);
    float4x4 instanceMatrix=instances[instanceID];
    const float t=clamp(.41f-p.x*.0535f,0.f,1.f);
    const float phase=clock*2.15f+p.x*.235f+instanceMatrix[3].x*.032f;
    const float second=phase*1.7f,clockPhase=clock*1.64f;
    const float sn=sin(phase),sn2=sin(second),cs=cos(phase),clockSN=sin(clockPhase);
    p.z+=t*t*(2.44f*sn+.31f*sn2);
    p.x+=t*t*.6f*cs*cs;
    p.y+=smoothstep(1.75f,6.f,abs(p.z))*.73f*clockSN;
    const float paintPhase=clock*1.32f+p.x*1.14f+p.z*2.1f,paintSN=sin(paintPhase);
    o.paint+=.095f*float3(.2f,.8f,1.f)*paintSN;
    const float4 mv=u.viewModel*instanceMatrix*float4(p,1.f);
    o.horizonFade=(1.f-smoothstep(46.f,158.f,length(mv.xyz)))*smoothstep(.05f,.76f,depthMix);
    o.position=u.metalProjection*mv;
    out[gid]={o.position,float4(o.paint,o.horizonFade),float4(o.local,o.skin.x),float4(p,o.skin.y),float4(t,phase,second,clockPhase),float4(sn,sn2,cs,clockSN),float4(paintPhase,paintSN,clock,depthMix),mv};
}
// Independently call precise Apple math on the exact measured Float32
// arguments, not a GLSL software trig approximation or guessed phase.
kernel void reefWhaleSemanticPreciseTrig(uint gid [[thread_position_in_grid]],device const ReefWhaleSemanticRecord *in [[buffer(0)]],device float4 *out [[buffer(1)]],device float *paint [[buffer(2)]],constant uint &count [[buffer(3)]]){
    if(gid>=count)return;
    const ReefWhaleSemanticRecord a=in[gid];
    out[gid]=float4(metal::precise::sin(a.phase.y),metal::precise::sin(a.phase.z),metal::precise::cos(a.phase.y),metal::precise::sin(a.phase.w));
    paint[gid]=metal::precise::sin(a.paintPhase.x);
}
// On the same actual Apple API, raster replay reads the immutable measured
// native varying words. Same original triangle index/instance order, original
// fragment, attachment formats, depth and blend. No pixel tolerance.
vertex ReefWhaleVarying reefWhaleSemanticReplayVertex(uint vid [[vertex_id]],uint iid [[instance_id]],device const ReefWhaleSemanticRecord *in [[buffer(5)]]) {
    const ReefWhaleSemanticRecord a=in[iid*890u+vid];
    ReefWhaleVarying o;o.position=a.clip;o.paint=a.paintHorizon.xyz;o.horizonFade=a.paintHorizon.w;o.local=a.localSkinX.xyz;o.skin=float2(a.localSkinX.w,a.deformedSkinY.w);return o;
}

struct ReefWhaleSemanticTagVary {float4 position [[position]];float3 paint;float3 local;float2 skin;float horizonFade;uint primitive [[flat]];};
struct ReefWhaleSemanticTagOutput {float4 shade [[color(0)]];uint primitive [[color(1)]];};
vertex ReefWhaleSemanticTagVary reefWhaleSemanticTagVertex(
    uint expandedID [[vertex_id]], uint instanceID [[instance_id]],
    device const packed_float3 *positions [[buffer(0)]],
    device const packed_float2 *uv [[buffer(1)]],
    device const packed_float3 *pigment [[buffer(2)]],
    device const float4x4 *instances [[buffer(3)]],
    constant ReefWhaleUniforms &u [[buffer(4)]],device const ushort* indices [[buffer(6)]]) {
    const uint vertexID=uint(indices[expandedID]);
    ReefWhaleSemanticTagVary o;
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
    o.primitive=1u+instanceID*1376u+expandedID/3u;
    return o;
}
fragment ReefWhaleSemanticTagOutput reefWhaleSemanticTagFragment(ReefWhaleSemanticTagVary in [[stage_in]],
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
    return {float4(reefWhaleEOTF(c),in.horizonFade),in.primitive};
}
vertex ReefWhaleSemanticTagVary reefWhaleSemanticTagReplayVertex(uint expandedID [[vertex_id]],uint iid [[instance_id]],device const ReefWhaleSemanticRecord *in [[buffer(5)]],device const ushort* indices [[buffer(6)]]) {
    const ReefWhaleSemanticRecord a=in[iid*890u+uint(indices[expandedID])];
    ReefWhaleSemanticTagVary o;o.position=a.clip;o.paint=a.paintHorizon.xyz;o.horizonFade=a.paintHorizon.w;o.local=a.localSkinX.xyz;o.skin=float2(a.localSkinX.w,a.deformedSkinY.w);o.primitive=1u+iid*1376u+expandedID/3u;return o;
}
// Exact previous synthetic full-screen depth-marker control. Only test
// targets use it; never a source gameplay or product draw.
vertex float4 reefWhaleSemanticControlVertex(uint id [[vertex_id]],constant float4& info [[buffer(0)]]) {
    const float2 p[3]={float2(-1.f,-1.f),float2(3.f,-1.f),float2(-1.f,3.f)};return float4(p[id],info.x,1.f);
}
fragment float4 reefWhaleSemanticControlFragment(constant float4& ink [[buffer(0)]]){return ink;}
