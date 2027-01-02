#!/usr/bin/env python3
"""Render exact pinned original GLSL on genuine EGL/GLES3 driver. Linear target;
not browser display, not Apple/native Metal proof. Each raw source draw twice."""
import ctypes as C, ctypes.util, hashlib, json, os, sys
from pathlib import Path
import numpy as np
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
P=Path(__file__).resolve().parents[1];SC=P/'full-scene-source-r4';ST=P/'close-stock-source-r1';HR=P/'full-horizon-source-r1';OUT=Path(sys.argv[1]);OUT.mkdir();import re
egl=C.CDLL(ctypes.util.find_library('EGL')); gl=C.CDLL(ctypes.util.find_library('GLESv2'))
I=C.c_int; U=C.c_uint; F=C.c_float; PTR=C.c_void_p; B=C.c_ubyte; SIZE=C.c_ssize_t; CP=C.c_char_p

def fn(lib,n,res,*types):
 f=getattr(lib,n); f.restype=res; f.argtypes=types; return f
for n,r,t in [('eglGetDisplay',PTR,[PTR]),('eglInitialize',U,[PTR,C.POINTER(I),C.POINTER(I)]),('eglChooseConfig',U,[PTR,C.POINTER(I),C.POINTER(PTR),I,C.POINTER(I)]),('eglBindAPI',U,[U]),('eglCreatePbufferSurface',PTR,[PTR,PTR,C.POINTER(I)]),('eglCreateContext',PTR,[PTR,PTR,PTR,C.POINTER(I)]),('eglMakeCurrent',U,[PTR,PTR,PTR,PTR]),('eglGetError',I,[])]:fn(egl,n,r,*t)
d=egl.eglGetDisplay(None);major=I();minor=I();assert d and egl.eglInitialize(d,C.byref(major),C.byref(minor)),hex(egl.eglGetError());assert egl.eglBindAPI(0x30A0)
a=(I*17)(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038,0x3038,0x3038);config=PTR();num=I();assert egl.eglChooseConfig(d,a,C.byref(config),1,C.byref(num)) and num.value==1,hex(egl.eglGetError())
pbuf=egl.eglCreatePbufferSurface(d,config,(I*5)(0x3057,585,0x3056,270,0x3038));ctx=egl.eglCreateContext(d,config,None,(I*3)(0x3098,3,0x3038));assert pbuf and ctx and egl.eglMakeCurrent(d,pbuf,pbuf,ctx),hex(egl.eglGetError())
for n,r,t in [('glGetString',CP,[U]),('glGetError',U,[]),('glCreateShader',U,[U]),('glShaderSource',None,[U,I,C.POINTER(CP),C.POINTER(I)]),('glCompileShader',None,[U]),('glGetShaderiv',None,[U,U,C.POINTER(I)]),('glGetShaderInfoLog',None,[U,I,C.POINTER(I),PTR]),('glCreateProgram',U,[]),('glAttachShader',None,[U,U]),('glLinkProgram',None,[U]),('glGetProgramiv',None,[U,U,C.POINTER(I)]),('glGetProgramInfoLog',None,[U,I,C.POINTER(I),PTR]),('glUseProgram',None,[U]),('glGetAttribLocation',I,[U,CP]),('glGetUniformLocation',I,[U,CP]),('glUniform1f',None,[I,F]),('glUniform1i',None,[I,I]),('glUniform2fv',None,[I,I,C.POINTER(F)]),('glUniform3fv',None,[I,I,C.POINTER(F)]),('glUniform4fv',None,[I,I,C.POINTER(F)]),('glUniformMatrix4fv',None,[I,I,B,C.POINTER(F)]),('glGenBuffers',None,[I,C.POINTER(U)]),('glBindBuffer',None,[U,U]),('glBufferData',None,[U,SIZE,PTR,U]),('glVertexAttribPointer',None,[U,I,U,B,I,PTR]),('glEnableVertexAttribArray',None,[U]),('glGenVertexArrays',None,[I,C.POINTER(U)]),('glBindVertexArray',None,[U]),('glGenTextures',None,[I,C.POINTER(U)]),('glBindTexture',None,[U,U]),('glTexParameteri',None,[U,U,I]),('glTexImage2D',None,[U,I,I,I,I,I,U,U,PTR]),('glGenerateMipmap',None,[U]),('glActiveTexture',None,[U]),('glViewport',None,[I,I,I,I]),('glClearColor',None,[F,F,F,F]),('glClearDepthf',None,[F]),('glClear',None,[U]),('glEnable',None,[U]),('glDisable',None,[U]),('glDepthFunc',None,[U]),('glDrawElements',None,[U,I,U,PTR]),('glReadPixels',None,[I,I,I,I,U,U,PTR]),('glFinish',None,[])]:fn(gl,n,r,*t)
def check(stage):
 e=gl.glGetError(); assert not e,(stage,hex(e))
