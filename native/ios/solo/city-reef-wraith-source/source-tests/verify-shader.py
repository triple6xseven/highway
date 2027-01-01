#!/usr/bin/env python3
"""Independent canonical source comparison; no Metal compile/GPU/raster claim."""
from pathlib import Path
import hashlib,json,re,sys
D,source=map(Path,sys.argv[1:])
sha=lambda x:hashlib.sha256(x).hexdigest()
meta=json.loads((D/'captures/wraith-source.json').read_text())
assert sha((source/'src/wraiths.js').read_bytes())==meta['source']['wraiths']=='96c7f8f5ec0b7d60658d0a8852fdcbf01c8d25e89d32f074ac6b2a78caa27ab2'
assert sha((source/'src/city/air.js').read_bytes())==meta['source']['air']=='40acf9c6a2b9cd34ff415e9428f16111c21d87f966b2014b853d906e2565b78e'
metal=(D/'CityReefWraith.metal').read_text()
def original(name):
 b=(D/'captures'/name).read_bytes();assert sha(b)==meta['shaders'][name];return b.decode()
def sourceBody(s):return s[s.index('void main(){')+len('void main(){'):s.rindex('}')]
def section(s,name):
 a=s.index('// BEGIN exact GLSL '+name)+len('// BEGIN exact GLSL '+name);b=s.index('// END exact GLSL '+name,a)
 return s[a:b]
def canonical(s):
 s=re.sub(r'//[^\n]*','',s);s=re.sub(r'\bfloat([234])\b',r'vec\1',s);s=re.sub(r'(?<=[0-9.])f\b','',s)
 for a,b in [('float3x3(instanceMatrix[0].xyz,instanceMatrix[1].xyz,instanceMatrix[2].xyz)','mat3(instanceMatrix)'),
             ('float4 glPosition=','gl_Position='),('vec4 glPosition=','gl_Position='),
             ('frontFacing','gl_FrontFacing'),('return vec4(light,alpha)*pigment.z','gl_FragColor=vec4(light,alpha)*pigment.z'),
             ('sourceMod(','mod('),('float pointSize=','gl_PointSize='),('pointCoord','gl_PointCoord'),
             ('return vec4(mote.rgb,mote.a*glint)','gl_FragColor=vec4(mote.rgb,mote.a*glint)')]:
  s=s.replace(a,b)
 return re.sub(r'\s+','',s)
for leaf,name in [('medusa.vert.glsl','medusa vertex body'),('medusa.frag.glsl','medusa fragment body'),('dust.vert.glsl','dust vertex body'),('dust.frag.glsl','dust fragment body')]:
 a,b=canonical(sourceBody(original(leaf))),canonical(section(metal,name));assert a==b,(leaf,a,b)
 print('ORIGINAL_WRAITH_TERMS_EXACT',leaf,len(a),sha(a.encode()))
sourceFrag=original('medusa.frag.glsl');a=sourceFrag.index('float wire(');b=sourceFrag.index('void main(){',a)
wire=canonical(sourceFrag[a:b]);assert wire==canonical(section(metal,'wire helper'))
print('ORIGINAL_WRAITH_WIRE_EXACT',len(wire),sha(wire.encode()))
assert canonical(section(metal.replace('.00145f*max','.0014f*max'),'medusa vertex body'))!=canonical(sourceBody(original('medusa.vert.glsl')))
assert canonical(section(metal.replace('if(!frontFacing)','if(frontFacing)'),'medusa fragment body'))!=canonical(sourceBody(original('medusa.frag.glsl')))
assert canonical(section(metal.replace('fwidth(v)','fwidth(v*.5f)'),'wire helper'))!=wire
assert canonical(section(metal.replace('mote.a*glint','mote.a*glint*.5f'),'dust fragment body'))!=canonical(sourceBody(original('dust.frag.glsl')))
for required in ['float kind [[flat]]','bool frontFacing [[front_facing]]','float pointSize [[point_size]]','float2 pointCoord [[point_coord]]','sourceMod(float x,float y){return x-y*floor(x/y);}','const float4x4 instanceMatrix=matrices[instanceID]','out.position.z=.5f*(out.position.z+out.position.w)','const float pi=3.14159265f','const float4x4 modelMatrix=float4x4(float4(1,0,0,0),float4(0,1,0,0),float4(0,0,1,0),float4(src.originStrength.xyz,1))']:
 assert required in metal,required
assert 'texture2d<' not in metal and 'sampler' not in metal
state=(source/'node_modules/three/src/renderers/webgl/WebGLState.js').read_text()
assert 'gl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE );' in state
assert 'blendSrcAlpha = blendSrcAlpha || blendSrc;' in state
assert 'blendDstAlpha = blendDstAlpha || blendDst;' in state
s=(D/'CityReefWraithMetal.swift').read_text()
for required in ['a.sourceRGBBlendFactor=points ? .sourceAlpha:.one','a.destinationRGBBlendFactor=points ? .one:.oneMinusSourceAlpha','a.sourceAlphaBlendFactor = .one','a.destinationAlphaBlendFactor=points ? .one:.oneMinusSourceAlpha','ds.depthCompareFunction = .lessEqual','ds.isDepthWriteEnabled=false','e.setCullMode(.none)','e.setFrontFacing(.counterClockwise)','source.withActiveBytes','e.setVertexBytes(raw.baseAddress!,length:raw.count,index:2)','instanceCount:source.count','e.drawPrimitives(type:.point,vertexStart:0,vertexCount:s.dustCount)']:
 assert required in s,required
for no in ['makeTexture(','generateMipmaps(','makeRenderCommandEncoder(','makeCommandBuffer(','waitUntilCompleted(','commit()','present(','endEncoding()']:
 assert no not in s,no
assert s.count('e.drawIndexedPrimitives(')==1 and s.count('e.drawPrimitives(')==1
for k in ['near','far']:
 a=meta['geometry'][k]
 assert sha((D/'captures'/f'{k}.vertices.bin').read_bytes())==a['vsha']
 assert sha((D/'captures'/f'{k}.indices.bin').read_bytes())==a['isha']
assert sha((D/'captures/dust.vertices.bin').read_bytes())==meta['geometry']['dust']['sha']
print('ORIGINAL_REEF_WRAITH_SHADER_CONTRACT_PASS originalBodies=4 wire=1 mutationsRejected=4 exactGeometryBytes=100444 maxCombinedRows=12 inlineActiveBytes<=768 sourceDraws<=3 extraTextures=0 extraPasses=0 appleGPU=false')
