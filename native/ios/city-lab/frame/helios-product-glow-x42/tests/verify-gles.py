"""Actual original Three GLSL vertex shader transform-feedback witness.
No approximate CPU source surrogate; no Apple Metal or phone claim."""
from pathlib import Path
import ctypes as C, gzip, hashlib, importlib.util, json, struct, sys
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parents[1]
WORLD=HERE.parent.parent/'world'
spec=importlib.util.spec_from_file_location('original_gles',WORLD/'vehicle-traffic-material-metal/verify-gles.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
gl,I,U,F,P,S=m.gl,m.I,m.U,m.F,m.P,m.S
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=(HERE/'BuildingGlow.native.bin').read_bytes()
assert sha(raw)=='e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764'
vs=(HERE/'glow.vertex.glsl').read_text();fs=(HERE/'glow.fragment.glsl').read_text()
assert sha(vs.encode())=='2d27a3c556fc92900d34dc420427c5cd52f0a98696c751d3997752fd8f05a163'
assert sha(fs.encode())=='cfe0770a44eace10149f3b4139f7a2a8d02b4921f4be2834c5534284bfd197ec'
witness=gzip.decompress((HERE/'SourceGlowViews.v1.json.gz').read_bytes())
assert sha(witness)=='59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93'
views=json.loads(witness)['views']
m.init()
print('X42_SOURCE_GLES', m.string(0x1f02), m.string(0x1f01),flush=True)

def compile_program(vertex,fragment):
    p=gl('CreateProgram',U)()
    pref='#version 300 es\nprecision highp float;precision highp int;\n'
    v=pref+'''#define attribute in
#define varying out
layout(location=0) in vec3 position;
uniform mat4 viewMatrix,projectionMatrix;
uniform vec3 cameraPosition;
#define main sourceMain
'''+vertex+'''
#undef main
out vec4 capturedClip,capturedShadeSize;
void main(){sourceMain();capturedClip=gl_Position;capturedShadeSize=vec4(hue,gl_PointSize);}
'''
    f=pref+'#define varying in\nout vec4 result;\n#define gl_FragColor result\n'+fragment
    for stage,text in [(0x8b31,v),(0x8b30,f)]:
        sh=m.shader(stage,text);gl('AttachShader',None,U,U)(p,sh);gl('DeleteShader',None,U)(sh)
    names=(S*2)(b'capturedClip',b'capturedShadeSize')
    gl('TransformFeedbackVaryings',None,U,I,P,U)(p,2,names,0x8c8c)
    gl('LinkProgram',None,U)(p);ok=I();gl('GetProgramiv',None,U,U,P)(p,0x8b82,C.byref(ok))
    if not ok.value:
        err=C.create_string_buffer(8192);gl('GetProgramInfoLog',None,U,I,P,P)(p,len(err),None,err);raise RuntimeError(err.value.decode())
    return p
ref=compile_program(vs,fs)
mutants={}
for name,old,new in [('depth-bias','pos.z+=min(1.13,extent*.2);','pos.z-=min(1.13,extent*.2);'),
                     ('tint-square','hue=tint*tint*fade;','hue=tint*fade;'),
                     ('fade-reach','smoothstep(.21*reach,0.64*reach,d)','smoothstep(.21*reach,0.54*reach,d)')]:
    assert vs.count(old)==1,name
    mutants[name]=compile_program(vs.replace(old,new,1),fs)
vao=U();gl('GenVertexArrays',None,I,P)(1,C.byref(vao));gl('BindVertexArray',None,U)(vao)
buf=U();out=U();gl('GenBuffers',None,I,P)(1,C.byref(buf));gl('GenBuffers',None,I,P)(1,C.byref(out))
gl('BindBuffer',None,U,U)(0x8c8e,out);gl('BufferData',None,U,C.c_ssize_t,P,U)(0x8c8e,3943*32,None,0x88e9)
gl('BindBufferBase',None,U,U,U)(0x8c8e,0,out)
gl('Enable',None,U)(0x8c89) # rasterizer discard

def bind_points(program,row):
    ids=row['ids'];n=len(ids)
    data=b''.join(raw[24+20*i:24+20*(i+1)] for i in ids)
    gl('UseProgram',None,U)(program);loc=gl('GetUniformLocation',I,U,S)
    for k,q in [('viewMatrix',row['view']),('projectionMatrix',row['projection'])]:
        gl('UniformMatrix4fv',None,I,I,C.c_ubyte,P)(loc(program,k.encode()),1,0,(F*16)(*q))
    for k,q in [('cameraPosition',row['eye']),('resolution',row['resolution'])]:
        gl('Uniform%dfv'%len(q),None,I,I,P)(loc(program,k.encode()),1,(F*len(q))(*q))
    gl('Uniform1f',None,I,F)(loc(program,b'reach'),row['reach'])
    gl('BindBuffer',None,U,U)(0x8892,buf);gl('BufferData',None,U,C.c_ssize_t,P,U)(0x8892,len(data),data,0x88e4)
    for attr,width,t,normalized,offset in [('position',3,0x1406,0,0),('extent',1,0x1406,0,12),('tint',3,0x1401,1,16)]:
        a=gl('GetAttribLocation',I,U,S)(program,attr.encode());assert a>=0
        gl('EnableVertexAttribArray',None,U)(a);gl('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(a,width,t,normalized,20,offset)
    return n

def draw(program,row):
    n=bind_points(program,row)
    gl('BeginTransformFeedback',None,U)(0);gl('DrawArrays',None,U,I,I)(0,0,n);gl('EndTransformFeedback',None)()
    gl('BindBuffer',None,U,U)(0x8c8e,out)
    addr=gl('MapBufferRange',P,U,C.c_ssize_t,C.c_ssize_t,U)(0x8c8e,0,n*32,1);assert addr
    result=C.string_at(addr,n*32);assert gl('UnmapBuffer',C.c_ubyte,U)(0x8c8e)
    assert gl('GetError',U)()==0
    return result
# Full actual sequence: exact point order from prior qualified source
# selector, with actual rendering source uniforms as Float32.
full=bytearray();small=[];red={k:0 for k in mutants}
chosen={0,57,63,120,240,359,480,600,601,690,780,899,1001,1100,1201}
for j,row in enumerate(views):
    r=draw(ref,row);full.extend(r)
    if j in chosen:
        small.append((j,r))
        for name,p in mutants.items():
            b=draw(p,row);red[name]+=sum(r[i:i+32]!=b[i:i+32] for i in range(0,len(r),32))
assert len(full)==110186*32 and all(n>0 for n in red.values()),red
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.write_bytes(full)
packet=b'GLWTF1\0\0'+struct.pack('<I',len(small))+b''.join(struct.pack('<II',i,len(r))+r for i,r in small)
if len(sys.argv)>2:Path(sys.argv[2]).write_bytes(gzip.compress(packet,compresslevel=9,mtime=0))
print('X42_SOURCE_GLES_TF',len(views),len(full)//32,sha(full),'sample views',len(small),'sample sha',sha(packet),'negative point differences',red)

# Actually execute the untouched original fragment and source additive
# WebGL state in GLES, not just a successful shader compile/vertex probe.
gl('Disable',None,U)(0x8c89)
width,height=896,414
def handle(fn):
    x=U();gl(fn,None,I,P)(1,C.byref(x));return x.value
color=handle('GenTextures');gl('BindTexture',None,U,U)(0x0de1,color)
gl('TexStorage2D',None,U,I,U,I,I)(0x0de1,1,0x8c43,width,height) # SRGB8_ALPHA8
depth=handle('GenRenderbuffers');gl('BindRenderbuffer',None,U,U)(0x8d41,depth)
gl('RenderbufferStorage',None,U,U,I,I)(0x8d41,0x81a6,width,height)
fb=handle('GenFramebuffers');gl('BindFramebuffer',None,U,U)(0x8d40,fb)
gl('FramebufferTexture2D',None,U,U,U,U,I)(0x8d40,0x8ce0,0x0de1,color,0)
gl('FramebufferRenderbuffer',None,U,U,U,U)(0x8d40,0x8d00,0x8d41,depth)
assert gl('CheckFramebufferStatus',U,U)(0x8d40)==0x8cd5
gl('Viewport',None,I,I,I,I)(0,0,width,height)
gl('Enable',None,U)(0x0b71);gl('DepthFunc',None,U)(0x0203)
gl('Enable',None,U)(0x0be2);gl('BlendEquation',None,U)(0x8006);gl('BlendFuncSeparate',None,U,U,U,U)(0x0302,1,1,1)

def raster(row,repeats,clear_depth):
    gl('DepthMask',None,C.c_ubyte)(1);gl('ClearDepthf',None,F)(clear_depth)
    gl('ClearColor',None,F,F,F,F)(0,0,0,0);gl('Clear',None,U)(0x4000|0x100)
    gl('DepthMask',None,C.c_ubyte)(0)
    n=bind_points(ref,row)
    for _ in range(repeats):gl('DrawArrays',None,U,I,I)(0,0,n)
    out=(C.c_ubyte*(width*height*4))();gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,width,height,0x1908,0x1401,out)
    assert gl('GetError',U)()==0
    return bytes(out)
a=raster(views[0],1,1);b=raster(views[0],2,1);c=raster(views[0],1,0)
lit=sum(any(a[i:i+3]) for i in range(0,len(a),4))
brighter=sum(any(a[i+k]<b[i+k] for k in range(3)) for i in range(0,len(a),4))
assert lit>0 and brighter>0 and all(a[i+k]<=b[i+k] for i in range(0,len(a),4) for k in range(3)) and not any(c)
print("X42_SOURCE_GLES_RASTER",lit,brighter,"occluded all",len(c)//4,"source rgba SHA",sha(a))
