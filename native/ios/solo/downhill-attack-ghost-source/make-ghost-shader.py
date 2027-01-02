#!/usr/bin/env python3
"""Materialize a separate native ZXC echo shader from the exact stock pin.
No edit to original browser or existing native stock shader, no new mesh.
The original attack echo uses screen-door coverage, NOT leaderboard alpha.
The original Three color pipeline and depth conventions differ from Metal;
this adapts its sunset stripe expression to the existing native linear stock material.
"""
import hashlib,sys
from pathlib import Path
src,dst=map(Path,sys.argv[1:])
raw=src.read_bytes()
assert hashlib.sha256(raw).hexdigest()=="067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659"
s=raw.decode()
def edit(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a))
 s=s.replace(a,b,1)
edit("    float painted;\n};","    float painted;\n    float sunsetY;\n};")
edit("    out.painted = painted;","    out.painted = painted;\n    out.sunsetY = v.position.y;")
edit("vertex ZxcOpaqueOut zxcMaterialOpaqueVertex(","vertex ZxcOpaqueOut zxcTrialGhostOpaqueVertex(")
edit("fragment float4 zxcMaterialOpaqueFragment(ZxcOpaqueOut in [[stage_in]]) {",
"""// Coverage and drawable height are bound once to the current live frame.
static bool ghostCovered(float4 position, float2 ghost) {
    // GLSL gl_FragCoord originates at lower-left, Metal at upper-left.
    float2 xy=float2(position.x,ghost.y-position.y);
    float threshold=fract(52.982f*fract(dot(xy,float2(.06711056f,.00583715f))));
    return ghost.x>=1.0f || threshold<ghost.x;
}
fragment float4 zxcTrialGhostOpaqueFragment(ZxcOpaqueOut in [[stage_in]],constant float2 &ghost [[buffer(2)]]) {
    if(!ghostCovered(in.position,ghost))discard_fragment();""")
edit("    return float4(in.coat.rgb + max(0.0f, in.coat.a) * env * (0.31f + rim * rim), 1.0f);",
"""    // Source leader-car.js echoPaint replay=1, adapted to the pinned
    // native stock reflection (not a full browser color-space proof).
    const float3 rgb=in.coat.rgb+max(0.0f,in.coat.a)*env*(.31f+rim*rim);
    float h=clamp(in.sunsetY*.86f,0.0f,1.0f);
    float3 dusk=mix(float3(.32f,.021f,.84f),float3(1.0f,.04f,.37f),smoothstep(.07f,.49f,h));
    dusk=mix(dusk,float3(1.0f,.32f,.058f),smoothstep(.44f,.77f,h));
    dusk=mix(dusk,float3(1.0f,.89f,.34f),smoothstep(.73f,.98f,h));
    float v=in.sunsetY*9.5f;
    float width=max(.008f,fwidth(v));
    float stripe=1.0f-smoothstep(.09f-width*.55f,.09f+width*.55f,abs(fract(v)-.5f));
    float gap=stripe*(1.0f-smoothstep(.14f,.66f,width))*(1.0f-smoothstep(.48f,.79f,h));
    float outline=rim*rim;
    float glossLight=dot(rgb,float3(.26f,.55f,.19f));
    float3 light=dusk*(.29f+min(.77f,glossLight*1.65f)+outline*.7f);
    light+=mix(float3(.27f,.12f,1.0f),float3(1.0f,.83f,.47f),h)*outline*.57f;
    return float4((light+rgb*.19f)*(1.0f-gap*.78f),1.0f);""")
# Exact source optical shader uses coverage and separate optical layer. Native
# reuses its proved premultiplied panes, masks with the same screen-door,
# rather than replacing them with opaque tinted body polygons.
edit("vertex ZxcOpticOut zxcMaterialOpticalVertex(","vertex ZxcOpticOut zxcTrialGhostOpticalVertex(")
edit("fragment float4 zxcMaterialOpticalFragment(ZxcOpticOut in [[stage_in]]) {",
"""fragment float4 zxcTrialGhostOpticalFragment(ZxcOpticOut in [[stage_in]],constant float2 &ghost [[buffer(2)]]) {
    if(!ghostCovered(in.position,ghost))discard_fragment();""")
assert "zxcMaterialOpaqueFragment" not in s and "zxcMaterialOpticalFragment" not in s
assert s.count("ghostCovered(in.position,ghost)")==2
dst.write_text(s)
