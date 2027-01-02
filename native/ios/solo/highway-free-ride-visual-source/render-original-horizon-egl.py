#!/usr/bin/env python3
"""Render exact pinned original horizon GLSL on genuine EGL/GLES3 driver. Linear target;
not browser display, not Apple/native Metal proof. Each raw source draw twice."""
import ctypes as C, ctypes.util, hashlib, json, os, sys
from pathlib import Path
import numpy as np
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
P=Path(__file__).resolve().parent; SC=P/'original-horizon-r1'; IR=P.parent/'native-gpu-r1'/'source-inputs-r2'; OUT=Path(sys.argv[1]); OUT.mkdir()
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
for n,r,t in [('glDepthMask',None,[B]),('glCullFace',None,[U])]:fn(gl,n,r,*t)
j=json.loads((IR/'GPU-ROAD-INPUTS.json').read_text());h=json.loads((SC/'HORIZON.json').read_text());assert len(h['frames'])==15 and h['sourceRevision']==j['sourceRevision'];colors=(IR/'source-colorspace.glsl').read_bytes();assert sha(colors)==j['colorspaceSHA256'];noise=(IR/'original-asphalt.rgba8').read_bytes();assert sha(noise)==j['asphaltSHA256'];source={f['id']:f for f in j['frames']}

def shader(typ,source):
 s=gl.glCreateShader(typ);ss=CP(source);length=I(len(source));gl.glShaderSource(s,1,C.byref(ss),C.byref(length));gl.glCompileShader(s);ok=I();gl.glGetShaderiv(s,0x8B81,C.byref(ok));log=C.create_string_buffer(65536);gl.glGetShaderInfoLog(s,len(log),None,log);assert ok.value,log.value.decode();return s

def program(m):
 vh=readcheck(SC,m['shaders']['vertex']);fh=readcheck(SC,m['shaders']['fragment'])
 vert=b'#version 300 es\nprecision highp float;\n#define varying out\n#define texture2D texture\nin vec3 position;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;\n'+vh
 frag=b'#version 300 es\nprecision highp float;\n#define varying in\n#define texture2D texture\nout highp vec4 fragColor;\n#define gl_FragColor fragColor\nuniform vec3 cameraPosition;\n'+colors+fh
 prog=gl.glCreateProgram();gl.glAttachShader(prog,shader(0x8B31,vert));gl.glAttachShader(prog,shader(0x8B30,frag));gl.glLinkProgram(prog);ok=I();gl.glGetProgramiv(prog,0x8B82,C.byref(ok));log=C.create_string_buffer(65536);gl.glGetProgramInfoLog(prog,len(log),None,log);assert ok.value,log.value.decode();return prog
meshes={}
for m in h['meshes']:
 raw=readcheck(SC,m);assert len(raw)==m['vertices']*12+m['indices']*2;v=np.frombuffer(raw[:m['vertices']*12],dtype=np.float32);ix=np.frombuffer(raw[m['vertices']*12:],dtype=np.uint16);prog=program(m);vao=U();gl.glGenVertexArrays(1,C.byref(vao));gl.glBindVertexArray(vao);buffers=(U*2)();gl.glGenBuffers(2,buffers);vbo,ibo=buffers
 gl.glBindBuffer(0x8892,vbo);gl.glBufferData(0x8892,v.nbytes,v.ctypes.data,0x88E4);loc=gl.glGetAttribLocation(prog,b'position');assert loc>=0;gl.glVertexAttribPointer(loc,3,0x1406,0,12,None);gl.glEnableVertexAttribArray(loc)
 gl.glBindBuffer(0x8893,ibo);gl.glBufferData(0x8893,ix.nbytes,ix.ctypes.data,0x88E4);meshes[m['id']]=(m,prog,vao.value)
check('actual original horizon geometry and shader links')
tex=U();gl.glGenTextures(1,C.byref(tex));gl.glActiveTexture(0x84C0);gl.glBindTexture(0x0DE1,tex)
for p,x in [(0x2802,0x2901),(0x2803,0x2901),(0x2800,0x2601),(0x2801,0x2703)]:gl.glTexParameteri(0x0DE1,p,x)
n=np.frombuffer(noise,dtype=np.uint8);gl.glTexImage2D(0x0DE1,0,0x8058,512,512,0,0x1908,0x1401,n.ctypes.data);gl.glGenerateMipmap(0x0DE1);gl.glDisable(0x0BE2);gl.glDisable(0x0BD0);gl.glEnable(0x0B71);gl.glDepthFunc(0x0203);gl.glClearDepthf(1)

