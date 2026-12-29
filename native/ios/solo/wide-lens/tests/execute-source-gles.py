#!/usr/bin/env python3
"""Execute unchanged original LENS_OPTICS GLSL on Mesa GLES3, no fake GPU."""
import ctypes as C, hashlib,json,math,sys
from pathlib import Path
src=json.loads(Path(sys.argv[1]).read_text())
assert hashlib.sha256(src['shader'].encode()).hexdigest()==src['shaderSHA256']=='4cf7468bb7b66809e38bcbd665ddf848d3b1ad56cec5e9dda1c34451890767e9'
assert len(src['cases'])==160
EGL=C.CDLL('libEGL.so.1');GL=C.CDLL('libGLESv2.so.2')
P=C.c_void_p;I=C.c_int;U=C.c_uint;F=C.c_float;S=C.c_char_p
def bind(lib,name,result,*args):
 f=getattr(lib,name);f.restype=result;f.argtypes=args;return f
def ok(v):assert v
def g(name,result,*args):return bind(GL,name,result,*args)
def e(name,result,*args):return bind(EGL,name,result,*args)
ints=lambda *v:(I*len(v))(*v)
d=e('eglGetPlatformDisplay',P,U,P,P)(0x31DD,None,None)
a,b=I(),I();ok(d and e('eglInitialize',U,P,P,P)(d,C.byref(a),C.byref(b)));ok(e('eglBindAPI',U,U)(0x30A0))
config=P();count=I()
ok(e('eglChooseConfig',U,P,P,P,I,P)(d,ints(0x3033,1,0x3040,0x40,0x3038),C.byref(config),1,C.byref(count)));ok(count.value)
surface=e('eglCreatePbufferSurface',P,P,P,P)(d,config,ints(0x3057,11,0x3056,11,0x3038))
context=e('eglCreateContext',P,P,P,P)(d,config,None,ints(0x3098,3,0x3038));ok(context and surface and e('eglMakeCurrent',U,P,P,P,P)(d,surface,surface,context))
renderer=g('glGetString',S,U)(0x1F01).decode();version=g('glGetString',S,U)(0x1F02).decode()
assert 'OpenGL ES 3' in version and b'GL_EXT_color_buffer_float' in g('glGetString',S,U)(0x1F03)
fbo=U();g('glGenFramebuffers',None,I,P)(1,C.byref(fbo));g('glBindFramebuffer',None,U,U)(0x8D40,fbo)
texture=U();g('glGenTextures',None,I,P)(1,C.byref(texture));g('glBindTexture',None,U,U)(0x0DE1,texture)
g('glTexImage2D',None,U,I,I,I,I,I,U,U,P)(0x0DE1,0,0x8814,11,11,0,0x1908,0x1406,None)
g('glFramebufferTexture2D',None,U,U,U,U,I)(0x8D40,0x8CE0,0x0DE1,texture,0)
assert g('glCheckFramebufferStatus',U,U)(0x8D40)==0x8CD5
g('glViewport',None,I,I,I,I)(0,0,11,11)
def shader(kind,s):
 handle=g('glCreateShader',U,U)(kind);data=S(s.encode());g('glShaderSource',None,U,I,P,P)(handle,1,C.byref(data),None);g('glCompileShader',None,U)(handle)
 status=I();g('glGetShaderiv',None,U,U,P)(handle,0x8B81,C.byref(status))
 if not status.value:
  log=C.create_string_buffer(8192);g('glGetShaderInfoLog',None,U,I,P,P)(handle,len(log),None,log);raise RuntimeError(log.value.decode())
 return handle
vs=shader(0x8B31,'#version 300 es\nvoid main(){vec2 p[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));gl_Position=vec4(p[gl_VertexID],0.,1.);}')
fs=shader(0x8B30,'#version 300 es\nprecision highp float;\n#define LENS_OPTICS 1\n'+src['shader']+'\nout vec4 result;void main(){vec2 uv=(gl_FragCoord.xy-vec2(.5))/10.;float radius=lensRadius2(uv);result=vec4(lensUV(uv,radius),radius,1.);}')
program=g('glCreateProgram',U)()
for s in (vs,fs):g('glAttachShader',None,U,U)(program,s)
g('glLinkProgram',None,U)(program);status=I();g('glGetProgramiv',None,U,U,P)(program,0x8B82,C.byref(status))
if not status.value:
 log=C.create_string_buffer(8192);g('glGetProgramInfoLog',None,U,I,P,P)(program,len(log),None,log);raise RuntimeError(log.value.decode())
g('glUseProgram',None,U)(program)
loc=g('glGetUniformLocation',I,U,S);sensor=loc(program,b'sensor');barrel=loc(program,b'wideBarrel');flags=loc(program,b'lensFlags')
assert min(sensor,barrel,flags)>=0
g('glUniform2f',None,I,F,F)(flags,0,0)
samples=0;worst=0.
for case in src['cases']:
 g('glUniform3f',None,I,F,F,F)(sensor,*case['sensor'],0)
 g('glUniform1f',None,I,F)(barrel,case['k'])
 g('glDrawArrays',None,U,I,I)(4,0,3)
 data=(F*(11*11*4))();g('glReadPixels',None,I,I,I,I,U,U,P)(0,0,11,11,0x1908,0x1406,data)
 assert g('glGetError',U)()==0
 for i,sample in enumerate(case['samples']):
  value=data[i*4:i*4+4]
  assert all(math.isfinite(x) for x in value) and value[3]==1
  error=max(abs(value[j]-sample['lookup'][j]) for j in (0,1))
  assert error<=3e-7,(case['fov'],case['strength'],sample,error)
  worst=max(worst,error);samples+=1
print(f'ASHLEY_WIDE_GLES_PASS cases={len(src["cases"])} samples={samples} maxUVError={worst:.9g} renderer={renderer} originalGLSL=true')
