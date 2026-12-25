"""Rebuild three playable roadside instruments, using Blender, from authored profiles.
blender -b -t 2 -P scripts/architecture/bassline-instruments.py [-- /tmp/instruments.png]
All dimensional data is expressed in metres; the interchange frame is X/right,
Y/up, Z/road. A retained Blender scene (optional --blend=/path) is editable.
"""
import base64, json, math, struct, sys
from pathlib import Path
import bpy
from mathutils import Vector
from math import sin, cos, pi
ROOT=Path(__file__).resolve().parents[2]
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
TAU=2*pi
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
# Patinated gunmetal, satin pewter, hot brass, ivory ceramic, ruby glass,
# mint phosphor and near-black baffle. In game the same pigments reflect the sky.
palette=[(.046,.039,.10),(.44,.49,.59),(.83,.37,.11),(.93,.73,.60),(.86,.06,.22),(.025,.80,.74),(.015,.012,.038)]
materials=[]
for k,(name,col) in enumerate(zip(['Anodised indigo','Turned silver','Lacquered copper','Champagne ceramic','Ruby cathode','Aqua cathode','Acoustic felt'],palette)):
    mat=bpy.data.materials.new(name);mat.diffuse_color=(*col,1);mat.use_nodes=True
    p=mat.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1)
    p.inputs['Metallic'].default_value=.79 if k in (0,1,2) else .19
    p.inputs['Roughness'].default_value=.27 if k!=6 else .69
    if k in (4,5):p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=.65
    materials.append(mat)
def V(p):return Vector((p[0],-p[2],p[1]))
objects={}
collection=None
def make(name,vs,faces,inks,joint=0,weights=None,group=0):
    m=bpy.data.meshes.new(name);m.from_pydata([V(p) for p in vs],[],faces);m.update()
    o=bpy.data.objects.new(name,m);collection.objects.link(o)
    for mat in materials:m.materials.append(mat)
    for i,f in enumerate(m.polygons):f.material_index=inks[i] if isinstance(inks,list) else inks;f.use_smooth=True
    o['joint']=joint;o['tone']=group
    if weights:
        attr=m.attributes.new('influence','FLOAT','POINT')
        for d,w in zip(attr.data,weights):d.value=w
    objects[collection.name].append(o)
    return o
def tube(name,points,r,ink,sides=8,joint=0,group=0,weights=None,oval=1):
    p=[Vector(x) for x in points];v=[];f=[];axis=None
    for i,c in enumerate(p):
        t=(p[min(i+1,len(p)-1)]-p[max(i-1,0)]).normalized()
        if axis is None:axis=Vector((0,0,1)) if abs(t.z)<.87 else Vector((1,0,0))
        n=(axis-t*t.dot(axis)).normalized();b=t.cross(n);axis=n
        for k in range(sides):
            a=TAU*k/sides;v.append(c+(r[i] if isinstance(r,list) else r)*(oval*cos(a)*n+sin(a)*b))
        if i:
            for k in range(sides):
                h=i*sides+k;j=i*sides+(k+1)%sides;f.append((h-sides,j-sides,j,h))
    f.extend([tuple(reversed(range(sides))),tuple(len(v)-sides+k for k in range(sides))])
    return make(name,v,f,ink,joint,[w for w in weights for k in range(sides)] if weights else None,group)
def arc(name,center,rad,lo,hi,r,ink,seg=36,joint=0):
    p=[(center[0]+rad*cos(a),center[1]+rad*sin(a),center[2]) for a in [lo+(hi-lo)*i/seg for i in range(seg+1)]]
    return tube(name,p,r,ink,6,joint)
def lathe(name,ctr,axis,profile,inks,n=24,joint=0,group=0,w=None):
    """Continuous exterior/interior with a rolled lip. Material varies by ring."""
    c=Vector(ctr);axis=Vector(axis).normalized();bx=axis.cross(Vector((0,1,0)) if abs(axis.y)<.8 else Vector((0,0,1))).normalized();bz=axis.cross(bx)
    v=[];f=[];m=[]
    for i,(l,r) in enumerate(profile):
        for k in range(n):v.append(c+l*axis+r*(cos(TAU*k/n)*bx+sin(TAU*k/n)*bz))
        if i:
            for k in range(n):
                b=i*n+k;d=i*n+(k+1)%n;f.append((b-n,d-n,d,b));m.append(inks[i-1])
    return make(name,v,f,m,joint,[x for x in w for _ in range(n)] if w else None,group)
