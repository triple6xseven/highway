#!/usr/bin/env python3
"""Actual ES3 GLSL numeric oracle (Linux Mesa), not a Python shader reimplementation.
The pinned source strings remain intact except GLSL 300 syntax/chunk stubs and
one-point/MRT observation hooks. No PWA gameplay or hardware Apple claim.
"""
import ctypes as C
import hashlib
import json
import math
import os
import re
import sys
from pathlib import Path
assert len(sys.argv)==2, "execute-source-gles.py <generated-source-dir>"
root=Path(sys.argv[1]);src=json.loads((root/"probes.json").read_bytes())
def sha(s): return hashlib.sha256(s.encode()).hexdigest()
assert src["sourceVertexSHA256"]==sha(src["sourceV"])=="8dc2251c2441fffe33fbce60c5acadc781e9781ea4683ecc896762b16bf6a933"
assert src["sourceFragmentSHA256"]==sha(src["sourceF"])=="71aa28623f545418fbcd5225339d2ac7813330a6e353dbea90b58c4bdb47b31a"
assert len(src["cases"])==1902
assert len(src["mixes"])==40 and len(src["coverage"])==32
EGL=C.CDLL("libEGL.so.1")
GL=C.CDLL("libGLESv2.so.2")
P=C.c_void_p
I=C.c_int
U=C.c_uint
F=C.c_float
B=C.c_ubyte
S=C.c_char_p
def bind(lib,name,result,*args):
    f=getattr(lib,name)
    f.restype=result
    f.argtypes=args
    return f
def ok(v): assert v
getDisplay=bind(EGL,"eglGetPlatformDisplay",P,U,P,P)
display=getDisplay(0x31DD,None,None) # EGL_PLATFORM_SURFACELESS_MESA
a,b=I(),I()
ok(display and bind(EGL,"eglInitialize",U,P,P,P)(display,C.byref(a),C.byref(b)))
ok(bind(EGL,"eglBindAPI",U,U)(0x30A0)) # EGL_OPENGL_ES_API
ints=lambda *v:(I*len(v))(*v)
floats=lambda v:(F*len(v))(*v)
uints=lambda *v:(U*len(v))(*v)
config=P()
count=I()
ok(bind(EGL,"eglChooseConfig",U,P,P,P,I,P)(display,ints(0x3033,1,0x3040,0x40,0x3038),C.byref(config),1,C.byref(count)))
ok(count.value>=1)
surface=bind(EGL,"eglCreatePbufferSurface",P,P,P,P)(display,config,ints(0x3057,1,0x3056,1,0x3038))
context=bind(EGL,"eglCreateContext",P,P,P,P,P)(display,config,None,ints(0x3098,3,0x3038))
ok(context and surface and bind(EGL,"eglMakeCurrent",U,P,P,P,P)(display,surface,surface,context))
getString=bind(GL,"glGetString",S,U)
renderer=getString(0x1F01).decode()
version=getString(0x1F02).decode()
assert "OpenGL ES 3" in version and b"GL_EXT_color_buffer_float" in getString(0x1F03)
# Allocate a 1x1 RGBA32F FBO with color, coat and panel attachments.
genFBO=bind(GL,"glGenFramebuffers",None,I,P); fbo=U();genFBO(1,C.byref(fbo))
bind(GL,"glBindFramebuffer",None,U,U)(0x8D40,fbo)
textures=(U*4)();bind(GL,"glGenTextures",None,I,P)(4,textures)
for i,t in enumerate(textures):
    bind(GL,"glBindTexture",None,U,U)(0x0DE1,t)
    bind(GL,"glTexImage2D",None,U,I,I,I,I,I,U,U,P)(0x0DE1,0,0x8814,1,1,0,0x1908,0x1406,None) # RGBA32F
    bind(GL,"glFramebufferTexture2D",None,U,U,U,U,I)(0x8D40,0x8CE0+i,0x0DE1,t,0)
