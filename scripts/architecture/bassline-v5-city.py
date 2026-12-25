"""The Switchyard, Verdigris Exchange and Nocturne Baths. Original metre-scale Bassline architecture.
blender -b -t 2 -P scripts/architecture/bassline-v5-city.py -- src/course-design/bassline-v5-city.bin [preview.png]
Runtime data is the triangulated Blender meshes, not a reconstruction in JS.
"""
from math import sin, cos, pi, sqrt
from pathlib import Path
import struct, sys
import bpy
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
# Original material library: smoked teal curtain walls, moonstone mullions,
# warm inhabited rooms behind the setback and narrow emissive soffits.
paints=dict(bed='27223c', plinth='45435d', soffit='343650', brass='ce937c', shell='c6b6cd',
    rail='787daf', indigo='403b85', curtain='307780', midnight='234457', glazing='518695',
    amber='ffc581', ruby='fa6489', jade='81f4d0', pearl='e9decc', violet='987ee6')
def srgb(s):return [int(s[i:i+2],16)/255 for i in (0,2,4)]
def linear(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def gama(v):return round(255*(12.92*v if v<=.0031308 else 1.055*v**(1/2.4)-.055))
mats={}
for k,s in paints.items():
    c=[linear(v) for v in srgb(s)]
    m=bpy.data.materials.new(k);m.diffuse_color=(*c,1);m.use_nodes=True;mats[k]=m
    b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1)
    b.inputs['Metallic'].default_value=.48 if k in ('shell','brass','rail','glazing') else .14
    b.inputs['Roughness'].default_value=.32 if k in ('curtain','glazing','rail') else .57
    if k in ('amber','ruby','jade','pearl','violet'):
        b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=.32
