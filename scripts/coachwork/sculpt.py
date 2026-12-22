"""Author the Cassette & Caldera half-bodies in Blender (metres; no runtime Blender dependency).
Rebuild: blender -b -P scripts/coachwork/sculpt.py -- src/coachwork-stampings.json
Optional trailing path saves the editable .blend with named parts and mirrored previews.
The published atlas contains the evaluated Blender meshes, grid-quantized to one mm.
"""
import bpy,json,sys,math,pathlib,struct,base64
from mathutils import Vector
from math import sin,cos,pi
args=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
mnames=['coat','litCoat','darkCoat','graphite','rubber','titanium','satin','pearl','cool','amber','brake','rededge','ember','bed','rib','lens','garnet']
colors=['99b4d2','c8dbed','6c789e','242533','10111b','95a4b0','505a66','fcefe1','aebfcb','e18e33','eb243a','fc7864','ef542e','282b31','383d44','e4e6d9','6c2036']
materials=[]
for k,v in zip(mnames,colors):
 m=bpy.data.materials.new(k);m.diffuse_color=tuple(int(v[i:i+2],16)/255 for i in (0,2,4))+(1,);materials.append(m)
assembly={};objects=[];faces=[];name=None
def bl(p):return (p[0],-p[2],p[1])
def group(n):
 global name,faces
 if name is not None:
  pts=[];lookup={};polys=[];mats=[]
  for tag,vs in faces:
   ix=[]
   for v in vs:
    point=tuple(round(c,6) for c in bl(v))
    if point not in lookup:lookup[point]=len(pts);pts.append(point)
    ix.append(lookup[point])
   polys.append(ix);mats.append(mnames.index(tag))
  mesh=bpy.data.meshes.new(name);mesh.from_pydata(pts,[],polys);mesh.update()
  obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
  for m in materials:mesh.materials.append(m)
  mesh.polygons.foreach_set('material_index',mats);objects.append(obj)
 name=n;faces=[]
def f(tag,pts,out):
 vs=[Vector(v) for v in pts];n=(vs[1]-vs[0]).cross(vs[2]-vs[0])
 if n.length_squared<1e-14:raise ValueError((name,tag,'collapsed'))
 if n.dot(Vector(out))<0:vs.reverse()
 faces.append((tag,vs))
def lane(tags,rings,outs,close=False):
 for a,b in zip(rings,rings[1:]):
  for j,tag in enumerate(tags):
   if tag is None:continue
   k=(j+1)%len(a);out=outs(j,a,b) if callable(outs) else outs[j]
   f(tag,[a[j],a[k],b[k],b[j]],out)
def extrusion(tag,poly,back,normal,wall='graphite'):
 q=[tuple(a+b for a,b in zip(v,back)) for v in poly]
 f(tag,poly,normal)
 ctr=sum((Vector(v) for v in poly),Vector())/len(poly)
 for i,a in enumerate(poly):
  j=(i+1)%len(poly);b=poly[j]
  # The mirrored half closes a centreline seam. Capping it twice leaves two
  # back-to-back internal faces, both invisible after assembly.
  if a[0]==0 and b[0]==0:continue
  f(wall,[a,b,q[j],q[i]],(Vector(a)+Vector(b))*.5-ctr)
def tube(coords,r,tag='satin',segments=8):
 # Parallel-transport the section through the bend; use a fixed datum only for the first ring.
 cs=[Vector(v) for v in coords];rings=[];axis=None
 for i,c in enumerate(cs):
  t=(cs[min(i+1,len(cs)-1)]-cs[max(0,i-1)]).normalized()
  if axis is None:axis=min([Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1))],key=lambda v:abs(v.dot(t)))
  axis=(axis-t*axis.dot(t)).normalized();v=t.cross(axis)
  rings.append([c+r*(cos(2*pi*j/segments)*axis+sin(2*pi*j/segments)*v) for j in range(segments)])
 for i,(a,b) in enumerate(zip(rings,rings[1:])):
  ctr=(cs[i]+cs[i+1])*.5
  for j in range(segments):
   k=(j+1)%segments;f(tag,[a[j],a[k],b[k],b[j]],(a[j]+a[k]+b[k]+b[j])*.25-ctr)
