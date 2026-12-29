// Shared floating-point material functions. The Apple entry points define
// T3 as metal::float3, the source-differential GLES fixture defines vec3.
// Inputs are the authored, unnormalized bytes, NOT sRGB-decoded attributes.
T3 trafficPaintInput(T3 rawRGB, float mode, float localZ, T3 palette, float brake) {
    T3 paint = mode == 1.0 ? palette : rawRGB / 255.0;
    if (mode == 2.0 && localZ > 0.0) paint *= 0.64 + brake * 0.94;
    return paint;
}
float trafficDecode(float c) {
    return c <= 0.04045 ? c * 0.0773993808 : pow(c * 0.9478672986 + 0.0521327014, 2.4);
}
T3 trafficFog(T3 c, float d, T3 haze, float reach, float stormZ, float abyss) {
    float r = reach * (1.0 - 0.44 * stormZ);
    T3 dry = mix(c, haze, smoothstep(r * 0.23, r * 0.91, d) * 0.85 + smoothstep(r * 0.68, r, d) * 0.15);
    if (abyss < 0.001) return dry;
    T3 scatter = T3(0.061, 0.48, 0.61) + 0.31 * haze;
    float depth = 1.0 - exp(-0.009 * max(d - 5.0, 0.0));
    T3 tinted = c * mix(T3(1.0), T3(0.21, 0.76, 0.92), depth);
    T3 wet = mix(tinted, mix(scatter, haze, smoothstep(59.0, 199.0, d)), depth);
    return mix(dry, wet, abyss);
}
T3 trafficSurface(T3 v, T3 n, T3 paint, float lamp, T3 eye, T3 zenith, T3 haze, T3 accent,
                  float reach, float stormZ, float abyss) {
    float light = lamp == 2.0 ? 1.2 : 0.54 + 0.30*n.y + 0.18*n.z - 0.12*n.x;
    T3 color = paint * light;
    if (lamp == 3.0) {
        T3 r = reflect(normalize(v-eye), n);
        float glint = 1.0 - smoothstep(0.0, 0.13, abs(r.y - 0.11 + 0.1*r.x));
        color = paint*0.21 + mix(zenith, accent, 0.19 + 0.34*glint)*(0.35 + 0.5*abs(r.y)) + 0.18*glint;
    } else if (lamp < 0.5) color += 0.07*accent*pow(1.0 - abs(dot(n,normalize(eye-v))), 3.0);
    color = trafficFog(color, distance(v,eye), haze, reach, stormZ, abyss);
    return T3(trafficDecode(color.x), trafficDecode(color.y), trafficDecode(color.z));
}