bind(GL,"glDrawBuffers",None,I,P)(4,uints(0x8CE0,0x8CE1,0x8CE2,0x8CE3))
assert bind(GL,"glCheckFramebufferStatus",U,U)(0x8D40)==0x8CD5
bind(GL,"glViewport",None,I,I,I,I)(0,0,1,1)
# Bind a harmless dummy 1x1 texture to all inactive sampler references (rain,
# vinyl and abyss are deliberately disabled). Never sample the FBO itself.
dummy=U()
bind(GL,"glGenTextures",None,I,P)(1,C.byref(dummy));bind(GL,"glBindTexture",None,U,U)(0x0DE1,dummy)
alpha=(root/"plate-alpha.bin").read_bytes()
assert len(alpha)==512*384 and hashlib.sha256(alpha).hexdigest()==src["alphaSHA256"]
rgba=bytearray(len(alpha)*4)
rgba[3::4]=alpha
# GLSL samples .a; use actual atlas row order (source flipY=false).
bind(GL,"glTexImage2D",None,U,I,I,I,I,I,U,U,P)(0x0DE1,0,0x1908,512,384,0,0x1908,0x1401,(B*len(rgba)).from_buffer(rgba))
for p in (0x2801,0x2800):bind(GL,"glTexParameteri",None,U,U,I)(0x0DE1,p,0x2601)
for p in (0x2802,0x2803):bind(GL,"glTexParameteri",None,U,U,I)(0x0DE1,p,0x812F)
getError=bind(GL,"glGetError",U)
assert getError()==0

def shader_program(wheel):
    prologue="#version 300 es\nprecision highp float;\nprecision highp int;\n#define SOLID_COAT 1\n"+("#define USE_INSTANCING 1\n" if wheel else "")
    builtins="\nin vec3 position;in vec3 normal;uniform mat4 modelMatrix,modelViewMatrix,projectionMatrix,instanceMatrix;uniform vec3 cameraPosition;uniform int probeTriangle;\n"
    def includes(s,expected):
        seen=re.findall(r"#include <([^>]+)>",s)
        assert seen==expected, seen
        return re.sub(r"^\s*#include <[^>]+>\s*$","\n",s,flags=re.M)
    v=includes(src["sourceV"],["fog_pars_vertex","fog_vertex"])
    v=re.sub(r"\battribute\b","in",v);v=re.sub(r"\bvarying\b","out",v)
    # Override only clip position/point size for numeric probe. All source
    # coat, panel, normal, eye math executes before this observation hook.
    v=v[:v.rindex("}")] + "\ngl_Position=probeTriangle>0?vec4(vec2[3](vec2(-.5,-.5),vec2(.5,-.5),vec2(0.,1.))[gl_VertexID],0.,1.):vec4(0.,0.,0.,1.);gl_PointSize=1.;\n}\n"
    f=includes(src["sourceF"],["fog_pars_fragment","tonemapping_fragment","colorspace_fragment","fog_fragment"])
    f=re.sub(r"\bvarying\b","in",f);f=f.replace("texture2D","texture").replace("gl_FragColor","oracleColor")
    f=f[:f.rindex("}")]+"\noracleCoat=coat;float observedInk=0.;\n#ifndef USE_INSTANCING\n if(coat.a<-.5 && coat.a>-1.5) observedInk=texture(plateFont,panel).a;\n#endif\noraclePanel=vec4(panel,observedInk,1.);oracleWorld=vec4(eye+cameraPosition,1.);\n}\n"
    frag_header="\nuniform vec3 cameraPosition;layout(location=0) out vec4 oracleColor;layout(location=1) out vec4 oracleCoat;layout(location=2) out vec4 oraclePanel;layout(location=3) out vec4 oracleWorld;\n"
    def shader(kind,s):
        handle=bind(GL,"glCreateShader",U,U)(kind)
        data=S(s.encode());bind(GL,"glShaderSource",None,U,I,P,P)(handle,1,C.byref(data),None)
        bind(GL,"glCompileShader",None,U)(handle)
        status=I();bind(GL,"glGetShaderiv",None,U,U,P)(handle,0x8B81,C.byref(status))
        if not status.value:
            log=C.create_string_buffer(8192);bind(GL,"glGetShaderInfoLog",None,U,I,P,P)(handle,len(log),None,log);raise RuntimeError(log.value.decode())
        return handle
    vs=shader(0x8B31,prologue+builtins+v);fs=shader(0x8B30,prologue+frag_header+f)
    program=bind(GL,"glCreateProgram",U)()
    attach=bind(GL,"glAttachShader",None,U,U);attach(program,vs);attach(program,fs)
    bind(GL,"glLinkProgram",None,U)(program);status=I();bind(GL,"glGetProgramiv",None,U,U,P)(program,0x8B82,C.byref(status))
    if not status.value:
        log=C.create_string_buffer(8192);bind(GL,"glGetProgramInfoLog",None,U,I,P,P)(program,len(log),None,log);raise RuntimeError(log.value.decode())
    return program
