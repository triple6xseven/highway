#include <metal_stdlib>
using namespace metal;
struct FleetLampVertex { float3 position [[attribute(0)]]; float3 linearColor [[attribute(1)]]; };
struct FleetLampVarying { float4 position [[position]]; float3 linearColor; };
vertex FleetLampVarying fleetLampVS(FleetLampVertex v [[stage_in]],constant float4x4 &glClipFromLocal [[buffer(1)]]) {
    float4 p=glClipFromLocal*float4(v.position,1.0);
    // Product contract takes original OpenGL clip coordinates; do not
    // double-convert a Metal-depth matrix at the caller.
    p.z=0.5*(p.z+p.w);
    return {p,v.linearColor};
}
fragment float4 fleetLampFS(FleetLampVarying v [[stage_in]],constant float &opacity [[buffer(0)]]) {
    return float4(v.linearColor,opacity);
}
