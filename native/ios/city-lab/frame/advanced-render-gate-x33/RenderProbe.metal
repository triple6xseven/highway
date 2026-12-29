#include <metal_stdlib>
using namespace metal;
struct ProbeInput { float4 position; float4 color; };
struct ProbeVertex { float4 position [[position]]; float4 color; };
vertex ProbeVertex x33ProbeVertexGL(device const ProbeInput *v [[buffer(0)]], uint id [[vertex_id]]) {
    float4 p=v[id].position;
    // Original homogeneous GL clip -> Metal clip range. Deliberately
    // leave x, y, w untouched; actual raster culling is qualified below.
    p.z=(p.z+p.w)*0.5f;
    return {p,v[id].color};
}
vertex ProbeVertex x33ProbeVertexWrongDepth(device const ProbeInput *v [[buffer(0)]], uint id [[vertex_id]]) {
    return {v[id].position,v[id].color};
}
fragment float4 x33ProbeFragment(ProbeVertex v [[stage_in]]) { return v.color; }
