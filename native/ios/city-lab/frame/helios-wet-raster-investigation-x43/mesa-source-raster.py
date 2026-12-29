#!/usr/bin/env python3
"""Independent Mesa EGL/GLES original terrain raster, not Metal or a fix."""
from pathlib import Path
import ctypes as C,gzip,hashlib,importlib.util,json,math,sys
import numpy as np
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
FRAME=HERE.parent
sha=lambda x:hashlib.sha256(x).hexdigest()
assert len(sys.argv) in (4,5),'COMPOSED_ASSETS_DIR THREE_PACKAGE_DIR OUTPUT [--stages]'
if len(sys.argv)==5:assert sys.argv[4] in ['--stages','--reference']
assets,three,output=map(Path,sys.argv[1:4]);context=assets/'CityTerrainVisualContextV1';city=assets/'CityPracticeAssets'
raw=gzip.decompress((FRAME/'helios-wet-raster-x40/SourceRaster.v1.json.gz').read_bytes());assert sha(raw)=='22d2a1336a583e55ca6ff5fec73863bfbf8f82c29c1426855d34d7c39acf605c'
fixture=json.loads(raw);frames=fixture['frames'];assert len(frames)==40
manifest=(context/'TerrainVisualContextManifest.json').read_bytes();assert sha(manifest)=='72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4';manifest=json.loads(manifest)
vs=(FRAME/'terrain/fixtures/TerrainVertex.glsl').read_bytes();fs=(FRAME/'terrain/fixtures/TerrainFragment.glsl').read_bytes()
assert sha(vs)=='f92a0e2dc10879917a6a993d65027287fa06ea006d097dc68241ea4639b65cf5' and sha(fs)=='122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d'
colors=(three/'src/renderers/shaders/ShaderChunk/colorspace_pars_fragment.glsl.js').read_bytes();assert sha(colors)=='609ef2ba45f73b95a8980cb91b62b61d65581d75067e7c1e45b976aaa397052a';colors=colors.decode().split('`')[1]
spec=importlib.util.spec_from_file_location('mesa_existing_helper',FRAME.parent/'world/vehicle-traffic-material-metal/verify-gles.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);gl,I,U,F,P,S=m.gl,m.I,m.U,m.F,m.P,m.S
m.init();driver=[m.string(0x1f02),m.string(0x1f01),m.string(0x8b8c)];print('X43_MESA',driver,flush=True)
w,h=896,414;N=w*h
prefix='#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n#define texture2D texture\n'
vertex=prefix+'#define varying out\n#define attribute in\nlayout(location=0) in vec3 position; uniform mat4 projectionMatrix,viewMatrix,vp;\n'+vs.decode().replace('attribute vec2 tileOrigin;','layout(location=1) in vec2 tileOrigin;')
frag=prefix+'#define varying in\nout vec4 result;\n#define gl_FragColor result\nuniform vec3 cameraPosition;\n'+colors+'\n'+fs.decode()
old='color+=vec3(.19,.89,1.)*shallow*pow(submerged,2.)*(.25*exp(-caustic*6.)+.059*glow);';assert frag.count(old)==1
negative=frag.replace(old,'color+=vec3(0.)*shallow*pow(submerged,2.)*(.25*exp(-caustic*6.)+.059*glow);')
# Same original GLSL fragment, one diagnostic vertex multiplication change
# to isolate the already-existing native precomposed Float32 matrix.
assert vertex.count('projectionMatrix*viewMatrix*p')==1
combined=vertex.replace('projectionMatrix*viewMatrix*p','vp*p')
programs={(mode,bad,outer):m.program(v,f if outer else f.replace('#version 300 es\n','#version 300 es\n#define INSIDE_ROAD 1\n',1)) for mode,v in [('separate',vertex),('combined',combined)] for bad,f in [(False,frag),(True,negative)] for outer in [False,True]}

def texture(width,height,fmt,external,dtype,data,minfilter,mag,wrap=0x2901,mipmap=False):
 t=U();gl('GenTextures',None,I,P)(1,C.byref(t));gl('BindTexture',None,U,U)(0x0de1,t)
 for param,val in [(0x2800,mag),(0x2801,minfilter),(0x2802,wrap),(0x2803,wrap)]:gl('TexParameteri',None,U,U,I)(0x0de1,param,val)
 gl('TexImage2D',None,U,I,I,I,I,I,U,U,P)(0x0de1,0,fmt,width,height,0,external,dtype,data)
 if mipmap:gl('GenerateMipmap',None,U)(0x0de1)
 assert gl('GetError',U)()==0,('texture setup',fmt,width,height)
 return t.value

def bindtexture(unit,t):gl('ActiveTexture',None,U)(0x84c0+unit);gl('BindTexture',None,U,U)(0x0de1,t)
textures=[]
for t in manifest['material']['textures']:
 p=(context if t['storage']['kind']=='payload' else city)/t['storage']['path'];b=p.read_bytes();assert sha(b)==t['sha256'] and len(b)==t['byteCount']
 isfloat=t['format']=='r32float-le';tex=texture(t['width'],t['height'],0x822e if isfloat else 0x8058,0x1903 if isfloat else 0x1908,0x1406 if isfloat else 0x1401,b,0x2703 if t['mipmaps'] else 0x2601 if t['min']=='linear' else 0x2600,0x2601 if t['mag']=='linear' else 0x2600,mipmap=t['mipmaps']);textures.append((t['id'],tex))
def framebuffer(color,depth=None):
 f=U();gl('GenFramebuffers',None,I,P)(1,C.byref(f));gl('BindFramebuffer',None,U,U)(0x8d40,f)
 gl('FramebufferTexture2D',None,U,U,U,U,I)(0x8d40,0x8ce0,0x0de1,color,0)
 if depth:gl('FramebufferTexture2D',None,U,U,U,U,I)(0x8d40,0x8d00,0x0de1,depth,0)
 assert gl('CheckFramebufferStatus',U,U)(0x8d40)==0x8cd5
 return f.value
color=texture(w,h,0x881a,0x1908,0x140b,None,0x2600,0x2600,wrap=0x812f)
depth=texture(w,h,0x8cac,0x1902,0x1406,None,0x2600,0x2600,wrap=0x812f)
copied=texture(w,h,0x8814,0x1908,0x1406,None,0x2600,0x2600,wrap=0x812f)
fbo=framebuffer(color,depth);depthfbo=framebuffer(copied)
copy=m.program(prefix+'void main(){ vec2 p=gl_VertexID==0?vec2(-1,-1):gl_VertexID==1?vec2(3,-1):vec2(-1,3);gl_Position=vec4(p,0,1); }',prefix+'uniform sampler2D d;out vec4 c;void main(){c=vec4(texture(d,gl_FragCoord.xy/vec2(896.,414.)).r,0.,0.,1.);}')
verts=(context/'TerrainLODVertices.bin').read_bytes();indices=(context/'TerrainLODIndices.bin').read_bytes();vbuf=m.makebuffer(0x8892,verts);ibuf=m.makebuffer(0x8893,indices);origins=U();gl('GenBuffers',None,I,P)(1,C.byref(origins));vao=U();gl('GenVertexArrays',None,I,P)(1,C.byref(vao));gl('BindVertexArray',None,U)(vao)
for t in manifest['templates']:
 v0=t['vertexOffsetBytes'];i0=t['indexOffsetBytes'];assert sha(verts[v0:v0+t['vertexCount']*12])==t['vertexSHA256'] and sha(indices[i0:i0+t['indexCount']*2])==t['indexSHA256']
gl('Viewport',None,I,I,I,I)(0,0,w,h);gl('Disable',None,U)(0x0bd0);gl('Disable',None,U)(0x0be2);gl('ClearColor',None,F,F,F,F)(0,0,0,0);gl('ClearDepthf',None,F)(1);gl('DepthFunc',None,U)(0x0203);gl('FrontFace',None,U)(0x0901);gl('CullFace',None,U)(0x0405)

def uni(p,name,value):
 loc=gl('GetUniformLocation',I,U,S)(p,name.encode())
 if loc<0:return
 if isinstance(value,list):
  n=len(value);a=(F*n)(*value)
  if n==16:gl('UniformMatrix4fv',None,I,I,C.c_ubyte,P)(loc,1,0,a)
  else:gl('Uniform%dfv'%n,None,I,I,P)(loc,1,a)
 elif isinstance(value,int):gl('Uniform1i',None,I,I)(loc,value)
 else:gl('Uniform1f',None,I,F)(loc,value)

def uniforms(p,f):
 raw=f['raw'];
 for name,x in [('projectionMatrix',f['projection']),('viewMatrix',f['view']),('vp',f['clip']),('cameraPosition',f['eye'])]:uni(p,name,x)
 for name,i in [('zenith',1),('haze',2),('accent',3),('marker',4),('groundTint',5),('lampSpread',7),('carEye',9)]:uni(p,name,raw[i][:3])
 for name,i in [('lampOrigin',6),('sonar',8),('storm',10),('squall',11)]:uni(p,name,raw[i])
 for names,row in [(['clock','tideTime','submerged','abyss'],12),(['reach','horizonRange','twilight','detail'],13),(['fullMirror','lift','courtPulse','shadowRange'],14),(['playerShadow','choirChord'],15)]:
  for i,name in enumerate(names):uni(p,name,float(raw[row][i]))
 for i,(name,tex) in enumerate(textures):bindtexture(i,tex);uni(p,name,i)

def render(f,mode,bad,collect_depth=False,stage=None):
 gl('BindFramebuffer',None,U,U)(0x8d40,fbo if stage is None else debugfbo);gl('Enable',None,U)(0x0b71);gl('Enable',None,U)(0x0b44);gl('DepthMask',None,C.c_ubyte)(1);gl('Clear',None,U)(0x4000|0x0100)
 gl('BindVertexArray',None,U)(vao);gl('EnableVertexAttribArray',None,U)(0);gl('EnableVertexAttribArray',None,U)(1);gl('VertexAttribDivisor',None,U,U)(1,1);gl('BindBuffer',None,U,U)(0x8893,ibuf)
 for b in f['bins']:
  rows=b['rows'];n=b['bin'];t=manifest['templates'][n%4]
  if not rows:continue
  p=programs[mode,bad,n>=4];gl('UseProgram',None,U)(p);uniforms(p,f)
  if stage is not None:uni(p,'diagStage',stage)
  gl('BindBuffer',None,U,U)(0x8892,vbuf);gl('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(0,3,0x1406,0,12,C.c_void_p(t['vertexOffsetBytes']))
  o=np.array([[r['x'],r['z']] for r in rows],dtype='<f4').tobytes();gl('BindBuffer',None,U,U)(0x8892,origins);gl('BufferData',None,U,C.c_ssize_t,P,U)(0x8892,len(o),o,0x88e8);gl('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(1,2,0x1406,0,8,None)
  gl('DrawElementsInstanced',None,U,I,U,P,I)(4,t['indexCount'],0x1403,C.c_void_p(t['indexOffsetBytes']),len(rows))
 out=np.empty((h,w,4),dtype='<f4');gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,w,h,0x1908,0x1406,C.c_void_p(out.ctypes.data));assert gl('GetError',U)()==0
 if stage is None:out=out.astype('<f2').astype('<f4')
 dep=None
 if collect_depth:
  # Same original nearest copy of an actual normalized depth32F texture.
  gl('BindFramebuffer',None,U,U)(0x8d40,depthfbo);gl('Disable',None,U)(0x0b71);gl('Disable',None,U)(0x0b44);gl('UseProgram',None,U)(copy);bindtexture(7,depth);uni(copy,'d',7)
  gl('DisableVertexAttribArray',None,U)(0);gl('DisableVertexAttribArray',None,U)(1);gl('DrawArrays',None,U,I,I)(4,0,3)
  tmp=np.empty((h,w,4),dtype='<f4');gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,w,h,0x1908,0x1406,C.c_void_p(tmp.ctypes.data));assert gl('GetError',U)()==0;dep=tmp[:,:,0].copy()
 return out,dep

def stats(f,a,b,dep):
 alpha=a[:,:,3]==1;changed=np.any(a[:,:,:3]!=b[:,:,:3],axis=2)&alpha
 assert np.array_equal(a[:,:,3],b[:,:,3]);assert np.isfinite(a).all() and np.isfinite(b).all()
 assert np.all(a[:,:,:3][alpha]+1e-6>=b[:,:,:3][alpha]);cover=int(alpha.sum());changes=int(changed.sum())
 assert changes>1000 if f['raw'][12][2]>.15 else changes==0
 # Same X40 limits, report (never qualify Mesa as Apple).
 keys=['coverage','changed','alpha','depth','color','delta'];counts={k:0 for k in keys};fail=[];maxColor=maxDepth=maxDelta=0
 if abs(cover-f['source']['covered'])>N//200:counts['coverage']+=1
 if abs(changes-f['source']['changed'])>N//100:counts['changed']+=1
 for p in f['source']['probes']:
  x=p['x'];y=h-1-p['y'];aa=a[y,x].tolist();bb=b[y,x].tolist();d=float(dep[y,x])
  if aa[3]!=1 or bb[3]!=1:counts['alpha']+=1;continue
  de=abs(d-p['depth']);maxDepth=max(maxDepth,de)
  if de>.00002:counts['depth']+=1
  for k in range(3):
   ex=p['a'][k];ey=p['b'][k];ea=abs(aa[k]-ex);eb=abs(bb[k]-ey);dd=abs((aa[k]-bb[k])-(ex-ey));maxColor=max(maxColor,ea,eb);maxDelta=max(maxDelta,dd)
   col=ea>.006+.025*abs(ex) or eb>.006+.025*abs(ey);delta=dd>.003+.05*abs(ex-ey)
   if col:counts['color']+=1
   if delta:counts['delta']+=1
   if col or delta:fail.append(dict(x=x,y=p['y'],lane=k,a=aa[k],b=bb[k],sourceA=ex,sourceB=ey,color=col,delta=delta))
 return dict(covered=cover,changed=changes,counts=counts,maxColor=maxColor,maxDepth=maxDepth,maxDelta=maxDelta,failures=fail)

if len(sys.argv)==5:
 from shader_stages import glsl,STAGES
 debugtex=texture(w,h,0x8814,0x1908,0x1406,None,0x2600,0x2600,wrap=0x812f);debugfbo=framebuffer(debugtex,depth)
 debugfragment=prefix+'#define varying in\nout vec4 result;\n#define gl_FragColor result\nuniform vec3 cameraPosition;\n'+colors+'\n'+glsl()
 for outer in [False,True]:programs['debug',False,outer]=m.program(vertex,debugfragment if outer else debugfragment.replace('#version 300 es\n','#version 300 es\n#define INSIDE_ROAD 1\n',1))
 if sys.argv[4]=='--reference':
  # The independent original-source reference uses ALL 34,599 predeclared
  # X40 stable source sites, never a new favorable sample set.
  original=[];controls=None
  for f in frames:
   a,dep=render(f,'separate',False,True);b,bdep=render(f,'separate',True,True);again,d2=render(f,'separate',False,True)
   assert np.array_equal(a,again) and np.array_equal(dep,d2) and np.array_equal(dep,bdep)
   alpha=a[:,:,3]==1;assert np.array_equal(alpha,b[:,:,3]==1);assert np.all((a[:,:,3]==0)|alpha)
   assert np.isfinite(dep).all() and np.all(dep[~alpha]==1) and np.all(dep[alpha]<1) and np.all(dep>=0) and np.all(dep<=1)
   assert np.isfinite(a).all() and np.isfinite(b).all() and np.all(a[:,:,:3][alpha]+1e-6>=b[:,:,:3][alpha]) and np.all(a[:,:,:3][alpha]>=0) and np.all(b[:,:,:3][alpha]>=0)
   covered=int(alpha.sum());changed=int((np.any(a[:,:,:3]!=b[:,:,:3],axis=2)&alpha).sum());active=f['raw'][12][2]>.15
   assert (changed>1000 if active else changed==0 and np.array_equal(a,b))
   world,_=render(f,'debug',False,False,1);probes=[];worldRows=[]
   for p in f['source']['probes']:
    x=p['x'];y=h-1-p['y'];z=float(dep[y,x]);assert alpha[y,x] and z<.999 and np.all(alpha[y-2:y+3,x-2:x+3]) and np.all(np.abs(dep[y-2:y+3,x-2:x+3]-z)<=.0015)
    probes.append(dict(x=x,y=p['y'],depth=z,a=a[y,x].tolist(),b=b[y,x].tolist()));worldRows.append(dict(x=x,y=p['y'],world=world[y,x,:3].tolist(),dist=float(world[y,x,3])))
   source=dict(covered=covered,changed=changed,maxDelta=float(np.max((a-b)[:,:,:3][alpha])),minDepth=float(dep[alpha].min()),outer=int((alpha&(dep>.999)).sum()),colorSHA=sha(a.astype('<f2').tobytes()),controlSHA=sha(b.astype('<f2').tobytes()),depthSHA=sha(dep.astype('<f4').tobytes()),probes=probes)
   original.append(dict(**{k:v for k,v in f.items() if k!='source'},source=source,mesaWorld=worldRows));print('X43_MESA_REFERENCE',f['frame'],len(probes),covered,changed,flush=True)
   if f['frame']==792:
    # Real compilable one-expression source negatives: wrong source world
    # geometry, wrong raster depth, wrong actual road material.
    shifted=vertex.replace('p.y=texture2D(heightField,uv).r;','p.y=texture2D(heightField,uv).r+.125;');assert shifted!=vertex
    dz=vertex.replace('gl_Position=projectionMatrix*viewMatrix*p;','gl_Position=projectionMatrix*viewMatrix*p;gl_Position.z+=.001*gl_Position.w;');assert dz!=vertex
    road=frag.replace('float road=1.-smoothstep(10.47,10.64,a);','float road=0.;');assert road!=frag
    for outer in [False,True]:
     inside=lambda v:v if outer else v.replace('#version 300 es\n','#version 300 es\n#define INSIDE_ROAD 1\n',1)
     programs['worldMutant',False,outer]=m.program(shifted,inside(debugfragment));programs['depthMutant',False,outer]=m.program(dz,inside(frag));programs['roadMutant',False,outer]=m.program(vertex,inside(road))
    wrongWorld,_=render(f,'worldMutant',False,False,1);_,wrongDepth=render(f,'depthMutant',False,True);wrongRoad,_=render(f,'roadMutant',False)
    x=145;y=h-1-142;badRoad=0
    for p in probes:
     xx=p['x'];yy=h-1-p['y'];c=wrongRoad[yy,xx].tolist()
     badRoad+=sum(abs(c[k]-p['a'][k])>.006+.025*abs(p['a'][k]) for k in range(3))
    assert badRoad>100,'actual wrong road expression not detected'
    controls=dict(frame=792,x=x,y=142,wrongWorld=wrongWorld[y,x,:3].tolist(),wrongDepth=float(wrongDepth[y,x]),wrongRoad=wrongRoad[y,x].tolist(),sourceRoad=a[y,x].tolist(),roadColorFailures=badRoad)
  assert len(original)==40 and sum(len(f['source']['probes']) for f in original)==34599 and controls
  wire=(json.dumps(dict(schema=1,pin=fixture['pin'],tree=fixture['tree'],viewSHA256=fixture['viewSHA256'],materialSHA256=fixture['materialSHA256'],x40SHA=sha(raw),renderer=driver,frames=original,controls=controls),separators=(',',':'))+'\n').encode();output.write_bytes(gzip.compress(wire,compresslevel=9,mtime=0));print('X43_MESA_REFERENCE_UNQUALIFIED',sha(wire),len(wire),controls,flush=True);sys.exit()
 # Chosen independently of the diagnostic outputs: first Apple mismatches
 # and maximum Mesa discrepancy, plus exact original existing probes.
 wanted={792,801,827,831};sites=[]
 for f in frames:
  if f['frame'] not in wanted:continue
  # preserve every original X40 probe in these frames, not a favorable subset
  pts=[(p['x'],p['y']) for p in f['source']['probes']]
  samples=[dict(x=x,y=y,values=[]) for x,y in pts]
  for n,_ in enumerate(STAGES):
   image,_=render(f,'debug',False,False,n)
   for s in samples:s['values'].append(image[h-1-s['y'],s['x']].tolist())
  sites.append(dict(frame=f['frame'],probes=samples));print('X43_MESA_STAGES',f['frame'],len(samples),flush=True)
 wire=(json.dumps(dict(schema=1,x40SHA=sha(raw),driver=driver,stages=STAGES,frames=sites),separators=(',',':'))+'\n').encode();output.write_bytes(gzip.compress(wire,compresslevel=9,mtime=0));print('X43_MESA_STAGES_SHA',sha(wire),flush=True);sys.exit()
result=[]
for f in frames:
 a,dep=render(f,'separate',False,True);b,_=render(f,'separate',True);again,d2=render(f,'separate',False,True)
 assert np.array_equal(a,again) and np.array_equal(dep,d2),'Mesa source A/A failed'
 # Independent combined clip counterfactual, same Mesa original fragment.
 c,cdepth=render(f,'combined',False,True);d,_=render(f,'combined',True)
 sta=stats(f,a,b,dep);stc=stats(f,c,d,cdepth)
 sample=[]
 for p in f['source']['probes']:
  x=p['x'];y=h-1-p['y'];aa=a[y,x];cc=c[y,x];sample.append([x,p['y'],*aa.tolist(),*cc.tolist(),float(dep[y,x]),float(cdepth[y,x])])
 diff=np.abs(a[:,:,:3]-c[:,:,:3]);interiorMax=max(abs(x-y) for row in sample for x,y in zip(row[2:5],row[6:9]));n=int(np.any(a!=c,axis=2).sum())
 result.append(dict(frame=f['frame'],separate=sta,combined=stc,projectionDifference=dict(changedPixels=n,maxColor=float(diff.max()),probeMax=interiorMax),samples=sample))
 print('X43_FRAME',f['frame'],'separate',sta['counts'],'combined',stc['counts'],'combined-v-separate',n,interiorMax,'maxColor',sta['maxColor'],flush=True)
wire=(json.dumps(dict(schema=1,x40SHA=sha(raw),driver=driver,frames=result),separators=(',',':'))+'\n').encode();output.write_bytes(gzip.compress(wire,compresslevel=9,mtime=0))
print('X43_MESA_SOURCE_RASTER',sha(wire),len(wire),flush=True)
