"""Original Bassline Highway architectural kit, Blender 4.3.
blender -b -t 3 --python-exit-code 1 -P scripts/architecture/bassline-highway.py -- src/course-design/bassline-highway-assets.json /tmp/Bassline.blend /tmp/Bassline.png

Every dimension is in metres; game (X,Y,Z), Blender (X,-Z,Y); facade -Z.
Runtime atlas is indexed centimetre vertices and immutable face-tone palette.
The lower detail versions keep the structural registration and main luminous
motifs. No external images, textures, fonts, sound or meshes.
"""
import base64, json, math, pathlib, struct, sys
import bpy
from mathutils import Vector
from math import sin, cos, pi
args=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
palette={
 'black':0x170e35,'deep':0x2d1f58,'blue':0x463897,'shell':0x6d5bbc,'steel':0xa195d4,
 'chrome':0xd0bced,'rim':0x756da9,'violet':0xad6dff,'pink':0xff4cbd,'white':0xffecdf,
 'amber':0xffa45d,'cyan':0x47f3ff,'glass':0x24478c,
 'darkpink':0xa8378e,'speaker':0x332454,'cone':0x6650ae,'rubber':0x17112f
}
emit={'cyan','pink','amber','white','violet'}
names=list(palette)
mats=[]
for name,h in palette.items():
    sr=[((h>>shift)&255)/255 for shift in (16,8,0)]
    rgb=[c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in sr]
    m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*rgb,1)
    bs.inputs['Metallic'].default_value=.82 if name in ('steel','chrome','rim') else .24
    bs.inputs['Roughness'].default_value=.24 if name in ('steel','chrome','rim') else .52
    if name in emit:bs.inputs['Emission Color'].default_value=(*rgb,1);bs.inputs['Emission Strength'].default_value=.9
    mats.append(m)
