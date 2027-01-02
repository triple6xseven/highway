#!/usr/bin/env python3
"""Ahead-of-time literal original Three-r187 GLSL -> SPIR-V -> native MSL.
No runtime shaders, WebView, fake material, new physics, or Apple proof.
Only explicit vertex fetch locations, standard uniform-block ABI packing, API clip/pixel-coordinate adapters.
Preserve raw source shader/asset hashes. Real Apple compiler/GPU gates next."""
from pathlib import Path
import hashlib,json,re,subprocess,sys
P=Path(__file__).resolve().parents[1];SC=P/'full-scene-source-r4';ST=P/'close-stock-source-r1';HR=P/'full-horizon-source-r1';T=P/'shader-tools/usr/bin';OUT=Path(sys.argv[1]);OUT.mkdir();chunks=json.loads((P/'SOURCE-CHUNKS-r187.json').read_text());manifest=json.loads((SC/'MANIFEST.json').read_text());stock=json.loads((ST/'CLOSE-STOCK.json').read_text());horiz=json.loads((HR/'HORIZON.json').read_text())
def sha(x):return hashlib.sha256(x).hexdigest()
def raw(root,d):b=(root/d['path']).read_bytes();assert len(b)==d['bytes'] and sha(b)==d['sha256'];return b.decode()
def expand(s):return re.sub(r'^[ \t]*#include\s+<([\w./]+)>.*$',lambda m:expand(chunks[m[1]]),s,flags=re.M)
BASE='#version 310 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp samplerCube;\n#define HIGH_PRECISION\n#define texture2D texture\n#define textureCube texture\n#define NUM_CLIPPING_PLANES 0\n#define UNION_CLIPPING_PLANES 0\n'
MATRICES='uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, viewMatrix; uniform mat3 normalMatrix; uniform vec3 cameraPosition; uniform bool isOrthographic;\n'
COLORS=chunks['colorspace_pars_fragment']+'\nvec4 linearToOutputTexel(vec4 value){return LinearTransferOETF(value);}\n'
DYN={'instanceMatrix':8,'livery':12,'hwOpacity':13,'board':14,'atlas':15,'instanceColor':16};LOC={'position':0,'normal':1,'finish':2,'glazing':3,'color':3,'uv':4,'tint':5,'tone':5,'layer':5,'panel':5,'pigment':5,'strand':5,'station':6,**DYN}
LIGHTS=['NUM_SUN_LIGHTS','NUM_DIR_LIGHTS','NUM_SPOT_LIGHTS','NUM_SPOT_LIGHT_MAPS','NUM_SPOT_LIGHT_COORDS','NUM_RECT_AREA_LIGHTS','NUM_POINT_LIGHTS','NUM_HEMI_LIGHTS','NUM_SUN_LIGHT_SHADOWS','NUM_DIR_LIGHT_SHADOWS','NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS','NUM_SPOT_LIGHT_SHADOWS','NUM_POINT_LIGHT_SHADOWS','NUM_LIGHT_PROBE_GRIDS']
def source_pair(id,root,material,attrs,instanced=False,instanceColor=False):
 defs=dict(material.get('defines',{}));a={x['name']:x for x in attrs};loc=dict(LOC)
 if id=='stock.optics':loc['color']=2
 if instanced:defs['USE_INSTANCING']=1
 if material.get('vertexColors') or instanceColor:defs['USE_COLOR']=1
 if material.get('vertexColors') and a.get('color',{}).get('components')==4:defs['USE_COLOR_ALPHA']=1
 if instanceColor:defs['USE_INSTANCING_COLOR']=1
 if material.get('fog'):defs['USE_FOG']=1
 if not material.get('transparent'):defs['OPAQUE']=1
 if material.get('side')==2:defs['DOUBLE_SIDED']=1
 if material.get('side')==1:defs['FLIP_SIDED']=1
 for n in LIGHTS:defs[n]=0
 define=''.join(f'#define {k} {v}\n' for k,v in defs.items())
 def attr(name,typ):return f'layout(location={loc[name]}) in {typ} {name};\n'
 pre=attr('position','vec3')+attr('normal','vec3')+attr('uv','vec2')
 if instanced:pre+=attr('instanceMatrix','mat4')
 if instanceColor:pre+=attr('instanceColor','vec3')
 if 'USE_COLOR_ALPHA' in defs:pre+=attr('color','vec4')
 elif 'USE_COLOR' in defs:pre+=attr('color','vec3')
 v=expand(raw(root,material['shaders']['vertex']));f=expand(raw(root,material['shaders']['fragment']));
 def attr_replace(m):typ,name=m.groups();assert name in loc,(id,name);return attr(name,typ)
 v=re.sub(r'\battribute\s+(\w+)\s+(\w+)\s*;',attr_replace,v)
 # OpenGL source uses bottom-left fragment pixels; Metal stage position is
 # top-left. Explicit host target height, no screen-space y flip or camera
 # projection alteration. SPIRV-Cross applies only OpenGL -> Metal z clip.
 if 'gl_FragCoord' in f:
  f=re.sub(r'\bgl_FragCoord\b','hwOriginalFragmentCoordinate()',f);f='uniform float hwRenderHeight;\nvec4 hwOriginalFragmentCoordinate(){return vec4(gl_FragCoord.x,hwRenderHeight-gl_FragCoord.y,gl_FragCoord.z,gl_FragCoord.w);}\n'+f
 v=BASE+define+'#define attribute in\n#define varying out\n'+MATRICES+pre+v
 f=BASE+define+'#define varying in\nlayout(location=0) out highp vec4 fragColor;\n#define gl_FragColor fragColor\nuniform mat4 viewMatrix;uniform vec3 cameraPosition;uniform bool isOrthographic;\n'+COLORS+f
 # ESSL310/SPIR-V reserves average (ESSL300 Three source does not).
 v=re.sub(r'\baverage\b','hwThreeAverage',v);f=re.sub(r'\baverage\b','hwThreeAverage',f)
 return v,f,loc

