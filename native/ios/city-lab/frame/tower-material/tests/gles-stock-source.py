#!/usr/bin/env python3
"""Original pinned fragment execution on actual source triangles, software EGL/GLES.
No browser or iPhone claim. LOD0 sampling on exact source-generated host atlas.
"""
import ctypes as C, hashlib, json, math, os, struct, sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
PACK=HERE.parent.parent/'tower-pack'
OUT=Path(sys.argv[1]); assert len(sys.argv)==2
sha=lambda b:hashlib.sha256(b).hexdigest()
manifest=json.loads((PACK/'TowerManifest.json').read_bytes())
receipt=json.loads((OUT/'material-receipt.json').read_bytes())
vertex=(PACK/'TowerFacadeVertex.glsl').read_text(); frag=(PACK/'TowerFacadeFragment.glsl').read_text(); chunk=(OUT/'colorspace.glsl').read_text()
assert sha(vertex.encode())==receipt['vertexShaderSHA256']==manifest['material']['vertexShaderSHA256']
assert sha(frag.encode())==receipt['fragmentShaderSHA256']==manifest['material']['fragmentShaderSHA256']
assert sha(chunk.encode())==receipt['colorChunkSHA256']
for expression in ['kind=tint.w;','streetUV=local.xz;','paint=tint.rgb/255.;','v=(modelMatrix*local).xyz;','tile=vec2((corner==1||corner==2)?1.:0.,corner>1?1.:0.);']:
    assert expression in vertex, expression
# Exact relevant highp ShaderMaterial prefix from actual Three r187;
# source original fragment remains byte-identical (including GLSL macros).
prefix=(OUT/'three-fragment-prefix.glsl').read_text();assert sha(prefix.encode())==receipt['threePrefixSHA256']
assert 'precision highp sampler2D;' in prefix
base='#version 300 es\n'+prefix+chunk+'\n'
source=base+frag
# Separate diagnostic program captures actual derivative/interpolant lanes.
# Require its real color equals the original-only program at each sample.
assert frag.count('vec3 color=paint;')==1
assert frag.count('vec2 inkAA=.001+.51*fwidth(uv);')==1
assert frag.count('gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));')==1
instrument=frag.replace('vec3 color=paint;','vec3 color=paint; vec2 probeInkAA=vec2(0.); vec4 texProbe=vec4(0.);vec2 uvProbe=vec2(0.);').replace('vec2 inkAA=.001+.51*fwidth(uv);','vec2 inkAA=.001+.51*fwidth(uv); probeInkAA=inkAA;').replace('gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));','gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));\nprobeA=vec4(v,kind);probeB=vec4(n,dist);probeC=vec4(tile,rim,wall.x);probeD=vec4(fwidth(wall),probeInkAA);probeE=vec4(paint,wall.y);probeF=texProbe;probeG=vec4(uvProbe,0.,0.);')
for expression,name,uv in [('color*=light+.19*texture2D(rough,wall/24.).g;','rough','wall/24.'),('color=texture2D(stores,panel).rgb;','stores','panel'),('color=texture2D(adverts,panel).rgb;','adverts','panel')]:
    assert instrument.count(expression)==1
    instrument=instrument.replace(expression,expression+f' texProbe=texture2D({name},{uv});uvProbe={uv};')
instrument=base+''.join(f'layout(location={i}) out vec4 probe{name};\n' for i,name in enumerate('ABCDEFG',1))+instrument
# Exact source vertex inputs from actual pack, source corner ordinal already
# validated by tower pack. Orthographic test clip positions only replace the
# production projection; this is actual material execution, not scene draw.
vs='''#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec4 tint;
layout(location=2) in vec2 packedTile;
layout(location=3) in vec2 testClip;
out vec3 v,paint;
out vec2 streetUV,tile;
flat out float kind;
void main(){vec4 local=vec4(position,1.);kind=tint.w;v=local.xyz;streetUV=local.xz;tile=packedTile;paint=tint.rgb/255.;gl_Position=vec4(testClip,0.,1.);}
'''
# No system installs needed; surfaceless Mesa is a real GLES execution host.
os.environ.setdefault('EGL_PLATFORM','surfaceless');os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
e=C.CDLL('libEGL.so.1'); g=C.CDLL('libGLESv2.so.2')
I,U,P,F=C.c_int,C.c_uint,C.c_void_p,C.c_float
PI,PU,PF=C.POINTER(I),C.POINTER(U),C.POINTER(F)
def fn(lib,name,ret,*args):
    f=getattr(lib,name);f.restype=ret;f.argtypes=list(args);return f