def bl(v):return (v[0],-v[2],v[1])
def game(v):return (v[0],v[2],-v[1])
class Part:
    def __init__(self,name,far=False):
        self.name=name+'-lod' if far else name;self.far=far;self.v=[];self.f=[];self.tags=[];self.lights=[]
        self.collection=bpy.data.collections.new(self.name);sc.collection.children.link(self.collection)
    def face(self,tag,points):
        n=len(self.v);self.v.extend(points);self.f.append(tuple(range(n,n+len(points))));self.tags.append(names.index(tag))
    def q(self,tag,a,b,c,d):self.face(tag,[a,b,c,d])
    def flush(self,label):
        m=bpy.data.meshes.new(label);m.from_pydata([bl(v) for v in self.v],[],self.f);m.update()
        for mat in mats:m.materials.append(mat)
        m.polygons.foreach_set('material_index',self.tags)
        o=bpy.data.objects.new(label,m);self.collection.objects.link(o)
        self.v=[];self.f=[];self.tags=[]
    def tiers(self,x,z,rows,tags,bevel=.22):
        def ring(y,w,d):
            W=w*.5;D=d*.5;b=min(bevel,W*.48,D*.48)
            pts=[(-W+b,-D),(W-b,-D),(W,-D+b),(W,D-b),(W-b,D),(-W+b,D),(-W,D-b),(-W,-D+b)]
            if self.far:pts=[(-W,-D),(W,-D),(W,D),(-W,D)]
            return [(x+X,y,z+Z) for X,Z in pts]
        rings=[ring(*r) for r in rows];k=len(rings[0]);self.face(tags[0],rings[0][::-1])
        for j,(A,B) in enumerate(zip(rings,rings[1:])):
            for i in range(k):
                t=(i+1)%k;self.q(tags[min(j,len(tags)-1)],A[i],A[t],B[t],B[i])
        self.face(tags[-1],rings[-1])
    def box(self,x,y,z,w,h,d,tag,bevel=.16):
        self.tiers(x,z,[(y,w,d),(y+h,w,d)],[tag],bevel)
    def panel(self,x,y,z,w,h,tag,transform=lambda p:p):
        x1=x-w*.5;x2=x+w*.5
        self.q(tag,*map(transform,[(x1,y,z),(x2,y,z),(x2,y+h,z),(x1,y+h,z)]))
    def bar(self,a,b,w,tag,depth=None):
        A=Vector(a);B=Vector(b);t=(B-A).normalized()
        u=t.cross(Vector((0,1,0) if abs(t.y)<.9 else (0,0,1))).normalized()*w*.5
        v=t.cross(u).normalized()*(depth or w)*.5
        if self.far and w<.28:
            # Facade lighting/trim at a distance has no visible end cap.
            # Retain planar surface ribbons based on the near facing plane.
            n=Vector((0,0,1))
            if abs(n.dot(t))>.94:n=Vector((1,0,0))
            q=n.cross(t).normalized()*w*.65
            self.q(tag,tuple(A-q),tuple(A+q),tuple(B+q),tuple(B-q));return
        R=[u+v,-u+v,-u-v,u-v];p=[tuple(A+r) for r in R];q=[tuple(B+r) for r in R]
        self.face(tag,p);self.face(tag,q[::-1])
        for i in range(4):j=(i+1)%4;self.q(tag,p[i],q[i],q[j],p[j])
    def lens(self,x,y,z,r,tag='pink',speaker=True,transform=lambda p:p):
        # Revolved bezel, rubber surround, concave cone, proud centre cap.
        # Negative Z faces the driver. This is a true layered mesh, not
        # picture decals. The dot light remains in exactly the same place.
        n=8 if self.far else 16
        profile=[(r,-.01,'steel'),(.87*r,-.12,'rim'),(.78*r,-.19,'rubber'),
                 (.31*r,-.02,'cone'),(.16*r,-.18,'shell')] if speaker else [(r,0,'chrome'),(.86*r,-.12,'rubber'),(.76*r,-.05,'glass'),(.18*r,-.02,'rim')]
        if self.far:profile=[profile[0],profile[-2],profile[-1]]
        def ring(R,D):return [transform((x+R*cos(i*2*pi/n),y+R*sin(i*2*pi/n),z+D)) for i in range(n)]
        for (R,D,c),(r2,d2,_) in zip(profile,profile[1:]):
            a,b=ring(R,D),ring(r2,d2)
            for i in range(n):j=(i+1)%n;self.q(c,a[i],a[j],b[j],b[i])
        self.face('speaker' if speaker else 'rim',ring(*profile[-1][:2]))
        # Narrow inlaid electroluminescent top markers on each housing.
        arc=4 if self.far else 8
        for i in range(arc):
            a=pi*.14+i*pi*.72/arc;b=pi*.14+(i+1)*pi*.72/arc
            def p(t,R):return transform((x+R*cos(t),y+R*sin(t),z-.055))
            self.q(tag,p(a,r*1.04),p(b,r*1.04),p(b,r*1.085),p(a,r*1.085))
    def ring(self,x,y,z,r,w,tag,n=16):
        n=min(n,8) if self.far else n
        for i in range(n):
            a=2*pi*i/n;b=2*pi*(i+1)/n
            p=lambda t,R:(x+R*cos(t),y+R*sin(t),z)
            self.q(tag,p(a,r),p(b,r),p(b,r-w),p(a,r-w))
    def glint(self,x,y,z,tag,r):
        self.lights.append([x,y,z,palette[tag],r])