def sha(b):return hashlib.sha256(b).hexdigest()
def readcheck(root,d):b=(root/d['path']).read_bytes();assert len(b)==d['bytes'] and sha(b)==d['sha256'];return b
# Actual original Three r187 shader compiler prefix (highp sampler included,
# unlike earlier standalone #109 lowp sampler oracle); linear offscreen target.
for n,r,t in [('glDepthMask',None,[B]),('glCullFace',None,[U]),('glDrawElementsInstanced',None,[U,I,U,PTR,I]),('glDrawArrays',None,[U,I,I]),('glDrawArraysInstanced',None,[U,I,I,I]),('glVertexAttribDivisor',None,[U,U]),('glBlendFuncSeparate',None,[U,U,U,U]),('glBlendEquationSeparate',None,[U,U]),('glUniformMatrix3fv',None,[I,I,B,C.POINTER(F)]),('glUniform1fv',None,[I,I,C.POINTER(F)]),('glGetActiveUniform',None,[U,U,I,C.POINTER(I),C.POINTER(I),C.POINTER(U),PTR]),('glPixelStorei',None,[U,I]),('glVertexAttrib4f',None,[U,F,F,F,F])]:fn(gl,n,r,*t)
j=json.loads((SC/'FRAMES.json').read_text());manifest=json.loads((SC/'MANIFEST.json').read_text());stock=json.loads((ST/'CLOSE-STOCK.json').read_text());horiz=json.loads((HR/'HORIZON.json').read_text());chunks=json.loads((P/'SOURCE-CHUNKS-r187.json').read_text());assert manifest['threeRevision']=='187' and len(j['frames'])==len(horiz['frames'])==54 and len(manifest['meshes'])==37 and len(stock['meshes'])==5
BASE='#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp samplerCube;\n#define HIGH_PRECISION\n#define texture2D texture\n#define textureCube texture\n#define NUM_CLIPPING_PLANES 0\n#define UNION_CLIPPING_PLANES 0\n'
MATRICES='uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, viewMatrix; uniform mat3 normalMatrix; uniform vec3 cameraPosition; uniform bool isOrthographic;\n'
COLORS=chunks['colorspace_pars_fragment']+'\nvec4 linearToOutputTexel(vec4 value){return LinearTransferOETF(value);}\n'
def expand(source):return re.sub(r'^[ \t]*#include\s+<([\w./]+)>.*$',lambda m:expand(chunks[m[1]]),source,flags=re.M)
def rawshader(root,d):return readcheck(root,d).decode()
def shader(typ,source,id):
 s=gl.glCreateShader(typ);ss=CP(source.encode());length=I(len(source.encode()));gl.glShaderSource(s,1,C.byref(ss),C.byref(length));gl.glCompileShader(s);ok=I();gl.glGetShaderiv(s,0x8B81,C.byref(ok));log=C.create_string_buffer(65536);gl.glGetShaderInfoLog(s,len(log),None,log);assert ok.value,(id,log.value.decode());return s

