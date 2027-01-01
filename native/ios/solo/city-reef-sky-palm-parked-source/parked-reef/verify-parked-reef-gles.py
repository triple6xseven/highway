#!/usr/bin/env python3
"""Actual original pinned foliage/facade shader and native candidate portable
core on Mesa GLES3, exact original controlled-source Chase matrices and mesh
instances, actual sRGB framebuffer; not Apple Metal or device performance."""
import ctypes as C,importlib.util,sys,json,struct,hashlib
from pathlib import Path
import numpy as np
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
assert len(sys.argv)==5,'original X34 owner directory, exact Three package, exact tide bin, receipt'
owner,three,tidePath,out=map(Path,sys.argv[1:])
def load(path,label):
 s=importlib.util.spec_from_file_location(label,path);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
m=load(owner.parent/'vehicle-traffic-material-metal/verify-gles.py','trafficGLES')
shared=load(owner.parent/'vehicle-traffic-composed-metal/verify-composed-gles.py','composedGLES')
gl,I,U,F,P,S=m.gl,m.I,m.U,m.F,m.P,m.S
def sha(x):return hashlib.sha256(x).hexdigest()
wBytes=(HERE/'source/source.json').read_bytes();assert sha(wBytes)=='494f69e07d0686996dbd34695b65bd6939af48f3fb8d95091fde146000aaa2f5';w=json.loads(wBytes)
pack=(HERE/'source/ParkedTraffic.native.bin').read_bytes();assert sha(pack)==w['packSHA']=='8a177794423acdd734d37be4207833069ba61d934d49fde99b09d0dfa59123e2'
origv=(HERE/'source/original.vert.glsl').read_text();origf=(HERE/'source/original.frag.glsl').read_text()
assert sha(origv.encode())==w['vertexSHA'] and sha(origf.encode())==w['fragmentSHA']
core=(HERE/'ParkedMaterialCoreCandidate.h').read_text();old=(owner/'ParkedMaterialCore.h').read_text();assert sha(core.encode())=='8afc6db100c3f595c9eac427396a2d87cfefb41c7314b4a13bf760dba648a60a' and sha(old.encode())=='8c346c06018ab9e0f2c2b9985fa359b0283df999f1b22826bf5565fdb7a94c43'
tide=tidePath.read_bytes();assert len(tide)==192*192*4 and sha(tide)=='50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06'
rough=(HERE.parent/'fixtures/Rough.bin').read_bytes();assert sha(rough)=='23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3'
color=(three/'src/renderers/shaders/ShaderChunk/colorspace_pars_fragment.glsl.js').read_text().split('`')[1]
m.init();renderer=m.string(0x1f01);print(m.string(0x1f02),renderer,flush=True)
prefix='#version 300 es\nprecision highp float; precision highp int;\n'
vs=prefix+'#define varying out\n#define attribute in\n#define USE_INSTANCING\nlayout(location=0) in vec3 position; uniform mat4 projectionMatrix,viewMatrix,modelMatrix,instanceMatrix,vp;\n'
fs=prefix+'#define varying in\n#define texture2D texture\nout vec4 result;\n#define gl_FragColor result\nuniform vec3 cameraPosition;\n'
ref=m.program(vs+origv.replace('attribute vec4 tint;','layout(location=1) in vec4 tint;'),fs+color+origf)
cv=vs+'''layout(location=1) in vec4 tint;out vec3 v,paint;flat out float kind;
void main(){v=(instanceMatrix*vec4(position,1)).xyz;paint=tint.rgb/255.;kind=tint.w;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}'''
func='''\nin vec3 v,paint;flat in float kind;uniform vec3 zenith,haze,accent;uniform float clock,reach,horizonRange,abyss,tideTime;uniform sampler2D tideMap;
void main(){float d=length(v-cameraPosition),cutoff=kind<1.5?reach:.88*reach;if(parkedDissolve(d,cutoff,gl_FragCoord.xy))discard;
vec3 n=normalize(cross(dFdx(v),dFdy(v)));result=vec4(parkedSurface(v,n,paint,kind,cameraPosition,zenith,haze,accent,clock,reach,horizonRange,CORE_EXTRA),1.);}'''
macros='#define P2 vec2\n#define P3 vec3\n'
reefMacros='#define PARKED_REEF\n#define PARKED_TEX_DECL sampler2D tideMap\n#define PARKED_RGB(t,uv) texture(t,uv).rgb\n'
cf=fs+macros+reefMacros+core+func.replace('CORE_EXTRA','tideTime,abyss,tideMap')
oldcf=fs+macros+old+func.replace(',CORE_EXTRA','')
candidate=m.program(cv,cf);packed=m.program(cv.replace('projectionMatrix*viewMatrix*vec4(v,1.)','vp*vec4(v,1.)'),cf);dry=m.program(cv,oldcf)
decls={'noReef':('if(abyss>.01&&dist<reach){','if(false){'),'noFog':('color=mix(color,parkedFogCity(color,dist,haze,reach,abyss),abyss);','color=color;'),'noWave':('float pattern=parkedFilteredSun(v+P3(v.y*.44,0.,v.y*.07),tideTime,tideMap);','float pattern=0.;'),'wrongNormal':('dFdy(v)','-dFdy(v)')}
mutants={}
for k,(a,b) in decls.items():assert cf.count(a)==1;mutants[k]=m.program(cv,cf.replace(a,b))
offset=8+40+64+2+63*49;buffers=[]
for mod in w['models']:
 k,n,ic=struct.unpack_from('<BHH',pack,offset);offset+=5;assert (k,n,ic)==(mod['color'],mod['vertices'],mod['indices']);vb=pack[offset:offset+n*16];offset+=n*16;ib=pack[offset:offset+ic*2];offset+=ic*2;assert sha(vb)==mod['verticesSHA'] and sha(ib)==mod['indicesSHA'];buffers.append((m.makebuffer(0x8892,vb),m.makebuffer(0x8893,ib)))