programs=[shader_program(False),shader_program(True)]
use=bind(GL,"glUseProgram",None,U)
loc=bind(GL,"glGetUniformLocation",I,U,S)
attr=bind(GL,"glGetAttribLocation",I,U,S)
uniform1=bind(GL,"glUniform1f",None,I,F)
uniform3=bind(GL,"glUniform3fv",None,I,I,P)
uniform2=bind(GL,"glUniform2fv",None,I,I,P)
matrix=bind(GL,"glUniformMatrix4fv",None,I,I,B,P)
v3=bind(GL,"glVertexAttrib3f",None,U,F,F,F)
v4=bind(GL,"glVertexAttrib4f",None,U,F,F,F,F)
readbuf=bind(GL,"glReadBuffer",None,U)
draw=bind(GL,"glDrawArrays",None,U,I,I)
read=bind(GL,"glReadPixels",None,I,I,I,I,U,U,P)
clear=bind(GL,"glClearBufferfv",None,U,I,P)
out=[]
buf=U();bind(GL,"glGenBuffers",None,I,P)(1,C.byref(buf))
bind(GL,"glBindBuffer",None,U,U)(0x8892,buf)
buffer_data=bind(GL,"glBufferData",None,U,C.c_ssize_t,P,U)
ptr=bind(GL,"glVertexAttribPointer",None,U,I,U,B,I,P)
enable=bind(GL,"glEnableVertexAttribArray",None,U)
uniform1i=bind(GL,"glUniform1i",None,I,I)
for case in src["cases"]:
    mode=case["mode"];assert mode in (0,1)
    p=programs[mode];use(p)
    for name,value in [("modelMatrix",case["model"]),("instanceMatrix",case["instance"])]:
        location=loc(p,name.encode())
        if location>=0:matrix(location,1,0,floats(value))
    for name,value in [("cameraPosition",case["eyeBrake"][:3]),("paintColor",case["paint"]),("rimColor",case["rim"])]:
        location=loc(p,name.encode())
        if location>=0:uniform3(location,1,floats(value))
    for name,value in [("braking",case["eyeBrake"][3]),("plateLength",case["length"]),("stripe",0),("submerged",0),("detail",0),("passRoad",0),("abyss",0),("inked",0),("paneRain",0)]:
        location=loc(p,name.encode())
        if location>=0:uniform1(location,value)
    location=loc(p,b"coverage")
    if location>=0:uniform2(location,1,floats([0,1]))
    location=loc(p,b"signs")
    if location>=0:bind(GL,"glUniform1fv",None,I,I,P)(location,8,floats(case["slots"]))
    verts=case["vertices"]; assert len(verts) in (1,3)
    location=loc(p,b"probeTriangle");uniform1i(location,int(len(verts)==3))
    raw=floats([f for row in verts for f in row]); buffer_data(0x8892,C.sizeof(raw),raw,0x88E8)
    for name,size,start in [(b"position",3,0),(b"normal",3,12),(b"finish",4,24)]:
        index=attr(p,name);assert index>=0;enable(index);ptr(index,size,0x1406,0,40,P(start))
    for i in range(4):clear(0x1800,i,floats([-999,-999,-999,-999]))
    draw(0 if len(verts)==1 else 4,0,len(verts))
    actual=[]
    for i in range(4):
        data=(F*4)();readbuf(0x8CE0+i);read(0,0,1,1,0x1908,0x1406,data)
        result=list(data);assert all(math.isfinite(x) and abs(x)<100 for x in result),(case["name"],i,result)
        actual.append(result)
    assert getError()==0
    assert actual[0][3]==1,case["name"]
    out.append(dict(case,color=actual[0],coat=actual[1],panel=actual[2],world=actual[3]))
assert any(x["category"]=="glyph-interior" and x["color"][0]<.95 for x in out), "actual sampled glyph ink"
assert len([x for x in out if x["category"]=="mixed.paint.factory"])==40
result={"schema":1,"renderer":renderer,"gles":version,"sourceTree":src["sourceTree"],"sourceVertexSHA256":src["sourceVertexSHA256"],
        "sourceFragmentSHA256":src["sourceFragmentSHA256"],"alphaSHA256":src["alphaSHA256"],"cases":out,"plates":src["plates"]}
with (root/"oracle.json").open("x",encoding="utf-8") as file:json.dump(result,file,separators=(",",":"),allow_nan=False);file.write("\n")
print("LEGACY_FLEET_ACTUAL_GLES_PASS",json.dumps({"renderer":renderer,"version":version,"cases":len(out),"outputs":4*len(out),
      "glyphInkCases":sum(x["category"]=="glyph-interior" and x["color"][0]<.95 for x in out)}))