def studio(far=False):
    a=Part('studio',far)
    # Urban broadcast exchange: stepped aluminium tower banks with raised
    # studio pods, coherent utility cores and luminous roofline crown.
    a.tiers(0,0,[(0,24,17),(.65,24,17),(.84,23,16)],['deep','chrome'],.55)
    a.box(0,.84,0,21.5,4.2,14.4,'blue',.7)
    a.box(0,5.04,-.2,22.2,.35,14.9,'steel',.6)
    for s,h in [(-1,25.9),(1,23.8)]:
        x=s*7.7;z=1.3
        a.tiers(x,z,[(5.39,7.3,9.3),(14.6,7.3,9.3),(15.1,7.8,9.7),(15.50,7.8,9.7),
                     (h-3.0,6.1,7.6),(h-2.7,6.5,8.0),(h-2.3,6.5,8.0),(h-2.1,4.2,5.9),
                     (h-.48,4.2,5.9),(h,2.4,2.6)],['shell','rim','chrome','blue','steel','shell','chrome','glass','steel'],.45)
        for k in ([-1,1] if not far else []):
            a.box(x+.46*k*7.3,5.4,z-3.9,.26,9.14,.6,'chrome',.09)
            a.box(x+.38*k*6.1,15.48,z-3.4,.22,h-18,.5,'steel',.09)
        # Camera-visible rows of rectangular smoked studio glass, vertically
        # controlled warm and blue illuminated rooms.
        for floor in range(0,5 if not far else 2):
            y=6.9+floor*(1.46 if not far else 2.92)
            a.panel(x,y,z-4.652,6.15,.84,'glass')
            for k in [-2,-1,0,1,2] if not far else [-1,1]:
                a.panel(x+k*(1.16 if not far else 1.6),y+.08,z-4.67,.66,.55,
                        ['cyan','violet','darkpink','pink'][(floor+k+2)%4])
        # Sculpted tower corner lines, roof-deck crown and three folded
        # chrome-purple panels. These glow in different frequency bands.
        for k in [-1,1]:
            a.panel(x+k*3.48,5.6,z-4.68,.125,8.75,'cyan' if s>0 else 'pink')
            if not far:a.panel(x+k*2.99,15.56,z-3.85,.13,h-18.2,'violet')
        a.panel(x,14.95,z-4.90,7.44,.14,'pink' if s<0 else 'cyan')
        a.panel(x,h-2.67,z-4.04,6.18,.16,'cyan' if s>0 else 'pink')
        for side in [-1,1]:
            tr=lambda P,side=side:(x+side*3.69,P[1],z+P[0])
            if not far:a.panel(0,14.42,0,8.9,.13,'cyan' if side>0 else 'pink',tr)
        # Two side elevations with broadcast glazing and uninterrupted
        # chrome corner lines remain legible as the vehicle passes.
        for side in [-1,1]:
            for floor in range(0,5 if not far else 2):
                y=6.9+floor*(1.46 if not far else 3.65)
                tr=lambda P,side=side:(x+side*3.67,P[1],z+P[0])
                a.panel(0,y,-.035,7.66,.84,'glass',tr)
                tr2=lambda P,side=side:(x+side*3.70,P[1],z+P[0])
                for k in [-2,-1,0,1,2] if not far else [-1,1]:
                    a.panel(k*(1.42 if not far else 1.8),y+.08,-.05,.72,.56,
                            ['cyan','violet','darkpink','pink'][(floor+k+2)%4],tr2)
        a.box(x,h-.16,z,.42,1.9,.42,'steel',.1)
        a.box(x,h+1.74,z,.28,.43,.28,'pink' if s<0 else 'cyan',.05)
        a.glint(x,h+1.90,z,'pink' if s<0 else 'cyan',.80)
    # Narrow enclosed skywalk joins the two studio towers above the
    # broadcast hall. This is a true elevated connector with underside,
    # dark structural frame and separate frequency-controlled glazed bays.
    a.box(0,17.35,1.3,9.0,1.84,2.85,'deep',.12)
    if not far:
        a.panel(0,17.48,-.17,8.52,1.36,'glass')
        a.panel(0,19.01,-.19,8.94,.12,'cyan')
    for j in range(1 if far else 7):
        x=(j-(0 if far else 3))*1.12
        a.panel(x,17.66,-.20,.83,1.01,('cyan','violet','pink')[(j+1)%3])
    # Low central broadcast hall, giant non-repeating speaker pair under the
    # arching canopy. Clear working cavities are distinguishable from windows.
    a.tiers(0,-2.0,[(5.39,9.1,9.4),(12.8,9.1,9.4),(13.1,9.5,9.8),(13.6,9.5,9.8),
                      (14.2,7.4,8.0),(15.3,7.4,8.0)],['blue','steel','chrome','shell','glass'],.60)
    for s in [-1,1]:a.lens(s*2.15,9.9,-6.79,1.77,'pink' if s<0 else 'cyan')
    a.panel(0,6.25,-6.78,8.2,.36,'cyan')
    a.panel(0,12.76,-6.92,9.12,.14,'pink')
    for s in [-1,1]:
        a.panel(s*4.29,6.2,-6.76,.14,6.1,'violet')
    for s in [-1,1]:
        a.bar((s*9.9,1.9,-7.27),(s*9.9,4.75,-7.27),.16,'pink')
        a.bar((s*9.9,4.75,-7.27),(s*5.2,4.75,-7.27),.12,'pink')
    # Drive-in studio consoles styled after vintage broadcast meters.
    for j in range(5 if not far else 3):
        x=(j-(2 if not far else 1))*(1.28 if not far else 2.2);a.panel(x,1.6,-7.267,1.06,2.2,'glass')
        a.panel(x,3.52,-7.29,1.0,.11,'amber')
    a.flush('Studio towers, broadcast hall and integrated VU consoles');return a

