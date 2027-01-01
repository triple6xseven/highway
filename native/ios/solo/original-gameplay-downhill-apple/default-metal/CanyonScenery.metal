#include <metal_stdlib>
using namespace metal;

// Six original Float32 channels; no normal/UV/tangent expansion or per-frame
// vertex conversion. All descriptor offsets into the one packed GPU payload
// are validated before encoding and indices remain section-local uint16.
struct CanyonPackedVertex {
    packed_float3 position;
    packed_float3 color;
};
struct CanyonSceneryUniforms {
    float4x4 viewProjection;
    float4 translationDepth;
    float4 eyeRange;
    float4 fogColorNear;
    float4 fogEndScreen;
};
struct CanyonBodyOutput {
    float4 position [[position]];
    float3 relativeEye;
    float3 color;
    float viewDepth;
};
struct CanyonRidgeOutput {
    float4 position [[position]];
    float3 color;
};

vertex CanyonBodyOutput canyonBodyVertex(uint id [[vertex_id]],
    const device CanyonPackedVertex *vertices [[buffer(0)]],
    constant CanyonSceneryUniforms &u [[buffer(1)]]) {
    CanyonBodyOutput out;
    const float3 world = float3(vertices[id].position)+u.translationDepth.xyz;
    out.position = u.viewProjection*float4(world,1);
    out.relativeEye = world-u.eyeRange.xyz;
    out.viewDepth = out.position.w;
    out.color = float3(vertices[id].color);
    return out;
}

fragment float4 canyonBodyFragment(CanyonBodyOutput in [[stage_in]],
    constant CanyonSceneryUniforms &u [[buffer(1)]]) {
    // visibility.js radialFade()/coverageGLSL: exact opaque near part, then
    // screen-space dissolve. GL fragment coordinates use bottom-left; Metal
    // uses top-left; the caller supplies the actual admitted drawable height.
    float distance2 = dot(in.relativeEye,in.relativeEye);
    float range = u.eyeRange.w;
    float start = .72*range;
    if (distance2 > start*start) {
        if (distance2 >= range*range) discard_fragment();
        float2 glCoord = float2(in.position.x,u.fogEndScreen.y-in.position.y);
        float threshold = fract(52.982*fract(dot(glCoord,float2(.06711056,.00583715))));
        if (smoothstep(start,range,sqrt(distance2)) > threshold) discard_fragment();
    }
    // MeshBasicMaterial unlit authored paint. Preserve channels >1 until
    // interpolation, then apply dry depth fog in linear attachment space.
    // This is not a port of the browser post-processing/PC shadow stack.
    float fog = smoothstep(u.fogColorNear.w,u.fogEndScreen.x,in.viewDepth);
    return float4(mix(in.color,u.fogColorNear.xyz,fog),1);
}

vertex CanyonRidgeOutput canyonSkylineVertex(uint id [[vertex_id]],
    const device CanyonPackedVertex *vertices [[buffer(0)]],
    constant CanyonSceneryUniforms &u [[buffer(1)]]) {
    CanyonRidgeOutput out;
    float3 world = float3(vertices[id].position)+u.translationDepth.xyz;
    out.position = u.viewProjection*float4(world,1);
    // Exact Metal equivalent of original GL skyLayer depth pin. Depth order
    // is preserved, independently of moving camera and radial ring radius.
    out.position.z = out.position.w*u.translationDepth.w;
    out.color = float3(vertices[id].color);
    return out;
}
fragment float4 canyonSkylineFragment(CanyonRidgeOutput in [[stage_in]]) {
    // Source ridge MeshBasicMaterial has fog disabled.
    return float4(in.color,1);
}
