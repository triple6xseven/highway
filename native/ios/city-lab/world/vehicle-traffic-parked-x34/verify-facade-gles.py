"""Actual full pinned Three source facade shader vs restricted portable MSL
core on Mesa GLES + sRGB color/Depth32Float. Not Apple Metal or phone FPS."""
import ctypes as C,importlib.util,sys,json,struct,hashlib,math
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
s=importlib.util.spec_from_file_location('traffic_gl',HERE.parent/'vehicle-traffic-material-metal/verify-gles.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
gl,I,U,F,P,S=m.gl,m.I,m.U,m.F,m.P,m.S
s=importlib.util.spec_from_file_location('composed_gl',HERE.parent/'vehicle-traffic-composed-metal/verify-composed-gles.py');shared=importlib.util.module_from_spec(s);s.loader.exec_module(shared)
def sha(b):return hashlib.sha256(b).hexdigest()
def words(a):return struct.unpack('<16f',struct.pack('<16I',*a))
def mul(a,b):return [sum(a[k*4+i]*b[j*4+k] for k in range(4)) for j in range(4) for i in range(4)]
def unit(a):n=math.sqrt(sum(x*x for x in a));return [x/n for x in a]
def cross(a,b):return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def camera(model,d):
    p=list(model[12:15]);back=unit([.57,.35,.74]);eye=[p[i]+d*back[i] for i in range(3)];r=unit(cross([0,1,0],back));u=cross(back,r)
    view=[r[0],u[0],back[0],0,r[1],u[1],back[1],0,r[2],u[2],back[2],0,-dot(r,eye),-dot(u,eye),-dot(back,eye),1]
    near=.1;far=1000;proj=[1/3,0,0,0,0,1/3,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1]
    return eye,view,proj,mul(proj,view)
def main():
    assert len(sys.argv)==7,'parked pack, witness, original shader directory, original advanced witness, original clear material witness, Three package root'
    pack,witness,shaders,advanced,material,three=map(Path,sys.argv[1:]);data=pack.read_bytes();w=json.loads(witness.read_text());a=json.loads(advanced.read_text());ma=json.loads(material.read_text())
    assert sha(data)==w['packSHA'];origv=(shaders/'original.vert.glsl').read_text();origf=(shaders/'original.frag.glsl').read_text();assert sha(origv.encode())==w['vertexSHA'] and sha(origf.encode())==w['fragmentSHA']
    color=(three/'src/renderers/shaders/ShaderChunk/colorspace_pars_fragment.glsl.js').read_text().split('`')[1]
    m.init();print(m.string(0x1f02),m.string(0x1f01),flush=True)
    prefix='#version 300 es\nprecision highp float; precision highp int;\n'
    vs=prefix+'#define varying out\n#define attribute in\n#define USE_INSTANCING\nlayout(location=0) in vec3 position; uniform mat4 projectionMatrix,viewMatrix,modelMatrix,instanceMatrix,vp;\n'
    fs=prefix+'#define varying in\n#define texture2D texture\nout vec4 result;\n#define gl_FragColor result\nuniform vec3 cameraPosition;\n'
    ref=m.program(vs+origv.replace('attribute vec4 tint;','layout(location=1) in vec4 tint;'),fs+color+origf)
    core=(HERE/'ParkedMaterialCore.h').read_text();cv=vs+'''layout(location=1) in vec4 tint;out vec3 v,paint;flat out float kind;
    void main(){v=(instanceMatrix*vec4(position,1)).xyz;paint=tint.rgb/255.;kind=tint.w;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}'''
    cf=fs+'#define P2 vec2\n#define P3 vec3\n'+core+'''\nin vec3 v,paint;flat in float kind;uniform vec3 zenith,haze,accent;uniform float clock,reach,horizonRange;
    void main(){float d=length(v-cameraPosition),cutoff=kind<1.5?reach:.88*reach;if(parkedDissolve(d,cutoff,gl_FragCoord.xy))discard;
    vec3 n=normalize(cross(dFdx(v),dFdy(v)));result=vec4(parkedSurface(v,n,paint,kind,cameraPosition,zenith,haze,accent,clock,reach,horizonRange),1.);}'''
    candidate=m.program(cv,cf);packed=m.program(cv.replace('projectionMatrix*viewMatrix*vec4(v,1.)','vp*vec4(v,1.)'),cf)
    defects={'normal':('dFdy(v)','-dFdy(v)'), 'flash':('2.7*clock','0.0*clock'), 'transfer':('P3(parkedEOTF(lit.x),parkedEOTF(lit.y),parkedEOTF(lit.z))','lit'), 'coverage':('if(parkedDissolve(d,cutoff,gl_FragCoord.xy))discard;','if(false)discard;'), 'solid':('solidFace?reach:0.88*reach','reach')}
    mutants={k:m.program(cv,cf.replace(old,new)) for k,(old,new) in defects.items()};assert all(old in cf for old,new in defects.values())
    offset=8+40+64+2+63*49;buffers=[]
    for mod in w['models']:
        k,n,ic=struct.unpack_from('<BHH',data,offset);offset+=5;assert (k,n,ic)==(mod['color'],mod['vertices'],mod['indices']);vb=data[offset:offset+n*16];offset+=n*16;ib=data[offset:offset+ic*2];offset+=ic*2;assert sha(vb)==mod['verticesSHA'] and sha(ib)==mod['indicesSHA'];buffers.append((m.makebuffer(0x8892,vb),m.makebuffer(0x8893,ib)))
    assert offset==len(data)
    fb=shared.target(True);lin=shared.target(False)
    identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
    maps={t['name']:t['rows'] for t in a['traces']};mats={t['name']:t['rows'] for t in ma['traces']}
    actual=[];models={}
    for c in w['cases']:
        for k,g in enumerate(c['batches']):
            if g:models.setdefault(k,list(words(g[0]['words'])))
        if c['label']!='chase' or not any(c['batches']):continue
        r=maps[c['trace']][c['sourceIndex']];mr=mats[c['trace']][c['sourceIndex']]
        if not mr['allowed']:continue
        raw=mr['raw'];rows=[(k,words(g['words'])) for k,b in enumerate(c['batches']) for g in b]
        actual.append((r['camera']['eye'],r['camera']['view'],r['camera']['glProjection'],r['camera']['glClip'],raw,rows,r['width'],r['height']))
        if len(actual)>=3 and len(models)==4:break
    assert len(models)==4 and actual;actual=actual[:3]
    base_raw=actual[0][4];controlled=[]
    for k,model in models.items():
        for d in [12,180,236,255,285,320]:
            e,v,p,c=camera(model,d);raw=[list(x) for x in base_raw];raw[12][0]=7.125;controlled.append((e,v,p,c,raw,[(k,model)],256,256))
    samples=actual+controlled
    def draw(program,sample,target=fb):
        eye,view,proj,clip,raw,rows,width,height=sample;assert width<=1024 and height<=1024
        gl('BindFramebuffer',None,U,U)(0x8d40,target);gl('Viewport',None,I,I,I,I)(0,0,width,height);gl('Enable',None,U)(0x0b71);gl('DepthMask',None,C.c_ubyte)(1);gl('DepthFunc',None,U)(0x0203);gl('Disable',None,U)(0x0bd0)
        gl('ClearColor',None,F,F,F,F)(0,0,0,0);gl('Clear',None,U)(0x4000|0x100);gl('UseProgram',None,U)(program);loc=gl('GetUniformLocation',I,U,S)
        def uniform(name,values):
            n=len(values);addr=loc(program,name.encode())
            if addr<0:return
            arr=(F*n)(*values)
            if n==16:gl('UniformMatrix4fv',None,I,I,C.c_ubyte,P)(addr,1,0,arr)
            elif n==1:gl('Uniform1f',None,I,F)(addr,values[0])
            else:gl('Uniform%dfv'%n,None,I,I,P)(addr,1,arr)
        for name,val in [('cameraPosition',eye),('projectionMatrix',proj),('viewMatrix',view),('vp',clip),('modelMatrix',identity),('zenith',raw[1][:3]),('haze',raw[2][:3]),('accent',raw[3][:3]),('clock',[raw[12][0]]),('reach',[raw[13][0]]),('horizonRange',[raw[13][1]]),('storm',[0,0,0,0]),('squall',[0,0,0,0]),('abyss',[0]),('submerged',[raw[12][2]])]:uniform(name,val)
        for k,model in rows:
            vb,ib=buffers[k];gl('BindBuffer',None,U,U)(0x8892,vb);gl('BindBuffer',None,U,U)(0x8893,ib)
            for i,n,dtype,off in [(0,3,0x1406,0),(1,4,0x1401,12)]:gl('EnableVertexAttribArray',None,U)(i);gl('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(i,n,dtype,0,16,off)
            uniform('instanceMatrix',model);gl('DrawElements',None,U,I,U,P)(4,w['models'][k]['indices'],0x1403,None)
        result=(C.c_ubyte*(width*height*4))();gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,width,height,0x1908,0x1401,result);assert gl('GetError',U)()==0;return bytes(result)
    exact=covered=edges=bad=packChanges=linearChanges=0;red={k:0 for k in mutants};sourceCovered=0
    for i,sample in enumerate(samples):
        r=draw(ref,sample);c=draw(candidate,sample);p=draw(packed,sample);orig=sum(r[j+3]!=0 for j in range(0,len(r),4));covered+=orig
        if i<len(actual):sourceCovered+=orig
        for j in range(0,len(r),4):
            if r[j+3]!=c[j+3]:edges+=1
            elif r[j+3]:
                delta=max(abs(r[j+k]-c[j+k]) for k in range(3));exact+=delta==0;bad+=delta>1
            if r[j:j+4]!=p[j:j+4]:packChanges+=1
        linear=draw(candidate,sample,lin);linearChanges+=sum(r[j+3]!=0 and r[j:j+4]!=linear[j:j+4] for j in range(0,len(r),4))
        for k,mut in mutants.items():
            rr=draw(mut,sample);red[k]+=sum(rr[j:j+4]!=r[j:j+4] for j in range(0,len(r),4))
    print('X34 parked actual source GLES clear facade',dict(draws=len(samples),actualChase=len(actual),actualChasePixels=sourceCovered,covered=covered,exact=exact,coverageDiff=edges,deltaGT1=bad,precomposedGLChanges=packChanges,wrongTargetChanges=linearChanges,mutants=red),flush=True)
    assert sourceCovered>0 and covered>10000 and edges==0 and bad<=16 and exact>=covered*.999 and packChanges<=max(128,covered*.003) and linearChanges>=covered*.8 and all(x>100 for x in red.values())
if __name__=='__main__':main()