def smooth(points,count):
    from mathutils.geometry import interpolate_bezier
    a,b,c,d=map(Vector,points)
    return interpolate_bezier(a,b,c,d,count)
def new(name):
    global collection
    collection=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(collection);objects[name]=[]
new('tower')
# Azimuth observatory: a fixed fork cradles a mechanical aperture. Rails have
# actual returns, little wheels have hubs, and the wheel has open negative space.
C=(0,24.5,1.9)
for side in [-1,1]:
    p=smooth([(side*2,0,-1),(side*3,11,-2),(side*16.5,12,-2),(side*13.8,25,-.2)],15)
    tube('Cast fork / exterior rib',p,.84,0,8)
    tube('Fork / raised machined feather',[(x,y,z+.80) for x,y,z in p],.19,2,6)
    lathe('Trunnion / axle cap',(side*13.65,24.5,-1),(0,0,1),[(-.5,1.4),(0,1.85),(.6,1.85),(.78,1.55),(.78,.75),(.96,.65),(.96,.04)],[0,2,1,0,2,1],14)
for rad,z,r,ink in [(13.2,-1,.49,0),(13.65,.25,.35,1),(12.95,1.15,.22,2),(11.95,2.1,.19,4)]:
    arc('Optical cell / rolled hoop',(0,24.5,z),rad,0,TAU,r,ink,52)
for i in range(10):
    a=TAU*i/10
    # Hooked spiral impeller vanes: tapered shoulders arch away from the core.
    v=[];f=[];m=[]
    for j in range(8):
        t=j/7;phi=a+.50*t+.15*sin(pi*t);r=3.+8.9*t;width=.10+.115*sin(pi*t)
        for off,depth in [(-width,.0),(-width,.33),(.68*width,.59),(width,.19),(width,-.06)]:
            v.append((r*cos(phi+off),24.5+r*sin(phi+off),2.25+depth+.75*sin(t*pi)))
        if j:
            for k,ink in enumerate([0,2 if i%2 else 1,3,0]):
                u=j*5+k;f.append((u-5,u-4,u+1,u));m.append(ink)
    make('Rotor / swept impeller blade',v,f,m,1)
    arc('Vernier / copper scale',(0,24.5,1.55),13.1,a+.07,a+.43,.17,3 if i%2 else 2,5)
lathe('Axial jewel and concentric throat',(0,24.5,1),(0,0,1),[(0,3.8),(1.2,3.9),(1.8,3.55),(1.83,2.4),(2.2,2.15),(2.65,1.4),(2.75,.12)],[0,2,1,6,5,5],28)
new('ribbon')
# Two cathedral-like bow arms carry a graduated string fan. Pinned metal
# strings oscillate independently; ends and tuning keys do not follow the wave.
for side in [-1,1]:
    p=smooth([(side*1.3,-1,0),(side*9.3,1,-1.7),(side*16.5,14,-.4),(side*10.8,28.5,1.3)],21)
    tube('Resonator / carved bow',p,[.70+1.12*sin(pi*j/20) for j in range(21)],0,9)
    tube('Bow / enamel edge',[(x,y,z+1) for x,y,z in p],.33,2,7)
    tube('Bow / tracer return',[(x-side*.81,y,z+.20) for x,y,z in p],.19,5,6)
def top(x):return 25.8+2.7*(x/10.8)**2+1.6*sin(x*.21)
xs=[-10.8+21.6*i/24 for i in range(25)]
tube('Soundboard / figured upper bridge',[(x,top(x),1.25) for x in xs],.72,1,9)
tube('Bridge / trailing fillet',[(x,top(x)-.85,.85) for x in xs],.20,2,6)
p=smooth([(-11,6.6,0),(-4.3,1,1.6),(5,3.5,1.8),(11,11.4,1)],19)
tube('Soundboard / lower cheek',p,.85,0,9)
for i in range(9):
    x=-8.8+i*2.2;base=4.2+.034*(x+3.1)**2;cap=top(x)
    points=[];weights=[]
    for j in range(13):
        t=j/12;points.append((x*(.79+.21*t),base+(cap-base)*t,1.55+.18*sin(pi*t)));weights.append(sin(pi*t))
    tube('Soundboard / sprung phosphor string',points,.14+(i%3)*.035,3 if i%2 else 5,6,2,3+i,weights)
    lathe('Bridge / ceramic peg',(x,cap,1),(0,0,1),[(0,.63),(.64,.63),(.88,.52),(1.12,.25),(1.13,.02)],[0,2,1,2],10)