assert offset==len(pack)
fb=shared.target(True)
# Exact source texture read-only; same mip chain as original tideField().
def tex(data,size,unit):
 t=U();gl('GenTextures',None,I,P)(1,C.byref(t));gl('ActiveTexture',None,U)(0x84c0+unit);gl('BindTexture',None,U,U)(0x0de1,t.value)
 gl('TexImage2D',None,U,I,I,I,I,I,U,U,P)(0x0de1,0,0x8058,size,size,0,0x1908,0x1401,data)
 for a,v in [(0x2802,0x2901),(0x2803,0x2901),(0x2800,0x2601),(0x2801,0x2703)]:gl('TexParameteri',None,U,U,I)(0x0de1,a,v)
 gl('GenerateMipmap',None,U)(0x0de1)
 return t.value
texR=tex(rough,512,0);texT=tex(tide,192,1)
identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
def draw(program,sample):
 width,height=sample['width'],sample['height'];raw=sample['material']
 assert width==986 and height==455 and 0<=raw[12][3]<=raw[12][2]<=1 and len(raw)==16
 gl('BindFramebuffer',None,U,U)(0x8d40,fb);gl('Viewport',None,I,I,I,I)(0,0,width,height);gl('Enable',None,U)(0x0b71);gl('DepthMask',None,C.c_ubyte)(1);gl('DepthFunc',None,U)(0x0203);gl('Disable',None,U)(0x0bd0)
 gl('ClearColor',None,F,F,F,F)(0,0,0,0);gl('Clear',None,U)(0x4000|0x100);gl('UseProgram',None,U)(program);loc=gl('GetUniformLocation',I,U,S)
 def uniform(name,values):
  n=len(values);addr=loc(program,name.encode())
  if addr<0:return
  arr=(F*n)(*values)
  if n==16:gl('UniformMatrix4fv',None,I,I,C.c_ubyte,P)(addr,1,0,arr)
  elif n==1:gl('Uniform1f',None,I,F)(addr,values[0])
  else:gl('Uniform%dfv'%n,None,I,I,P)(addr,1,arr)
 for name,val in [('cameraPosition',sample['eye']),('projectionMatrix',sample['projection']),('viewMatrix',sample['view']),('vp',sample['glClip']),('modelMatrix',identity),('zenith',raw[1][:3]),('haze',raw[2][:3]),('accent',raw[3][:3]),('clock',[raw[12][0]]),('reach',[raw[13][0]]),('horizonRange',[raw[13][1]]),('storm',[0,0,0,0]),('squall',[0,0,0,0]),('abyss',[raw[12][3]]),('submerged',[raw[12][2]]),('tideTime',[raw[12][1]])]:uniform(name,val)
 for n,i in [('rough',0),('tideMap',1)]:
  gl('Uniform1i',None,I,I)(loc(program,n.encode()),i)
 for i,t in [(0,texR),(1,texT)]:gl('ActiveTexture',None,U)(0x84c0+i);gl('BindTexture',None,U,U)(0x0de1,t)
 for k,batch in enumerate(sample['batches']):
  if not batch:continue
  vb,ib=buffers[k];gl('BindBuffer',None,U,U)(0x8892,vb);gl('BindBuffer',None,U,U)(0x8893,ib)
  for i,n,dtype,off in [(0,3,0x1406,0),(1,4,0x1401,12)]:gl('EnableVertexAttribArray',None,U)(i);gl('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(i,n,dtype,0,16,off)
  for row in batch:
   model=struct.unpack('<16f',struct.pack('<16I',*row['words']));uniform('instanceMatrix',model);gl('DrawElements',None,U,I,U,P)(4,w['models'][k]['indices'],0x1403,None)
 result=(C.c_ubyte*(width*height*4))();gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,width,height,0x1908,0x1401,result);assert gl('GetError',U)()==0
 return np.frombuffer(bytes(result),np.uint8).reshape((-1,4))
