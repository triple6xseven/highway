"""Actual original Mesa GLSL A/B/A at ten preselected moving Asterion frames.
The old X40 SwiftShader failure is not replaced or relabelled.
"""
import gzip,hashlib,json,math,struct,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
owner,assets,three,actual,output=map(lambda p:Path(p).resolve(),sys.argv[1:])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(actual)=='29bafe87ed1165e600958c823eb2bf28250f0dfde7b2e90fc2253995429c2ba5'
frame=owner/'native/ios/city-lab/frame'
q=frame/'helios-wet-raster-investigation-x43/mesa-source-raster.py'
assert sha(q)=='d37cc25a1bc8dd1c6129f48e2c539e27fe4bdca89a84662e46b18ec3b4826feb'
source=json.loads(actual.read_bytes())
raw=source['traces'][0]['rows'];assert len(raw)==2461 and all(r['tick']==i for i,r in enumerate(raw))
assert all(r['material'][12][3]==0 for r in raw)
# Frozen rule before any native raster: first/last chronologically, 25/75%
# time ranks and min/max original wetness of each qualifying cohort.
# This includes the actual threshold crossing at ticks 1314/1315.
wet=lambda r:r['material'][12][2]
groups=[[r for r in raw if .122<wet(r)<=.15],[r for r in raw if wet(r)>.15]]
assert [len(g) for g in groups]==[604,635]
picks=set()
for a in groups:
 picks.update(r['tick'] for r in [a[0],a[-1],a[len(a)//4],a[3*len(a)//4],min(a,key=wet),max(a,key=wet)])
assert sorted(picks)==[572,680,838,908,1156,1314,1315,1358,1660,1810]
meta=json.loads((assets/'CityTerrainVisualContextV1/TerrainVisualContextManifest.json').read_bytes())
f32=lambda u:struct.unpack('<f',struct.pack('<I',u))[0]
frames=[]
for i in sorted(picks):
 r=raw[i];c=r['camera'];a=r['state'];b=r['terrain']['bins']
 assert r['width']==896 and r['height']==414 and len(b)==8 and r['material'][10]==r['material'][11]==[0,0,0,0]
 bins=[dict(bin=j,rows=[dict(id=v[0],x=f32(v[2]),z=f32(v[3])) for v in rows]) for j,rows in enumerate(b)]
 terrain=[[j,v[0]] for j,rows in enumerate(b) for v in rows]
 assert r['material'][0]==[f32(struct.unpack('<I',struct.pack('<f',v))[0]) for v in c['eye']]+[0]
 frames.append(dict(frame=i,h=r['pose']['bearing'],w=r['width'],height=r['height'],x=a['x'],z=a['z'],eye=c['eye'],clip=c['glClip'],view=c['view'],projection=c['glProjection'],terrain=terrain,raw=r['material'],bins=bins,expectedCalls=sum(bool(x) for x in b),expectedTriangles=sum(len(rows)*meta['templates'][j%4]['indexCount']//3 for j,rows in enumerate(b))))
# Reuse exact original GLES texture, mesh, shader, A/B shader and rendering
# setup and methods; no generated procedural geometry, no LOD0 substitution.
s=q.read_text().split('if len(sys.argv)==5:\n from shader_stages')[0]
start=s.index("raw=gzip.decompress(");end=s.index("manifest=(context/",start)
s=s[:start]+"frames=ACTUAL_FRAMES\n"+s[end:]
sys.argv=[str(q),str(assets),str(three),str(output)]
sys.path.insert(0,str(q.parent))
ns={'__file__':str(q),'__name__':'asterion_source_raster','ACTUAL_FRAMES':frames}
exec(compile(s,str(q),'exec'),ns)
tail=r'''
from shader_stages import glsl
debugtex=texture(w,h,0x8814,0x1908,0x1406,None,0x2600,0x2600,wrap=0x812f);debugfbo=framebuffer(debugtex,depth)
debugfragment=prefix+'#define varying in\nout vec4 result;\n#define gl_FragColor result\nuniform vec3 cameraPosition;\n'+colors+'\n'+glsl()
for outer in [False,True]:programs['debug',False,outer]=m.program(vertex,debugfragment if outer else debugfragment.replace('#version 300 es\n','#version 300 es\n#define INSIDE_ROAD 1\n',1))
result=[]
for f in frames:
 a,dep=render(f,'separate',False,True);b,bdep=render(f,'separate',True,True);again,d2=render(f,'separate',False,True)
 # Exact original X40 full-frame A/B/A and per-pixel predicates.
 assert np.array_equal(a,again) and np.array_equal(dep,d2) and np.array_equal(dep,bdep)
 alpha=a[:,:,3]==1;assert np.array_equal(a[:,:,3],b[:,:,3]) and np.all((a[:,:,3]==0)|alpha)
 assert np.isfinite(dep).all() and np.all(dep[~alpha]==1) and np.all(dep[alpha]<1) and np.all(dep>=0) and np.all(dep<=1)
 assert np.isfinite(a).all() and np.isfinite(b).all() and np.all(a[:,:,:3][alpha]+1e-6>=b[:,:,:3][alpha]) and np.all(a[:,:,:3][alpha]>=0) and np.all(b[:,:,:3][alpha]>=0)
 covered=int(alpha.sum());changed=int((np.any(a[:,:,:3]!=b[:,:,:3],axis=2)&alpha).sum());active=f['raw'][12][2]>.15
 assert covered>40000 and (changed>1000 if active else changed==0 and np.array_equal(a,b))
 world,_=render(f,'debug',False,False,1);probes=[];worldRows=[]
 # Exact old source-defined grid and stable 5x5 depth criteria. The
 # selection uses original source ONLY, before Apple is run.
 for py in range(12,h-12,13):
  for x in range(12,w-12,19):
   y=h-1-py;z=float(dep[y,x])
   if not alpha[y,x] or z>=.999:continue
   if not np.all(alpha[y-2:y+3,x-2:x+3]) or not np.all(np.abs(dep[y-2:y+3,x-2:x+3]-z)<=.0015):continue
   probes.append(dict(x=x,y=py,depth=z,a=a[y,x].tolist(),b=b[y,x].tolist()))
   worldRows.append(dict(x=x,y=py,world=world[y,x,:3].tolist(),dist=float(world[y,x,3])))
 assert len(probes)>100
 src=dict(covered=covered,changed=changed,maxDelta=float(np.max((a-b)[:,:,:3][alpha])),minDepth=float(dep[alpha].min()),outer=int((alpha&(dep>.999)).sum()),colorSHA=sha(a.astype('<f2').tobytes()),controlSHA=sha(b.astype('<f2').tobytes()),depthSHA=sha(dep.astype('<f4').tobytes()),probes=probes)
 result.append(dict(**f,source=src,mesaWorld=worldRows))
 print('ASHLEY_WET_SOURCE_FRAME',f['frame'],'wet',f['raw'][12][2],'covered',covered,'changed',changed,'probes',len(probes),flush=True)
wire=(json.dumps(dict(schema=1,kind='asterion-wet-land-unqualified-mesa',pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1',sourceFrameSHA='29bafe87ed1165e600958c823eb2bf28250f0dfde7b2e90fc2253995429c2ba5',renderer=driver,frames=result),separators=(',',':'))+'\n').encode()
with output.open('xb') as f:f.write(gzip.compress(wire,compresslevel=9,mtime=0))
print('ASHLEY_WET_SOURCE_RASTER_PASS frames=10 active=5 inactive=5 sha='+sha(wire),flush=True)
'''
exec(compile(tail,str(HERE/'source-raster.py'),'exec'),ns)
