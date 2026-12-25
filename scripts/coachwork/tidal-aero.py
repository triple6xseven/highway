"""Blender 4.3: model two bolt-on aero components and bake their mirrored half-mesh.
blender -b -t 1 --python-exit-code 1 -P scripts/coachwork/tidal-aero.py -- src/tidal-aero.json /tmp/Tidal.blend
Each station below is a real section in metres (body x, vertical y, rearward z).
Zero z = bumper mount face. Edit source and regenerate; no textures or external assets.
"""
import base64, json, math, pathlib, struct, sys
import bpy, bmesh
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
mats=[]
for name, rgb in [('Clearcoat',(.50,.08,.19)),('Edge',(.72,.18,.27)),('Machined alloy',(.65,.76,.82)),
                  ('Violet titanium',(.14,.08,.18)),('Carbon',(.043,.047,.061)),('Gasket',(.014,.016,.024))]:
    m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);mats.append(m)
def coll(name):
    c=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(c);return c

def object_mesh(c,name,vertices,faces,slots):
    m=bpy.data.meshes.new(name)
    m.from_pydata([(x,-z,y) for x,y,z in vertices],[],faces);m.update()
    assert not m.validate(),name
    for mat in mats:m.materials.append(mat)
    m.polygons.foreach_set('material_index',slots)
    b=bmesh.new();b.from_mesh(m);bmesh.ops.recalc_face_normals(b,faces=list(b.faces));b.to_mesh(m);b.free()
    o=bpy.data.objects.new(name,m);c.objects.link(o)
    o.modifiers.new('Opposite side', 'MIRROR').use_clip=True
    return o

def solid(c,name,rings,tags,ends=4):
    n=len(rings[0]);f=[tuple(range(n-1,-1,-1))];s=[ends]
    for j in range(len(rings)-1):
        for i in range(n):
            k=(i+1)%n;f.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i));s.append(tags[i])
    f.append(tuple(range((len(rings)-1)*n,len(rings)*n)));s.append(ends)
    return object_mesh(c,name,[p for row in rings for p in row],f,s)

front=coll('01 · Tideknife')
# Separate swept scythes expose a notch along the centreline. The outer
# reflex bends back and up rather than cutting across the tyre opening.
stations=[(.034,.12,-.151,.12),(.15,.128,-.207,.11),(.34,.136,-.221,.105),
          (.58,.152,-.190,.096),(.78,.179,-.128,.102),(.925,.215,-.029,.073),
          (.969,.273,.065,.044)]
rows=[]
for x,h,z,d in stations:
    rows.append([(x,h,z),(x,h+.016,z+.014),(x,h+.022,z+d),
                 (x,h+.009,z+d+.039),(x,h-.02,z+d+.017),(x,h-.012,z+.009)])
solid(front,'01.1 Scimitar airfoils',rows,[2,0,4,5,4,3])
for k,(x,z) in enumerate([(.175,-.124),(.535,-.101)]):
    # Stepped carrier/isolator: blade -> bumper. Only its foot enters the shell.
    side=[(.132,z),(.151,z-.012),(.256,.004),(.260,.059),(.226,.082),(.207,.03)]
    solid(front,'01.2 Clevis '+str(k),[[(u,h,d) for h,d in side] for u in [x-.014,x+.014]],
          [4,2,4,5,4,4],3)
# Outboard kick-up tongue above the main blade with real daylight between them.
wing=[]
for x,h,z,l in [(.65,.168,-.108,.060),(.765,.208,-.139,.077),(.875,.245,-.095,.079),(.937,.293,-.028,.051)]:
    wing.append([(x,h,z),(x,h+.010,z+.009),(x,h+.029,z+l),(x,h+.013,z+l+.006),(x,h-.004,z+.008)])
solid(front,'01.3 Raised end vanes',wing,[2,4,0,4,3])
for x,h,z in [(.72,.172,-.066),(.892,.217,-.016)]:
    solid(front,'01.4 Vane standoff '+str(x),
          [[(x+a,h+dy,z+b) for a,b in [(-.011,-.014),(.011,-.014),(.011,.014),(-.011,.014)]]
           for dy in [0,.063]], [3,4,3,4],5)