get=fn(e,'eglGetProcAddress',P,C.c_char_p)
platform=C.CFUNCTYPE(P,U,P,PI)(get(b'eglGetPlatformDisplayEXT'));d=platform(0x31DD,None,None)
a,b=I(),I();assert d and fn(e,'eglInitialize',U,P,PI,PI)(d,C.byref(a),C.byref(b))
assert fn(e,'eglBindAPI',U,U)(0x30A0)
config=P();count=I();attrs=(I*13)(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
assert fn(e,'eglChooseConfig',U,P,PI,C.POINTER(P),I,PI)(d,attrs,C.byref(config),1,C.byref(count)) and count.value==1
surface=fn(e,'eglCreatePbufferSurface',P,P,P,PI)(d,config,(I*5)(0x3057,64,0x3056,64,0x3038));context=fn(e,'eglCreateContext',P,P,P,P,PI)(d,config,None,(I*3)(0x3098,3,0x3038));assert surface and context
assert fn(e,'eglMakeCurrent',U,P,P,P,P)(d,surface,surface,context)
s=fn(g,'glGetString',C.c_char_p,U);profile={'vendor':s(0x1F00).decode(),'renderer':s(0x1F01).decode(),'version':s(0x1F02).decode(),'shading':s(0x8B8C).decode()};print('GLES_PROFILE',profile)
glInt=fn(g,'glGetIntegerv',None,U,PI);maxdraw=I();glInt(0x8824,C.byref(maxdraw));assert maxdraw.value>=8
createShader=fn(g,'glCreateShader',U,U);shaderSource=fn(g,'glShaderSource',None,U,I,C.POINTER(C.c_char_p),PI);compileShader=fn(g,'glCompileShader',None,U);getShaderiv=fn(g,'glGetShaderiv',None,U,U,PI);getShaderInfoLog=fn(g,'glGetShaderInfoLog',None,U,I,PI,P)
createProgram=fn(g,'glCreateProgram',U);attachShader=fn(g,'glAttachShader',None,U,U);linkProgram=fn(g,'glLinkProgram',None,U);getProgramiv=fn(g,'glGetProgramiv',None,U,U,PI);getProgramInfoLog=fn(g,'glGetProgramInfoLog',None,U,I,PI,P)
status=I()
def shader(kind,src):
    handle=createShader(kind);raw=src.encode();ptr=C.c_char_p(raw);shaderSource(handle,1,C.byref(ptr),None);compileShader(handle);getShaderiv(handle,0x8B81,C.byref(status))
    if not status.value:
        log=C.create_string_buffer(16384);getShaderInfoLog(handle,len(log),None,log);raise RuntimeError(log.value.decode())
    return handle
vert=shader(0x8B31,vs)
def program(src):
    p=createProgram();attachShader(p,vert);attachShader(p,shader(0x8B30,src));linkProgram(p);getProgramiv(p,0x8B82,C.byref(status))
    if not status.value:
        log=C.create_string_buffer(16384);getProgramInfoLog(p,len(log),None,log);raise RuntimeError(log.value.decode())
    return p
original,observed=program(source),program(instrument)
useProgram=fn(g,'glUseProgram',None,U);getUniform=fn(g,'glGetUniformLocation',I,U,C.c_char_p)
uniform1i=fn(g,'glUniform1i',None,I,I);uniform1f=fn(g,'glUniform1f',None,I,F);uniform3f=fn(g,'glUniform3f',None,I,F,F,F);uniform4f=fn(g,'glUniform4f',None,I,F,F,F,F)
# Source dry near-distance region: no weather, haze-distance blend or
# dissolve. Fixed synthetic uniforms intentionally isolate the source finish.
ENV={'clock':17.,'reach':500.,'horizonRange':500.,'abyss':0.,'storm':[0.,0.,0.,0.],'squall':[0.,0.,0.,0.],'zenith':[.11,.16,.35],'haze':[.35,.2,.43],'accent':[.95,.3,.78]}
for p in (original,observed):
    useProgram(p)
    for key,v in ENV.items():
        at=getUniform(p,key.encode());assert at>=0,(key,at)
        {0:uniform1f,3:uniform3f,4:uniform4f}[len(v) if isinstance(v,list) else 0](at,*(v if isinstance(v,list) else [v]))
    for i,k in enumerate(['rough','adverts','stores','passes','tideMap']):
        at=getUniform(p,k.encode());assert at>=0,k;uniform1i(at,i)
genTextures=fn(g,'glGenTextures',None,I,PU);activeTexture=fn(g,'glActiveTexture',None,U);bindTexture=fn(g,'glBindTexture',None,U,U);texImage=fn(g,'glTexImage2D',None,U,I,I,I,I,I,U,U,P);texParameteri=fn(g,'glTexParameteri',None,U,U,I)
textures=(U*3)();genTextures(3,textures)
for i,t in enumerate(receipt['textures']):
    pixels=(OUT/(t['id']+'.rgba')).read_bytes();assert sha(pixels)==t['canonicalSHA256'] and len(pixels)==t['byteCount']
    activeTexture(0x84C0+i);bindTexture(0x0DE1,textures[i]);texImage(0x0DE1,0,0x8058,t['width'],t['height'],0,0x1908,0x1401,pixels)
    # Explicit LOD0 source-formula test. Source's mip/anisotropy remains a
    # separate future GPU gate, not silently approximated as qualified.
    for param,val in [(0x2801,0x2601),(0x2800,0x2601),(0x2802,0x2901 if t['wrap']=='repeat' else 0x812F),(0x2803,0x2901 if t['wrap']=='repeat' else 0x812F)]:texParameteri(0x0DE1,param,val)
genFrame=fn(g,'glGenFramebuffers',None,I,PU);bindFrame=fn(g,'glBindFramebuffer',None,U,U);attach=fn(g,'glFramebufferTexture2D',None,U,U,U,U,I);drawBuffers=fn(g,'glDrawBuffers',None,I,PU);checkFrame=fn(g,'glCheckFramebufferStatus',U,U)
fbo=U();genFrame(1,C.byref(fbo));bindFrame(0x8D40,fbo.value);outs=(U*8)();genTextures(8,outs)
activeTexture(0x84C0+5)
for i,tex in enumerate(outs):
    bindTexture(0x0DE1,tex);texImage(0x0DE1,0,0x8814,64,64,0,0x1908,0x1406,None);attach(0x8D40,0x8CE0+i,0x0DE1,tex,0)
attachments=(U*8)(*[0x8CE0+i for i in range(8)]);drawBuffers(8,attachments);assert checkFrame(0x8D40)==0x8CD5,hex(checkFrame(0x8D40))
viewport=fn(g,'glViewport',None,I,I,I,I);viewport(0,0,64,64)
genVAO=fn(g,'glGenVertexArrays',None,I,PU);bindVAO=fn(g,'glBindVertexArray',None,U);vao=U();genVAO(1,C.byref(vao));bindVAO(vao.value)
genBuffer=fn(g,'glGenBuffers',None,I,PU);bindBuffer=fn(g,'glBindBuffer',None,U,U);bufferData=fn(g,'glBufferData',None,U,C.c_ssize_t,P,U);enable=fn(g,'glEnableVertexAttribArray',None,U);pointer=fn(g,'glVertexAttribPointer',None,U,I,U,C.c_ubyte,I,P);b=U();genBuffer(1,C.byref(b));bindBuffer(0x8892,b.value)
for i,n,offset in [(0,3,0),(1,4,12),(2,2,28),(3,2,36)]:enable(i);pointer(i,n,0x1406,0,44,P(offset))
draw=fn(g,'glDrawArrays',None,U,I,I);readBuffer=fn(g,'glReadBuffer',None,U);readPixels=fn(g,'glReadPixels',None,I,I,I,I,U,U,P);error=fn(g,'glGetError',U)
# Three distinct actual interior pixel centroids per original triangle.
SAMPLES=[(20,20),(12,30),(30,12)]
def read(i):
    readBuffer(0x8CE0+i);arr=(F*4)();out=[]
    for x,y in SAMPLES:readPixels(x,y,1,1,0x1908,0x1406,arr);out.append(list(arr))
    return out

def point(a,b,c,weights):return [a[i]*weights[0]+b[i]*weights[1]+c[i]*weights[2] for i in range(len(a))]
def sub(a,b):return [x-y for x,y in zip(a,b)]
def cross(a,b):return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
def unit(a):
    n=math.sqrt(sum(i*i for i in a));assert n>1e-8;return [i/n for i in a]
vertices=(PACK/'TowerVertices.bin').read_bytes();indices=(PACK/'TowerIndices.bin').read_bytes();assert sha(vertices)==manifest['vertexSHA256'] and sha(indices)==manifest['indexSHA256']
rows=[];counts={};max_program_error=0.;max_world_error=0.;max_normal_error=0.
for tower in manifest['towers']:
    for ordinal in range(0,tower['indexCount'],3):
        ids=struct.unpack_from('<3H',indices,tower['indexOffset']+ordinal*2);pts=[struct.unpack_from('<3f4B2f',vertices,tower['vertexOffset']+i*24) for i in ids]
        k=pts[0][6];assert all(p[6]==k for p in pts) and k in receipt['kinds']
        pos=[p[:3] for p in pts];normal=unit(cross(sub(pos[1],pos[0]),sub(pos[2],pos[0])));tangent=unit(sub(pos[1],pos[0]));center=point(*pos,[1/3]*3);camera=[center[i]+normal[i]*8+tangent[i]*2 for i in range(3)]
        # Single winding, no cull. This witnesses source normal = cross of
        # screen derivatives in the lower-left GLES convention.
        data=[v for p,clip in zip(pts,[(-.875,-.875),(.875,-.875),(-.875,.875)]) for v in [*p,*clip]]
        arr=(F*len(data))(*data);bufferData(0x8892,C.sizeof(arr),arr,0x88E0)
        drawBuffers(1,attachments);useProgram(original);uniform3f(getUniform(original,b'cameraPosition'),*camera);draw(4,0,3);ref=read(0)
        drawBuffers(8,attachments);useProgram(observed);uniform3f(getUniform(observed,b'cameraPosition'),*camera);draw(4,0,3);lanes=[read(i) for i in range(8)]
        for j,(sx,sy) in enumerate(SAMPLES):
            outputs=[l[j] for l in lanes];rgb,a,b,c,aa,paint,tex,texUV=outputs
            assert all(math.isfinite(x) for l in outputs for x in l);assert a[3]==k and rgb[3]==1.0 and b[3]<ENV['reach']*.22
            diff=max(abs(x-y) for x,y in zip(ref[j],rgb));max_program_error=max(max_program_error,diff);assert diff<2e-6,(tower['serial'],ordinal,j,k,diff)
            bx=(sx+.5-4)/56;by=(sy+.5-4)/56;weights=[1-bx-by,bx,by];expected=point(*pos,weights)
            world_error=max(abs(x-y) for x,y in zip(a[:3],expected));max_world_error=max(max_world_error,world_error);assert world_error<.00015,(tower['serial'],ordinal,j,world_error)
            # Thin trim at large world coordinates has source Float32 derivative
            # cancellation. Bound the observed normal by per-axis input
            # rounding, and use actual source normal as the scalar input.
            dx=[x/56 for x in sub(pos[1],pos[0])];dy=[x/56 for x in sub(pos[2],pos[0])]
            norm=lambda v:math.sqrt(sum(x*x for x in v))
            eps=norm([4*2**(math.floor(math.log2(max(1.,*(abs(p[i]) for p in pos))))-23) for i in range(3)])
            bound=2*(norm(dx)*eps+norm(dy)*eps+eps*eps)/norm(cross(dx,dy))
            normal_error=norm(sub(normal,b[:3]));max_normal_error=max(max_normal_error,normal_error)
            assert normal_error<bound and sum(x*y for x,y in zip(normal,b[:3]))>.99,(ordinal,normal,b[:3],bound)
            uv=point(*(p[7:9] for p in pts),weights);assert max(abs(x-y) for x,y in zip(uv,c[:2]))<.00002
            rows.append({'serial':tower['serial'],'ordinal':ordinal,'pixel':[sx,sy],'kind':k,'position':a[:3],'normal':b[:3],'distance':b[3],'tile':c[:2],'rim':c[2],'wall':[c[3],paint[3]],'wallAA':aa[:2],'inkAA':aa[2:],'paint':paint[:3],'camera':camera,'textureRGBA':tex,'textureUV':texUV[:2],'expected':ref[j]})
            counts[k]=counts.get(k,0)+1
gl_error=error();assert gl_error==0,hex(gl_error);assert set(counts)==set(receipt['kinds']) and len(rows)==3234
(OUT/'gles-probes.json').write_text(json.dumps({'profile':profile,'sourceShader':receipt['fragmentShaderSHA256'],'uniforms':ENV,'rows':rows},separators=(',',':')))
print('CITY_TOWER_STOCK_GLES_PASS',json.dumps({'triangles':len(rows)//3,'samples':len(rows),'kinds':counts,'originalVsInstrumentMax':max_program_error,'geometryMaxMetres':max_world_error,'geometryNormalMax':max_normal_error,'profile':profile,'explicitLOD0':True,'nativeMetalClaim':False}))