def program(id,root,material,attrs,instanced=False,instanceColor=False):
 defs=dict(material.get('defines',{}));a={x['name']:x for x in attrs};
 if instanced:defs['USE_INSTANCING']=1
 if material.get('vertexColors') or instanceColor:defs['USE_COLOR']=1
 if material.get('vertexColors') and a.get('color',{}).get('components')==4:defs['USE_COLOR_ALPHA']=1
 if instanceColor:defs['USE_INSTANCING_COLOR']=1
 if material.get('fog'):defs['USE_FOG']=1
 if not material.get('transparent'):defs['OPAQUE']=1
 if material.get('side')==2:defs['DOUBLE_SIDED']=1
 if material.get('side')==1:defs['FLIP_SIDED']=1
 for k in ['NUM_SUN_LIGHTS','NUM_DIR_LIGHTS','NUM_SPOT_LIGHTS','NUM_SPOT_LIGHT_MAPS','NUM_SPOT_LIGHT_COORDS','NUM_RECT_AREA_LIGHTS','NUM_POINT_LIGHTS','NUM_HEMI_LIGHTS','NUM_SUN_LIGHT_SHADOWS','NUM_DIR_LIGHT_SHADOWS','NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS','NUM_SPOT_LIGHT_SHADOWS','NUM_POINT_LIGHT_SHADOWS','NUM_LIGHT_PROBE_GRIDS']:defs[k]=0
 define=''.join(f'#define {k} {v}\n' for k,v in defs.items())
 pre='in vec3 position;in vec3 normal;in vec2 uv;\n'
 if instanced:pre+='in mat4 instanceMatrix;\n'
 if instanceColor:pre+='in vec3 instanceColor;\n'
 if 'USE_COLOR_ALPHA' in defs:pre+='in vec4 color;\n'
 elif 'USE_COLOR' in defs:pre+='in vec3 color;\n'
 vertex=BASE+define+'#define attribute in\n#define varying out\n'+MATRICES+pre+expand(rawshader(root,material['shaders']['vertex']))
 fragment=BASE+define+'#define varying in\nout highp vec4 fragColor;\n#define gl_FragColor fragColor\nuniform mat4 viewMatrix; uniform vec3 cameraPosition;uniform bool isOrthographic;\n'+COLORS+expand(rawshader(root,material['shaders']['fragment']))
 p=gl.glCreateProgram();gl.glAttachShader(p,shader(0x8B31,vertex,id+' vertex'));gl.glAttachShader(p,shader(0x8B30,fragment,id+' fragment'));gl.glLinkProgram(p);ok=I();gl.glGetProgramiv(p,0x8B82,C.byref(ok));log=C.create_string_buffer(65536);gl.glGetProgramInfoLog(p,len(log),None,log);assert ok.value,(id,log.value.decode());n=I();gl.glGetProgramiv(p,0x8B86,C.byref(n));uniforms={}
 for i in range(n.value):
  name=C.create_string_buffer(512);length=I();size=I();typ=U();gl.glGetActiveUniform(p,i,len(name),C.byref(length),C.byref(size),C.byref(typ),name);key=name.value.decode().removesuffix('[0]');uniforms[key]=(gl.glGetUniformLocation(p,name.value),size.value,typ.value)
 return p,uniforms

def buffer(target,data=None):
 x=U();gl.glGenBuffers(1,C.byref(x));gl.glBindBuffer(target,x)
 if data is not None:
  a=np.frombuffer(data,dtype=np.uint8) if isinstance(data,bytes) else np.ascontiguousarray(data);gl.glBufferData(target,a.nbytes,a.ctypes.data,0x88E4)
 return x.value