def save(car):
 global objects
 group(None);vs=[];vmap={}
 for o in objects:
  mesh=o.data
  for p in mesh.polygons:
   points=[]
   for idx in p.vertices:
    x,y,z=mesh.vertices[idx].co;key=(round(x*1000),round(z*1000),-round(y*1000))
    if key not in vmap:vmap[key]=len(vs);vs.append(key)
    points.append(vmap[key])
   if len(set(points))!=len(points):raise ValueError((o.name,'mm collapse'))
  # User-editable .blend includes the other half without duplicating source vertices.
  mirror=o.modifiers.new('Opposite stamping','MIRROR');mirror.use_clip=False;mirror.use_mirror_merge=False
  o.name=car+' · '+o.name
 # Bake and weld smooth tube bends in Blender coordinates, keep hard lens and body seams.
 # Compile by finish to let the runtime write each final vertex once, with no shape maps or triangulation.
 groups={};normals=[];nm={};tris=[];cursor=0
 for o in objects:
  mesh=o.data;adj={}
  for face in mesh.polygons:
   for vi in face.vertices:adj.setdefault((vi,face.material_index),[]).append(face)
  for face in mesh.polygons:
   m=face.material_index;pts=[]
   for vi in face.vertices:
    n=face.normal
    if 'Box rail and raked' in o.name or 'Wheel-arch eyebrows' in o.name:
     n=sum((q.normal*q.area for q in adj[vi,m] if n.dot(q.normal)>.63),Vector()).normalized()
    x,y,z=mesh.vertices[vi].co;pk=vmap[(round(x*1000),round(z*1000),-round(y*1000))]
    nk=(round(n.x*32767),round(n.z*32767),-round(n.y*32767))
    if nk not in nm:nm[nk]=len(normals);normals.append(nk)
    key=(pk,nm[nk])
    g=groups.setdefault(m,{})
    if key not in g:g[key]=len(g)
    pts.append(g[key])
   for j in range(2,len(pts)):tris.append((m,pts[0],pts[j-1],pts[j]))
 vertex=[];runs=[];offset={}
 for m,g in sorted(groups.items()):
  offset[m]=cursor;cursor+=len(g);runs.extend([m,len(g)])
  for a,b in g:vertex.extend([a,b])
 streams=[[x for v in vs for x in v],[x for n in normals for x in n],runs,vertex,
   [offset[m]+k for m,a,b,c in tris for k in (a,b,c)]]
 words=[len(a) for a in streams]+[v for a in streams for v in a]
 assembly[car]=base64.b64encode(struct.pack('<'+'h'*len(words),*words)).decode('ascii');objects=[]

group('Pop-up shells')
# Shoe-shaped bucket with two sloped side cheeks and a low hinge. Located above the actual bonnet crown.
rr=[]
for z,lo,hi,x0,x1 in [(-1.986,.730,.868,.390,.808),(-1.949,.732,.929,.396,.806),(-1.855,.744,.922,.407,.796),(-1.604,.798,.828,.448,.748)]:
 rr.append([(x0,lo,z),(x0,hi-.019,z),(x0+.025,hi,z),(x1-.023,hi-.004,z),(x1,hi-.024,z),(x1,lo,z)])
lane(['graphite','litCoat','coat','darkCoat','graphite'],rr,[(-1,0,0),(-1,1,0),(0,1,0),(1,1,0),(1,0,0)])
f('rubber',rr[0],(0,0,-1))
group('Faceted sealed beam and amber corner lamp')
def lensface(u,v,z=-1.988):return (.403+.387*u,.738+.123*v,z+.022*v)
outer=[lensface(u,v) for u,v in [(0,.12),(.04,0),(.96,0),(1,.12),(1,.87),(.96,1),(.04,1),(0,.88)]]
inner=[lensface(.035+.93*u,.105+.79*v,-1.993) for u,v in [(0,.12),(.04,0),(.96,0),(1,.12),(1,.87),(.96,1),(.04,1),(0,.88)]]
for j in range(8):
 k=(j+1)%8;f('titanium' if j in (2,3,4) else 'satin',[outer[j],outer[k],inner[k],inner[j]],(0,0,-1))
