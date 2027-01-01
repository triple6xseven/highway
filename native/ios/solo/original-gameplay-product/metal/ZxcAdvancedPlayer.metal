#include <metal_stdlib>
using namespace metal;

// Matches ZxcOpaqueVertex, ZxcOpticVertex and ZxcMaterialUniforms (48-byte
// vertices; 176-byte uniform block). This is an analytic dry material
// transfer from the pinned browser shaders, not a captured environment.
struct ZxcMaterialVertex {
    float4 position;
    float4 normal;
    float4 channel;
};

struct ZxcMaterialUniforms {
    float4x4 viewProjection;
    float4x4 model;
    float4 eyeBrake;
    float4 paint;
    float4 rim;
};

struct ZxcOpaqueOut {
    float4 position [[position]];
    float3 normal;
    float3 eye;
    float4 coat;     // source vertex-stage linear RGB and gloss
    float painted;
};

struct ZxcOpticOut {
    float4 position [[position]];
    float3 normal;
    float3 towardEye;
    float4 sampleAt;
};

static float3 zxcSafeUnit(float3 v, float3 fallback) {
    float squared = dot(v, v);
    return squared > 1e-12f ? v * rsqrt(squared) : fallback;
}

static float3x3 zxcDirectNormalMatrix(float4x4 model) {
    // Preserve the actual browser convention: mat3(modelMatrix) applied
    // directly to the car-local, instance-transformed source normal. Normalize
    // after interpolation, not while loading the source normal.
    return float3x3(model[0].xyz, model[1].xyz, model[2].xyz);
}

vertex ZxcOpaqueOut zxcAdvancedOpaqueVertex(
    uint id [[vertex_id]],
    const device ZxcMaterialVertex *vertices [[buffer(0)]],
    constant ZxcMaterialUniforms &u [[buffer(1)]]
) {
    ZxcMaterialVertex v = vertices[id];
    float4 world = u.model * v.position;
    float3 n = zxcDirectNormalMatrix(u.model) * v.normal.xyz;
    float4 finish = v.channel;
    float tag = finish.w;
    float facing = abs(n.y);
    float3 base = finish.rgb;
    float gloss = 0.0f;
    float painted = 0.0f;
    if (tag < 0.0f) {
        // PERIOD_COAT is always enabled on the original ZXC Mobile.
        base *= u.paint.rgb;
        base *= (0.56f + 0.5f * facing) * smoothstep(-0.075f, 0.75f, v.position.y);
        base += u.paint.rgb * 0.089f;
        base += float3(0.020f, 0.022f, 0.025f) * (1.0f - facing);
        base += float3(0.042f, 0.044f, 0.047f) * facing;
        gloss = abs(tag);
        painted = v.position.y > 0.0f ? 1.0f : 0.0f;
    } else if (tag == 6.0f) {
        // Preserve the authored factory graphics as their own material,
        // independent of the owner coat and wheel metal.
        base *= 0.78f + 0.22f * facing;
        gloss = 0.38f;
        painted = v.position.y > 0.0f ? 1.0f : 0.0f;
    } else if (tag > 2.0f && tag <= 3.0f) {
        base *= u.rim.rgb;
        gloss = tag - 2.0f;
    } else if (tag > 1.0f && tag <= 2.0f) {
        base += clamp(u.eyeBrake.w, 0.0f, 1.0f) * float3(0.6f, 0.21f, 0.095f);
    } else {
        // The pinned loader admits only known tags; fixed trim carries
        // linear RGB and its own gloss independently of the coat.
        gloss = clamp(tag, 0.0f, 1.0f);
    }
    ZxcOpaqueOut out;
    out.position = u.viewProjection * world;
    out.position.z = 0.5f * (out.position.z + out.position.w);
    out.normal = n;
    out.eye = world.xyz - u.eyeBrake.xyz;
    out.coat = float4(base, gloss);
    out.painted = painted;
    return out;
}

