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
 'black':0x170e35,'deep':0x251936,'blue':0x342659,'shell':0x59457e,'steel':0xa2a6bd,
 'chrome':0xd5c4d9,'rim':0x6f578e,'violet':0xad6dff,'pink':0xff4cbd,'white':0xffecdf,
 'amber':0xffa45d,'cyan':0x47f3ff,'glass':0x24478c,
 'darkpink':0xa8378e,'speaker':0x332454,'cone':0x56408e,'rubber':0x17112f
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

# Analytical surfaces are authored as editable Blender mesh objects, then
# baked. Radial rails and lens contours are actual three-dimensional forms.
def ellipse(cx,y,cz,rx,rz,n,power=1):
    return [(cx+rx*math.copysign(abs(cos(t))**power,cos(t)),y,
             cz+rz*math.copysign(abs(sin(t))**power,sin(t))) for t in (i*2*pi/n for i in range(n))]
def round_tower(a,x,z,rows,n=20,power=.72,caps=True):
    rings=[ellipse(x,y,z,rx,rz,n,power) for y,rx,rz,k in rows]
    if caps:a.face(rows[0][3],rings[0][::-1])
    for j in range(len(rings)-1):
        A,B=rings[j:j+2]
        for i in range(n):
            k=(i+1)%n;ink=rows[j][3]
            # A metal façade has differently oriented folded vertical ribs,
            # not a single flat unbroken sheet of polygon paint.
            if ink=='shell' and i%max(2,n//6)==0:ink='rim'
            a.q(ink,A[i],A[k],B[k],B[i])
    if caps:a.face(rows[-1][3],rings[-1])
def wrap(a,x,y,z,rx,rz,h,n,ink,windows=False,power=.72,phase=0):
    # A strip on a continuous curved architectural edge. High detail uses
    # divided panes and a recessed warm/cool inset; far retains its bands.
    for i in range(n):
        U=(i+(0.10 if windows else 0))*2*pi/n;V=(i+1-(.10 if windows else 0))*2*pi/n
        def p(t,Y):return (x+(rx+.025)*math.copysign(abs(cos(t))**power,cos(t)),Y,
                          z+(rz+.025)*math.copysign(abs(sin(t))**power,sin(t)))
        color=(['glass','cyan','darkpink','violet','amber','blue'][(i+phase)%6] if windows else ink)
        if windows and a.far:color=(['glass','violet','glass','cyan'][(i+phase)%4])
        a.q(color,p(U,y),p(V,y),p(V,y+h),p(U,y+h))
def tube(a,points,r,ink,n=8,depth=1):
    path=[Vector(p) for p in points];rings=[]
    for i,p in enumerate(path):
        t=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        U=t.cross(Vector((0,0,1)))
        if U.length_squared<1e-8:U=t.cross(Vector((0,1,0)))
        U.normalize();V=t.cross(U).normalized()
        rings.append([tuple(p+U*(cos(j*2*pi/n)*r)+V*(sin(j*2*pi/n)*r*depth)) for j in range(n)])
    slots=ink if isinstance(ink,tuple) else (ink,)
    a.face(slots[0],rings[0][::-1]);a.face(slots[0],rings[-1])
    for A,B in zip(rings,rings[1:]):
        for i in range(n):j=(i+1)%n;a.q(slots[i%len(slots)],A[i],A[j],B[j],B[i])
def crossed_tube(a,points,r,ink):
    # The two diagonal sheets are constructed from exactly the close,
    # four-sided tube's opposing radial endpoints. This keeps the true
    # projected extrema around each bend, unlike arbitrary XY billboards.
    path=[Vector(p) for p in points];rings=[]
    for i,p in enumerate(path):
        t=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        U=t.cross(Vector((0,0,1)))
        if U.length_squared<1e-8:U=t.cross(Vector((0,1,0)))
        U.normalize();V=t.cross(U).normalized()
        rings.append([tuple(p+q*r) for q in (U,V,-U,-V)])
    for A,B in zip(rings,rings[1:]):
        a.q(ink,A[0],A[2],B[2],B[0])
        a.q(ink,A[1],A[3],B[3],B[1])
def filament(a,points,r,ink):
    V=Vector((0,0,1))
    rings=[]
    path=[Vector(p) for p in points]
    for i,p in enumerate(path):
        t=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        u=t.cross(V)
        if u.length_squared<1e-8:u=t.cross(Vector((0,1,0)))
        u.normalize();rings.append((tuple(p-u*r),tuple(p+u*r)))
    for A,B in zip(rings,rings[1:]):a.q(ink,A[0],A[1],B[1],B[0])
def disk(a,cx,cy,cz,profile,n=24,tilt=0):
    # Real machined radial profile. Each ring defines different depth and
    # radius: record grooves, rounded rim, inner bevel and through-hole.
    C=cos(tilt);S=sin(tilt)
    rings=[]
    for R,Z,col in profile:
        rings.append([(cx+R*cos(t)*C+Z*S,cy+R*sin(t),cz+Z*C-R*cos(t)*S) for t in (i*2*pi/n for i in range(n))])
    for k in range(len(rings)-1):
        A,B=rings[k:k+2];ink=profile[k][2]
        for i in range(n):j=(i+1)%n;a.q(ink,A[i],A[j],B[j],B[i])
def arc_strip(a,points,width,ink,z):
    # Planar continuous inlay on a solid curved girder. The arch itself
    # is the load-bearing geometry; the colour strip reads as embedded light.
    for j in range(len(points)-1):
        X,Y=points[j];P,Q=points[j+1]
        a.q(ink,(X,Y-width*.5,z),(P,Q-width*.5,z),(P,Q+width*.5,z),(X,Y+width*.5,z))
def studio(far=False):
    a=Part('studio',far)
    N=8 if far else 16
    # Rounded stylised broadcasting hotel, with two unequal, curved alloy
    # towers that narrow into the city skyline; a real elliptical entrance
    # hall and suspended skyway instead of six simple rectangular screens.
    round_tower(a,0,0,[(0,12,8.5,'deep'),(.78,11.7,8.25,'black')],N,.46)
    round_tower(a,0,-.8,[(.78,10.7,6.9,'deep'),(4.22,11.15,7.3,'chrome'),(4.62,10.65,7.0,'blue')],N,.48)
    if not far:wrap(a,0,4.0,-.8,11.05,7.18,.18,N,'pink',power=.48)
    # A low cylindrical entrance foyer is divided by arc-shaped glass.
    round_tower(a,0,-3.15,[(4.62,4.45,3.8,'glass'),(9.18,4.78,4.18,'chrome')] if far else [(4.62,4.45,3.8,'glass'),(8.76,4.78,4.18,'steel'),(9.18,4.16,3.8,'chrome')],N)
    wrap(a,0,5.07,-3.15,4.45,3.8,2.85,6 if far else 12,'glass',True,power=1)
    if not far:wrap(a,0,8.57,-3.15,4.64,4.04,.16,N,'cyan',power=1)
    for s,h,phase in [(-1,28.07,0),(1,25.05,2)]:
        x=s*6.58;z=1.15
        # Broad shoulders, setback bronze crown, fluted curved wall; each
        # layer has a deliberate metallic lip that catches baked viewpoint.
        main=[(4.62,4.5,4.82,'deep'),(5.46,4.32,4.64,'shell'),(17.2,4.32,4.64,'steel'),
              (17.48,4.48,4.80,'chrome'),(17.84,4.28,4.48,'blue'),
              (h-2.75,3.76,4.12,'rim'),(h-2.48,3.35,3.68,'glass'),(h,1.58,1.72,'chrome')]
        if far:main=[main[i] for i in [0,1,2,5,7]]
        round_tower(a,x,z,main,N,.59)
        for floor in range(1 if far else 4):
            Y=6.4+floor*(5.2 if far else 2.85)
            wrap(a,x,Y,z,4.32,4.64,1.30,8 if far else 12,'glass',True,.59,phase+floor)
            if floor%2==0 or not far:wrap(a,x,Y-0.18,z,4.34,4.66,.08,N,'cyan' if s>0 else 'pink',power=.59)
        # Actual machined corner fins run up the body, bending into the
        # taper at the top. On the dark façade they're illuminated ribs.
        for side in [-1,1]:
            X=x+side*2.88;Z=z-3.91
            path=[(X,5.48,Z),(X,14.4,Z),(x+side*2.20,19.5,z-3.44),(x+side*1.35,h-1.6,z-1.80)]
            filament(a,path,.125,'chrome')
        wrap(a,x,h-2.67,z,3.66,4.02,.16,N,'pink' if s<0 else 'cyan',power=.59)
        a.glint(x,h-.16,z,'pink' if s<0 else 'cyan',.84)
    # Suspended, rounded glazed bridge with scalloped roof and ribbed
    # windows. Its connection between towers is a recognisable detail.
    a.tiers(0,1.1,[(19.0,8.50,3.18),(21.03,8.0,2.85)] if far else [(19.0,8.50,3.18),(19.25,8.50,3.18),(20.8,8.2,3.05),(21.03,8.0,2.85)],
            ['rim','glass','chrome'],.64)
    for j in range(3 if far else 6):
        X=(j-(1 if far else 2.5))*(2.25 if far else 1.22)
        a.panel(X,19.42,-.50,.95,1.08,['cyan','violet','amber'][j%3])
    a.panel(0,20.80,-.48,7.72,.13,'pink')
    # Entrance is a concentric art-deco dial set into a drum, rather than a
    # pair of loudspeaker rectangles. Windows surround the center lens.
    n=8 if far else 16
    disk(a,0,6.8,-7.10,[(1.45,.0,'chrome'),(1.12,-.17,'cyan'),(.68,-.08,'blue'),(.10,-.18,'glass')] if far else [(1.45,.0,'chrome'),(1.34,-.16,'cyan'),(1.12,-.17,'glass'),
                          (.68,-.08,'blue'),(.29,-.18,'amber'),(.10,-.18,'glass')],n)
    a.flush('Rounded Deco studio arcology, fluted crowns and floating glazed skyway');return a

def stack(far=False):
    a=Part('stack',far)
    # A vertical sculpture of three giant record rotors. The inner
    # apertures are truly empty; alternating anodised rings indicate the
    # grooves and exposed circular spindle. This is not a speaker cabinet.
    N=12 if far else 20
    round_tower(a,0,0,[(0,6.5,3.5,'deep'),(.90,5.7,3.0,'chrome')] if far else [(0,6.5,3.5,'deep'),(.38,6.5,3.5,'steel'),(.60,6.1,3.2,'blue'),
                      (.90,5.7,3.0,'chrome')],N,.50)
    # Twin sculptured supports running to the top crown; angled step away
    # from each platter leaving deep clear space between sculptures.
    for s in [-1,1]:
        path=[(s*5.12,.88,1.7),(s*4.74,5.75,1.5),(s*4.17,10.4,1.2),
              (s*3.48,14.31,1.0),(s*2.65,17.1,.54)]
        tube(a,path,.39,'rim',4 if far else 6)
        filament(a,[(x,y,z-.32) for x,y,z in path],.10,'cyan' if s>0 else 'pink')
    for j,(x,Y,R,z,tilt) in enumerate([(-.32,4.17,3.45,-.18,-.16),(.44,10.05,2.87,.15,.13),(-.32,15.10,2.12,.43,-.14)]):
        ink=['pink','cyan','amber'][j]
        profile=[(R,.24,'rim'),(R+.06,-.07,'chrome'),(R-.15,-.34,ink),
                 (R-.39,-.37,'deep'),(.66*R,-.25,'cone'),(.29*R,-.15,'glass'),(.25*R,.24,'rim')]
        if far:profile=[profile[i] for i in [0,2,5,6]]
        disk(a,x,Y,z,profile,N,tilt)
        if not far:
            # Thin concentric vinyl groove traces on the real platter.
            for f,ink0 in [(.58,'pink')]:
                disk(a,x,Y,z,[(f*R,-.41,ink0),(f*R-.055,-.41,ink0)],N,tilt)
        # Exposed center hub and angled balancing spokes. The open annulus
        # lets the background show through at oblique camera angles.
        for i in range(3):
            t=i*2*pi/3+.46;u=cos(t);v=sin(t)
            filament(a,[(x+.10*u,Y+.10*v,z+.30),(x+.29*R*u,Y+.29*R*v,z+.19)],.08,'chrome')
        disk(a,x,Y,z,[(.18,.35,'chrome'),(.045,-.38,ink)] if far else [(.18,.35,'chrome'),(.18,-.30,ink),(.045,-.38,'chrome')],4 if far else 12,tilt)
        a.glint(x,Y,z-.40,ink,.50)
    # Raised overhead fin unifies the tall form with the kinetic lights.
    a.bar((-2.64,17.10,.54),(2.64,17.10,.54),.28,'chrome')
    a.flush('Three concentric open vinyl rotors, spindle grooves and curved supports');return a

def cassette(far=False):
    a=Part('cassette',far)
    # Three nested curved chromed vaults on two tapered piers. The vehicle
    # crossing is completely open beneath and the apertures read in 3D.
    n=8 if far else 16
    for s in [-1,1]:
        X=s*11.3
        round_tower(a,X,0,[(0,2.20,2.75,'deep'),(5.40,1.82,2.10,'blue'),(7.85,1.98,2.30,'shell')] if far else [(0,2.20,2.75,'deep'),(.78,2.01,2.55,'rim'),(5.40,1.82,2.10,'blue'),
                           (7.23,1.65,1.86,'chrome'),(7.85,1.98,2.30,'shell')],n,.52)
        for st in ([1.32] if far else [1.32,4.02]):
            wrap(a,X,st,0,1.91 if st<2 else 1.88,2.37 if st<2 else 2.25,.25,8 if far else 16,'pink' if s<0 else 'cyan',power=.52)
        path=[(s*11.95,1.05,-2.14),(s*11.15,4.30,-1.91),(s*10.86,7.72,-1.62)]
        filament(a,path,.16,'cyan' if s>0 else 'pink')
    # Semicircular vault has a deliberately low sweeping crown, not a
    # generic flat sign beam. Three continuous arches are offset in depth.
    N=8 if far else 16
    for j,(Z,R,H,r,ink) in enumerate([(-1.78,10.98,4.62,.39,'chrome'),
        (0,11.22,5.17,.52,'shell'),(1.78,10.98,4.62,.39,'chrome')]):
        pts=[(R*cos(i*pi/N),7.88+H*sin(i*pi/N),Z) for i in range(N+1)]
        if far and j!=1:
            filament(a,pts,r,ink)
            for P,Q in zip(pts,pts[1:]):a.q(ink,(P[0],P[1],P[2]-r*.94),(Q[0],Q[1],Q[2]-r*.94),(Q[0],Q[1],Q[2]+r*.94),(P[0],P[1],P[2]+r*.94))
        else:tube(a,pts,r,ink,4,.94)
        # Face-integrated inlay; the center hoop carries amber terminal
        # markings, front/rear hoops have cyan and magenta light pipes.
        arc_strip(a,[(X,Y) for X,Y,z in pts],.105,('cyan','amber','pink')[j],Z-r*.92)
    for j in range(1,N):
        if j%(4 if far else 3):continue
        t=j*pi/N;X=10.98*cos(t);Y=7.88+4.62*sin(t)
        filament(a,[(X,Y,-1.78),(X,Y,1.78)],.12,'steel')
    # Decorative outer crown lens is above the clear road envelope.
    disk(a,0,12.58,-1.99,[(.58,0,'chrome'),(.46,-.08,'pink'),
                     (.31,-.06,'glass'),(.13,-.13,'cyan')],12 if far else 20)
    a.glint(0,12.55,-2.0,'cyan',.84)
    a.flush('Triple chromed frequency vault with curved support piers');return a

def pylon(far=False):
    a=Part('pylon',far)
    N=8 if far else 12
    round_tower(a,0,0,[(0,2.5,2.35,'black'),(.36,2.5,2.35,'rim'),(1.1,1.68,1.61,'shell')] if far else [(0,2.5,2.35,'black'),(.36,2.5,2.35,'rim'),(.56,2.19,2.11,'chrome'),
                      (1.1,1.68,1.61,'shell')],N,.66)
    # Fluid wave spire: opposing fins twist around a tapered central
    # mast. Viewed from different angles the emissive curve is still
    # continuous, physically connected to a chrome antenna observatory.
    round_tower(a,0,0,[(1.1,.75,.70,'deep'),(14.20,.31,.29,'chrome')] if far else [(1.1,.75,.70,'deep'),(6.6,.64,.59,'steel'),
                       (11.8,.46,.43,'rim'),(14.20,.31,.29,'chrome')],N,caps=not far)
    n=13 if far else 16
    for s in [-1,1]:
        path=[]
        for i in range(n+1):
            t=i/n;phi=t*2*pi+(.18 if s>0 else pi+.18);R=1.57*(1-.28*t)
            path.append((R*cos(phi),1.1+12.8*t,R*sin(phi)))
        if far:
            # One genuine compact solid tube; an emissive face on its
            # profile replaces the separate fine illuminated ribbon.
            tube(a,path,.34,('shell','cyan' if s>0 else 'pink','shell','rim'),4)
        else:
            tube(a,path,.32,'shell',4)
            filament(a,[(x*.99,y,z-.18) for x,y,z in path],.09,'cyan' if s>0 else 'pink')
    for Y,R in [(5.0,1.47),(10.1,1.18),(14.38,1.42)]:
        if far and Y<14:
            a.face('chrome',ellipse(0,Y,0,R,R,N))
            a.q('violet',(-R,Y-.11,0),(R,Y-.11,0),(R*.82,Y+.17,0),(-R*.82,Y+.17,0))
            a.q('violet',(0,Y-.11,-R),(0,Y-.11,R),(0,Y+.17,R*.82),(0,Y+.17,-R*.82))
        else:round_tower(a,0,0,[(Y-.11,R,R,'chrome'),(Y+.17,R*.82,R*.82,'violet')],N)
    round_tower(a,0,0,[(14.55,.29,.29,'steel'),(16.24,.12,.12,'chrome')] if far else [(14.55,.29,.29,'steel'),(15.96,.29,.29,'amber'),
                      (16.24,.12,.12,'chrome')],8 if far else 12)
    a.glint(0,15.96,0,'amber',.59)
    a.flush('Waveform double-helix antenna with machined silver cuffs');return a

def skyline(far=False):
    a=Part('skyline',far)
    N=8 if far else 12
    round_tower(a,0,0,[(0,15.5,7.5,'deep'),(.46,15.5,7.5,'chrome'),(.85,15.0,7.2,'black')],N,.46)
    # Curved Deco city blocks, offset in plan and skyline heights, with
    # crown shapes based on individual forms rather than copied boxes.
    buildings=[
      (-11.0,-1.2,4.05,4.30,13.1,.64,0),(-5.3,2.23,3.92,4.30,17.3,.80,1),
      (1.85,-.55,4.58,5.10,21.2,.56,2),(10.40,1.95,4.30,4.15,16.0,.90,3),
      (-10.0,4.6,2.52,2.55,17.3,.72,4)]
    for i,(x,z,rx,rz,h,power,ph) in enumerate(buildings):
        ink=['blue','shell','glass','blue','deep'][i]
        rows=[(.85,rx,rz,ink),(h*.62,rx,rz,'chrome'),(h*.68,rx*.83,rz*.87,ink),
             (h*.91,rx*.78,rz*.82,'shell'),(h,rx*.44,rz*.51,'chrome')]
        if far:rows=[rows[j] for j in [0,1,4]]
        round_tower(a,x,z,rows,N,power)
        for floor in range(2 if far else 3):
            Y=2.1+floor*h*(.21 if far else .17)
            wrap(a,x,Y,z,rx,rz,h*.07,6 if far else 10,'glass',True,power,ph+floor)
        wrap(a,x,h*.62,z,rx*1.02,rz*1.02,.11,N,'cyan' if i%2 else 'pink',power)
        if i in (0,2,4):
            if far:a.box(x,h,z,rx*.18,1.62,rz*.18,'pink',0)
            else:round_tower(a,x,z,[(h,rx*.18,rz*.18,'chrome'),(h+1.25,rx*.09,rz*.09,'pink'),
                               (h+1.62,.09,.09,'steel')],12)
        for s in [-1,1]:
            path=[(x+s*rx*.70,1.0,z-rz*.71),(x+s*rx*.70,h*.61,z-rz*.71),
                  (x+s*rx*.56,h*.66,z-rz*.60)]
            filament(a,path,.075,'pink' if i%2 else 'cyan')
    a.glint(1.85,22.56,-.55,'pink',.76)
    a.flush('Unequal sculpted night skyline towers with wraparound glazing');return a

def relay(far=False):
    a=Part('relay',far)
    N=8 if far else 16
    # Rounded observatory bowl and a mechanical parabolic dish pointing
    # out towards the highway. Rings, feed tripod and rear braces create
    # real depth and an entirely different silhouette from the record stack.
    round_tower(a,0,0,[(0,6,4,'deep'),(1.58,5.31,3.41,'chrome')] if far else [(0,6,4,'deep'),(.38,6,4,'steel'),(.68,5.78,3.81,'black'),
             (1.35,5.78,3.81,'shell'),(1.58,5.31,3.41,'chrome')],N,.53)
    round_tower(a,0,0,[(1.58,3.85,2.77,'blue'),(3.68,4.12,2.97,'rim'),(3.91,3.65,2.70,'chrome')] if far else [(1.58,3.85,2.77,'blue'),(3.41,3.85,2.77,'glass'),
            (3.68,4.12,2.97,'rim'),(3.91,3.65,2.70,'chrome')],N,.71)
    wrap(a,0,1.95,0,3.85,2.77,1.17,8 if far else 16,'glass',True,.71,2)
    for s in [-1,1]:
        a.bar((s*2.71,3.82,.35),(s*1.53,5.41,.63),.38,'steel')
    R=3.54;Y=5.84;Z=-.10;C=cos(.20);S=sin(.20)
    def p(R,D,t):return (R*cos(t),Y+R*sin(t)*C-D*S,Z+D*C+R*sin(t)*S)
    radial=[(.18,.48,'deep'),(.68,.46,'glass'),(1.80,.24,'shell'),
            (2.78,-.22,'steel'),(R,-.78,'chrome'),(R+.13,-.84,'cyan'),(R+.18,-.62,'rim')]
    if far:radial=[radial[0],radial[2],radial[5],radial[6]]
    n=12 if far else 24
    for j,((r,d,ink),(r2,d2,_)) in enumerate(zip(radial,radial[1:])):
        for i in range(n):
            t=i*2*pi/n;u=(i+1)*2*pi/n
            a.q(ink,p(r,d,t),p(r,d,u),p(r2,d2,u),p(r2,d2,t))
    # Internal dish spokes and a lens receiver on a little truss.
    for i in range(3):
        t=i*2*pi/3+.48
        if far:filament(a,[p(R-.11,-.72,t),p(.18,-2.04,t)],.08,'chrome')
        else:a.bar(p(R-.11,-.72,t),p(.18,-2.04,t),.12,'chrome')
    disk(a,0,Y+.42,Z-2.01,[(.39,0,'chrome'),(.31,-.15,'pink'),(.17,-.20,'glass'),
                      (.08,-.21,'amber')],12 if far else 20)
    a.glint(0,Y+.42,Z-2.21,'pink',.67)
    a.flush('Concave radio telescope, feed tripod and domed observatory gallery');return a

models=[studio,stack,cassette,pylon,skyline,relay]
close=[f() for f in models]
far=[f(True) for f in models]
def pack(p):
    verts={};idx=[];colors=[]
    for o in sorted(p.collection.objects,key=lambda o:o.name):
        me=o.data;me.calc_loop_triangles()
        for t in me.loop_triangles:
            tag=names[t.material_index];n=Vector(game(t.normal))
            if tag in emit:shade=12
            else:
                key=abs(n.dot(Vector((.64,.72,-.26)).normalized()))
                sheen=abs(n.dot(Vector((-.34,.22,.91)).normalized()))
                if tag in ('chrome','steel','rim'):shade=max(6,min(13,round(12*(.53+.29*key+.22*sheen**6))))
                else:shade=max(6,min(13,round(12*(.53+.25*key+.18*abs(n.y)))))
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
