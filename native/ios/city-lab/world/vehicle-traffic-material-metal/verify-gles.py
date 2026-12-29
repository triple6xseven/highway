"""Linux Mesa GLES3 qualification of the shared MSL/GLSL material math.
The original reference is the actual Three r187 ShaderMaterial, not a Python
reimplementation. The candidate runs the unchanged MSL include's functions
under GLES; this is NOT a Metal compiler, driver, runtime, or phone test."""
import argparse, ctypes as C, json, os, sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
if not __debug__:raise RuntimeError('qualification requires Python assertions')
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
os.environ.setdefault('MESA_SHADER_CACHE_DISABLE','true')
E=C.CDLL('libEGL.so.1'); G=C.CDLL('libGLESv2.so.2')
I,U,F,P,S=C.c_int,C.c_uint,C.c_float,C.c_void_p,C.c_char_p
def bind(lib,name,result,*args):
    f=getattr(lib,name); f.argtypes=args; f.restype=result; return f
def eint(*a):return (I*len(a))(*a)
def init():
    d=bind(E,'eglGetDisplay',P,P)(None)
    assert d and bind(E,'eglInitialize',U,P,P,P)(d,None,None)
    assert bind(E,'eglBindAPI',U,U)(0x30a0)
    cfg=P(); count=I()
    attrs=eint(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038)
    assert bind(E,'eglChooseConfig',U,P,P,P,I,P)(d,attrs,C.byref(cfg),1,C.byref(count)) and count.value==1
    s=bind(E,'eglCreatePbufferSurface',P,P,P,P)(d,cfg,eint(0x3057,96,0x3056,96,0x3038))
    ctx=bind(E,'eglCreateContext',P,P,P,P,P)(d,cfg,None,eint(0x3098,3,0x3038))
    assert ctx and s and bind(E,'eglMakeCurrent',U,P,P,P,P)(d,s,s,ctx)
def gl(name,result,*args):return bind(G,'gl'+name,result,*args)
def string(code):return gl('GetString',S,U)(code).decode()
def shader(stage,text):
    sh=gl('CreateShader',U,U)(stage)
    pp=(S*1)(text.encode())
    gl('ShaderSource',None,U,I,P,P)(sh,1,pp,None); gl('CompileShader',None,U)(sh)
    val=I(); gl('GetShaderiv',None,U,U,P)(sh,0x8b81,C.byref(val))
    if not val.value:
        e=C.create_string_buffer(16384);gl('GetShaderInfoLog',None,U,I,P,P)(sh,len(e),None,e);raise RuntimeError(e.value.decode())
    return sh
def program(v,f):
    p=gl('CreateProgram',U)()
    for stage,text in [(0x8b31,v),(0x8b30,f)]:
        sh=shader(stage,text);gl('AttachShader',None,U,U)(p,sh);gl('DeleteShader',None,U)(sh)
    gl('LinkProgram',None,U)(p);val=I();gl('GetProgramiv',None,U,U,P)(p,0x8b82,C.byref(val))
    if not val.value:
        e=C.create_string_buffer(16384);gl('GetProgramInfoLog',None,U,I,P,P)(p,len(e),None,e);raise RuntimeError(e.value.decode())
    return p
def source_programs(source,core,mutant,same_clip):
    prefix='#version 300 es\nprecision highp float; precision highp int;\n'
    vertex=prefix+'#define varying out\n#define attribute in\nlayout(location=0) in vec3 position; uniform mat4 projectionMatrix,viewMatrix,instanceMatrix,vp;\n'
    frag=prefix+'#define varying in\nout vec4 result;\n#define gl_FragColor result\nuniform vec3 cameraPosition;\n'
    refv=(source/'source.vert').read_text().replace('attribute vec4 tint;', 'layout(location=1) in vec4 tint;')
    ref=program(vertex+refv,frag+(source/'three-colors.glsl').read_text()+(source/'source.frag').read_text())
    stem='#define T3 vec3\n'+core+'\n'
    v=vertex+stem+"""
layout(location=1) in vec4 tint; uniform vec3 trafficPaint[6]; out vec3 v,paint; flat out float lamp;
void main(){
 v=(instanceMatrix*vec4(position,1)).xyz;
 gl_Position=vp*vec4(v,1);
 paint=trafficPaintInput(tint.rgb,tint.w,position.z,trafficPaint[int(instanceMatrix[0].w)],instanceMatrix[1].w);
 lamp=tint.w==1.?0.:tint.w;
}"""
    f=frag+stem+"""
in vec3 v,paint; flat in float lamp; uniform vec3 zenith,haze,accent; uniform vec4 storm;
uniform float reach,abyss;
void main(){
 vec3 n=normalize(cross(dFdx(v),dFdy(v)));
 result=vec4(trafficSurface(v,n,paint,lamp,cameraPosition,zenith,haze,accent,reach,storm.z,abyss),1);
}"""
    # Real compilable behavioral controls. GL lower-left screen derivative;
    # forgetting the Metal sign correction would appear as this negation.
    edits={'normal':('dFdy(v)','-dFdy(v)'), 'paint':('mode == 1.0 ? palette','mode == 9.0 ? palette'),
           'brake':('localZ > 0.0','localZ < 0.0'), 'glass':('lamp == 3.0','lamp == 9.0'),
           'fog':('mix(dry, wet, abyss)','dry'), 'transfer':('T3(trafficDecode(color.x), trafficDecode(color.y), trafficDecode(color.z))','color')}
    if same_clip:v=v.replace('vp*vec4(v,1)','projectionMatrix*viewMatrix*vec4(v,1)')
    if mutant:
        a,b=edits[mutant];assert a in v+f;v=v.replace(a,b);f=f.replace(a,b)
    return ref,program(v,f)