def run(cmd,cwd):
 r=subprocess.run([str(x) for x in cmd],cwd=cwd,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
 if r.returncode:raise RuntimeError(' '.join(str(x) for x in cmd)+'\n'+r.stdout)
 return r.stdout

def uniform_blocks(preprocessed):
 declarations={};clean={}
 for stage,source in preprocessed.items():
  names=set()
  def replace_uniform(m):
   typ,parts=m.groups()
   if typ.startswith(('sampler','isampler','usampler')):return m[0]
   assert typ in ('float','int','uint','bool','vec2','vec3','vec4','ivec2','ivec3','ivec4','mat2','mat3','mat4'),(stage,typ,parts)
   for part in parts.split(','):
    part=part.strip();name=re.match(r'([A-Za-z_]\w*)',part).group(1);assert name not in names,(stage,name);names.add(name);decl=typ+' '+part+';';assert declarations.get(name,decl)==decl,(stage,name);declarations[name]=decl
   return ''
  clean[stage]=re.sub(r'\buniform\s+(\w+)\s+([^;]+);',replace_uniform,source)
 after='precision highp samplerCube;'
 block='\nlayout(std140,binding=0) uniform HWOriginalUniforms {\n'+ '\n'.join(declarations.values())+'\n};\n'
 assert all(x.count(after)==1 for x in clean.values())
 return {stage:x.replace(after,after+block) for stage,x in clean.items()}

def resources(msl,entry):
 line=next(l for l in msl.splitlines() if re.search(r'\b(?:vertex|fragment)\b.*\b'+re.escape(entry)+r'\(',l));line=line.split(entry+'(',1)[1];bindings=[]
 # SPIRV-Cross non-block OpenGL uniform mapping produces separate constant
 # buffer parameters; no runtime shader reflection heuristics or hidden UBO.
 for m in re.finditer(r'([^,]+?)\s+\[\[(buffer|texture|sampler)\((\d+)\)\]\]',line):
  decl,kind,index=m.groups();name=re.search(r'\b([A-Za-z_]\w*)$',decl.strip());assert name,(entry,decl);name=name.group(1);decl=decl.strip();bindings.append({'name':name,'kind':kind,'index':int(index),'declaration':decl})
 return bindings
rows=[]
items=[]
for m in manifest['meshes']:items.append((m['id'],SC,m['material'],m['attributes'],m['kind']=='instances',bool(m['instanceColor'])))
for m in stock['meshes']:items.append((m['id'],ST,m['material'],m['attributes'],bool(m['capacity']),False))
items.append(('road',SC,{'shaders':manifest['roadShader'],'depthWrite':True,'side':2,'transparent':False},[{'name':'position','components':3},{'name':'uv','components':2},{'name':'station','components':1}],False,False))
for m in horiz['meshes']:items.append((m['id'],HR,{'shaders':m['shaders'],'depthWrite':m['depthWrite'],'side':m['side'],'transparent':False},[{'name':'position','components':3}],False,False))
for id,root,mat,attrs,instanced,ic in items:
 slug=id.replace('.','_');d=OUT/slug;d.mkdir();v,f,loc=source_pair(id,root,mat,attrs,instanced,ic);(d/'source.vert').write_text(v);(d/'source.frag').write_text(f)
 pre={stage:run([T/'glslangValidator','-E','-S',stage,'source.'+stage],d) for stage in ['vert','frag']}
 for stage,x in uniform_blocks(pre).items():(d/('native.'+stage)).write_text(x)
 run([T/'glslangValidator','-G','--auto-map-locations','--auto-map-bindings','-l','native.vert','native.frag'],d)
 row={'id':id,'sourceVertexSHA256':mat['shaders']['vertex']['sha256'],'sourceFragmentSHA256':mat['shaders']['fragment']['sha256'],'stages':{}}
 for stage,short,name in [('vert','V','hwOriginal_'+slug+'V'),('frag','F','hwOriginal_'+slug+'F')]:
  spv=d/(stage+'.spv');run([T/'spirv-val','--target-env','opengl4.5',spv],d);opt=d/(stage+'.dead-only.spv');run([T/'spirv-opt','--eliminate-dead-functions','--eliminate-dead-code-aggressive','--eliminate-dead-variables','--eliminate-dead-branches','--eliminate-dead-members',spv,'-o',opt],d);run([T/'spirv-val','--target-env','opengl4.5',opt],d)
  metal=d/(stage+'.metal');cmd=[T/'spirv-cross',opt,'--msl','--msl-version','20100','--msl-ios','--rename-entry-point','main',name,stage,'--output',metal]
  if stage=='vert':cmd+=['--fixup-clipspace']
  run(cmd,d);m=metal.read_text();m=re.sub(r'\bHWOriginalUniforms\b',name+'_Uniforms',m)
  # Original WebGL Uint8 non-normalized glazing is fetched as float. The
  # existing FleetStockMetal layout3 fetch ABI is Metal .uchar; explicitly
  # convert unsigned vertex input to the exact original float shader value.
  if id=='stock.optics' and stage=='vert':
   assert m.count('float glazing [[attribute(3)]];')==1 and 'in.glazing' in m;m=m.replace('float glazing [[attribute(3)]];','uint glazing [[attribute(3)]];').replace('in.glazing','float(in.glazing)')
  metal.write_text(m);reflect=json.loads(run([T/'spirv-cross',opt,'--reflect'],d));bindings=resources(m,name);assert all(x['index']<28 for x in bindings if x['kind']=='buffer'),(id,stage,bindings)
  attr=[]
  if stage=='vert':
   mslFetch=[(n,t,int(l)) for t,n,l in re.findall(r'\b(float(?:[234])?|uint)\s+(\w+)\s*\[\[attribute\((\d+)\)\]\];',m)]
   reflected={x['name']:x for x in reflect.get('inputs',[]) if 'location' in x}
   for n,t,l in mslFetch:
    base=re.sub(r'_([0-3])$','',n);q=reflected[base];assert l==q['location']+(int(n[-1]) if base!=n else 0),(id,n,t,l,q);attr.append({'name':n,'semantic':base,'type':t,'location':l})
  if stage=='vert':
   assert all(x['semantic'] in loc and x['location']==loc[x['semantic']]+(int(x['name'][-1]) if x['semantic']!=x['name'] else 0) for x in attr),(id,attr,loc)
   assert 'Adjust clip-space for Metal' in m,(id,stage)
  row['stages'][short]={'path':str(metal.relative_to(OUT)),'sha256':sha(metal.read_bytes()),'sourceAdapterSHA256':sha((d/('source.'+stage)).read_bytes()),'nativeUniformBlockSourceSHA256':sha((d/('native.'+stage)).read_bytes()),'uniformBlocks':[{'name':b['name'],'size':b['block_size'],'binding':b['binding'],'members':reflect['types'][b['type']]['members']} for b in reflect.get('ubos',[])],'spvSHA256':sha(spv.read_bytes()),'deadOnlySPVSHA256':sha(opt.read_bytes()),'entry':name,'attributes':attr,'bindings':bindings}
 rows.append(row);print('ORIGINAL_STATIC_METAL_TRANSLATION_VALIDATED',id,len(row['stages']['V']['bindings']),len(row['stages']['F']['bindings']),flush=True)
assert len(rows)==48
receipt={'schema':1,'sourceRevision':manifest['sourceRevision'],'sourceThree':'187','scope':'original GLSL compiled and validated OpenGL SPIR-V, statically translated to native MSL2.1; API pixel/clip, std140/vertex ABI (Uint8 glazing cast), and lexical reserved function/type names only, no Apple compilation/Stage qualification','tools':{'glslang':'15.2.0 Debian 15.1.0+1.4.309.0-1','spirvCross':'Debian 2021.01.15+1.4.304.1-2','spirvTools':'2025.1~rc1-1'},'programs':rows};(OUT/'METAL-SOURCE-RECEIPT.json').write_text(json.dumps(receipt,indent=2));print('FREE_RIDE_ORIGINAL_GLSL_STATIC_NATIVE_MSL_TRANSLATION_PASS',len(rows),flush=True)