def draw(frame,wide=True):
 e=source[frame['id']];w,h=e['width'],e['height'];gl.glViewport(0,0,w,h);gl.glDepthMask(1);gl.glClearColor(0,0,0,0);gl.glClear(0x4100)
 uniforms={**e['uniforms'],'wide':1 if wide else 0,'pcAerialFx':0,'pcVisualSun':frame['solarDirection'],'pcCloudTravel':frame['station']}
 for k in ['ridge0','ridge1','sun','sea','sky']:
  m,prog,vao=meshes[k]
  if k=='sun' and not frame['sun']['visible']:continue
  gl.glUseProgram(prog);gl.glBindVertexArray(vao);gl.glUniform1i(gl.glGetUniformLocation(prog,b'rough'),0)
  if m['side']==2:gl.glDisable(0x0B44)
  else:gl.glEnable(0x0B44);gl.glCullFace(0x0404 if m['side']==1 else 0x0405)
  gl.glDepthMask(1 if m['depthWrite'] else 0)
  if k.startswith('ridge'):p=frame['ridges'][int(k[-1])];scale=1
  elif k=='sky':p=frame['sky'];scale=1
  elif k=='sun':p=frame['sun']['position'];scale=frame['sun']['radius']
  else:p=[0,0,0];scale=1
  model=[scale,0,0,0,0,scale,0,0,0,0,scale,0,*p,1]
  for key,val in [('projectionMatrix',e['projection']),('viewMatrix',e['view']),('modelMatrix',model)]:loc=gl.glGetUniformLocation(prog,key.encode());gl.glUniformMatrix4fv(loc,1,0,(F*16)(*val))
  for key,val in uniforms.items():
   loc=gl.glGetUniformLocation(prog,key.encode())
   if loc<0:continue
   if isinstance(val,list):getattr(gl,f'glUniform{len(val)}fv')(loc,1,(F*len(val))(*val))
   else:gl.glUniform1f(loc,val)
  rg=frame['seaRange'] if wide else frame['narrowCounterexample'];start,count=(rg['start'],rg['count']) if k=='sea' else (0,m['indices']);assert start>=0 and count>=0 and start+count<=m['indices'];gl.glDrawElements(0x0004,count,0x1403,PTR(start*2));check('actual source hierarchy '+k)
 gl.glFinish();out=np.empty((h,w,4),dtype=np.uint8);gl.glReadPixels(0,0,w,h,0x1908,0x1401,out.ctypes.data);check('source horizon readback');return np.flipud(out).copy()
receipts=[]
for f in h['frames']:
 x=draw(f);y=draw(f);assert np.array_equal(x,y),(f['id'],'nondeterministic source');coverage=int(np.count_nonzero(x[:,:,3]));assert coverage>x.shape[0]*x.shape[1]*.99,(f['id'],coverage);raw=x.tobytes();path=f['id']+'.rgba8';(OUT/path).write_bytes(raw);receipts.append({'id':f['id'],'path':path,'sha256':sha(raw),'bytes':len(raw),'coverage':coverage});print('ORIGINAL_HORIZON_GLSL_DRAW_PASS',f['id'],coverage,sha(raw)[:16])
f=h['frames'][0];a=draw(f);b=draw(f,wide=False);delta=int(np.count_nonzero(np.any(a!=b,axis=2)));assert delta>1000;print('ORIGINAL_HORIZON_WRONG_NARROW_SEA_DISTINGUISHES',delta)
receipt={'schema':1,'sourceRevision':j['sourceRevision'],'sourceHorizonSHA256':sha((SC/'HORIZON.json').read_bytes()),'sourceRoadInputSHA256':sha((IR/'GPU-ROAD-INPUTS.json').read_bytes()),'scope':'actual original five horizon GLSL shader draws on EGL/GLES3, original clear mobile no PC, actual wide sea range, linear rgba; not WebGL/browser or Apple Metal','driver':{k:gl.glGetString(v).decode() for k,v in [('vendor',0x1F00),('renderer',0x1F01),('version',0x1F02),('shadingLanguage',0x8B8C)]},'frames':receipts,'wrongNarrowSeaChangedPixels':delta};(OUT/'SOURCE-HORIZON-GPU-RECEIPT.json').write_text(json.dumps(receipt,indent=2));print('FREE_RIDE_ORIGINAL_EGL_ACTUAL_SOURCE_HORIZON_GPU_PASS',len(receipts),receipt['driver'])