new('crystal')
# An acoustic plant, not pyramids: five separate flared bells surround a fluted
# compression chamber. Brass bores are double-walled; the internal velvet
# throat stays dark against the ring, like a real open horn.
lathe('Chamber / stepped plunger',(0,0,0),(0,1,0),[(-1,4.6),(1,4.9),(1.45,4.7),(2.1,3.1),(8.2,2.6),(8.7,3.35),(10.1,3.35),(10.6,2.9),(14.6,2.3)],[0,1,2,0,1,0,2,0],24)
for i in range(5):
    a=TAU*i/5+.25;dx,dz=cos(a),sin(a);h=[14.7,19.,15.4,17.4,20.2][i]
    p=smooth([(dx*2,4.4,dz*2),(dx*7.1,4.5,dz*7.1),(dx*4.8,11,dz*4.8),(dx*5.7,h,dz*5.7)],13)
    tube('Manifold / recurved feed pipe',p,.92,1 if i%2 else 2,8)
    axis=Vector((dx*.70,.60,dz*.70)).normalized();base=Vector((dx*5.7,h,dz*5.7))
    profile=[(-.65,.84),(0,1.),(.6,1.16),(1.7,1.49),(2.6,2.13),(3.25,2.93),(3.75,3.75),(3.91,3.92),(4.1,3.90),(4.20,3.69),(4.03,3.50),(3.38,2.72),(2.55,1.70),(1.48,1.12),(.75,.74),(.77,.03)]
    lathe('Bell / rolled bell and deep bore',base,axis,profile,[0,2,0,1,1,2,2,3,2,2,0,0,6,6,6],22)
    lathe('Bell / moving valve throat',base,axis,[(1.21,.06),(1.25,.84),(1.42,.84),(1.52,.62),(1.55,.02)],[6,2,4,4],16,3,10+i,[1]*5)
    lathe('Valve / pressure collar',(dx*5.25,h-2.8,dz*5.25),(dx*.20,1,dz*.20),[(0,.91),(.25,1.35),(.7,1.35),(.95,.91)],[0,2,1],14)
# Native geometry to a small, untextured, little-endian interchange:
# positions in centimetres, smoothed normals and material/joint/tone/weight.
asset={}
def enc(by):return base64.b64encode(by).decode('ascii')
for name,obs in objects.items():
    p=bytearray();n=bytearray();f=bytearray();idx=bytearray();found={}
    for o in obs:
        mesh=o.data;mesh.calc_loop_triangles();influence=mesh.attributes.get('influence')
        for tri in mesh.loop_triangles:
            for vi in tri.vertices:
                v=mesh.vertices[vi];pos=v.co;no=v.normal
                key=(tuple(round(x*100) for x in (pos.x,pos.z,-pos.y)),tuple(round(x*127) for x in (no.x,no.z,-no.y)),(tri.material_index,o['joint'],o['tone'],round(255*influence.data[vi].value) if influence else 0))
                if key not in found:
                    found[key]=len(found);p+=struct.pack('<hhh',*key[0]);n+=struct.pack('<bbb',*key[1]);f+=bytes(key[2])
                idx+=struct.pack('<H',found[key])
    asset[name]=dict(p=enc(p),n=enc(n),f=enc(f),i=enc(idx))
    print('%s: %d indexed vertices, %d triangles'%(name,len(found),len(idx)//6))
(ROOT/'src/course-design/bassline-instrument-library.js').write_text('// Generated in Blender by scripts/architecture/bassline-instruments.py.\nexport default '+json.dumps(asset,separators=(',',':'))+'\n')
if ARGS:
    for i,(name,obs) in enumerate(objects.items()):
        for o in obs:o.location.x+=(i-1)*35
    bpy.ops.object.camera_add(location=(25,-110,40));camera=bpy.context.object
    camera.rotation_euler=(Vector((0,0,16))-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type='ORTHO';camera.data.ortho_scale=112;scene=bpy.context.scene;scene.camera=camera
    scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=False
    scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.105,.075,.18,1)
    for pos,power,color,size in [((-30,-40,72),69000,(.75,.83,1),48),((32,-15,49),52000,(1,.63,.36),30),((7,32,28),48000,(.32,.68,1),25)]:
        bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size
        o.rotation_euler=(Vector((0,0,16))-o.location).to_track_quat('-Z','Y').to_euler()
    scene.render.resolution_x=1440;scene.render.resolution_y=620;scene.render.resolution_percentage=100
    for arg in ARGS:
        if arg.startswith('--blend='):bpy.ops.wm.save_as_mainfile(filepath=arg[8:])
        else:scene.render.filepath=arg;bpy.ops.render.render(write_still=True)