rear=coll('02 · Pelagic')
# Hollow flared diffuser tunnels. Three ring stations for both skins; no face
# seals either aperture. Carbon throat tapers into the existing bumper cavity.
def outline(z,x0,x1,lo,hi,bevel,inner=False):
    x0+=.014*inner;x1-=.014*inner;lo+=.016*inner;hi-=.015*inner
    return [(x,zv,z) for x,zv in [(x0+bevel,lo),(x1-bevel,lo+.004),(x1,lo+bevel),
        (x1,hi-bevel),(x1-bevel,hi),(x0+bevel*.77,hi-.013),(x0,hi-bevel),(x0,lo+bevel)]]
stations=[(-.104,.052,.347,.101,.208,.023),(.025,.037,.374,.084,.234,.030),
          (.153,.025,.395,.078,.264,.039),(.177,.024,.395,.079,.263,.038)]
rings=[outline(*row) for row in stations]+[outline(*row,True) for row in reversed(stations)]
faces=[];slots=[]
for j in range(len(rings)):
    for i in range(8):
        k=(i+1)%8;n=(j+1)%len(rings);faces.append((j*8+i,j*8+k,n*8+k,n*8+i))
        slots.append((2 if i in (0,1,7) else 0) if j==3 else 5 if j>=4 else (3 if j==2 else 4))
object_mesh(rear,'02.1 Bellmouth / folded inner and outer skin',[p for ring in rings for p in ring],faces,slots)
# Running skegs step outboard underneath the exhaust, not through the outlet.
for j,(x,sweep) in enumerate([(.435,.012),(.574,.057),(.688,.112)]):
    def keel(offset):return [(x+offset,.12,-.138),(x+offset,.08,-.061),(x+sweep+offset,.073,.105+.016*j),
        (x+sweep+offset,.094,.157+.016*j),(x+sweep+offset,.132,.124+.015*j),(x+offset,.141,-.09)]
    solid(rear,'02.2 Hydrofoil skeg '+str(j),[keel(-.010),keel(.010)],[4,2,0,2,3,4],4)
solid(rear,'02.3 Bridging footplate',
      [[(x,h,z) for h,z in [(.134,-.136),(.142,-.12),(.134,d),(.119,d-.004),(.12,-.133)]]
       for x,d in [(.316,.020),(.471,.042),(.68,.065),(.824,.092)]],[4,4,3,5,5])
def pack(c):
    points={};normals={};groups={};faces=[]
    def index(table,val):
        if val not in table:table[val]=len(table)
        return table[val]
    for o in sorted(c.objects,key=lambda o:o.name):
        mesh=o.data;mesh.calc_loop_triangles()
        for t in mesh.loop_triangles:
            tag=t.material_index;group=groups.setdefault(tag,{});p=[]
            for i in t.vertices:
                x,y,z=mesh.vertices[i].co;p.append(tuple(round(a*1000) for a in (x,z,-y)))
            n=(Vector(p[1])-Vector(p[0])).cross(Vector(p[2])-Vector(p[0]));assert n.length_squared>0,o.name
            normal=index(normals,tuple(round(a*32767) for a in n.normalized()))
            faces.append((tag,[index(group,(index(points,v),normal)) for v in p]))
    lens=[];keys=[];offset={};num=0
    for tag,group in sorted(groups.items()):
        offset[tag]=num;num+=len(group);lens.extend((tag,len(group)))
        keys.extend(v for pair in group for v in pair)
    arrays=[[v for p in points for v in p],[v for n in normals for v in n],lens,keys,
            [offset[tag]+i for tag,face in faces for i in face]]
    words=[*map(len,arrays),*(v for a in arrays for v in a)]
    print(c.name, 'triangles:',2*len(faces))
    return base64.b64encode(struct.pack('<'+'h'*len(words),*words)).decode()
pathlib.Path(args[0]).write_text(json.dumps([pack(front),pack(rear)],separators=(',',':'))+'\n')
if len(args)>1:bpy.ops.wm.save_as_mainfile(filepath=str(pathlib.Path(args[1]).absolute()),compress=True)