f('graphite',inner,(0,0,-1))
for i in range(4):
 u=.057+.177*i
 for j,tag in enumerate(['cool','pearl']):
  a=.154+.35*j;b=a+.35
  f(tag,[lensface(u,a,-1.996),lensface(u+.16,a,-1.996),lensface(u+.15,b,-1.998),lensface(u+.012,b,-1.998)],(0,0,-1))
f('amber',[lensface(.797,.16,-1.997),lensface(.94,.16,-1.997),lensface(.94,.84,-1.997),lensface(.81,.84,-1.997)],(0,0,-1))
group('NACA sill extractor with folded fins')
def sw(z):
 over=max(0,abs(z)-1.44)/.74;fl=max(0,1-((abs(z)-1.38)/.74)**2)
 return 1-.003*max(0,1-z*z)+fl*(.046 if z<0 else .09)-over**2*(.13 if z<0 else .003)
def sp(z,y,d):return (sw(z)+d,y,z)
outer=[(.07,.235,.005),(.81,.254,.024),(.93,.572,.018),(.75,.611,.005),(.45,.458,.002)]
mouth=[(.22,.279,.014),(.785,.294,.070),(.864,.541,.067),(.756,.553,.038),(.47,.426,.012)]
for i in range(5):
 j=(i+1)%5;f(['darkCoat','litCoat','coat','coat','darkCoat'][i],[sp(*outer[i]),sp(*outer[j]),sp(*mouth[j]),sp(*mouth[i])],(1,.15,0))
inner=[sp(z,y,d-.011) for z,y,d in mouth]
for i in range(5):
 j=(i+1)%5;f('satin',[sp(*mouth[i]),sp(*mouth[j]),inner[j],inner[i]],(1,.1,0))
f('rubber',inner,(1,0,0))
for i in range(3):
 y=.309+.067*i;lo=.36+.134*i;hi=.784+.023*i
 f('satin',[sp(lo,y,.035),sp(hi,y+.014,.064),sp(hi,y+.038,.057),sp(lo+.05,y+.015,.026)],(1,.5,0))
group('Smoked full-width rear lamp and dividing ribs')
def rp(x,y,off=0):return (x,y,2.246-.055*max(0,(x-.72)/.22)**2+off)
poly=[rp(0,.622),rp(.844,.624),rp(.930,.660),rp(.919,.778),rp(.847,.797),rp(0,.776)]
extrusion('graphite',poly,(0,0,-.038),(0,0,1),'satin')
for j,(lo,hi) in enumerate([(.174,.333),(.348,.568),(.581,.771),(.786,.88)]):
 for k,tag in enumerate(['garnet','brake','rededge']):
  y=.649+k*.039
  # Sweep the three light bars upwards as one ribbon, not four unrelated
  # rectangles. Keep the amber tip and the separations cut into the casting.
  lift=lambda x:.060*x**1.5-.023
  f('amber' if j==3 and k==2 else tag,[rp(lo,y+lift(lo),.006),rp(hi,y+lift(hi),.006),rp(hi,y+.025+lift(hi),.006),rp(lo,y+.025+lift(lo),.006)],(0,0,1))
group('Wrapped front bumper, radiator mouth and corner markers')
# Period three-piece bumper: relieved centre for oil-cooler air, outer cheeks turn into amber markers.
for (a,b,za,zb) in [(0,.421,-2.262,-2.261),(.421,.656,-2.261,-2.252),(.656,.807,-2.252,-2.222),(.807,.897,-2.222,-2.174)]:
 def q(x,y,z):return (x,y,z)
 f('graphite',[q(a,.319,za),q(b,.319,zb),q(b,.385,zb),q(a,.385,za)],(0,0,-1))
 f('satin',[q(a,.383,za),q(b,.383,zb),q(b,.398,zb+.011),q(a,.398,za+.011)],(0,1,-1))
 if a>=.421:
  f('darkCoat',[q(a,.397,za+.012),q(b,.397,zb+.012),q(b,.433,zb+.021),q(a,.433,za+.021)],(0,.4,-1))