def stack(far=False):
    a=Part('stack',far)
    # Folded metal speaker monument. Larger subwoofers sit low, midrange
    # modules retreat above them, horn cells point outward from the crown.
    a.tiers(0,0,[(0,13,7.0),(.62,13,7.0),(.88,12.4,6.5)],['black','steel'],.48)
    tiers=[(1.0,5.9,5.5,5.7,2.30),(6.88,5.45,4.8,4.5,1.85),(12.1,4.75,4.25,3.9,1.34)]
    for j,(y,w,h,d,r) in enumerate(tiers):
        for s in [-1,1]:
            x=s*(w*.5+.13);z=.1+j*.35
            if far:
                a.tiers(x,z,[(y,w,d),(y+h-.18,w,d),(y+h,w-.34,d-.26)],['deep','chrome'],.42)
            else:
                a.tiers(x,z,[(y,w,d),(y+.26,w,d),(y+h-.18,w,d),(y+h,w-.34,d-.26)],['rim','deep','chrome'],.42)
            # Fixed cone enclosure and floating bright arcs embedded into lip.
            a.lens(x,y+h*.51,z-d*.5-.045,r,('pink','cyan','amber')[j])
            a.panel(x,y+.28,z-d*.5-.053,w-.89,.11,'pink' if s<0 else 'cyan')
            a.panel(x,y+h-.23,z-(d-.12)*.5-.06,w-.48,.12,'violet')
            if not far:
                for k in [-1,1]:a.panel(x+k*(w*.5-.35),y+.51,z-d*.5-.055,.125,h-1.0,'pink' if s<0 else 'cyan')
    a.panel(0,1.22,-2.62,.135,14.55,'violet')
    # A scalloped top horn paired with flattened Art Deco fins.
    for s in [-1,1]:
        a.tiers(s*2.37,1.36,[(16.35,4.5,3.0),(16.65,4.48,3.0),(17.3,2.7,1.4)],['steel','shell'],.24)
    a.box(0,16.3,-1.05,.48,1.65,.34,'chrome',.08)
    a.glint(0,16.92,-1.35,'pink',.95)
    a.flush('Stacked acoustic chambers and sculpted driver diaphragms');return a

