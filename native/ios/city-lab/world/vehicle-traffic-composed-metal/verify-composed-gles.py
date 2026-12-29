"""Actual original source GL + sRGB FBO, and candidate core math in GLES.
Not Apple Metal; generated reference is for a separate real Apple gate."""
import ctypes as C, importlib.util, json, sys, struct, hashlib, argparse
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'vehicle-traffic-material-metal'
spec=importlib.util.spec_from_file_location('trafficGl',OLD/'verify-gles.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
gl,I,U,F,P,S=m.gl,m.I,m.U,m.F,m.P,m.S
n=1024
def target(srgb):
    tex,fb,dep=U(),U(),U()
    gl('GenTextures',None,I,P)(1,C.byref(tex));gl('BindTexture',None,U,U)(0x0de1,tex.value)
    gl('TexStorage2D',None,U,I,U,I,I)(0x0de1,1,0x8c43 if srgb else 0x8058,n,n)
    gl('GenRenderbuffers',None,I,P)(1,C.byref(dep));gl('BindRenderbuffer',None,U,U)(0x8d41,dep.value)
    gl('RenderbufferStorage',None,U,U,I,I)(0x8d41,0x8cac,n,n)
    gl('GenFramebuffers',None,I,P)(1,C.byref(fb));gl('BindFramebuffer',None,U,U)(0x8d40,fb.value)
    gl('FramebufferTexture2D',None,U,U,U,U,I)(0x8d40,0x8ce0,0x0de1,tex.value,0)
    gl('FramebufferRenderbuffer',None,U,U,U,U)(0x8d40,0x8d00,0x8d41,dep.value)
    assert gl('CheckFramebufferStatus',U,U)(0x8d40)==0x8cd5
    param=I();gl('GetFramebufferAttachmentParameteriv',None,U,U,U,P)(0x8d40,0x8ce0,0x8210,C.byref(param))
    assert param.value==(0x8c40 if srgb else 0x2601)
    return fb.value
def traffic(program,buffers,models,test,palette):
    gl('UseProgram',None,U)(program);loc=gl('GetUniformLocation',I,U,S)
    def vector(name,values,n):
        addr=loc(program,name.encode())
        if addr>=0:
            flat=(F*len(values))(*values)
            if n==16:gl('UniformMatrix4fv',None,I,I,C.c_ubyte,P)(addr,1,0,flat)
            elif n==1:gl('Uniform1f',None,I,F)(addr,values[0])
            else:gl('Uniform%dfv'%n,None,I,I,P)(addr,len(values)//n,flat)
    for name,key in [('projectionMatrix','projection'),('viewMatrix','view'),('vp','vp')]:vector(name,test[key],16)
    for name,values in [('zenith',[.15,.22,.46]),('haze',[.71,.25,.49]),('accent',[.16,.90,.86]),('cameraPosition',test['eye']),('trafficPaint[0]',sum(palette,[]))]:vector(name,values,3)
    vector('reach',[test['reach']],1);vector('storm',[0,0,0,0],4);vector('abyss',[0],1)
    for k in (0,1):
        a,b=buffers[k];gl('BindBuffer',None,U,U)(0x8892,a);gl('BindBuffer',None,U,U)(0x8893,b)
        for ix,count,dtype,off in [(0,3,0x1406,0),(1,4,0x1401,12)]:
            gl('EnableVertexAttribArray',None,U)(ix);gl('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(ix,count,dtype,0,16,off)
        for row in test['rows']:
            if row['kind']!=k:continue
            vector('instanceMatrix',struct.unpack('<16f',struct.pack('<16I',*row['words'])),16)
            gl('DrawElements',None,U,I,U,P)(4,models[k]['indices'],0x1403,None)
    assert gl('GetError',U)()==0
def sentinel():
    v='#version 300 es\nvoid main(){vec2 p[6]=vec2[6](vec2(-1,-1),vec2(.25,-1),vec2(.25,1),vec2(-1,-1),vec2(.25,1),vec2(-1,1));gl_Position=vec4(p[gl_VertexID],-0.8,1.0);}'
    f='#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(.04,.44,.12,1);}'
    return m.program(v,f)
def main():
    arg=argparse.ArgumentParser();arg.add_argument('fixture',type=Path);arg.add_argument('cameras',type=Path);arg.add_argument('--save',type=Path);a=arg.parse_args()
    m.init();print(m.string(0x1f02),m.string(0x1f01))
    fixture=json.loads((a.fixture/'fixture.json').read_text());test=json.loads(a.cameras.read_text())['test']
    assert len(test['rows'])==35
    ref,cand=m.source_programs(a.fixture,(OLD/'TrafficMaterialCore.h').read_text(),None,False)
    buffers=[m.mesh_buffers(a.fixture,k) for k in (0,1)]
    sp=sentinel();fbo,linear=target(True),target(False)
    def draw(p,ordering='traffic',dst=fbo,wrong_depth=False):
        gl('BindFramebuffer',None,U,U)(0x8d40,dst);gl('Viewport',None,I,I,I,I)(0,0,n,n)
        gl('Enable',None,U)(0x0b71);gl('DepthMask',None,C.c_ubyte)(1);gl('DepthFunc',None,U)(0x0203);gl('Disable',None,U)(0x0bd0)
        gl('ClearColor',None,F,F,F,F)(0,0,0,0);gl('Clear',None,U)(0x4000|0x100)
        for action in (['block','traffic'] if ordering=='block-first' else ['traffic','block'] if ordering=='traffic-first' else [ordering]):
            if action=='traffic':
                if wrong_depth:gl('Disable',None,U)(0x0b71)
                traffic(p,buffers,fixture['models'],test,fixture['palette'])
            else:
                gl('UseProgram',None,U)(sp);gl('DrawArrays',None,U,I,I)(4,0,6)
        result=(C.c_ubyte*(n*n*4))();gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,n,n,0x1908,0x1401,result)
        assert gl('GetError',U)()==0
        return bytes(result)
    raw=draw(ref);base=draw(ref,'block-first');order=draw(ref,'traffic-first')
    assert base==order,'opaque depth order'
    covered=sum(raw[i+3]!=0 for i in range(0,len(raw),4))
    occluded=sum(raw[(y*n+x)*4+3]!=0 for y in range(n) for x in range(5*n//8))
    print("coverage and sentinel occluded",covered,occluded,flush=True)
    assert 400<covered<10000 and 0<occluded<covered
    srgb=draw(cand,'block-first');reverse=draw(cand,'traffic-first')
    assert srgb==reverse
    def changes(b):
        return sum(base[i:i+4]!=b[i:i+4] for i in range(0,len(base),4))
    d=changes(srgb);bad=changes(draw(cand,'block-first',wrong_depth=True));wrong_transfer=changes(draw(cand,'block-first',dst=linear))
    raw_linear=draw(cand,'traffic',dst=linear)
    actual_traffic_transfer=sum(raw[i+3] and raw[i:i+4]!=raw_linear[i:i+4] for i in range(0,len(raw),4))
    channel_swapped=sum(raw[i+3] and raw[i]!=raw[i+2] for i in range(0,len(raw),4))
    print('X30 traffic sRGB full source same-pass pixels',n*n,'traffic covered',covered,'occluded',occluded,
          'native precomposed differences',d,'wrong-depth mutant',bad,'wrong-target mutant',wrong_transfer, 'traffic transfer mutant',actual_traffic_transfer,'R/B swap mutant',channel_swapped)
    assert d<=16 and bad>=occluded//2 and wrong_transfer>=n*n//2 and actual_traffic_transfer>=covered*.8 and channel_swapped>=covered*.8
    if a.save:
        a.save.mkdir(exist_ok=False,parents=True)
        for name,b in [('traffic-only',raw),('block-first',base)]:
            (a.save/(name+'.rgba')).write_bytes(b);print(name,'SHA',hashlib.sha256(b).hexdigest())
if __name__=='__main__':main()
