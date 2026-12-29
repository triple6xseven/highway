"""Actual Mesa GLES CPU raster (expression probe) plus independent CPU math."""
import ctypes as C,gzip,hashlib,importlib.util,json,math,struct,sys
from pathlib import Path
sys.dont_write_bytecode=True
from shader_probes import HERE,gl_program,sha,verify_context
assert len(sys.argv)==4,'assets path, Three package path, output receipt'
assets,three,output=map(Path,sys.argv[1:]);source=gzip.decompress((HERE/'SourceWetProbes.v1.json.gz').read_bytes())
assert sha(source)=='0a63f5c3cb7a75fd363dfdf208eb8fa47e8097b8d0b6780bc3fa641928ed8999'
doc=json.loads(source);probes=doc['probes'];count=len(probes);assert count==663
rough=(assets/'CityPracticeAssets/textures/rough.bin').read_bytes();assert sha(rough)==doc['roughSHA256']
colorpath=three/'src/renderers/shaders/ShaderChunk/colorspace_pars_fragment.glsl.js'
colors=colorpath.read_text();assert sha(colors.encode())=='609ef2ba45f73b95a8980cb91b62b61d65581d75067e7c1e45b976aaa397052a';colors=colors.split('`')[1]
s=importlib.util.spec_from_file_location('mesa_existing_helper',HERE.parent.parent/'world/vehicle-traffic-material-metal/verify-gles.py')
m=importlib.util.module_from_spec(s);s.loader.exec_module(m);gl,I,U,F,P,S=m.gl,m.I,m.U,m.F,m.P,m.S
print("context unchanged wet expressions",verify_context(),flush=True)
m.init();print(m.string(0x1f02),m.string(0x1f01),flush=True)
vertex='#version 300 es\nvoid main(){ vec2 p=gl_VertexID==0?vec2(-1,-1):gl_VertexID==1?vec2(3,-1):vec2(-1,3);gl_Position=vec4(p,0,1); }'
g=gl_program(False,colors);metal=gl_program(True,colors)
refs=m.program(vertex,g);cand=m.program(vertex,metal)
def texture(w,h,fmt,dtype,data,filtering,wrap):
    t=U();gl('GenTextures',None,I,P)(1,C.byref(t));gl('BindTexture',None,U,U)(0x0de1,t)
    for param,val in [(0x2800,filtering),(0x2801,filtering),(0x2802,wrap),(0x2803,wrap)]:
        gl('TexParameteri',None,U,U,I)(0x0de1,param,val)
    gl('TexImage2D',None,U,I,I,I,I,I,U,U,P)(0x0de1,0,fmt,w,h,0,0x1908,dtype,data)
    return t.value
raw=struct.pack('<'+str(16*count)+'f',*(x for r in probes for x in r['input']))
textureData=texture(4,count,0x8814,0x1406,raw,0x2600,0x812f)
roughTexture=texture(512,512,0x8058,0x1401,rough,0x2601,0x2901)
target=texture(count,1,0x8814,0x1406,None,0x2600,0x812f)
f=U();gl('GenFramebuffers',None,I,P)(1,C.byref(f));gl('BindFramebuffer',None,U,U)(0x8d40,f)
gl('FramebufferTexture2D',None,U,U,U,U,I)(0x8d40,0x8ce0,0x0de1,target,0)
assert gl('CheckFramebufferStatus',U,U)(0x8d40)==0x8cd5
gl('Viewport',None,I,I,I,I)(0,0,count,1);gl('Disable',None,U)(0x0bd0)
for i,t in enumerate([roughTexture,textureData]):
    gl('ActiveTexture',None,U)(0x84c0+i);gl('BindTexture',None,U,U)(0x0de1,t)
def run(prog):
    gl('UseProgram',None,U)(prog);loc=gl('GetUniformLocation',I,U,S);u=gl('Uniform1i',None,I,I)
    for name,i in [(b'rough',0),(b'probe',1)]:u(loc(prog,name),i)
    result=[]
    for stage in range(3):
        u(loc(prog,b'stage'),stage);gl('DrawArrays',None,U,I,I)(4,0,3)
        out=(F*(count*4))();gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,count,1,0x1908,0x1406,out)
        assert gl('GetError',U)()==0
        result.append([list(out[i:i+4]) for i in range(0,len(out),4)])
    return list(zip(*result))
reference=run(refs);candidate=run(cand)
maximum=max(abs(a-b) for ref,actual in zip(reference,candidate) for x,y in zip(ref,actual) for a,b in zip(x,y))
assert maximum<1e-6,maximum
# Independent real source texture bilinear sampler and material arithmetic.
# Hardware RGBA8 filtering may quantize the sample; use independent input
# bound and then independently verify arithmetic on actual observed inputs.
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def sample(u,v,ch):
    x=u*512-.5;y=v*512-.5;ix=math.floor(x);iy=math.floor(y);a=x-ix;b=y-iy
    q=lambda dx,dy:rough[((iy+dy)%512*512+(ix+dx)%512)*4+ch]/255
    return (q(0,0)*(1-a)+q(1,0)*a)*(1-b)+(q(0,1)*(1-a)+q(1,1)*a)*b