TYPES={'Float32Array':(0x1406,np.float32),'Uint16Array':(0x1403,np.uint16),'Int16Array':(0x1402,np.int16),'Uint8Array':(0x1401,np.uint8),'Uint32Array':(0x1405,np.uint32),'Int8Array':(0x1400,np.int8)}
class Mesh:
 def __init__(self,id,root,m,instanced=False,ic=False,drawKind='mesh',custom=None):
  self.id=id;self.m=m;self.mat=m['material'];self.instanced=instanced;self.kind=drawKind;attrs=m['attributes'];self.prog,self.uniforms=program(id,root,self.mat,attrs,instanced,ic);self.n=next(x['count'] for x in attrs if x['name']=='position');self.ix=m.get('index');self.dynamic={};self.vao=U();gl.glGenVertexArrays(1,C.byref(self.vao));gl.glBindVertexArray(self.vao)
  for a in attrs:
   name=a['name'];loc=gl.glGetAttribLocation(self.prog,name.encode());
   if loc<0:continue
   if a.get('dynamic') or custom is not None and name in custom:
    self.dynamic[name]=(buffer(0x8892),loc,a['components'],False);gl.glVertexAttribPointer(loc,a['components'],0x1406,0,0,None)
   else:
    raw=readcheck(root,a);buffer(0x8892,raw);typ=TYPES[a['storage']][0] if a.get('semantic')!='float16' else 0x140b;gl.glVertexAttribPointer(loc,a['components'],typ,B(a.get('normalized',False)),0,None)
   gl.glEnableVertexAttribArray(loc)
   if a.get('instanced'):gl.glVertexAttribDivisor(loc,1)
  if instanced:
   loc=gl.glGetAttribLocation(self.prog,b'instanceMatrix');assert loc>=0,id
   b=buffer(0x8892);self.dynamic['instanceMatrix']=(b,loc,16,True)
   for k in range(4):gl.glVertexAttribPointer(loc+k,4,0x1406,0,64,PTR(k*16));gl.glEnableVertexAttribArray(loc+k);gl.glVertexAttribDivisor(loc+k,1)
  if ic:
   loc=gl.glGetAttribLocation(self.prog,b'instanceColor');assert loc>=0,id;b=buffer(0x8892);self.dynamic['instanceColor']=(b,loc,3,False);gl.glVertexAttribPointer(loc,3,0x1406,0,0,None);gl.glEnableVertexAttribArray(loc);gl.glVertexAttribDivisor(loc,1)
  if self.ix:buffer(0x8893,readcheck(root,self.ix));self.indexType=TYPES[self.ix['storage']][0];self.indexCount=self.ix['count'];self.indexSize=np.dtype(TYPES[self.ix['storage']][1]).itemsize
  if self.mat.get('vertexColors') and not any(x['name']=='color' for x in attrs):
   loc=gl.glGetAttribLocation(self.prog,b'color');
   if loc>=0:gl.glVertexAttrib4f(loc,1,1,1,1)
  check('linked and uploaded '+id)
 def setdynamic(self,values):
  for name,(b,loc,components,matrix) in self.dynamic.items():
   v=values[name];a=np.ascontiguousarray(v,dtype=np.float32);assert a.size>0 and a.size%components==0,(self.id,name,a.size,components);gl.glBindBuffer(0x8892,b);gl.glBufferData(0x8892,a.nbytes,a.ctypes.data,0x88E8)
 def draw(self,frame,model,uniforms,values={},count=None,start=0,indexCount=None):
  m=self.mat;gl.glUseProgram(self.prog);gl.glBindVertexArray(self.vao);self.setdynamic(values)
  if m.get('side',0)==2:gl.glDisable(0x0B44)
  else:gl.glEnable(0x0B44);gl.glCullFace(0x0404 if m.get('side',0)==1 else 0x0405)
  if m.get('depthTest',True):gl.glEnable(0x0B71)
  else:gl.glDisable(0x0B71)
  gl.glDepthMask(1 if m.get('depthWrite',True) else 0)
  if m.get('transparent',False):
   gl.glEnable(0x0BE2);gl.glBlendEquationSeparate(0x8006,0x8006);blend=m['blending'];
   if blend==1:gl.glBlendFuncSeparate(0x0302,0x0303,1,0x0303)
   elif blend==2:gl.glBlendFuncSeparate(0x0302,1,1,1)
   elif blend==5 and m['blendSrc']==201 and m['blendDst']==205:gl.glBlendFuncSeparate(1,0x0303,1,0x0303)
   else:raise AssertionError((self.id,blend))
  else:gl.glDisable(0x0BE2)
  camera=frame['camera'];model=np.asarray(model,dtype=np.float64).reshape((4,4),order='F');view=np.asarray(camera['viewInverse'],dtype=np.float64).reshape((4,4),order='F');mv=view@model;normal=np.linalg.inv(mv[:3,:3]).T
  defaults={'modelMatrix':model.flatten(order='F').tolist(),'modelViewMatrix':mv.flatten(order='F').tolist(),'viewMatrix':camera['viewInverse'],'projectionMatrix':camera['projection'],'normalMatrix':normal.flatten(order='F').tolist(),'cameraPosition':camera['position'],'isOrthographic':False,'diffuse':self.mat.get('color') or [1,1,1],'opacity':1.,'clock':frame['clock']}
  values={**defaults,**uniforms};unit=0
  for name,(loc,size,typ) in self.uniforms.items():
   assert name in values,(self.id,'missing actual active source uniform',name,size,hex(typ));value=values[name]
   if typ==0x8B5E:
    tex=textureIDs['empty'] if value is None else textureIDs[value['texture']];gl.glActiveTexture(0x84C0+unit);gl.glBindTexture(0x0DE1,tex);gl.glUniform1i(loc,unit);unit+=1
   elif typ in (0x8B56,0x1404):gl.glUniform1i(loc,int(value))
   elif typ==0x1406:
    if size==1:gl.glUniform1f(loc,value)
    else:assert len(value)==size;gl.glUniform1fv(loc,size,(F*size)(*value))
   elif typ in (0x8B50,0x8B51,0x8B52):
    n={0x8B50:2,0x8B51:3,0x8B52:4}[typ];assert len(value)==size*n,(self.id,name,value,size,n);getattr(gl,f'glUniform{n}fv')(loc,size,(F*(size*n))(*value))
   elif typ in (0x8B5B,0x8B5C):
    n={0x8B5B:3,0x8B5C:4}[typ];assert len(value)==size*n*n;getattr(gl,f'glUniformMatrix{n}fv')(loc,size,0,(F*(size*n*n))(*value))
   else:raise AssertionError((self.id,name,hex(typ)))
  if self.ix:
   n=self.indexCount if indexCount is None else indexCount;assert start+n<=self.indexCount;offset=PTR(start*self.indexSize)
   if self.instanced:gl.glDrawElementsInstanced(0x0004,n,self.indexType,offset,count)
   else:gl.glDrawElements(0x0004,n,self.indexType,offset)
  else:
   prim=0x0000 if self.kind=='points' else 0x0004
   if self.instanced:gl.glDrawArraysInstanced(prim,0,self.n,count)
   else:gl.glDrawArrays(prim,0,count if self.kind=='points' else self.n)
  check('actual original draw '+self.id)