f('amber',[(.71,.343,-2.245),(.839,.342,-2.209),(.839,.368,-2.209),(.71,.369,-2.245)],(0,0,-1))
group('Rear window sunshade')
# The blade feet follow the actual rear glazing; all blades span between side rails.
for j in range(5):
 z=.975+.145*j
 def g(x,t):
  deck=.77+.067*(1.74/2.18)**3+.042*(1-((1.74-1.38)/.74)**2)-.009
  return 1.0976+(deck-1.0976)*(t-.9104)/.8296-.016*(x/.62)**2
 rings=[]
 for x,offset in [(0,.061),(.605+.044*(z-.975),0)]:
  # Straight folded blades meet in a V at the centreline. The outer feet
  # still reach the stock rails. No intermediate cuts on the flat vanes.
  t=z+offset
  rings.append([(x,g(x,t)+.047,t-.040),(x,g(x,t)+.054,t-.023),
                (x,g(x,t)+.026,t+.053),(x,g(x,t)+.013,t+.053)])
 lane(['graphite','satin','rubber'],rings,[(0,1,-1),(0,1,0),(0,0,1)])
 f('graphite',rings[-1],(1,0,0))
for z0,z1 in [(.938,1.30),(1.30,1.635)]:
 x0=.610+.044*(z0-.975);x1=.610+.044*(z1-.975)
 f('graphite',[(x0,g(x0,z0),z0),(x1,g(x1,z1),z1),(x1,g(x1,z1)+.047,z1),(x0,g(x0,z0)+.047,z0)],(1,0,0))
save('Cassette')
group('Pressed bed channels')
# Rib crests fade into the low floor rather than floating rods.
for x in [.083,.231,.379,.523]:
 rings=[]
 for z,w,h in [(.773,.010,.003),(.842,.034,.022),(1.956,.034,.022),(2.015,.010,.003)]:
  rings.append([(x-w,.737,z),(x-w*.54,.737+h,z),(x+w*.54,.737+h,z),(x+w,.737,z)])
 lane(['rib','satin','bed'],rings,[(-1,1,0),(0,1,0),(1,1,0)])
group('Pressed wheel tub')
rr=[]
for z,h in [(1.018,.739),(1.086,.81),(1.190,.892),(1.278,.914),(1.494,.914),(1.584,.89),(1.679,.811),(1.750,.739)]:
 rr.append([(.590,.736,z),(.609,h-.003,z),(.638,h+.008,z),(.767,h+.010,z),(.806,.743,z)])
lane(['bed','rib','rib','bed'],rr,[(-1,.2,0),(-1,1,0),(0,1,0),(1,1,0)])
group('Box rail and raked tubular sport hoop')
# Two continuously bent members meet above the cab-side foot, with a triangulated brace into the rail.
tube([(0,1.420,.881),(.602,1.420,.881),(.675,1.404,.879),(.718,1.363,.877),(.763,1.24,.864),(.808,1.004,.813)],.034,'titanium')
tube([(.702,1.378,.882),(.740,1.342,.993),(.791,1.163,1.300),(.812,1.015,1.548)],.027,'satin',7)
for z in [.81,1.555]:
 extrusion('satin',[(.761,1.015,z-.073),(.852,1.015,z-.052),(.852,1.015,z+.061),(.767,1.015,z+.071)],(0,-.069,0),(0,1,0),'graphite')
group('Bed rail cap and tailgate')
rail=[]
for z,x,y in [(.720,.835,.966),(.843,.867,1.017),(1.270,.873,1.022),(1.778,.870,1.018),(1.963,.861,1.024),(2.127,.857,1.101)]:
 rail.append([(x-.086,y-.048,z),(x-.079,y-.012,z),(x-.066,y,z),(x+.010,y+.002,z),(x+.032,y-.012,z),(x+.056,y-.068,z)])
