#!/usr/bin/env python3
"""Render exact pinned original GLSL on genuine EGL/GLES3 driver. Linear target;
not browser display, not Apple/native Metal proof. Each raw source draw twice."""
import ctypes as C, ctypes.util, hashlib, json, os, sys
from pathlib import Path
import numpy as np
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
P=Path(__file__).resolve().parent; SC=P.parent/'original-scene-r3'; IR=P/'source-inputs-r2'; OUT=Path(sys.argv[1]); OUT.mkdir()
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
j=json.loads((IR/'GPU-ROAD-INPUTS.json').read_text());source=j['roadShader'];vh=readcheck(SC,source['vertex']);fh=readcheck(SC,source['fragment']);colors=(IR/'source-colorspace.glsl').read_bytes();assert sha(colors)==j['colorspaceSHA256'];noise=(IR/'original-asphalt.rgba8').read_bytes();assert sha(noise)==j['asphaltSHA256']
vert=b'#version 300 es\nprecision highp float;\n#define attribute in\n#define varying out\nin vec3 position;in vec2 uv;uniform mat4 projectionMatrix,modelViewMatrix;\n'+vh
frag=b'#version 300 es\nprecision highp float;\n#define varying in\n#define texture2D texture\nout highp vec4 fragColor;\n#define gl_FragColor fragColor\nuniform vec3 cameraPosition;\n'+colors+fh

def shader(typ,source):
 s=gl.glCreateShader(typ);ss=CP(source);length=I(len(source));gl.glShaderSource(s,1,C.byref(ss),C.byref(length));gl.glCompileShader(s);ok=I();gl.glGetShaderiv(s,0x8B81,C.byref(ok));log=C.create_string_buffer(65536);gl.glGetShaderInfoLog(s,len(log),None,log);assert ok.value,log.value.decode();return s