def cassette(far=False):
    a=Part('cassette',far)
    # Analogue transport turned into an entrance. Towers carry the entire
    # raised tape shell, wide underpass stays genuinely empty.
    for s in [-1,1]:
        x=s*11.15
        a.tiers(x,0,[(0,4.7,5.5),(.48,4.7,5.5),(.78,4.3,4.9),(7.7,3.55,4.2),(8.0,4.05,4.8)],
                ['black','steel','blue','chrome'],.34)
        for k in [-1,1]:
            a.box(x+k*1.42,.82,.22,.21,6.55,4.15,'rim',.07)
        a.panel(x,1.4,-2.53,2.6,.16,'pink');a.panel(x,2.1,-2.25,2.4,4.65,'glass')
        for q in range(4 if not far else 2):
            a.panel(x,2.4+q*(1.0 if not far else 2.),-2.27,1.23,.27,'cyan' if s>0 else 'amber')
    # Cassette body with radiused corners, polished top rails and framed window.
    a.tiers(0,0,[(8.0,26.8,4.75),(8.32,27.0,5.05),(11.95,27.0,5.05),(12.24,26.5,4.67)],
            ['rim','shell','chrome'],.76)
    a.panel(0,8.71,-2.56,19.5,2.53,'glass')
    a.panel(0,11.38,-2.57,24.5,.18,'chrome')
    a.panel(0,11.67,-2.57,24.25,.13,'pink')
    a.panel(0,8.42,2.56,24.2,.15,'cyan')
    for s in [-1,1]:
        x=s*5.9
        a.lens(x,10.03,-2.62,1.11,'cyan' if s>0 else 'pink',False)
        # Six spokes of the tape reel with a real central hub.
        for i in range(6 if not far else 3):
            t=i*2*pi/(6 if not far else 3)
            a.bar((x+.17*cos(t),10.03+.17*sin(t),-2.73),(x+.76*cos(t),10.03+.76*sin(t),-2.73),.14,'steel')
    a.panel(0,9.48,-2.59,7.0,.75,'black')
    for i in range(8 if not far else 4):
        x=-2.83+i*(.80 if not far else 1.62);a.panel(x,9.72,-2.61,.46,.24,['violet','cyan','pink','amber'][i%4])
    a.panel(0,8.10,-2.58,20.0,.12,'cyan')
    # Distinct pressed fastener shoulders and an underside rib, not signs.
    for s in [-1,1]:
        a.box(s*10.4,8.30,-2.55,1.65,1.85,.13,'chrome',.21)
        a.panel(s*10.4,8.80,-2.68,.74,.72,'deep')
    a.glint(-6.0,10.0,-2.81,'pink',.85);a.glint(6.0,10.0,-2.81,'cyan',.85)
    a.flush('Cantilever tape-transport bridge with operative road aperture');return a

def pylon(far=False):
    a=Part('pylon',far)
    a.tiers(0,0,[(0,5.0,4.7),(.42,5.0,4.7),(.62,4.4,4.1),(1.2,3.5,3.1)],['black','steel','shell'],.38)
    # Twin inclined monopoles with ceramic sleeves and high-span crosshead.
    for s in [-1,1]:
        A=(s*1.75,1.18,0);B=(s*.84,12.3,0)
        a.bar(A,B,.73,'shell',1.22);a.bar((s*1.75,1.24,-.64),(s*.84,12.29,-.64),.13,'cyan')
        a.bar((s*1.66,2.0,.7),(-s*.89,11.8,.7),.24,'rim')
    for y in [4.1,8.4,12.2]:
        a.box(0,y,-.04,3.9-y*.11,.29,1.50,'steel',.17)
    a.tiers(0,0,[(12.6,3.1,2.5),(13.0,4.25,3.1),(14.1,4.25,3.1),(14.35,3.6,2.4)],
            ['chrome','blue','rim'],.38)
    for s in [-1,1]:
        a.box(s*1.42,14.37,0,.25,1.55,.29,'steel',.06)
        a.box(s*1.42,15.92,0,.38,.32,.38,'pink',.10)
    a.panel(0,13.07,-1.57,3.20,.28,'amber')
    a.glint(0,13.35,-1.65,'amber',.75)
    a.flush('Inclined dual-rail lighting and transformer pylon');return a