lane(['bed','satin','rib','satin','darkCoat'],rail,[(-1,0,0),(-1,1,0),(0,1,0),(1,1,0),(1,0,0)])
# The returned gate also supplies the existing kit wing and spoiler mounting height.
rr=[]
for x in [0,.49,.730,.788]:
 rr.append([(x,.738,2.032),(x,1.066,2.052),(x,1.119,2.072),(x,1.131,2.104),(x,1.107,2.138),(x,.939,2.176)])
lane(['bed','rib','satin','darkCoat','coat'],rr,[(0,0,-1),(0,.4,-1),(0,1,0),(0,1,1),(0,0,1)])
f('darkCoat',rr[-1],(1,0,0))
group('Wheel-arch eyebrows and integrated bed step')
# Follow the cut tyre opening. Flanges rise gradually at both ends, rather than a box over each axle.
for hub,rise in [(-1.38,.073),(1.38,.065)]:
 rr=[]
 for j in range(11):
  t=pi*j/10;v=sin(t);z=hub+.394*cos(t);q=.343+.390*v
  w=1-.001*max(0,1-z*z)+max(0,1-((abs(z)-1.38)/.74)**2)*rise
  rr.append([(w+.013,q-.001,z),(w+.041+.013*v,q+.001,z),(w+.048+.019*v,q+.022+.025*v,z),(w+.015,q+.030+.046*v,z)])
 lane(['rubber','graphite','darkCoat'],rr,[(1,-1,0),(1,.1,0),(1,1,0)])
group('Rear bumper corner steps')
# A single cast step: the old two stacked prisms had coplanar walls over
# much of their depth. Keep the original sole and tread elevations.
y=.283
poly=[(.427,y,2.222),(.483,y,2.268),(.775,y,2.282),(.885,y,2.252),(.92,y,2.192),(.815,y,2.162),(.452,y,2.166)]
extrusion('satin',poly,(0,-.094,0),(0,1,0),'graphite')
group('Stamped gate handle and rear lighting')
def gate(x,y,off=0):return (x,y,2.228+off-.018*max(0,(x-.67)/.22)**2)
# Fold the tailgate pressing into the panel itself. The bevel around its
# long inset catches light across the full width in the chase camera.
outer=[gate(x,y,.009) for x,y in [(0,.600),(.611,.600),(.661,.626),(.665,.750),(.603,.782),(0,.782)]]
inner=[gate(x,y,-.002) for x,y in [(0,.624),(.594,.624),(.635,.643),(.638,.732),(.589,.755),(0,.755)]]
for j in range(len(outer)-1):
 a,b=outer[j:j+2]
 f('satin',[a,b,(b[0],b[1],b[2]-.019),(a[0],a[1],a[2]-.019)],(a[0],(a[1]+b[1])/2-.691,0))
 f('litCoat' if j<2 else 'darkCoat',[a,b,inner[j+1],inner[j]],(0,0,1))
f('coat',inner,(0,0,1))
f('rubber',[gate(0,.796,.004),gate(.151,.796,.004),gate(.181,.816,.004),gate(.166,.861,.004),gate(0,.861,.004)],(0,0,1))
f('titanium',[gate(0,.835,.009),gate(.145,.835,.009),gate(.157,.851,.009),gate(0,.851,.009)],(0,0,1))
poly=[gate(.696,.651,.006),gate(.882,.651,.006),gate(.924,.698,.006),gate(.925,.921,.006),gate(.898,.944,.006),gate(.709,.934,.006)]
extrusion('graphite',poly,(0,0,-.045),(0,0,1),'satin')
for i,(y,tag) in enumerate([(.676,'pearl'),(.724,'brake'),(.777,'brake'),(.830,'brake'),(.883,'amber')]):
 hi=.887 if i==0 else .907
 f(tag,[gate(.715,y,.015),gate(hi,y+.003,.015),gate(hi,y+.041,.015),gate(.715,y+.037,.015)],(0,0,1))
save('Caldera')
pathlib.Path(args[0]).write_text(json.dumps(assembly,separators=(',',':'))+'\n')
if len(args)>1:
 for o in bpy.context.scene.objects:
  if o.name.startswith('Caldera'):o.location.x+=2.9
 bpy.ops.wm.save_as_mainfile(filepath=str(pathlib.Path(args[1]).resolve()))