def makebuffer(target,data):
    name=U();gl('GenBuffers',None,I,P)(1,C.byref(name));gl('BindBuffer',None,U,U)(target,name)
    gl('BufferData',None,U,C.c_ssize_t,P,U)(target,len(data),data,0x88e4);return name.value
def mesh_buffers(source,kind):
    return makebuffer(0x8892,(source/f'model{kind}.vb').read_bytes()),makebuffer(0x8893,(source/f'model{kind}.ib').read_bytes())
def draw(program,buffers,model,sample,palette):
    gl('UseProgram',None,U)(program);loc=gl('GetUniformLocation',I,U,S)
    def vector(name,values,n):
        addr=loc(program,name.encode())
        if addr>=0:
            flat=(F*len(values))(*values)
            if n==16:gl('UniformMatrix4fv',None,I,I,C.c_ubyte,P)(addr,1,0,flat)
            elif n==1:gl('Uniform1f',None,I,F)(addr,values[0])
            else:gl('Uniform%dfv'%n,None,I,I,P)(addr,len(values)//n,flat)
    for n,k in [('projectionMatrix','projection'),('viewMatrix','view'),('vp','vp'),('instanceMatrix','model')]:vector(n,sample[k],16)
    for n,v in [('zenith',[.15,.22,.46]),('haze',[.71,.25,.49]),('accent',[.16,.90,.86]),('cameraPosition',sample['eye']),('trafficPaint[0]',sum(palette,[]))]:vector(n,v,3)
    vector('reach',[sample['reach']],1);vector('storm',[0,0,sample['storm'],0],4);vector('abyss',[sample['abyss']],1)
    gl('BindBuffer',None,U,U)(0x8892,buffers[0]);gl('BindBuffer',None,U,U)(0x8893,buffers[1])
    for ix,n,t,off in [(0,3,0x1406,0),(1,4,0x1401,12)]:
        gl('EnableVertexAttribArray',None,U)(ix);gl('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(ix,n,t,0,16,off)
    gl('Clear',None,U)(0x4000|0x100);gl('DrawElements',None,U,I,U,P)(4,model['indices'],0x1403,None)
    result=(C.c_ubyte*(96*96*4))();gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,96,96,0x1908,0x1401,result)
    assert gl('GetError',U)()==0
    return bytes(result)
def check(path,mutant,same_clip,save):
    data=json.loads((path/'fixture.json').read_text())
    ref,candidate=source_programs(path,(HERE/'TrafficMaterialCore.h').read_text(),mutant,same_clip)
    gl('Viewport',None,I,I,I,I)(0,0,96,96);gl('Enable',None,U)(0x0b71);gl('DepthFunc',None,U)(0x0203)
    gl('ClearColor',None,F,F,F,F)(0,0,0,0);gl('Disable',None,U)(0x0bd0)
    buffers=[mesh_buffers(path,i) for i in [0,1]]
    total=edges=exact=bad=worst=0
    if save:save.mkdir(exist_ok=False,parents=True)
    for index,s in enumerate(data['samples']):
        args=buffers[s['kind']],data['models'][s['kind']],s,data['palette']
        a=draw(ref,*args);b=draw(candidate,*args);covered=0
        if save:(save/(str(index)+'.rgba')).write_bytes(a)
        for i in range(0,len(a),4):
            if a[i+3]!=b[i+3]: edges+=1;continue
            if not a[i+3]:continue
            covered+=1
            d=max(abs(a[i+j]-b[i+j]) for j in (0,1,2))
            exact+=d==0;bad+=d>1;worst=max(worst,d)
        assert covered>55;total+=covered
    print('mutant=%s draws=%d shared_covered_pixels=%d exact=%d unequal_coverage=%d delta_gt_1=%d max_u8_delta=%d'%(mutant,len(data['samples']),total,exact,edges,bad,worst),flush=True)
    # Distinct native precomposed clip matrix versus two GL multiplications
    # can move a boundary between neighboring triangles by a subpixel.
    assert edges==0 and (exact==total if same_clip else bad<=16 and exact>=.995*total)
if __name__=='__main__':
    args=argparse.ArgumentParser();args.add_argument('--mutant',choices=['normal','paint','brake','glass','fog','transfer']);args.add_argument('--same-clip',action='store_true');args.add_argument('--save-source',type=Path);args.add_argument('fixture',type=Path);a=args.parse_args()
    init();print(string(0x1f02),string(0x1f01),flush=True);check(a.fixture,a.mutant,a.same_clip,a.save_source)