def enc(fmt,a):return struct.pack('<'+str(len(a))+fmt,*a)
def bpos(v):return (v[0],-v[2],v[1])
def gpos(v):return (v.x,v.z,-v.y)
class City:
    def __init__(self,name,near):
        self.name=name;self.near=near;self.V=[];self.F=[];self.tags=[];self.lookup={}
        self.anim=(0,lambda p:(0,0,0));self.motion=[]
    def face(self,points,material):
        idx=[]
        for p in points:
            key=tuple(round(a*20) for a in p);xyz=tuple(a/20 for a in key)
            g,fn=self.anim;v=tuple(round(x*8) for x in fn(xyz));k=(key,v,g)
            if k not in self.lookup:
                self.lookup[k]=len(self.V);self.V.append(bpos(xyz));self.motion.append((*v,g))
            idx.append(self.lookup[k])
        if len(set(idx))==len(idx): self.F.append(idx);self.tags.append(list(paints).index(material))
    def skin(self,a,b,m):
        for i in range(len(a)):
            j=(i+1)%len(a);self.face([a[i],a[j],b[j],b[i]],m[i%len(m)] if isinstance(m,list) else m)
    def round(self,x,y,z,w,d,r,tw=0):
        r=min(w*.49,d*.49,r);t=3 if self.near else 1
        pts=[]
        for i in range(4):
            a=i*pi/2
            X=[1,-1,-1,1][i]*(w/2-r);Z=[1,1,-1,-1][i]*(d/2-r)
            for j in range(t+1):
                ang=a+j*pi/(2*t);xx=X+r*cos(ang);zz=Z+r*sin(ang)
                pts.append((x+xx*cos(tw)-zz*sin(tw),y,z+xx*sin(tw)+zz*cos(tw)))
        return pts
    def box(self,x,y,z,w,h,d,r,side,top=None,tw=0):
        a=self.round(x,y,z,w,d,r,tw);b=self.round(x,y+h,z,w,d,r,tw)
        self.skin(b,a,side);self.face(b[::-1],top or (side[0] if isinstance(side,list) else side))
    def pipe(self,a,b,r,tag,n=5):
        A,B=Vector(a),Vector(b);t=(B-A).normalized();u=t.cross(Vector((0,1,0) if abs(t.y)<.8 else (0,0,1))).normalized();v=t.cross(u)
        R=[r*(cos(i*2*pi/n)*u+sin(i*2*pi/n)*v) for i in range(n)]
        self.skin([tuple(A+p) for p in R],[tuple(B+p) for p in R],tag)
    def base(self,w,d):
        self.box(0,-55,0,w,53,d,6,'bed','plinth')
        self.box(0,-3,0,w+2,3,d+2,7,'plinth','shell')
        self.box(0,0,0,w*.96,3,d*.95,6,'midnight','rail')
        if self.near:
            for x in range(-int(w/2)+4,int(w/2)-1,7):
                self.box(x,-30,d/2+.1,1.3,25,1.4,.28,'plinth')
    def office(self,x,z,y,w,d,floors,step,lean=0):
        # The glass lives behind a continuous pierced structural skin; drawing
        # only stripes on the facade would lose the self-occluding ledges.
        for i in range(floors):
            t=i/max(1,floors-1);cx=x+lean*t;a=y+i*step
            W=w*(1-.18*t);D=d*(1-.08*t)
            self.box(cx,a,z,W,step-.6,D,min(5,.21*D),'curtain' if i%3 else 'midnight','glazing')
            self.box(cx,a+step-1,z,W+2.6,.95,D+2.6,min(5.5,.24*D),'brass' if i%4==0 else 'rail','shell')
            if self.near:
                for side in (-1,1):
                    end=max(2,int((W-7)/4.2))
                    for j in range(end):
                        off=((j+.5)/end-.5)*(W-7);Z=z+side*(D*.5+.15)
                        self.face([(cx+off-1.0,a+.8,Z),(cx+off+1.,a+.8,Z),(cx+off+1.,a+step-1.32,Z),(cx+off-1.,a+step-1.32,Z)],
                            'amber' if (j*7+i*11)%13<3 else 'glazing')
                        a0=cx+off-1.72;z1=Z+side*.58
                        self.face([(a0,a+.15,Z),(a0+.20,a+.15,z1),(a0+.20,a+step-.60,z1),(a0,a+step-.60,Z)],'shell')
                        self.face([(a0+.20,a+.15,z1),(a0+.52,a+.15,Z),(a0+.52,a+step-.60,Z),(a0+.20,a+step-.60,z1)],'rail')
        return y+floors*step
    def arch(self,cen,w,h,d,start,end,tag,rad,steps):
        x,y,z=cen;last=None
        for i in range(steps+1):
            t=start+(end-start)*i/steps;pt=(x+w*cos(t),y+h*sin(t),z+d*cos(t))
            if last:self.pipe(last,pt,rad,tag,6 if self.near else 4)
            last=pt
    def bake(self):
        mesh=bpy.data.meshes.new(self.name);mesh.from_pydata(self.V,[],self.F);mesh.update()
        for m in mats.values():mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index',self.tags)
        obj=bpy.data.objects.new(self.name,mesh);sc.collection.objects.link(obj)
        mesh.calc_loop_triangles()
        verts=[];col=[];motion=[];indices=[];slots={};sun=Vector((.45,.84,-.30)).normalized()
        for tri in mesh.loop_triangles:
            face=mesh.polygons[tri.polygon_index];name=list(paints)[face.material_index]
            n=Vector(gpos(face.normal));# some open shell pieces are visible from both sides in game
            k=.75+.25*max(-.7,n.dot(sun)) if name not in ('ruby','amber','jade','pearl','violet') else 1.
            rgb=tuple(gama(linear(c)*k) for c in srgb(paints[name]))
            for ix in tri.vertices:
                key=(ix,rgb,face.material_index)
                if key not in slots:
                    slots[key]=len(verts)//3;verts.extend(round(v*20) for v in gpos(mesh.vertices[ix].co));col.extend(rgb);D=self.motion[ix];motion.extend((*D[:3],4*face.material_index+D[3]))
                indices.append(slots[key])
        payload=enc('h',verts)+enc('B',col)+enc('b',motion)
        # Bound both endpoint poses offline. Runtime attributes are zero-copy
        # views: no vertex walk on first entry (important on mobile).
        pts=[gpos(v.co) for v in mesh.vertices]
        poses=pts+[tuple(p[j]+self.motion[i][j]*.125 for j in range(3)) for i,p in enumerate(pts)]
        centre=tuple((min(p[j] for p in poses)+max(p[j] for p in poses))*.5 for j in range(3))
        radius=sqrt(max(sum((a-b)**2 for a,b in zip(p,centre)) for p in poses))+.1
        return obj,struct.pack('<II4f',len(verts)//3,len(indices),*centre,radius)+payload+bytes((-len(payload))%2)+enc('H',indices)
def exchange(c):
    # Three inhabited terraces: a glazed podium, two splayed lodging towers
    # and a suspended two-storey exchange with a central transport oculus.
    c.base(62,34);c.office(0,0,3,56,28,2,4.0)
    for side in [-1,1]:
        X=side*16;Z=side*3;c.office(X,Z,11,21,21,9 if side==1 else 8,4.8,side*5)
        for z in (-8,8):
            c.pipe((X-8,11,Z+z),(X+side*5-7,50,Z+z),.72,'shell',7)
            c.pipe((X+8,11,Z+z),(X+side*5+7,50,Z+z),.72,'shell',7)
    for y in (28,42):
        c.box(0,y,0,29,3.8,8,2,'midnight','brass')
        if c.near:
            for x in range(-13,15,3):c.pipe((x,y,.0+4.1),(x+2.7,y+3.6,4.1),.26,'amber',4)
    for z in (-3,3):
        c.arch((0,47,z),22,18,0,0,pi,'shell',1.45,22 if c.near else 10)
    # Pinned sun-breaks follow the upper arc. Their radial depth is real;
    # they're part of the profiled roof, rather than a sign drawn onto it.
    for j in range(13 if c.near else 7):
        N=13 if c.near else 7;t=(j+.5)*pi/N
        x=22*cos(t);y=47+18*sin(t)
        c.pipe((x,y,-3.0),(x+1.6*cos(t),y+1.4*sin(t),-1.6),.55,'brass')
        c.pipe((x+1.6*cos(t),y+1.4*sin(t),-1.6),(x,y,3.0),.55,'shell')
    # A segmented crown grows upward from fixed feet; its two anchors never move.
    c.anim=(2,lambda p:(0,max(0,p[1]-48)*.35,0))
    c.arch((0,48,0),17,14,0,0,pi,'jade',1.0,28 if c.near else 10)
    c.anim=(0,lambda p:(0,0,0))
def baths(c):
    # Wrapped glass terraces around a sunken performance bowl. Radial,
    # section-cut rings retain a visible opening rather than becoming disks.
    c.base(57,44)
    N=46 if c.near else 21
    def strip(i,frac,outer,dy):
        a=(-.20+1.47*frac)*pi
        radius=(25-i*.88+outer);return (radius*cos(a),3+i*4.05+dy, .79*radius*sin(a)-i*.45)
    for j in range(8):
        A=[strip(j,k/N,0,0) for k in range(N+1)];B=[strip(j,k/N,0,3.5) for k in range(N+1)]
        for k in range(N):
            glass='amber' if (k+7*j)%12<2 and c.near else ('curtain' if k%4 else 'glazing')
            c.face([A[k],A[k+1],B[k+1],B[k]],glass)
            u=k/N;v=(k+1)/N
            a,b=strip(j,u,1.4,3.28),strip(j,v,1.4,3.28);d,e=strip(j,u,1.4,4.05),strip(j,v,1.4,4.05)
            c.face([a,b,e,d],'brass' if j%3==0 else 'rail')
            c.face([d,e,strip(j,v,-4.5,4.05),strip(j,u,-4.5,4.05)],'shell')
            c.face([strip(j,u,-4.5,4.05),strip(j,v,-4.5,4.05),strip(j,v,-4.5,.1),strip(j,u,-4.5,.1)],'midnight')
            if c.near and k%2==0:c.pipe(strip(j,u,.2,.05),strip(j,u,.2,3.6),.21,'shell',4)
        for k in [0,N]:
            u=k/N;c.face([strip(j,u,0,0),strip(j,u,-4.5,0),strip(j,u,-4.5,4.05),strip(j,u,0,4.05)],'shell')
    # Ellipsoidal illuminated opening and its pin-mounted kinetic diaphragm.
    for j in range(8):
        a=2*pi*j/8
        c.pipe((5*cos(a),2,5*sin(a)),(10*cos(a),39,10*sin(a)),.78,'brass')
        A,B=2*pi*j/8,2*pi*(j+1)/8
        c.pipe((10*cos(A),38,10*sin(A)),(10*cos(B),38,10*sin(B)),.75,'jade')
    for j in range(16 if c.near else 10):
        N=16 if c.near else 10;a=2*pi*j/N;b=2*pi*(j+.8)/N
        def P(t,r,h):return (r*cos(t),h,r*sin(t))
        c.anim=(0,lambda p:(-.38*p[0],max(0,p[1]-38)*1.05,-.38*p[2]) if p[1]>39 else (0,0,0))
        c.face([P(a,10,38),P(b,10,38),P(b,4.6,46),P(a,4.6,46)],'ruby' if j%2==0 else 'brass')
    c.anim=(0,lambda p:(0,0,0))
def switchyard(c):
    # Cantilevered transit hotel anchored by two tapering pylons. Broad
    # pinned sunshades project beyond the inhabited glass ribbon at its crest.
    c.base(61,30)
    for s in (-1,1):
        for z in (-6.6,6.6):
            c.pipe((s*20,2,z),(s*10,48,z),2.2,'shell',9 if c.near else 5)
            c.pipe((s*20,2,z),(s*25,39,z),1.3,'brass',7 if c.near else 5)
    c.office(-11,-1,3,25,19,4,4.5)
    for j in range(4):c.office((-1)**j*5,0,24+j*5.2,54-2*j,18,1,4.5)
    for k in range(11 if c.near else 7):
        N=11 if c.near else 7;f=k/(N-1);x=(f-.5)*53;h=9+11*sin(f*pi)
        a=(x,45,0);b=(x+1.55,45,0);c.pipe((x,43,0),a,.67,'rail')
        c.anim=(1,lambda p:(max(0,p[1]-45)*.50,max(0,p[1]-45)*.15,-max(0,p[1]-45)*.27))
        c.face([a,b,(x+5.25,45+h,4),(x+3.7,45+h,4)],'pearl' if k%2 else 'violet')
        c.face([a,(x+3.7,45+h,4),(x+1.65,45+h,-.4)],'brass')
        c.anim=(0,lambda p:(0,0,0))
series=[('Exchange',exchange),('Nocturne Baths',baths),('Switchyard',switchyard)]
result=[];counts=[]
for ix,(name,model) in enumerate(series):
    lods=[]
    for near in (False,True):
        kit=City(name+(' detail' if near else ' distance'),near);model(kit);o,data=kit.bake();lods.append(data)
        o.hide_render=not near;o.location.x=(ix-1)*80
        counts.append((o.name,len(o.data.loop_triangles)))
    result.append(lods)
Path(args[0]).write_bytes(b'BCD2'+b''.join(data for family in result for data in family))
print('BASSLINE_BLENDER_CITY',counts)
if len(args)>1:
    sc.world=bpy.data.worlds.new('Ultramarine');sc.world.use_nodes=True
    sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.13,.14,.26,1);sc.world.node_tree.nodes['Background'].inputs[1].default_value=.48
    for pos,power,tint,size in [((-90,-80,140),180000,(1,.69,.52),85),((80,-50,125),125000,(.57,.82,1),90),((25,75,82),190000,(.89,.44,1),70)]:
        bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;o.data.energy=power;o.data.color=tint;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(Vector((0,0,15))-o.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add(location=(82,-250,129));o=bpy.context.object;sc.camera=o;o.rotation_euler=(Vector((0,0,17))-o.location).to_track_quat('-Z','Y').to_euler()
    o.data.type='ORTHO';o.data.ortho_scale=278;o.data.clip_end=1000
    sc.render.engine='CYCLES';sc.cycles.samples=18;sc.cycles.use_denoising=False
    sc.render.resolution_x=1100;sc.render.resolution_y=480;sc.render.resolution_percentage=100
    sc.render.filepath=str(Path(args[1]).absolute());bpy.ops.render.render(write_still=True)