def gltexture(data,w,h,format,color,flip,mip,wrap):
 x=U();gl.glGenTextures(1,C.byref(x));gl.glBindTexture(0x0DE1,x);channels=1 if format==1028 else 4;assert len(data)==w*h*channels;arr=np.frombuffer(data,np.uint8).reshape(h,w,channels);arr=np.ascontiguousarray(np.flipud(arr) if flip else arr);gl.glPixelStorei(0x0CF5,1)
 for p,v in [(0x2802,0x2901 if wrap==1000 else 0x812F),(0x2803,0x2901 if wrap==1000 else 0x812F),(0x2800,0x2601),(0x2801,0x2703 if mip else 0x2601)]:gl.glTexParameteri(0x0DE1,p,v)
 internal=0x8229 if channels==1 else 0x8C43 if color=='srgb' else 0x8058;fmt=0x1903 if channels==1 else 0x1908;gl.glTexImage2D(0x0DE1,0,internal,w,h,0,fmt,0x1401,arr.ctypes.data)
 if mip:gl.glGenerateMipmap(0x0DE1)
 return x.value
textureIDs={'empty':gltexture(bytes(4),1,1,1023,'',False,False,1001)}
for id,d in manifest['textures'].items():
 assert d['type']==1009 and d['wrapS']==d['wrapT'] and d['magFilter']==1006 and d['minFilter']==1008;textureIDs[id]=gltexture(readcheck(SC,d),d['width'],d['height'],d['format'],d['colorSpace'],d['flipY'],d['mipmapped'],d['wrapS'])