prog=gl.glCreateProgram();gl.glAttachShader(prog,shader(0x8B31,vert));gl.glAttachShader(prog,shader(0x8B30,frag));gl.glLinkProgram(prog);ok=I();gl.glGetProgramiv(prog,0x8B82,C.byref(ok));log=C.create_string_buffer(65536);gl.glGetProgramInfoLog(prog,len(log),None,log);assert ok.value,log.value.decode();gl.glUseProgram(prog);check('source GLSL link')
vao=U();gl.glGenVertexArrays(1,C.byref(vao));gl.glBindVertexArray(vao);buffers=(U*3)();gl.glGenBuffers(3,buffers);vbo,station,ibo=buffers
positions=np.asarray([(i//14)*2-32 for i in range(3374)],dtype=np.float32);indices=np.asarray([a for r in range(240) for c in range(13) for k in [r*14+c] for a in [k,k+1,k+14,k+14,k+1,k+15]],dtype=np.uint16)
gl.glBindBuffer(0x8892,station);gl.glBufferData(0x8892,positions.nbytes,positions.ctypes.data,0x88E4)
loc=gl.glGetAttribLocation(prog,b'station');assert loc>=0;gl.glVertexAttribPointer(loc,1,0x1406,0,4,None);gl.glEnableVertexAttribArray(loc)
gl.glBindBuffer(0x8892,vbo)
for name,count,offset in [(b'position',3,0),(b'uv',2,12)]:loc=gl.glGetAttribLocation(prog,name);assert loc>=0;gl.glVertexAttribPointer(loc,count,0x1406,0,20,PTR(offset));gl.glEnableVertexAttribArray(loc)
gl.glBindBuffer(0x8893,ibo);gl.glBufferData(0x8893,indices.nbytes,indices.ctypes.data,0x88E4)
tex=U();gl.glGenTextures(1,C.byref(tex));gl.glActiveTexture(0x84C0);gl.glBindTexture(0x0DE1,tex)
for p,x in [(0x2802,0x2901),(0x2803,0x2901),(0x2800,0x2601),(0x2801,0x2703)]:gl.glTexParameteri(0x0DE1,p,x)
n=np.frombuffer(noise,dtype=np.uint8);gl.glTexImage2D(0x0DE1,0,0x8058,512,512,0,0x1908,0x1401,n.ctypes.data);gl.glGenerateMipmap(0x0DE1);gl.glUniform1i(gl.glGetUniformLocation(prog,b'rough'),0)
gl.glDisable(0x0B44);gl.glDisable(0x0BE2);gl.glDisable(0x0BD0);gl.glEnable(0x0B71);gl.glDepthFunc(0x0203);gl.glClearDepthf(1);check('actual texture geometry')

def draw(frame,override=None):
 w,h=frame['width'],frame['height'];gl.glViewport(0,0,w,h);gl.glClearColor(0,0,0,0);gl.glClear(0x4100)
 for key,vals in [('projectionMatrix',frame['projection']),('modelViewMatrix',frame['view'])]:gl.glUniformMatrix4fv(gl.glGetUniformLocation(prog,key.encode()),1,0,(F*16)(*vals))
 uniforms={**frame['uniforms'],**(override or {})}
 for key,val in uniforms.items():
  loc=gl.glGetUniformLocation(prog,key.encode());
  if loc<0:continue
  if isinstance(val,list):getattr(gl,f'glUniform{len(val)}fv')(loc,1,(F*len(val))(*val))
  else:gl.glUniform1f(loc,val)
 raw=readcheck(SC,frame['roadBlob']);b=np.frombuffer(raw,dtype=np.float32);assert b.size==16870;gl.glBindBuffer(0x8892,vbo);gl.glBufferData(0x8892,b.nbytes,b.ctypes.data,0x88E8)
 gl.glDrawElements(0x0004,len(indices),0x1403,None);gl.glFinish();out=np.empty((h,w,4),dtype=np.uint8);gl.glReadPixels(0,0,w,h,0x1908,0x1401,out.ctypes.data);check('original actual draw');return np.flipud(out).copy()
receipts=[]
for f in j['frames']:
 first=draw(f);second=draw(f);assert np.array_equal(first,second),(f['id'],'nondeterministic source')
 coverage=int(np.count_nonzero(first[:,:,3]));assert coverage>2000 and coverage<first.shape[0]*first.shape[1];b=first.tobytes();path=f['id']+'.rgba8';(OUT/path).write_bytes(b);receipts.append({'id':f['id'],'path':path,'sha256':sha(b),'bytes':len(b),'coverage':coverage});print('ORIGINAL_GLSL_DRAW_PASS',f['id'],coverage,sha(b)[:16])
negative_controls=[]
for key,value,which in [('wide',0,'t0-district0'),('plaza',0,'t0-district0'),('magic',0,'t0-district2'),('submerged',0,'t1694-district0')]:
 f=next(x for x in j['frames'] if x['id']==which);a=draw(f);b=draw(f,{key:value});change=int(np.count_nonzero(np.any(a!=b,axis=2)));assert change>100,(key,change);negative_controls.append({'uniform':key,'frame':which,'changedPixels':change});print('ORIGINAL_SHADER_NEGATIVE_DISTINGUISHES',key,which,change)
receipt={'schema':1,'sourceRevision':j['sourceRevision'],'sourceInputSHA256':sha((IR/'GPU-ROAD-INPUTS.json').read_bytes()),'scope':'actual original full GLSL on EGL/GLES3 software driver, source original geometry and texture, half-size linear rgba; not WebGL/browser or Apple Metal','driver':{k:gl.glGetString(v).decode() for k,v in [('vendor',0x1F00),('renderer',0x1F01),('version',0x1F02),('shadingLanguage',0x8B8C)]},'frames':receipts,'negativeControls':negative_controls};(OUT/'SOURCE-GPU-RECEIPT.json').write_text(json.dumps(receipt,indent=2));print('FREE_RIDE_ORIGINAL_EGL_ACTUAL_SOURCE_GPU_PASS',len(receipts),receipt['driver'])
