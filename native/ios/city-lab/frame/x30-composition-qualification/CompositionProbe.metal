#include <metal_stdlib>
using namespace metal;
struct ProbeVertex { float4 position [[position]]; float4 color; };
struct ProbeInput { float4 position; float4 color; };
vertex ProbeVertex x30QAVertex(device const ProbeInput *v [[buffer(0)]], uint id [[vertex_id]]) {
    return {v[id].position, v[id].color};
}
fragment float4 x30QAFragment(ProbeVertex v [[stage_in]]) { return v.color; }