def skyline(far=False):
    a=Part('skyline',far)
    a.box(0,0,0,31.0,.85,15.0,'black',.8)
    # Six separate buildings different silhouettes; a vintage oceanfront
    # midnight city block, not repeated box rows. Main setback tower is 21m.
    buildings=[(-11,-1.8,6.0,8.4,12.1),(-4.6,2.0,6.2,7.1,17.4),(2.18,-.9,7.3,10.6,21.2),
               (10.4,2.1,7.5,6.1,15.3),(-10.5,4.7,5.2,3.5,16.4),(9.8,-4.5,6.2,3.5,8.4)]
    for i,(x,z,w,d,h) in enumerate(buildings):
        ink=['blue','shell','glass','blue','deep','rim'][i]
        a.tiers(x,z,[(.85,w,d),(h*.59,w,d),(h*.62,w+.25,d+.25),(h*.65,w*.82,d*.85),
                    (h*.88,w*.82,d*.85),(h*.90,w*.85,d*.89),(h,w*.53,d*.58)],
                [ink,'chrome','steel',ink,'rim','shell'],.33)
        # The stepped crown and top-floor seam continue the deco skyline.
        if not far:a.panel(x,h*.60,z-d*.5-.145,w*.90,.13,'violet')
        a.panel(x,h*.90,z-d*.445-.18,w*.78,.14,'cyan' if i%2 else 'pink')
        if i in (0,2,4):
            a.box(x,h,z,w*.18,.95,d*.20,'chrome',.11)
            a.box(x,h+.95,z,.30,.67,.30,'pink',.07)
        # Coarse glass strips retain the tier silhouette rather than glowing
        # every window uniformly. In near view alternate small pin lights.
        for row in range(3 if far else 6):
            Y=1.85+row*(h*.076 if not far else h*.158)
            a.panel(x,Y,z-d*.5-.032,w*.79,h*.052,'glass')
            for j in [-1,0,1] if not far else [0]:
                if (row+j+i)%3:
                    a.panel(x+j*w*.24,Y+.04,z-d*.5-.055,w*.14,h*.04,['cyan','violet','amber','pink'][(i+j+row)%4])
        # Side windows contribute depth in 3/4 views without adding a mesh.
        for side in [-1,1]:
            tr=lambda P,side=side:(x+side*(w*.5+.032),P[1],z+P[0])
            tr2=lambda P,side=side:(x+side*(w*.5+.055),P[1],z+P[0])
            for row in range(3 if far else 6):
                Y=1.85+row*(h*.076 if not far else h*.158)
                a.panel(0,Y,-.032,d*.77,h*.052,'glass',tr)
                for k in [-1,1] if not far else [0]:
                    a.panel(k*d*.19,Y+.04,-.055,d*.17,h*.04,['cyan','violet','amber','pink'][(i+k+row)%4],tr2)
            a.bar((x+side*w*.43,1.21,z-d*.5-.05),(x+side*w*.43,h*.60,z-d*.5-.05),.13,
                'cyan' if i%2 else 'pink')
    a.glint(2.18,22.36,-.9,'pink',.75)
    a.flush('Stepped deco city block with different roof crowns');return a

def relay(far=False):
    a=Part('relay',far)
    a.tiers(0,0,[(0,12,8),(.42,12,8),(.66,11.6,7.8)],['black','chrome'],.36)
    a.tiers(0,.5,[(.66,10.6,6.5),(5.0,10.6,6.5),(5.32,11.2,7.0),(6.2,9.4,6.0)],['blue','steel','shell'],.42)
    a.panel(0,1.64,-2.77,9.4,2.8,'glass')
    a.lens(-2.87,3.02,-2.81,1.10,'cyan')
    a.lens(2.87,3.02,-2.81,1.10,'pink')
    for i in range(6 if not far else 3):
        x=-1.24+i*(.50 if not far else 1.0);h=.55+.19*((i*3)%5)
        a.panel(x,2.15,-2.84,.23,1.66,'rubber');a.panel(x,2.24,-2.86,.19,h,['pink','amber','cyan'][i%3])
    a.panel(0,4.65,-2.78,9.35,.17,'chrome')
    a.panel(0,5.18,-3.04,10.5,.14,'pink')
    for k in [-1,1]:a.panel(k*4.97,1.08,-2.79,.15,3.8,'cyan')
    for i in range(3):
        X=-3.3+i*3.3
        a.box(X,5.95,1.1,1.6,.28,2.2,'deep',.16)
        a.box(X,6.23,1.1,1.25,1.32,1.7,'rim',.12)
        a.box(X,7.55,1.1,.95,.19,1.46,'cyan' if i==1 else 'pink',.07)
    a.glint(0,7.68,1.1,'cyan',.55)
    a.flush('Three-console directional relay and cooling bank');return a

