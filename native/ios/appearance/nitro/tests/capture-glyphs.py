"""Fresh reference: render shipped Three.js ember fragment into a 64x64 RGBA8 FBO.
Print a compact, lossless run-length red channel for the four distinct decorations.
No JavaScript/Python reimplementation of the coverage or antialiasing shader."""
import ctypes as C, hashlib, json, os, sys
from itertools import groupby
from pathlib import Path
src = Path(sys.argv[1]).read_text()
digest=hashlib.sha256(src.encode()).hexdigest()
assert digest=="94da7dfc8eab09bddc3a2e1e070e2d0f880e15876632071cca034282a6d4d981"
P,I,U,S = C.c_void_p,C.c_int,C.c_uint,C.c_char_p
def bind(lib,name,result,*args):
    f=getattr(lib,name); f.restype=result; f.argtypes=args; return f
E=C.CDLL("libEGL.so.1"); G=C.CDLL("libGLESv2.so.2")
def gl(name,result,*args): return bind(G,name,result,*args)
def egl(name,result,*args): return bind(E,name,result,*args)
def ints(*v):return (I*len(v))(*v)
d=egl("eglGetPlatformDisplay",P,U,P,P)(0x31DD,None,None)
a,b=I(),I()
assert d and egl("eglInitialize",U,P,P,P)(d,C.byref(a),C.byref(b))
assert egl("eglBindAPI",U,U)(0x30a0)
config=P(); count=I()
assert egl("eglChooseConfig",U,P,P,P,I,P)(d,ints(0x3033,1,0x3040,0x40,0x3038),C.byref(config),1,C.byref(count)) and count.value==1
width=64
s=egl("eglCreatePbufferSurface",P,P,P,P)(d,config,ints(0x3057,width,0x3056,width,0x3038))
ctx=egl("eglCreateContext",P,P,P,P,P)(d,config,None,ints(0x3098,3,0x3038))
assert s and ctx and egl("eglMakeCurrent",U,P,P,P,P)(d,s,s,ctx)
vendor=gl("glGetString",S,U)(0x1f01).decode()
version=gl("glGetString",S,U)(0x1f02).decode(); assert 'OpenGL ES 3' in version
# OpenGL bottom row first. The fixture uses this order; Metal maps target row 0
# to the same uv so no image-library color correction or PNG rotation is needed.
vertex="""#version 300 es
precision highp float;
out vec2 uvFx;out vec3 tint;
void main(){ vec2 p=gl_VertexID==0?vec2(-1.,-1.):gl_VertexID==1?vec2(3.,-1.):vec2(-1.,3.);
gl_Position=vec4(p,0.,1.);uvFx=p;tint=vec3(1.,0.,0.);}
"""
fragment="#version 300 es\nprecision highp float;precision highp int;out vec4 outputColor;\n"+src.replace("varying ","in ").replace("gl_FragColor","outputColor")
def shader(kind,source):
    h=gl("glCreateShader",U,U)(kind); v=S(source.encode()); gl("glShaderSource",None,U,I,P,P)(h,1,C.byref(v),None)
    gl("glCompileShader",None,U)(h); ok=I(); gl("glGetShaderiv",None,U,U,P)(h,0x8b81,C.byref(ok))
    if not ok.value:
        log=C.create_string_buffer(8192); gl("glGetShaderInfoLog",None,U,I,P,P)(h,len(log),None,log);raise ValueError(log.value)
    return h
prog=gl("glCreateProgram",U)()
for h in (shader(0x8b31,vertex),shader(0x8b30,fragment)):gl("glAttachShader",None,U,U)(prog,h)
gl("glLinkProgram",None,U)(prog);ok=I();gl("glGetProgramiv",None,U,U,P)(prog,0x8b82,C.byref(ok));assert ok.value
tex=U(); gl("glGenTextures",None,I,P)(1,C.byref(tex));gl("glBindTexture",None,U,U)(0xde1,tex)
gl("glTexImage2D",None,U,I,I,I,I,I,U,U,P)(0xde1,0,0x8058,width,width,0,0x1908,0x1401,None)
fb=U();gl("glGenFramebuffers",None,I,P)(1,C.byref(fb));gl("glBindFramebuffer",None,U,U)(0x8d40,fb)
gl("glFramebufferTexture2D",None,U,U,U,U,I)(0x8d40,0x8ce0,0xde1,tex,0)
assert gl("glCheckFramebufferStatus",U,U)(0x8d40)==0x8cd5
gl("glDisable",None,U)(0x0bd0) # disable dithering
gl("glViewport",None,I,I,I,I)(0,0,width,width); gl("glUseProgram",None,U)(prog)
loc=gl("glGetUniformLocation",I,U,S)(prog,b"nitroShape");assert loc>=0
shapes=[]
for shape in range(1,5):
    gl("glUniform1i",None,I,I)(loc,shape); gl("glDrawArrays",None,U,I,I)(4,0,3)
    pixels=(C.c_ubyte*(width*width*4))(); gl("glReadPixels",None,I,I,I,I,U,U,P)(0,0,width,width,0x1908,0x1401,pixels)
    assert gl("glGetError",U)()==0
    data=bytes(pixels); red=data[::4]
    assert set(data[1::4]+data[2::4]+data[3::4])=={0}
    assert max(red)==255 and min(red)==0 and len(set(red))>12
    shapes.append([ [len(list(els)),val] for val,els in groupby(red)])
assert len({str(s) for s in shapes})==4
out={"dimension":width,"glslSHA256":digest,"rle":shapes}
with Path(sys.argv[2]).open("x") as f:json.dump(out,f,separators=(",",":")); f.write("\n")
print("NITRO_GLYPH_GLES_PASS",version,vendor,"pixels",width*width*4)