plate=next(d for d in manifest['textures'].values() if d['role']=='plateFont');alphaPath=Path(sys.argv[2]);alpha=alphaPath.read_bytes();assert len(alpha)==196608 and sha(alpha)=='9fd6730e471d57e1214363f6e20cde18e1f672ccc716ddc43c8497589a90c4f2'==json.loads((alphaPath.parent/'plate-manifest.json').read_text())['alphaSHA256']
rgba=np.full((384,512,4),255,dtype=np.uint8);rgba[:,:,3]=np.frombuffer(alpha,np.uint8).reshape((384,512));commonPlate=gltexture(rgba.tobytes(),512,384,1023,'',False,True,1001)
mesh={}
for m in manifest['meshes']:
 mesh[m['id']]=Mesh(m['id'],SC,m,m['kind']=='instances',bool(m['instanceColor']),m['kind']);print('ORIGINAL_SHADER_LINK',m['id'],len(mesh[m['id']].uniforms),flush=True)
for m in stock['meshes']:
 mesh[m['id']]=Mesh(m['id'],ST,m,bool(m['capacity']));print('ORIGINAL_SHADER_LINK',m['id'],len(mesh[m['id']].uniforms),flush=True)
# Actual original ribbon attributes: source interleaved position+UV is split
# only for GLES attribute upload (no geometry synthesis); station/index grid
# generated by original source Ribbon ABI, same already frozen #109 geometry.
roadmat={'shaders':manifest['roadShader'],'depthWrite':True,'side':2,'transparent':False};roadAttributes=[{'name':'position','count':3374,'components':3,'dynamic':True,'semantic':'ordinary'},{'name':'uv','count':3374,'components':2,'dynamic':True,'semantic':'ordinary'},{'name':'station','count':3374,'components':1,'dynamic':True,'semantic':'ordinary'}]
road=Mesh('road',SC,{'material':roadmat,'attributes':roadAttributes});gl.glBindVertexArray(road.vao);indices=np.asarray([a for r in range(240) for c in range(13) for k in [r*14+c] for a in [k,k+1,k+14,k+14,k+1,k+15]],dtype=np.uint16);buffer(0x8893,indices);road.ix=True;road.indexType=0x1403;road.indexSize=2;road.indexCount=len(indices);stations=np.asarray([(i//14)*2-32 for i in range(3374)],dtype=np.float32)
# Horizon exact raw position/index files exported by actual original makeHorizon.
for m in horiz['meshes']:
 raw=readcheck(HR,m);a=raw[:m['vertices']*12];ix=raw[m['vertices']*12:];pos={'name':'position','count':m['vertices'],'components':3,'dynamic':True,'semantic':'ordinary'};mat={'shaders':m['shaders'],'depthWrite':m['depthWrite'],'side':m['side'],'transparent':False};h=Mesh(m['id'],HR,{'material':mat,'attributes':[pos]});gl.glBindVertexArray(h.vao);buffer(0x8893,ix);h.ix=True;h.indexType=0x1403;h.indexSize=2;h.indexCount=m['indices'];h.horizonRaw=np.frombuffer(a,np.float32);mesh[m['id']]=h
print('ORIGINAL_ALL_GLSL_PROGRAMS_LINKED',len(mesh)+1,flush=True)
if '--compile-only' in sys.argv:sys.exit(0)
identity=np.eye(4,dtype=np.float64).flatten(order='F').tolist();hby={f['id']:f for f in horiz['frames']};sourceM={m['id']:m for m in manifest['meshes']};assetM={m['id']:m for m in stock['meshes']};
def model(pos,scale=1):return [scale,0,0,0,0,scale,0,0,0,0,scale,0,*pos,1]

def draw(frame,omit=None,plateMode='common'):
 w,h=frame['width'],frame['height'];gl.glViewport(0,0,w,h);gl.glDepthMask(1);gl.glClearColor(0,0,0,0);gl.glClear(0x4100);gl.glDisable(0x0BD0);gl.glDepthFunc(0x0203);gl.glClearDepthf(1);counts={};stockPose=frame['stock'];packets={p['id']:p for p in frame['packets']};hw=hby[frame['id']];ru={**frame['roadUniforms'],'storm':[0,0,0,0]};hu={**ru,'pcAerialFx':0,'pcVisualSun':hw['solarDirection'],'pcCloudTravel':frame['station']};defaultPlate=textureIDs[plate['id']]
 if plateMode=='common':textureIDs[plate['id']]=commonPlate
 def drawstock(k):
  if omit=='stock':return
  if k in ['stock.body','stock.closeWheel','stock.optics'] and not stockPose['heroVisible']:return
  if k=='stock.shadow' and not stockPose['shadow']['visible']:return
  if k=='stock.airShadow' and not stockPose['airShadow']['visible']:return
  a=mesh[k];vals={};u={};n=None
  if k=='stock.body':p=stockPose['shell'];u=frame['stockUniforms']['body']
  elif k=='stock.optics':p=stockPose['optics'];u=frame['stockUniforms']['optics']
  elif k=='stock.closeWheel':p=stockPose['chassis'];u=frame['stockUniforms']['wheel'];n=4;vals['instanceMatrix']=np.asarray(stockPose['wheels'],np.float32).reshape(-1)
  elif k=='stock.shadow':p=stockPose['shadow']['matrix']
  else:p=stockPose['airShadow']['matrix'];u={'shade':stockPose['airShadow']['shade']}
  a.draw(frame,p,u,vals,count=n);counts[k]=n or 1
 def drawenv(k):
  if omit=='horizon':return
  if k=='sun' and not hw['sun']['visible']:return
  a=mesh[k];p=identity;start=0;n=a.indexCount
  if k.startswith('ridge'):p=model(hw['ridges'][int(k[-1])])
  elif k=='sky':p=model(hw['sky'])
  elif k=='sun':p=model(hw['sun']['position'],hw['sun']['radius'])
  else:start,n=hw['seaRange']['start'],hw['seaRange']['count']
  a.draw(frame,p,hu,{'position':a.horizonRaw},start=start,indexCount=n);counts[k]=1
 def drawprop(k):
  p=packets[k];n=p['count'];a=mesh[k]
  if not n or (omit=='npc' and k.startswith('npc.')) or (omit=='scenery' and not k.startswith('npc.')):return
  vals={};fields={'instanceMatrix':'matrix','hwOpacity':'opacity','livery':'livery','board':'board','atlas':'atlas','instanceColor':'instanceColor'}
  for attr in a.dynamic:vals[attr]=p[fields[attr]]
  a.draw(frame,p['world'],p['uniforms'],vals,count=n);counts[k]=n
 # Preserve original opaque-before-transparent and source renderOrder. The
 # equal-order separate scene pools use a stable explicit source declaration
 # order; this is not a browser Three renderer's material/depth sort claim.
 drawstock('stock.body');drawstock('stock.closeWheel')
 for k in ['ridge0','ridge1','sun','sea']:drawenv(k)
 if omit!='road':
  raw=np.frombuffer(readcheck(SC,frame['roadBlob']),np.float32).reshape(3374,5);road.draw(frame,identity,ru,{'position':raw[:,:3].copy(),'uv':raw[:,3:].copy(),'station':stations});counts['road']=1
 for k,m in sourceM.items():
  if not m['material']['transparent']:drawprop(k)
 drawenv('sky')
 trans=[(m['renderOrder'],i,k,'prop') for i,(k,m) in enumerate(sourceM.items()) if m['material']['transparent']]
 trans += [(assetM[k]['material']['renderOrder'],len(sourceM)+i,k,'stock') for i,k in enumerate(['stock.shadow','stock.airShadow','stock.optics'])]
 for _,_,k,kind in sorted(trans):drawprop(k) if kind=='prop' else drawstock(k)
 textureIDs[plate['id']]=defaultPlate;gl.glFinish();out=np.empty((h,w,4),dtype=np.uint8);gl.glReadPixels(0,0,w,h,0x1908,0x1401,out.ctypes.data);check('complete actual source EGL composition');return np.flipud(out).copy(),counts
receipts=[];active=set();neg={};sourceFrames=j['frames'];
for f in sourceFrames:
 first,counts=draw(f);again,counts2=draw(f);assert np.array_equal(first,again) and counts==counts2,(f['id'],'nondeterministic source composition');coverage=int(np.count_nonzero(first[:,:,3]));assert coverage>=.99*f['width']*f['height'],(f['id'],coverage);raw=first.tobytes();path=f['id']+'.rgba8';(OUT/path).write_bytes(raw);active.update(counts);receipts.append({'id':f['id'],'path':path,'sha256':sha(raw),'bytes':len(raw),'coverage':coverage,'submitted':counts});print('FREE_RIDE_ORIGINAL_COMPLETE_GLSL_COMPOSITION',f['id'],len(counts),'NPC draws',sum(v for k,v in counts.items() if k.startswith('npc.') and k!='npc.shadow'),'stock visible',f['stock']['heroVisible'],sha(raw)[:16],flush=True)
 if f['tick']==0 and f['district']==0 and f['name']=='rigid-fresh-steady':
  for omit in ['stock','npc','scenery','horizon','road']:
   other,_=draw(f,omit);changed=int(np.count_nonzero(np.any(first!=other,axis=2)));assert changed>32,(omit,changed);neg[omit]=changed;print('ORIGINAL_COMPLETE_SOURCE_REMOVAL_CONTROL',omit,changed,flush=True)
  actual,_=draw(f,plateMode='localOriginal');changed=int(np.count_nonzero(np.any(first!=actual,axis=2)));neg['localSourcePlateVsCommonEarlierOriginalPlate']=changed
assert set(sourceM)-active=={'coast.chevron','ramp.truck'},set(sourceM)-active
receipt={'schema':1,'sourceRevision':j['sourceRevision'],'sourceThree':'187','sourceFrameSHA256':sha((SC/'FRAMES.json').read_bytes()),'sourceManifestSHA256':sha((SC/'MANIFEST.json').read_bytes()),'sourceHorizonSHA256':sha((HR/'HORIZON.json').read_bytes()),'sourceStockSHA256':sha((ST/'CLOSE-STOCK.json').read_bytes()),'commonOriginalSourcePlateAlphaSHA256':sha(alpha),'sourceLocalPlateTextureSHA256':plate['sha256'],'scope':'actual original source GLSL complete private linear EGL draw; actual source Three geometry/pools/shaders/material flags, explicit equal-order pool order; not browser, not Apple or Stage, no product activation','driver':{k:gl.glGetString(v).decode() for k,v in [('vendor',0x1F00),('renderer',0x1F01),('version',0x1F02),('shadingLanguage',0x8B8C)]},'submittedIdentities':sorted(active),'removalControls':neg,'frames':receipts};(OUT/'SOURCE-FULL-SCENE-GPU-RECEIPT.json').write_text(json.dumps(receipt,indent=2));print('FREE_RIDE_ORIGINAL_COMPLETE_FULL_SCENE_GPU_PASS',len(receipts),len(active),neg,flush=True)
