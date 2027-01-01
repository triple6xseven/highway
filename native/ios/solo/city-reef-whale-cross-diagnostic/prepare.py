#!/usr/bin/env python3
"""Generate private original shader diagnostics, no shipping shader edits."""
from pathlib import Path
import hashlib,sys
H=lambda b:hashlib.sha256(b).hexdigest()
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
def main():
 compact,root,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=False)
 v=(compact/'Vertex.glsl').read_bytes();f=(compact/'Fragment.glsl').read_bytes();m=root.read_bytes()
 assert H(v)=='6356b7a49e841ce3b6be572e45f8a736210026c9a02d7c6b1e6174059671d173' and H(f)=='741cebd31dd3c0a14d0deecdb14e78d3c8f487d4a5fdbdd383240b04c3c32a10' and H(m)=='0de6f97ff011cc1cd8a10fb8adc39ee4281771b629fab903ac868dc9b2e711c6'
 # Authenticated expanded triangle stream, same exact indexed attributes.
 vs=once(v.decode(),'uniform mat4 modelViewMatrix,projectionMatrix;','uniform mat4 modelViewMatrix,projectionMatrix;\nflat out highp uint diagPrimitive;')
 vs=once(vs,'gl_Position=projectionMatrix*mv;','gl_Position=projectionMatrix*mv;\n        diagPrimitive=1u+uint(gl_InstanceID)*1376u+uint(gl_VertexID)/3u;')
 fs=once(f.decode(),'out vec4 outColor;', '''layout(location=0) out vec4 outColor;
layout(location=1) out highp uint diagPrimitiveOut;
layout(location=2) out vec4 diagLocalOut;
layout(location=3) out vec4 diagPatternOut;
flat in highp uint diagPrimitive;''')
 fs=once(fs,'vec3 c=vPaint;','vec3 c=vPaint;\n        vec4 diagnosticPattern=vec4(-999.,-999.,-1.,skin.y);')
 fs=once(fs,'const float aa=', 'const float aa=') if 'const float aa=' in fs else once(fs,'float aa=min(.24,.54*length(fwidth(grid)));','float aa=min(.24,.54*length(fwidth(grid)));\n            diagnosticPattern=vec4(grid,aa,skin.y);')
 fs=once(fs,'gl_FragColor=sRGBTransferEOTF(vec4(c,horizonFade));','gl_FragColor=sRGBTransferEOTF(vec4(c,horizonFade));\n        diagPrimitiveOut=diagPrimitive;\n        diagLocalOut=vec4(local,skin.x);\n        diagPatternOut=diagnosticPattern;')
 # Metal diagnostic appended original shader, with exact source vertex
 # math cloned into new function and source index lookup for expanded draw.
 ms=m.decode();a=ms.index('vertex ReefWhaleVarying reefWhaleVertex(');b=ms.index('static float3 reefWhaleEOTF(');vf=ms[a:b].rstrip();frag=ms[ms.index('fragment float4 reefWhaleFragment('):].rstrip()
 vd=once(vf,'vertex ReefWhaleVarying reefWhaleVertex(','vertex ReefWhaleDiagnosticVary reefWhaleDiagnosticVertex(')
 vd=once(vd,'uint vertexID [[vertex_id]], uint instanceID [[instance_id]],','uint expandedID [[vertex_id]], uint instanceID [[instance_id]],')
 vd=once(vd,'constant ReefWhaleUniforms &u [[buffer(4)]]) {\n    ReefWhaleVarying o;','constant ReefWhaleUniforms &u [[buffer(4)]],device const ushort* indices [[buffer(5)]]) {\n    const uint vertexID=uint(indices[expandedID]);\n    ReefWhaleDiagnosticVary o;')
 vd=once(vd,'o.position=u.metalProjection*mv;','o.position=u.metalProjection*mv;\n    o.primitive=1u+instanceID*1376u+expandedID/3u;')
 fd=once(frag,'fragment float4 reefWhaleFragment(ReefWhaleVarying in [[stage_in]],','fragment ReefWhaleDiagnosticOutput reefWhaleDiagnosticFragment(ReefWhaleDiagnosticVary in [[stage_in]],')
 fd=once(fd,'float3 c=in.paint;','float3 c=in.paint;\n    float4 diagnosticPattern=float4(-999.f,-999.f,-1.f,in.skin.y);')
 fd=once(fd,'const float aa=min(.24f,.54f*length(fwidth(grid)));','const float aa=min(.24f,.54f*length(fwidth(grid)));\n        diagnosticPattern=float4(grid,aa,in.skin.y);')
 fd=once(fd,'return float4(reefWhaleEOTF(c),in.horizonFade);','return {float4(reefWhaleEOTF(c),in.horizonFade),in.primitive,float4(in.local,in.skin.x),diagnosticPattern};')
 # No explicit interpolation qualifier changes except discrete flat ID.
 decl='''\n// Private diagnostic only. Original stock entry points exactly retained.
struct ReefWhaleDiagnosticVary {float4 position [[position]];float3 paint;float3 local;float2 skin;float horizonFade;uint primitive [[flat]];};
struct ReefWhaleDiagnosticOutput {float4 shade [[color(0)]];uint primitive [[color(1)]];float4 local [[color(2)]];float4 pattern [[color(3)]];};
'''
 # Additional vertex-only evaluator uses the identical source arithmetic,
 # explicit storage output via compute; diagnostic arithmetic, not proof
 # that the rasterized vertex compiler emits identical machine code.
 vk=vf[vf.index('    ReefWhaleVarying o;'):vf.rindex('    return o;')]
 vk=once(vk,'o.position=u.metalProjection*mv;','''o.position=u.metalProjection*mv;
    output[gid*5+0]=o.position;
    output[gid*5+1]=mv;
    output[gid*5+2]=float4(p,o.horizonFade);
    output[gid*5+3]=float4(o.paint,0.f);
    output[gid*5+4]=float4(o.local,o.skin.x);''')
 kernel='''\nkernel void reefWhaleDiagnosticVertexArithmetic(device const packed_float3* positions [[buffer(0)]],device const packed_float2* uv [[buffer(1)]],device const packed_float3* pigment [[buffer(2)]],device const float4x4* instances [[buffer(3)]],constant ReefWhaleUniforms& u [[buffer(4)]],device float4* output [[buffer(5)]],constant uint& count [[buffer(6)]],uint gid [[thread_position_in_grid]]) {
    if(gid>=count*890u)return; const uint vertexID=gid%890u,instanceID=gid/890u;
'''+vk+'}\n'
 # Exact GL transform-feedback source clone records original clip, mv,
 # deformed position/paint/horizon and original local/skin. No renderer path.
 tv=once(v.decode(),'uniform mat4 modelViewMatrix,projectionMatrix;','''uniform mat4 modelViewMatrix,projectionMatrix;
out vec4 dgClip,dgMV,dgDeformed,dgPaint,dgLocal;''')
 tv=once(tv,'gl_Position=projectionMatrix*mv;','''gl_Position=projectionMatrix*mv;
        dgClip=gl_Position;dgMV=mv;dgDeformed=vec4(p,horizonFade);dgPaint=vec4(vPaint,0.);dgLocal=vec4(local,skin.x);''')
 for name,data in [('DiagnosticVertex.glsl',vs.encode()),('DiagnosticFragment.glsl',fs.encode()),('ArithmeticVertex.glsl',tv.encode()),('DiagnosticWhale.metal',(ms+decl+vd+'\n'+fd+'\n'+kernel).encode())]:
  (out/name).write_bytes(data);print(name,H(data))
 print('WHALE_DIAGNOSTIC_SOURCE_PASS originalGLSLArithmeticRetained=true originalMetalPrefixExact=true noShippingShaderChange=true')
if __name__=='__main__':main()