def smooth(a,b,x):
    t=max(0.,min(1.,(x-a)/(b-a)));return t*t*(3-2*t)
def mix(a,b,x):return a*(1-x)+b*x
def eotf(x):return x*.0773993808 if x<=.04045 else (x*.9478672986+.0521327014)**2.4
def evaluate(row,ng,wave):
    x,y,z,t,ex,ey,ez,wet,hr,hg,hb,abyss,reach,*_=map(f,row)
    glow=max(0,1-abs(ng-.48)*2)**3
    active=wet>f(.15) and abyss<f(.38)
    shallow=(1-smooth(f(.006),f(.38),abyss))*mix(1,smooth(f(.15),f(.24),wet),smooth(f(.006),f(.14),abyss)) if active else 0
    phase=abs(math.sin(3.2*wave+.33*x+.5*t)+math.cos(.45*z+5*ng+.27*t))
    delta=[a*shallow*wet**2*(.25*math.exp(-phase*6)+.059*glow) for a in [.19,.89,1]]
    base=[mix(a,b,wet) for a,b in zip([.096,.071,.172],[.025,.092,.146])]
    color=[a+b for a,b in zip(base,delta)];dist=math.dist((x,y,z),(ex,ey,ez))
    haze=[hr,hg,hb];fog=smooth(reach*.23,reach*.91,dist)*.85+smooth(reach*.68,reach,dist)*.15
    dry=[mix(a,b,fog) for a,b in zip(color,haze)]
    if abyss>=.001:
        depth=1-math.exp(-.009*max(dist-5,0))
        scatter=[a+.31*b for a,b in zip([.061,.48,.61],haze)]
        tinted=[a*mix(1,b,depth) for a,b in zip(color,[.21,.76,.92])]
        watery=[mix(a,mix(b,c,smooth(59,199,dist)),depth) for a,b,c in zip(tinted,scatter,haze)]
        dry=[mix(a,b,abyss) for a,b in zip(dry,watery)]
    return [ng,wave,glow,float(active)],delta+[shallow],[eotf(x) for x in dry]+[1]
samplerMax=mathMax=deltaMax=0;originalActive=0;originalPositive=0;stats={}
for p,out in zip(probes,reference):
    (ng,wave,glow,active),delta,linear=out
    x,y,z,t=map(f,p['input'][:4])
    cpuG=sample(f(x/30),f(z/30),1);cpuWave=sample(f(f(x/40)+f(f(.001)*t)),f(f(z/40)+f(f(.007)*t)),2)
    samplerMax=max(samplerMax,abs(cpuG-ng),abs(cpuWave-wave))
    expected=evaluate(p['input'],ng,wave)
    mathMax=max(mathMax,max(abs(a-b) for u,v in zip(expected,out) for a,b in zip(u,v)))
    assert active==expected[0][3]
    assert all(math.isfinite(x) for row in out for x in row)
    if active:assert all(x>=0 for x in delta[:3])
    else:assert delta==[0,0,0,0]
    if p['kind']=='original':
        originalActive+=int(active);originalPositive+=int(delta[2]>0);deltaMax=max(deltaMax,delta[2])
    stats[p['kind']]=stats.get(p['kind'],0)+int(active)
assert samplerMax<.0045,samplerMax
assert mathMax<.00005,mathMax
assert originalActive==384 and originalPositive==384
# Compiled behavioral negatives on same GLES device, independent original
# result: exact threshold, wrapping, missing clock/texture glow, fog.
mutants=[
 ('predicate','if(submerged>.15&&abyss<shoreHandoff)','if(submerged>=.15&&abyss<shoreHandoff)'),
 ('wrapped-coordinate','vec2 coord=world.xz;','vec2 coord=mod(world.xz+1080.,2160.)-1080.;'),
 ('frozen-clock','clock=a.w;','clock=0.;'),
 ('missing-glow','+.059*glow','+.059*0.'),
 ('old-cap','submerged=b.w;','submerged=min(b.w,.122);'),
 ('missing-fog','veil(fogCity(color,dist),dist,world)','veil(color,dist,world)')
]
mutateCounts={}
for name,a,b in mutants:
    assert a in metal,(name,a)
    bad=run(m.program(vertex,metal.replace(a,b,1)))
    n=sum(any(abs(a-b)>1e-6 for u,v in zip(ref,row) for a,b in zip(u,v)) for ref,row in zip(reference,bad))
    assert n>0,name;mutateCounts[name]=n
result={'schema':1,'probeSHA256':sha(source),'sourceGLSLSHA256':'122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d','sourceMetalSHA256':'a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11','probes':count,'reference':reference,'stats':{'originalViews':40,'originalVertices':480,'originalActive':originalActive,'originalPositive':originalPositive,'deltaMax':deltaMax,'glVsPortableMSLMax':maximum,'cpuSampleMax':samplerMax,'cpuArithmeticMax':mathMax,'activeByKind':stats,'mutants':mutateCounts}}
raw=(json.dumps(result,separators=(',',':'))+'\n').encode();output.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
print(json.dumps(result['stats']),sha(raw))
