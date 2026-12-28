#include <metal_stdlib>
using namespace metal;

// Keep both Swift and Metal structures naturally 16-byte aligned; the
// static mesh's 48-byte stride contains three float4 fields.
struct NativeVertex {
    float4 position;
    float4 normal;
    float4 color;
};

struct SceneUniforms {
    float4x4 viewProjection;
    float4x4 model;
    float4 eye;
    float4 sun;
    float4 carCenter;
    float4 carAxes;
    float4 carShadow;
};

struct SkyUniforms {
    float4 forward;
    float4 right;
    float4 up;
    float4 sun;
    float4 lens;
};

struct SkyOutput {
    float4 position [[position]];
    float2 ndc;
};

vertex SkyOutput nativeSkyVertex(uint id [[vertex_id]]) {
    // One fullscreen triangle; no quad index buffer, seams or extra target.
    const float2 corners[3] = { float2(-1, -1), float2(3, -1), float2(-1, 3) };
    SkyOutput out;
    out.ndc = corners[id];
    out.position = float4(out.ndc, 1, 1);
    return out;
}

static float hill(float azimuth, float phase) {
    return 0.045 + 0.026 * sin(azimuth*7 + phase)
         + 0.015 * sin(azimuth*17 + phase*0.52)
         + 0.01 * sin(azimuth*29-phase);
}

fragment half4 nativeSkyFragment(SkyOutput in [[stage_in]],
                                 constant SkyUniforms &u [[buffer(0)]]) {
    float3 ray = normalize(u.forward.xyz + in.ndc.x*u.lens.x*u.right.xyz
                           + in.ndc.y*u.lens.y*u.up.xyz);
    float h = ray.y;
    // Camera-stable dusk horizon and striped sun, expressed in linear RGB.
    // This is the native preview sky, not a port of the legacy sky shader.
    const float3 horizon = float3(0.35, 0.10, 0.21);
    const float3 zenith = float3(0.022, 0.017, 0.105);
    float3 color = mix(horizon, zenith, smoothstep(0.0, 0.70, max(h, 0.0)));
    color = mix(float3(0.055, 0.027, 0.09), color, smoothstep(-0.2, 0.035, h));
    float r = length(ray-u.sun.xyz);
    color += float3(0.34, 0.07, 0.08) * exp(-4.3*r);
    color += float3(0.14, 0.026, 0.043) * exp(-12.0*abs(r-0.18));
    float diskEdge = max(fwidth(r), 0.0007);
    if (r < 0.19) {
        float disk = 1.0-smoothstep(0.169-diskEdge, 0.169+diskEdge, r);
        float y = clamp((ray.y-u.sun.y)/0.34+0.5, 0.0, 1.0);
        float stripe = fract(y*12.0);
        float cutoff = mix(0.62, 0.03, smoothstep(0.05, 0.68, y));
        float bars = smoothstep(cutoff-0.04, cutoff+0.04, stripe);
        float3 sun = mix(float3(1.0, 0.058, 0.30), float3(1.0, 0.72, 0.24), smoothstep(0.1, 1.0, y));
        color = mix(color, sun, disk*bars);
    }
    float azimuth = atan2(ray.x, -ray.z);
    float silhouette = hill(azimuth, 2.8);
    float tint = 1.0 - smoothstep(silhouette-0.013, silhouette+0.006, h);
    color = mix(color, float3(0.086, 0.048, 0.11), tint);
    silhouette = hill(azimuth, 1.1) - 0.038;
    color = mix(color, float3(0.038, 0.021, 0.065), 1.0-smoothstep(silhouette-0.009, silhouette+0.008, h));
    return half4(half3(clamp(color, float3(0), float3(1))), 1.0h);
}

struct SceneOutput {
    float4 position [[position]];
    float3 world;
    float3 normal;
    float4 color;
};

vertex SceneOutput nativeSceneVertex(uint id [[vertex_id]],
                                      const device NativeVertex *vertices [[buffer(0)]],
                                      constant SceneUniforms &u [[buffer(1)]]) {
    NativeVertex v = vertices[id];
    SceneOutput out;
    float4 world = u.model*v.position;
    out.world = world.xyz;
    out.position = u.viewProjection*world;
    out.normal = (u.model*v.normal).xyz;
    out.color = v.color;
    return out;
}

fragment half4 nativeSceneFragment(SceneOutput in [[stage_in]],
                                    constant SceneUniforms &u [[buffer(1)]]) {
    float3 color = in.color.rgb;
    float kind = in.color.a;
    float3 eyeDelta = u.eye.xyz-in.world;
    float distance = length(eyeDelta);
    float3 eye = eyeDelta/max(distance, 0.001);
    float3 normal = in.normal/max(length(in.normal), 0.001);
    if (dot(normal, eye) < 0.0) normal = -normal;
    const float3 sunColor = float3(1, 0.63, 0.42);
    float diffuse = max(dot(normal, u.sun.xyz), 0.0);
    float3 halfVector = u.sun.xyz+eye;
    float3 halfway = halfVector/max(length(halfVector), 0.001);
    float glossy = max(dot(normal, halfway), 0.0);
    float rim = pow(1.0-abs(dot(normal, eye)), 2.0);
    // Track grain follows world metres, with derivative fade rather than
    // scintillation at speed. The shader never samples an extra render target.
    float footprint = length(fwidth(in.world.xz));
    float grain = sin(in.world.x*7.7 + sin(in.world.z*2.3)) * sin(in.world.z*9.1);
    if (kind < 0.5) {
        color = color * (0.50 + 0.61 * diffuse*sunColor)
                + sunColor * (0.11*pow(glossy, 36.0))
                + float3(0.04, 0.12, 0.15)*rim;
    } else if (kind < 1.5) {
        color *= 1.0 + grain*0.13*(1.0-smoothstep(0.06, 0.32, footprint));
        color *= 0.81 + 0.33*diffuse;
        color += float3(0.07, 0.036, 0.07)*pow(glossy, 12.0)*(0.4+0.6*rim);
    } else if (kind < 2.5) {
        color = min(color * 1.12, float3(1));
    } else {
        color *= 0.64 + 0.55*diffuse;
        color *= 1.0 + grain*0.045*(1.0-smoothstep(0.1, 0.45, footprint));
    }
    // A compact contact shade follows the recorded body on the road.
    // This is a preview-only soft footprint, not a migrated shadow map.
    float2 offset = in.world.xz-u.carCenter.xz;
    if (kind > 0.5 && kind < 2.5 && max(abs(offset.x),abs(offset.y)) < u.carCenter.w) {
        float2 local = (float2(dot(offset,u.carAxes.xy),dot(offset,u.carAxes.zw))-u.carShadow.xy)*u.carShadow.zw;
        float shade = (1.0-smoothstep(0.52,1.26,abs(local.x))) *
                      (1.0-smoothstep(1.70,2.52,abs(local.y))) *
                      (1.0-smoothstep(0.12,0.65,abs(in.world.y-u.carCenter.y)));
        color *= 1.0-0.64*shade;
    }
    // Preserve solid depth and silhouette while tinting distant road/stone
    // into the same horizon palette; linear output is resolved by MTKView's
    // sRGB attachment. No post-process target or CPU readback is needed.
    float haze = smoothstep(75.0, 610.0, distance);
    color = mix(color, float3(0.13, 0.053, 0.15), haze*0.88);
    return half4(half3(clamp(color, float3(0), float3(1))), 1.0h);
}