models=[studio,stack,cassette,pylon,skyline,relay]
close=[f() for f in models]
far=[f(True) for f in models]
def pack(p):
    verts={};idx=[];colors=[]
    for o in sorted(p.collection.objects,key=lambda o:o.name):
        me=o.data;me.calc_loop_triangles()
        for t in me.loop_triangles:
            tag=names[t.material_index];n=Vector(game(t.normal))
            shade=12 if tag in emit else round(12*(.66+.25*abs(n.y)+.10*abs(n.x)))
            tone=(palette[tag],shade)
            if tone not in colors:colors.append(tone)
            ci=colors.index(tone)
            points=[tuple(round(c*100) for c in game(me.vertices[j].co)) for j in t.vertices]
            if len(set(points))!=3:continue
            if (Vector(points[1])-Vector(points[0])).cross(Vector(points[2])-Vector(points[0])).length_squared<=0:continue
            for point in points:
                key=(*point,ci)
                if key not in verts:verts[key]=len(verts)
                idx.append(verts[key])
    pos=list(verts);bounds=[[round(min(v[i] for v in pos)*.01,2),round(max(v[i] for v in pos)*.01,2)] for i in range(3)]
    def packed(v,t):return base64.b64encode(struct.pack('<'+t*len(v),*v)).decode()
    print(p.name,len(pos),'vertices',len(idx)//3,'triangles',bounds)
    return dict(v=packed([v for p in pos for v in p],'h'),i=packed(idx,'H'),tones=colors,lights=p.lights,bounds=bounds)
atlas={p.name:pack(p) for p in close+far}
pathlib.Path(args[0]).write_text(json.dumps(atlas,separators=(',',':'))+'\n')
for p in far:p.collection.hide_render=True;p.collection.hide_viewport=True
if len(args)>1:bpy.ops.wm.save_as_mainfile(filepath=str(pathlib.Path(args[1]).absolute()),compress=True)
if len(args)>2:
    # Render model line-up, not a fictional live-game shot.
    offsets=[(-15,0,8),(13,0,8),(1,0,-12),(31,0,4),(1,0,31),(-29,0,-10)]
    for p,loc in zip(close,offsets):
        for o in p.collection.objects:o.location+=Vector(bl(loc))
    bpy.ops.mesh.primitive_plane_add(size=350,location=(0,0,-.08));m=bpy.data.materials.new('Studio asphalt');m.diffuse_color=(.046,.026,.057,1);bpy.context.object.data.materials.append(m)
    bpy.ops.object.camera_add(location=(40,92,42));cam=bpy.context.object
    cam.rotation_euler=(Vector((0,-4,8))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO';cam.data.ortho_scale=92;sc.camera=cam
    for loc,power,size,rgb in [((5,40,44),65000,55,(1,.68,.89)),((-30,0,27),41000,45,(.48,.72,1)),((23,-35,31),52000,40,(.76,.66,1))]:
        bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object
        l.rotation_euler=(Vector((0,0,8))-l.location).to_track_quat('-Z','Y').to_euler()
        l.data.energy=power;l.data.size=size;l.data.color=rgb
    sc.world=bpy.data.worlds.new('Bassline night');sc.world.color=(.17,.17,.27)
    sc.render.engine='CYCLES';sc.cycles.samples=12;sc.cycles.use_denoising=False
    sc.render.resolution_x=1360;sc.render.resolution_y=820;sc.render.resolution_percentage=100
    sc.render.filepath=str(pathlib.Path(args[2]).absolute());bpy.ops.render.render(write_still=True)