def diff(a,b):
 mask=(a[:,3]!=0)&(b[:,3]!=0);coverage=np.count_nonzero(a[:,3]!=b[:,3]);d=np.max(np.abs(a[mask,:3].astype(np.int16)-b[mask,:3].astype(np.int16)),axis=1)
 return dict(coverage=int(coverage),changed=int(np.count_nonzero(np.any(a!=b,axis=1))),covered=int(mask.sum()),exact=int(np.count_nonzero(d==0)),badGT1=int(np.count_nonzero(d>1)),max=int(d.max(initial=0)))
rows=[];summary=dict(frames=0,activeFrames=0,dryDormantFrames=0,covered=0,exact=0,coverageDiff=0,badGT1=0,packedChanges=0,dryDormantOldChanges=0,activeOldChanges=0,mutants={k:0 for k in mutants},sourcePixels=0)
for sample in w['states']:
 d=sample['material'][12][3];a=draw(ref,sample);b=draw(candidate,sample);c=draw(packed,sample);o=draw(dry,sample)
 same=diff(a,b);pck=diff(b,c);old=diff(b,o);mut={k:diff(b,draw(prog,sample))['changed'] for k,prog in mutants.items()}
 summary['frames']+=1;summary['covered']+=same['covered'];summary['exact']+=same['exact'];summary['coverageDiff']+=same['coverage'];summary['badGT1']+=same['badGT1'];summary['packedChanges']+=pck['changed'];summary['sourcePixels']+=sample['width']*sample['height']
 if d>.01:summary['activeFrames']+=1;summary['activeOldChanges']+=old['changed']
 else:summary['dryDormantFrames']+=1;summary['dryDormantOldChanges']+=old['changed'];assert old['changed']==0
 for k,n in mut.items():summary['mutants'][k]+=n
 rows.append(dict(label=sample['label'],depth=d,originalVsCandidate=same,precomposed=pck,oldDry=old,mutants=mut))
 print('PARKED_REEF_GLES_FRAME',sample['label'],d,same,pck,old['changed'],mut,flush=True)
receipt=dict(sourceSHA=sha(wBytes),packSHA=sha(pack),coreSHA=sha(core.encode()),tideSHA=sha(tide),renderer=renderer,metal=False,device=False,product=False,summary=summary,rows=rows)
with out.open('x') as f:json.dump(receipt,f,sort_keys=True,separators=(',',':'));f.write('\n')
print('PARKED_REEF_GLES_RAW',json.dumps(summary,sort_keys=True),flush=True)
assert summary['frames']==36 and summary['activeFrames']==28 and summary['dryDormantFrames']==8
assert summary['covered']>10000 and summary['coverageDiff']==0 and summary['badGT1']<=16 and summary['exact']>=summary['covered']*.999
assert summary['packedChanges']<=max(128,summary['covered']*.003) and summary['dryDormantOldChanges']==0 and summary['activeOldChanges']>1000
assert all(v>100 for v in summary['mutants'].values())
print('PARKED_REEF_GLES_PASS')