fragment float4 zxcAdvancedOpaqueFragment(ZxcOpaqueOut in [[stage_in]]) {
    float3 N = zxcSafeUnit(in.normal, float3(0, 1, 0));
    float3 V = zxcSafeUnit(in.eye, float3(0, 0, 1)); // eye to surface
    float3 R = reflect(V, N);
    float sky = smoothstep(0.015f, 0.39f, R.y);
    float band = max(0.0f, 1.0f - abs(R.y - 0.12f) * 8.0f);
    float rim = 1.0f - abs(dot(N, V));
    float glare = max(0.0f, dot(R, normalize(float3(-0.32f, 0.21f, -1.0f))));
    glare *= glare; glare *= glare; glare *= glare;
    float horizon = abs(R.y - 0.37f) + 0.19f * abs(R.x + 0.28f);
    float streak = 1.0f - smoothstep(0.0f, 0.06f, abs(horizon - 0.31f));
    float3 rail = mix(float3(1.0f, 0.04f, 0.42f), float3(0.13f, 0.74f, 1.0f),
                      smoothstep(-0.1f, 0.3f, R.x));
    float beam = abs(R.y + 0.08f);
    float3 env = mix(float3(0.061f, 0.007f, 0.076f), float3(0.24f, 0.062f, 0.27f), sky);
    env += float3(0.81f, 0.29f, 0.07f) * band * band;
    env += rail * (0.51f * streak + 0.87f * (1.0f - smoothstep(0.0f, 0.105f, beam)));
    env += float3(0.99f, 0.33f, 0.13f) * glare * glare * glare;

    // Original always-on PERIOD_COAT neutral overhead analytic reflection.
    // No actual environment texture, scene copy, ray or second render pass.
    float3 studio = mix(float3(0.022f, 0.028f, 0.039f), float3(0.47f, 0.52f, 0.59f), sky);
    float box = 1.0f - smoothstep(0.06f, 0.19f, abs(R.y - 0.19f + 0.13f * R.x));
    float window = 1.0f - smoothstep(0.08f, 0.24f, abs(R.y - 0.61f - 0.09f * R.z));
    studio += float3(0.90f, 0.95f, 1.0f) * box * box + float3(0.63f, 0.67f, 0.73f) * window;
    studio += float3(0.76f, 0.80f, 0.85f) * band * band + float3(0.36f, 0.40f, 0.45f) * streak;
    studio += float3(0.86f, 0.89f, 0.92f) * glare * glare * glare;
    env = mix(env, studio, 0.61f);
    if (in.painted > 0.0f) {
        float fresnel = rim * rim;
        float roll = 1.0f - smoothstep(0.0f, 0.085f, abs(R.y - 0.54f + 0.17f * R.x));
        env += mix(float3(0.48f, 0.62f, 0.91f), rail, 0.34f) *
               (roll * 0.68f + sky * (0.16f + 0.42f * fresnel));
    }
    // Linear output goes to the existing native sRGB render target.
    // Browser color-space/tonemapping, weather, local lights, PC lacquer,
    // detail, fog, print and vehicle reflection image parity are not claimed.
    return float4(in.coat.rgb + max(0.0f, in.coat.a) * env * (0.31f + rim * rim), 1.0f);
}

vertex ZxcOpticOut zxcAdvancedOpticalVertex(
    uint id [[vertex_id]],
    const device ZxcMaterialVertex *vertices [[buffer(0)]],
    constant ZxcMaterialUniforms &u [[buffer(1)]]
) {
    ZxcMaterialVertex v = vertices[id];
    float4 world = u.model * v.position;
    ZxcOpticOut out;
    out.position = u.viewProjection * world;
    out.position.z = 0.5f * (out.position.z + out.position.w);
    out.normal = zxcDirectNormalMatrix(u.model) * v.normal.xyz;
    out.towardEye = u.eyeBrake.xyz - world.xyz;
    // UV, axisY, kind: the browser's color channels here are not RGB.
    out.sampleAt = v.channel;
    return out;
}

fragment float4 zxcAdvancedOpticalFragment(ZxcOpticOut in [[stage_in]]) {
    float3 N = zxcSafeUnit(in.normal, float3(0, 1, 0));
    float3 V = zxcSafeUnit(in.towardEye, float3(0, 0, 1));
    float3 R = reflect(-V, N);
    float angle = 1.0f - clamp(dot(N, V), 0.0f, 1.0f);
    float f = angle * angle;
    float sky = smoothstep(-0.32f, 0.68f, R.y);
    float line = R.y + 0.19f * R.x - 0.10f * R.z;
    float ribbon = 1.0f - smoothstep(0.0f, 0.082f, abs(line - 0.23f));
    float edge = 1.0f - smoothstep(0.0f, 0.038f, abs(line - 0.40f));
    float border = min(min(in.sampleAt.x, 1.0f - in.sampleAt.x),
                       min(in.sampleAt.y, 1.0f - in.sampleAt.y));
    float frit = 1.0f - smoothstep(0.002f, 0.021f, border);
    float3 outputLight;
    float reflectance;
    float opacityMix;
    if (in.sampleAt.w > 1.5f) {
        // Original clear molded headlight covers, not the darker window glass.
        outputLight = mix(float3(0.045f, 0.054f, 0.06f), float3(0.46f, 0.51f, 0.55f), sky * 0.7f);
        outputLight += float3(0.36f, 0.40f, 0.42f) * ribbon;
        reflectance = 0.058f + 0.24f * f + 0.08f * ribbon;
        opacityMix = 0.012f;
    } else {
        outputLight = mix(float3(0.026f, 0.050f, 0.073f), float3(0.18f, 0.29f, 0.39f), sky);
        outputLight += float3(0.14f, 0.20f, 0.25f) * ribbon + float3(0.08f, 0.13f, 0.16f) * edge;
        outputLight = mix(outputLight, float3(0.014f, 0.023f, 0.032f), frit * 0.71f);
        reflectance = 0.32f + 0.34f * f + 0.13f * frit + 0.04f * sky;
        opacityMix = 0.14f;
    }
    float alpha = mix(reflectance, 1.0f, opacityMix);
    float gain = reflectance * mix(0.94f, 1.0f, f);
    // Source uses One / OneMinusSourceAlpha, with separate reflection gain
    // and extinction alpha; neither multiply by alpha again nor emit opaque
    // glass. Here the gain passes through the native linear working space.
    // Original GLSL applies it after browser tone/color-space and fog, so
    // this is an explicit compositing approximation pending Metal images.
    return float4(outputLight * gain, alpha);
}
