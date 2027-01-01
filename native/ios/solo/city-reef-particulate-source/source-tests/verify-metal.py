#!/usr/bin/env python3
"""Independent reverse-token validation; never a GPU or color parity claim."""
import re,hashlib,sys
from pathlib import Path
D=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/tmp/hwy-city-reef91/source')
gl={k:(D/'captures'/f'{k}.glsl').read_text() for k in ('plankton.vert','plankton.frag','shafts.vert','shafts.frag')}
pins=['103a8c72d25b84830db2b94bb37fbce0d90d9d6188f574e2f872d4a84d384c67','482a4246e5b14ca3099da684091687ec70d294a8de4f4e978990e36b15737c23','91e079b9550b87ba3eebe8491c65adc911d2c7b5ca950811952c6faf82f0affb','64b193c57a1324a5a700c0382914d6928db53dc6a3e18a4c3b1ba037fb2b1f1c']
assert [hashlib.sha256(s.encode()).hexdigest() for s in gl.values()]==pins
def body(s):return s.split('void main(){',1)[1].rsplit('}',1)[0]
def tokens(s):
 s=re.sub(r'//[^\n]*','',s);s=re.sub(r'/\*.*?\*/','',s,flags=re.S)
 s=re.sub(r'((?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?)f\b',r'\1',s)
 s=re.sub(r'\bfloat([234])\b',r'vec\1',s)
 return re.findall(r'\d+\.\d*|\.\d+|\w+|\S',s)
def section(s,name):return s.split('// BEGIN '+name,1)[1].split('// END '+name,1)[0]
def verify(s):
 count=0
 for name in ('plankton vertex body','plankton fragment body','shafts vertex body','shafts fragment body'):
  x=section(s,name)
  if 'vertex' in name:x=x.replace('float4 glPosition=','gl_Position=').replace('float pointSize=','gl_PointSize=').replace('vertexID','gl_VertexID')
  else:x=x.replace('return ','gl_FragColor=').replace('pointCoord','gl_PointCoord')
  expected=body(gl[name.split()[0]+('.vert' if 'vertex' in name else '.frag')])
  assert tokens(x)==tokens(expected),name
  count+=len(tokens(x))
 for t in ['float pointSize [[point_size]]','float2 pointCoord [[point_coord]]','uint vertexID [[vertex_id]]','float4 eyeTide,resolutionDepthChoir,sonar;','out.pointSize=pointSize;out.hue=hue;out.bubble=bubble;return out;','const float2 resolution=src.resolutionDepthChoir.xy;','const float tideTime=src.eyeTide.w,abyss=src.resolutionDepthChoir.z,choirChord=src.resolutionDepthChoir.w;']:
  assert t in s,t
 assert s.count('out.position.z=.5f*(out.position.z+out.position.w);')==2
 assert 'texture2d<' not in s and 'sampler' not in s and 'sRGBTransfer' not in s
 return count
orig=(D/'CityReefParticulate.metal').read_text();n=verify(orig)
mutants=[('48.f*floor((cameraPosition.xz-p.xz)/48.f+.5f)','48.f*floor((cameraPosition.xz-p.xz)/48.f)'),('bubble*(.018f+.046f*id)','bubble*(.018f+.045f*id)'),('1.f,41.f','1.f,40.f'),('uv+float2(.34f,.46f)','uv+float2(.34f,-.46f)'),('float(vertexID/4)','float(vertexID/2)'),('58.f,147.f,d','58.f,148.f,d'),('.51f*mask*strength*abyss','.51f*mask*strength'),('float pointSize [[point_size]]','float pointSize'),('float2 pointCoord [[point_coord]]','float2 pointCoord')]
for a,b in mutants:
 assert a in orig,a
 try:verify(orig.replace(a,b,1))
 except AssertionError:pass
 else:raise AssertionError(a)
state=(src/'node_modules/three/src/renderers/webgl/WebGLState.js').read_text()
assert 'gl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE );' in state
m=(D/'CityReefParticulateMetal.swift').read_text()
for x in ['a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .one','a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .one','sd.depthCompareFunction = .lessEqual;sd.isDepthWriteEnabled=false','d.makeBuffer(length:Self.geometryBytes','e.drawPrimitives(type:.point,vertexStart:0,vertexCount:selected.pointCount)','guard selected.visible,selected.pointCount==118,selected.shaft==nil,selected.drawCalls==1','case .shafts:return 0','CityDrawableAttachmentPolicy.renderTarget(color)','current(),e.device===device']:
 assert x in m,x
for x in ['makeTexture(','makeRenderCommandEncoder(','makeCommandBuffer(','waitUntilCompleted(','commit()','present(','endEncoding()','drawIndexedPrimitives(']:assert x not in m,x
assert m.count('d.makeBuffer(')==1 and m.count('e.drawPrimitives(')==1
print(f'REEF_PARTICULATE_MSL_SOURCE_PASS bodies=4 tokens={n} mutantsDenied={len(mutants)} additiveExact=true extraTextures=0 extraPasses=0 oneImmutableGeometryBuffer=true activeEco118NoShaft=true actualAppleGPU=false sha={hashlib.sha256(orig.encode()).hexdigest()}')
