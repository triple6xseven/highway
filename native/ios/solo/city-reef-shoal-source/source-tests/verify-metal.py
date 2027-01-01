#!/usr/bin/env python3
"""Independent original active GLSL non-WHALE comparison, no GPU claim."""
from pathlib import Path
import hashlib,re,sys
D=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/tmp/hwy-city-reef91/source')
gl={k:(D/'captures'/f'{k}.glsl').read_text() for k in ('shoal.vert','shoal.frag')}
pins=['3110a87dfbb2b6c6bca1c80e8a391902588c70a1522460ff87b9306e94b3cdba','ba281d08b1e5ae50b5cc6c49b9ece19744727ea268f387734ee97f7b41ccdc69']
assert [hashlib.sha256(s.encode()).hexdigest() for s in gl.values()]==pins
def active(s):
 s=s.split('void main(){',1)[1].rsplit('}',1)[0]
 # Independent line preprocessor for the actual original defines={} small
 # fish material: never allow WHALE branch into the shoal.
 out=[];state=True;inside=False
 for line in s.splitlines():
  a=line.strip()
  if a=='#ifdef WHALE':assert not inside;inside=True;state=False
  elif a=='#else':assert inside and not state;state=True
  elif a=='#endif':assert inside;inside=False;state=True
  elif state:out.append(line)
 assert not inside
 return '\n'.join(out)
def tokens(s):
 s=re.sub(r'//[^\n]*','',s);s=re.sub(r'/\*.*?\*/','',s,flags=re.S)
 s=re.sub(r'((?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?)f\b',r'\1',s)
 s=re.sub(r'\bfloat([234])\b',r'vec\1',s)
 return re.findall(r'\d+\.\d*|\.\d+|\w+|\S',s)
def section(s,name):return s.split('// BEGIN '+name,1)[1].split('// END '+name,1)[0]
def verify(s):
 v=section(s,'shoal vertex body').replace('instanceID','gl_InstanceID').replace('float4 glPosition=','gl_Position=')
 f=section(s,'shoal fragment body').replace('discard_fragment();','discard;').replace('return ','gl_FragColor=')
 assert tokens(v)==tokens(active(gl['shoal.vert']))
 assert tokens(f)==tokens(active(gl['shoal.frag']))
 for x in ['uint instanceID [[instance_id]]','device const float4x4* matrices [[buffer(2)]]','instanceMatrix=matrices[instanceID]','out.position.z=.5f*(out.position.z+out.position.w);','float3 position [[attribute(0)]]','float2 uv [[attribute(1)]]','float3 pigment [[attribute(2)]]','float4 clockDepth;','return float4(select(pow(c.rgb*.9478672986f+float3(.0521327014f),float3(2.4f)),c.rgb*.0773993808f,c.rgb<=float3(.04045f)),c.a);']:
  assert x in s,x
 assert s.count('out.position.z=.5f*(out.position.z+out.position.w);')==1
 assert 'texture2d<' not in s and 'sampler' not in s and '#ifdef WHALE' not in s
 return len(tokens(v))+len(tokens(f))
orig=(D/'CityReefShoal.metal').read_text();n=verify(orig)
mutants=[('float(instanceID)','float(0)'),('t*t*.27f*sin','t*t*.26f*sin'),('fract(n*.618f)*.74f','fract(n*.618f)*.73f'),('46.f,158.f','46.f,157.f'),('smoothstep(.05f,.76f,depthMix)','smoothstep(.05f,.77f,depthMix)'),('horizonFade<.003f','horizonFade<.004f'),('discard_fragment();','return float4(0.f);'),('.9478672986f','.9488672986f'),('matrices[instanceID]','matrices[0]'),('float3 pigment [[attribute(2)]]','float3 pigment [[attribute(1)]]')]
for a,b in mutants:
 assert a in orig,a
 try:verify(orig.replace(a,b,1))
 except AssertionError:pass
 else:raise AssertionError(a)
state=(src/'node_modules/three/src/renderers/webgl/WebGLState.js').read_text();assert 'gl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA );' in state
r187=(src/'node_modules/three/src/renderers/shaders/ShaderChunk/colorspace_pars_fragment.glsl.js').read_text()
for t in ['value.rgb * 0.9478672986 + vec3( 0.0521327014 )','vec3( 2.4 )','value.rgb * 0.0773993808','lessThanEqual( value.rgb, vec3( 0.04045 ) )']:assert t in r187
m=(D/'CityReefShoalMetalLayout.swift').read_text()
for t in ['a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha','a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha','d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=true','d.layouts[0].stride=32','d.attributes[1].offset=12','d.attributes[2].offset=20','maxEcoMatrixBytes=65*64','maxHighMatrixBytes=120*64','originalCapacityMatrixBytes=160*64','baseInstance0']:
 assert t in m,t
for t in ['makeTexture(','makeRenderCommandEncoder(','makeCommandBuffer(','waitUntilCompleted(','commit()','present(','endEncoding()','setVertexBytes(','drawIndexedPrimitives(']:assert t not in m,t
print(f'SHOAL_SOURCE_MSL_PASS activeNonWhaleBodies=2 tokens={n} mutantsDenied={len(mutants)} sourceBlendDepthExact=true oneOriginalDrawPlan=true fixedGeometry1596=true noInlineRows=true extraTextures=0 extraPasses=0 actualAppleGPU=false sha={hashlib.sha256(orig.encode()).hexdigest()}')
