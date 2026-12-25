"""Eclipse Cathedral — original Blender architecture, game-ready centimetre atlas.
blender -b -t 2 --python-exit-code 1 -P scripts/architecture/eclipse-cathedral.py -- src/course-design/eclipse-cathedral-assets.json /tmp/Eclipse.blend /tmp/Eclipse.png
Coordinate convention: body (X,Y,Z), Blender (X,-Z,Y). Facade toward local -Z.
No textures, imported images, lights in game, or per-object game draw calls.
"""
import base64, json, math, pathlib, struct, sys
import bpy
import bmesh
from mathutils import Vector
from math import sin, cos, pi, sqrt
args=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
palette={
 'void':0x211c36,'stone':0x514258,'stone2':0x69556e,'face':0x846777,'ledge':0x987989,
 'slate':0x392d51,'rib':0xbf957c,'gold':0xd9a96f,'joint':0x2e2542,
 'wine':0x9d3164,'violet':0xa076ed,'ember':0xf0af6c,'glass':0x6d4cad,'white':0xffe6bd,
 'silver':0xaaa9c7,'shadow':0x29233f,
}
col=list(palette)
mats=[]
for name,hex in palette.items():
    srgb=[((hex>>bits)&255)/255 for bits in (16,8,0)]
    rgb=[c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in srgb]
    mat=bpy.data.materials.new(name);mat.diffuse_color=(*rgb,1);mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1)
    shader.inputs['Roughness'].default_value=.65 if name in ('stone','stone2','face','shadow','void') else .38
    shader.inputs['Metallic'].default_value=.58 if name in ('rib','gold','silver') else .10
    if name in ('violet','ember','white','wine','glass'):
        shader.inputs['Emission Color'].default_value=(*rgb,1)
        shader.inputs['Emission Strength'].default_value=.7 if name!='white' else 1.8
    mats.append(mat)
def to_bl(v):return (v[0],-v[2],v[1])
def to_game(v):return (v[0],v[2],-v[1])
def new(name):
    c=bpy.data.collections.new(name);sc.collection.children.link(c);return c
class Builder:
    def __init__(self,name):
        self.c=new(name);self.verts=[];self.faces=[];self.tags=[];self.lights=[]
    def f(self,tag,points):
        n=len(self.verts);self.verts.extend(points);self.faces.append(tuple(range(n,n+len(points))));self.tags.append(col.index(tag))
    def q(self,tag,a,b,c,d):self.f(tag,[a,b,c,d])
    def flush(self,name):
        if not self.verts:return
        me=bpy.data.meshes.new(name);me.from_pydata([to_bl(v) for v in self.verts],[],self.faces);me.update()
        for mat in mats:me.materials.append(mat)
        me.polygons.foreach_set('material_index',self.tags)
        obj=bpy.data.objects.new(name,me);self.c.objects.link(obj)
        self.verts.clear();self.faces.clear();self.tags.clear()
    def tiers(self,x,z,rows,tags,n=4,phase=pi/4):
        # Rows: y, outer width, outer depth, with a circular/chamfered plan.
        rings=[[(x+.5*w*cos(phase+i*2*pi/n)/cos(phase if n==4 else 0),y,
                 z+.5*d*sin(phase+i*2*pi/n)/cos(phase if n==4 else 0)) for i in range(n)] for y,w,d in rows]
        self.f(tags[0],list(reversed(rings[0])))
        for j,(A,B) in enumerate(zip(rings,rings[1:])):
            for i in range(n):
                k=(i+1)%n;self.q(tags[min(j,len(tags)-1)],A[i],B[i],B[k],A[k])
        self.f(tags[-1],rings[-1])
    def box(self,x,y,z,w,h,d,tag):
        self.tiers(x,z,[(y,w,d),(y+h,w,d)],[tag])
    def rail(self,a,b,w,tag,d=None):
        a,b=Vector(a),Vector(b);t=(b-a).normalized()
        u=t.cross(Vector((0,1,0) if abs(t.y)<.9 else (0,0,1))).normalized()*w*.5
        v=t.cross(u).normalized()*(d or w)*.5
        rim=[u+v,-u+v,-u-v,u-v]
        A=[tuple(a+r) for r in rim];B=[tuple(b+r) for r in rim]
        self.f(tag,A);self.f(tag,B[::-1])
        for i in range(4):self.q(tag,A[i],B[i],B[(i+1)%4],A[(i+1)%4])
    def faceted_core(self,x,y,z,r,h,tag='violet'):
        t=(x,y+h,z);b=(x,y-h,z);ring=[(x+r*cos(a*pi/2),y,z+r*sin(a*pi/2)) for a in range(4)]
        for i in range(4):
            k=(i+1)%4;self.f(tag if i%2 else 'ember',[ring[i],ring[k],t])
            self.f('wine' if i%2 else tag,[ring[k],ring[i],b])
        self.lights.append([x,y,z,palette[tag],1.2*r])
    def halo(self,x,y,z,r,width,tag='gold',n=16,vertical=True):
        # Faceted ring with real opening; upright or horizontal.
        def p(a,R):
            return (x+R*cos(a),y+R*sin(a),z) if vertical else (x+R*cos(a),y,z+R*sin(a))
        for i in range(n):
            a=2*pi*i/n;b=2*pi*(i+1)/n
            self.q(tag,p(a,r),p(b,r),p(b,r-width),p(a,r-width))
    def pinnacle(self,x,y,z,w,h,style='rib'):
        self.tiers(x,z,[(y,w,w),(y+.12*h,w,w),(y+.18*h,.77*w,.77*w),
                          (y+.56*h,.65*w,.65*w),(y+.60*h,.82*w,.82*w),
                          (y+h,.025*w,.025*w)],['stone','ledge','stone2','gold',style],n=4)
    def roof(self,x,z,y,w,d,h):
        # Folded steep gable, slightly clipped corners and a raised brass ridge.
        a,b=x-w*.5,x+w*.5;l,r=z-d*.5,z+d*.5
        self.f('face',[(a,y,l),(b,y,l),(x,y+h,l)])
        self.f('face',[(b,y,r),(a,y,r),(x,y+h,r)])
        self.q('slate',(a,y,l),(x,y+h,l),(x,y+h,r),(a,y,r))
        self.q('slate',(x,y+h,l),(b,y,l),(b,y,r),(x,y+h,r))
        self.rail((x,y+h,l),(x,y+h,r),.16,'gold')
        for s in [-1,1]:
            for t in [-1,1]:
                Z=z+t*d*.5
                self.rail((x+s*w*.5,y,Z),(x,y+h,Z),.16,'rib')
    def lancet(self,cx,y,w,h,plane,transform=lambda x,y,z:(x,y,z),tag='violet',glass=True,wall=None,depth=.32):
        # Two circular arcs meet at a genuine lancet tip. The masonry is
        # separate annuli with thickness, jambs and tapered embrasure.
        # Points go clockwise from bottom-left up left arc, then down right.
        spring=h*.62;rise=h-spring;r=w*.5
        a=(rise*rise-r*r)/(2*r);radius=a+r
        # Left arc circle centered a to the right of axis (shift at narrow arches).
        # Direct interpolation preserves exact support and point.
        def shape(W,H):
            R=W*.5;ys=H*.62;HR=H-ys;arc=(HR*HR-R*R)/(2*R);rad=arc+R
            theta=math.atan2(HR,-arc)
            theta0=pi
            left=[(arc+rad*cos(theta0+(theta-theta0)*k/5),ys+rad*sin(theta0+(theta-theta0)*k/5)) for k in range(6)]
            left[0]=(-R,ys);left[-1]=(0,H)
            return [(-R,0),*left,*( (-x,Y) for x,Y in reversed(left[:-1])),(R,0)]
        A=shape(w,h);B=shape(w+.34,h+.30);C=shape(w-.16,h-.18)
        def p(pt,z):return transform(cx+pt[0],y+pt[1],plane+z)
        def strip(A,B,z,Z,ink):
            for i in range(len(A)):
                k=(i+1)%len(A);self.q(ink,p(A[i],z),p(A[k],z),p(B[k],Z),p(B[i],Z))
        if wall:
            halfWidth,lo,hi=wall
            # Map the arch onto enclosing wall, with side panel joints kept
            # away from the crown. Each left/right half is monotonic.
            D=[]
            for i,(X,Y) in enumerate(B):
                if i==0: D.append((-halfWidth,lo-y))
                elif i==len(B)-1:D.append((halfWidth,lo-y))
                else:D.append(((-halfWidth if X<-.001 else halfWidth if X>.001 else 0),hi-y if Y>h*.64 else Y))
            strip(D,B,0,0,'stone')
        strip(B,A,-.05,-.28,'rib')
        strip(A,C,-.28,depth,'shadow')
        if glass:
            ctr=(0,h*.38)
            for i in range(len(C)):
                k=(i+1)%len(C)
                ink=('wine','glass',tag,'ember',tag,'glass')[i%6]
                self.f(ink,[p(ctr,depth+.025),p(C[i],depth+.025),p(C[k],depth+.025)])
            # A deliberately structural central mullion and opposed stone ribs.
            self.rail(transform(cx,y+.10,plane+depth-.045),transform(cx,y+h-.29,plane+depth-.045),.092,'joint')
            for s in [-1,1]:
                self.rail(transform(cx,y+h*.35,plane+depth-.055),transform(cx+s*w*.38,y+h*.64,plane+depth-.055),.079,'gold')
                self.rail(transform(cx+s*w*.38,y+h*.64,plane+depth-.055),transform(cx,y+h-.33,plane+depth-.055),.095,'joint')
    def rose(self,x,y,z,r):
        self.halo(x,y,z,r,.26,'rib',24)
        self.halo(x,y,z-.03,r-.47,.085,'gold',16)
        self.halo(x,y,z-.05,.42,.13,'gold',12)
        for i in range(12):
            a=2*pi*i/12;b=a+pi/6
            def p(t,R,d=0):return (x+R*cos(t),y+R*sin(t),z+.11+d)
            mid=a+pi/12
            self.f('wine',[p(a,.38),p(a,r-.27),p(mid,r-.35),p(b,.38)])
            self.f('violet',[p(b,.38),p(mid,r-.35),p(b,r-.27)])
            self.rail(p(a,.36,-.19),p(a,r-.25,-.19),.08,'joint')
        self.f('ember',[(x+.24*cos(a*pi/4),y+.24*sin(a*pi/4),z+.12) for a in range(8)])
class FarBuilder(Builder):
    """Author low-poly forms at the same exact registration.
    Keep major planes, openings, buttress/span silhouettes and glass motifs.
    Remove sub-pixel seam geometry and replace mouldings with planar tracery.
    """
    def __init__(self,name):
        super().__init__(name+'-lod')
        self.kind=name
    def pinnacle(self,x,y,z,w,h,style='rib'):
        # Six triangles: pointed stone finial, not five stacked mouldings.
        A=[(x+s*w*.5,y,z+t*w*.5) for s,t in [(1,1),(-1,1),(-1,-1),(1,-1)]]
        for i in range(4):self.f(style,[A[i],A[(i+1)%4],(x,y+h,z)])
        self.f('stone2',A)
    def bent_arch(self,points,width,depth,tag):
        # A single bent extrusion with no end caps at the covered joints.
        A=[(x,y,z-depth*.5) for x,y,z in points]
        B=[(x,y-width,z-depth*.5) for x,y,z in points]
        for i in range(len(points)-1):
            t=i+1
            self.q(tag,A[i],A[t],B[t],B[i])
            self.q(tag,*( (p[0],p[1],p[2]+depth) for p in (A[t],A[i],B[i],B[t])))
            self.q('rib',A[i],(A[i][0],A[i][1],A[i][2]+depth),(A[t][0],A[t][1],A[t][2]+depth),A[t])
            self.q('shadow',B[i],B[t],(B[t][0],B[t][1],B[t][2]+depth),(B[i][0],B[i][1],B[i][2]+depth))

    def rail(self,a,b,w,tag,d=None):
        # Coarse solid structural rail (gate / flying buttress). Trims that
        # can still resolve at distance are flat ribbons, not six-faced rods.
        if w>=.34:return super().rail(a,b,w,tag,d)
        if w<.10:return
        if self.kind not in ('pyramid','obelisk','floating','gate') and w<.15:return
        A,B=Vector(a),Vector(b);t=(B-A).normalized()
        radial=Vector(((a[0]+b[0])*.5,0,(a[2]+b[2])*.5))
        n=radial.normalized() if radial.length_squared>.01 else Vector((0,0,1))
        if abs(n.dot(t))>.95:n=Vector((0,1,0))
        if abs(n.dot(t))>.95:n=Vector((0,0,1))
        u=n.cross(t).normalized()*w*.65
        if u.length_squared<1e-8:return
        self.q(tag,tuple(A-u),tuple(A+u),tuple(B+u),tuple(B-u))
    def halo(self,x,y,z,r,width,tag='gold',n=16,vertical=True):
        super().halo(x,y,z,r,width,tag,min(n,12),vertical)
    def roof(self,x,z,y,w,d,h):
        # Preserve the shared high and eaves; no thick ridges at distance.
        a,b=x-w*.5,x+w*.5;l,r=z-d*.5,z+d*.5
        self.f('face',[(a,y,l),(b,y,l),(x,y+h,l)])
        self.f('face',[(b,y,r),(a,y,r),(x,y+h,r)])
        self.q('slate',(a,y,l),(x,y+h,l),(x,y+h,r),(a,y,r))
        self.q('slate',(x,y+h,l),(b,y,l),(b,y,r),(x,y+h,r))
    def lancet(self,cx,y,w,h,plane,transform=lambda x,y,z:(x,y,z),tag='violet',glass=True,wall=None,depth=.32):
        def p(X,Y,Z):return transform(cx+X,y+Y,plane+Z)
        if wall:
            W,lo,hi=wall
            self.q('stone',p(-W,lo-y,0),p(W,lo-y,0),p(W,hi-y,0),p(-W,hi-y,0))
        # One planar pointed profile per window, with a bright archivolt
        # and a two-tone stained-glass fan. At 100m 2m wide ≈ 14px tall.
        def shape(W,H):
            r=W*.5
            return [(-r,0),(-r,H*.62),(-.71*r,H*.82),(0,H),(.71*r,H*.82),(r,H*.62),(r,0)]
        A=shape(w+.34,h+.30);B=shape(w-.16,h-.18)
        # Outline with one polygon behind six colored facets. At this
        # distance the face has no genuine depth and no extra material.
        self.f('rib',[p(*q,-.16) for q in A])
        for i in range(len(B)):
            j=(i+1)%len(B)
            self.f(('wine','glass',tag,'ember',tag,'glass','wine')[i],[p(0,h*.38,-.18),p(*B[i],-.18),p(*B[j],-.18)])
    def rose(self,x,y,z,r):
        super().halo(x,y,z,r,.26,'rib',12)
        for i in range(12):
            a=2*pi*i/12;b=a+pi/6
            def p(t,R):return (x+R*cos(t),y+R*sin(t),z+.11)
            self.f('violet' if i%2 else 'wine',[(x,y,z+.11),p(a,r-.27),p(b,r-.27)])

def flying(b,x,z,h=9):
    # True open triangular buttress from freestanding pier to high nave.
    s=1 if x>0 else -1
    if isinstance(b,FarBuilder):
        b.tiers(x,z,[(0,1.8,2.2),(h*.84,1.36,1.73)],['stone2'])
        b.pinnacle(x,h*.84,z,1.15,h*.38)
        b.bent_arch([(x,h*.67+.33,z),(x-s*1.1,h*.91+.33,z),(x-s*3.25,h*1.10+.33,z)],.63,.74,'stone2')
        return
    b.tiers(x,z,[(0,1.8,2.2),(.42,1.8,2.2),(.56,1.37,1.68),(h*.69,1.05,1.4),
                 (h*.73,1.36,1.73),(h*.84,1.36,1.73)],['shadow','ledge','stone2','ledge','stone'])
    b.pinnacle(x,h*.84,z,1.15,h*.38)
    points=[(x,h*.67,z),(x-s*1.1,h*.91,z),(x-s*2.7,h*1.08,z),(x-s*3.25,h*1.10,z)]
    for a,c in zip(points,points[1:]):b.rail(a,c,.63,'stone2',.74)
    for a,c in zip(points,points[1:]):b.rail((a[0],a[1]+.33,a[2]),(c[0],c[1]+.33,c[2]),.13,'gold')
def tower(b,x,z,w,h):
    if isinstance(b,FarBuilder):
        b.tiers(x,z,[(0,w+1,w+1),(.48,w+1,w+1),(h*.56,w+.45,w+.45),
            (h*.60,w,w),(h*.76,w*.87,w*.87),(h*.79,w+.18,w+.18)],
            ['shadow','stone','rib','face','gold'])
        b.tiers(x,z,[(h*.79,w*.87,w*.87),(h*.79+.48,w*.91,w*.91),(h,.06,.06)],
            ['ledge','slate'],n=8,phase=pi/8)
        for s in [-1,1]:
            for t in [-1,1]:b.pinnacle(x+s*w*.43,h*.76,z+t*w*.43,.64,h*.13)
            face=z+s*(w*.5+.26)
            b.lancet(x,h*.33,w*.36,h*.16,0,lambda X,Y,Z,face=face,s=s:(X,Y,face-s*Z))
            side=x+s*(w*.5+.26)
            b.lancet(0,h*.33,w*.36,h*.16,0,lambda X,Y,Z,side=side,s=s:(side-s*Z,Y,z+X))
        return
    b.tiers(x,z,[(0,w+1,w+1),(.48,w+1,w+1),(.66,w+.35,w+.35),(h*.52,w,w),(h*.56,w+.45,w+.45),
       (h*.60,w,w),(h*.76,w*.87,w*.87),(h*.79,w+.18,w+.18)],['shadow','rib','stone','ledge','rib','face','gold'])
    for s in [-1,1]:
        for t in [-1,1]:
            bx=x+s*w*.43;bz=z+t*w*.43
            b.box(bx,.70,bz,.52,h*.56,.52,'stone2')
            b.pinnacle(bx,h*.76,bz,.64,h*.13)
    # Opposed octagonal taper. The metallic seams keep the taper legible.
    Y=h*.79
    b.tiers(x,z,[(Y,w*.87,w*.87),(Y+.48,w*.91,w*.91),(h*.94,w*.31,w*.31),(h,.06,.06)],
            ['ledge','slate','slate'],n=8,phase=pi/8)
    for i in range(8):
        t=i*pi/4+pi/8
        b.rail((x+w*.43*cos(t),Y+.4,z+w*.43*sin(t)),(x+.035*cos(t),h-.025,z+.035*sin(t)),.065,'gold')
    for s in [-1,1]:
        m=lambda X,Y,Z,s=s:(X,Y,z+s*abs(Z))
        # dark recessed window faces rather than bare front wall
        face=z+s*(w*.5+.035)
        # window panels outside stone, rim and glass read at middle distance
        tr=lambda X,Y,Z,face=face,s=s:(X,Y,face-s*Z)
        b.lancet(x,h*.33,w*.36,h*.16,0,tr,depth=-.014)
        side=x+s*(w*.5+.037)
        tr=lambda X,Y,Z,side=side,s=s:(side-s*Z,Y,z+X)
        b.lancet(0,h*.33,w*.36,h*.16,0,tr,depth=-.014)
def cathedral(builder=Builder):
    b=builder('cathedral')
    # stepped plinth, developed eastern apse, roof and true westwork.
    b.box(0,0,0,20.2,.65,23.3,'void');b.box(0,.65,0,19.5,.32,22.65,'ledge')
    b.box(0,.97,0,12.0,1.03,20.2,'stone2')
    b.box(0,10.0,0,12.1,.55,20.2,'ledge');b.roof(0,0,10.55,12.8,20.9,6.1)
    for s in [-1,1]:
        # Side walls are framed, not solid wall geometry behind windows.
        for z in [-6,-2,2,6]:
            transform=lambda X,Y,Z,s=s,z=z:(s*(6.00-Z),Y,z+X)
            b.lancet(0,3.0,2.2,5.75,0,transform,'violet',wall=(2.0,2,10.0),depth=.14)
        b.box(s*5.96,2,-9.0,.22,8.0,2,'stone');b.box(s*5.96,2,9.0,.22,8.0,2,'stone')
        for z in [-6,-2,2,6]:flying(b,s*9.2,z,7.8)
        tower(b,s*6.9,-7.0,4.35,27.5)
    b.box(0,.96,10.1,12,9.04,.22,'stone')
    b.tiers(0,9.7,[(.97,10.5,4.4),(8.2,10.5,4.4),(8.65,11.0,4.9),(12.3,.16,.16)],['face','ledge','slate'],n=8)
    b.lancet(0,.97,4.4,6.5,-10.16,tag='wine',wall=(5.98,.97,10.0),depth=.19)
    for x in [-3.6,3.6]:
        b.pinnacle(x,6.10,-10.48,.63,4.1)
    b.box(0,10,-10.19,7.9,.45,.46,'rib')
    b.rose(0,12.72,-10.77,2.15)
    for x in [-3.1,3.1]:
        b.rail((x,10.4,-10.55),(0,16.57,-10.55),.13,'gold')
    b.pinnacle(0,16.62,0,1.0,5.2,'slate')
    b.lights.append([0,12.72,-10.89,palette['ember'],1.32])
    b.flush('Cathedral • Westwork, glazed nave and flying arches');return b
def basilica(builder=Builder):
    b=builder('basilica')
    b.box(0,0,0,11.4,.48,18.1,'void');b.box(0,.48,0,10.8,.33,17.4,'ledge')
    b.box(0,.81,0,8.2,.80,16,'stone2');b.box(0,7.9,0,8.6,.38,16.6,'ledge')
    b.roof(0,0,8.28,8.8,16.8,3.8)
    for s in [-1,1]:
        for z in [-5.5,0,5.5]:
            tr=lambda X,Y,Z,s=s,z=z:(s*(4.1-Z),Y,z+X)
            b.lancet(0,2,2.3,4.8,0,tr,'wine',wall=(2.75,1.61,7.9))
            b.box(s*4.45,1.0,z+2.55,.65,6.9,.8,'stone2')
            b.pinnacle(s*4.45,7.9,z+2.55,.71,2.4)
    b.box(0,.81,8.0,8.2,7.09,.14,'stone')
    b.lancet(0,.81,3.2,5.65,-8.05,tag='ember',wall=(4.1,.81,7.9))
    b.rose(0,9.5,-8.70,1.35)
    tower(b,0,6.4,3.3,15.2)
    b.flush('Basilica • Lower worship hall');return b
def spire(builder=Builder):
    b=builder('spire')
    tower(b,0,0,4.7,21)
    b.flush('Spire • Tower architecture');return b
def floating(builder=Builder):
    b=builder('floating')
    b.tiers(0,0,[(.05,.26,.26),(3.8,3.3,3.3),(6.1,8.2,8.2),(6.6,9.0,9.0)],['slate','shadow','stone2'],n=8)
    for i in range(8):
        t=i*pi/4;b.rail((.18*cos(t),.1,.18*sin(t)),(4.0*cos(t),6.2,4.0*sin(t)),.15,'gold')
    for y,R in [(3.2,4.15),(7.7,5.7)]:b.halo(0,y,0,R,.15,'violet',22,False)
    b.flush('Floating foundations and gravity rings')
    tower(b,0,0,5.5,22.8)
    b.verts=[(x,y+6.6,z) for x,y,z in b.verts]
    for s in [-1,1]:
        # inverted hanging lanterns held by diagonal chains from the levitation ring.
        for t in [-1,1]:
            b.rail((s*3.4,8.0,t*3.4),(s*4.08,4.7,t*4.08),.09,'gold')
            b.faceted_core(s*4.08,4.45,t*4.08,.38,.72,'violet')
    b.flush('Tower above gravity rings')
    # The entire mass hovers with a real air gap to the nearest solid
    # pedestal rather than resting a pointed rock tip on the platform.
    # Convert the offset into mesh vertices at authoring time (no runtime transform).
    for o in b.c.objects:
        for v in o.data.vertices:v.co.z+=2.65
        o.data.update()
    b.lights=[(x,y+2.65,z,color,r) for x,y,z,color,r in b.lights]
    b.halo(0,.27,0,3.8,.11,'violet',20,False)
    b.halo(0,.29,0,2.50,.09,'gold',16,False)
    b.flush('Gravitic seal on the plinth');return b
def pyramid(builder=Builder):
    b=builder('pyramid')
    b.tiers(0,0,[(0,12,12),(.45,12,12),(.68,10.7,10.7),(1.24,10.7,10.7),
                 (1.45,10.1,10.1),(8.6,3.4,3.4),(8.82,3.75,3.75),(9.05,3.75,3.75)],
            ['void','ledge','stone','gold','slate','rib','stone2'])
    for s in [-1,1]:
        for t in [-1,1]:
            a=(s*5.05,1.45,t*5.05);d=(s*1.7,8.6,t*1.7);b.rail(a,d,.145,'gold')
        for transform in [lambda x,y,z,s=s:(x,y,s*z),lambda x,y,z,s=s:(s*z,y,x)]:
            # A glyph on each side under a stone column edge, not flat signage.
            p=lambda r,h,d:transform(r,h,5.13-((h-1.45)/7.15)*3.35+d)
            for x in [-2.7,0,2.7]:
                y=4.3+(.9 if x==0 else 0)
                if abs(x)+.52>5.05-((y-1.45)/7.15)*3.35:continue
                for a,c in zip([(0,-.8),(.55,0),(0,.80),(-.55,0)],[(.55,0),(0,.8),(-.55,0),(0,-.8)]):
                    b.rail(p(x+a[0],y+a[1],.10),p(x+c[0],y+c[1],.10),.12,'violet')
    b.tiers(0,0,[(9.05,2.25,2.25),(9.40,2.25,2.25),(9.53,1.55,1.55)],['rib','gold'])
    b.faceted_core(0,12.1,0,1.67,2.35,'violet')
    for y,R in [(10.5,2.30),(12.1,2.68)]:b.halo(0,y,0,R,.13,'gold',20,False)
    for i in range(4):
        t=i*pi*.5;b.rail((2.02*cos(t),9.06,2.02*sin(t)),(2.42*cos(t),11.5,2.42*sin(t)),.11,'silver')
    b.flush('Pyramid • levitation engine and carved glyphs');return b
def obelisk(builder=Builder):
    b=builder('obelisk')
    b.tiers(0,0,[(0,4.0,4.0),(.38,4,4),(.59,3.4,3.4),(1.45,3.4,3.4),(1.6,2.5,2.5),(12.7,1.8,1.8),
                 (12.95,2.1,2.1),(15.0,.11,.11)],['void','ledge','stone2','rib','slate','gold','stone'])
    for i in range(4):
        t=i*pi/2;u=cos(t);v=sin(t)
        b.rail((u*1.28,2.4,v*1.28),(u*.94,12.4,v*.94),.09,'gold')
        b.faceted_core(u*1.23,7.3,v*1.23,.25,.81,'violet')
    b.faceted_core(0,15.9,0,.49,.8,'ember')
    b.flush('Obelisk • high sigil and brass index');return b
def gate(builder=Builder):
    b=builder('gate')
    for s in [-1,1]:
        b.tiers(s*7.7,0,[(0,2.8,3.8),(.65,2.8,3.8),(.92,2.36,3.2),(8.4,1.92,2.5),(8.75,2.5,3),
                         (9.1,2.5,3)],['void','ledge','stone2','gold','stone'])
        b.pinnacle(s*7.7,9.1,0,1.9,5.6)
        for z in [-1.6,1.6]:
            b.pinnacle(s*8.6,5.0,z,.48,4.4)
    # A true opening above 8m clear height; rail forms pointed vault.
    for z in [-1.03,1.03]:
        for s in [-1,1]:
            curve=[(s*7.0,8.1,z),(s*5.7,10.4,z),(s*3.5,12.5,z),(0,15.8,z)]
            for a,c in zip(curve,curve[1:]):
                b.rail(a,c,.64,'stone2',.56)
                b.rail((a[0],a[1]+.38,a[2]),(c[0],c[1]+.38,c[2]),.11,'gold')
    b.faceted_core(0,14.4,0,.57,.99,'violet')
    b.flush('Eclipse • Processional gate');return b

architects=[cathedral,basilica,spire,floating,pyramid,obelisk,gate]
assets=[make() for make in architects]
far_assets=[make(FarBuilder) for make in architects]
def packed(builder):
    # Face-coloured atlas; hash repeated quantized vertices by XYZ+palette.
    # Baked directional shade makes the unlit runtime batches dimensional.
    verts={};idx=[];colors=[]
    for o in sorted(builder.c.objects,key=lambda o:o.name):
        mesh=o.data;mesh.calc_loop_triangles()
        for t in mesh.loop_triangles:
            tag=col[t.material_index]
            n=Vector(to_game(t.normal))
            # Absolute to tolerate reverse face winding on double-sided skin.
            shade=1 if tag in ('violet','ember','wine','glass','white') else (.66+.28*abs(n.y)+.08*abs(n.x))
            shade_index=round(shade*12)
            color=palette[tag]
            key=(color,shade_index)
            if key not in colors:colors.append(key)
            ci=colors.index(key)
            points=[tuple(round(v*100) for v in to_game(mesh.vertices[j].co)) for j in t.vertices]
            if len(set(points))!=3:continue
            if (Vector(points[1])-Vector(points[0])).cross(Vector(points[2])-Vector(points[0])).length_squared<=0:continue
            for point in points:
                key=(*point,ci)
                if key not in verts:verts[key]=len(verts)
                idx.append(verts[key])
    pos=list(verts);bounds=[[round(min(v[i] for v in pos)*.01,2),round(max(v[i] for v in pos)*.01,2)] for i in range(3)]
    def bytes16(values):return base64.b64encode(struct.pack('<'+'h'*len(values),*values)).decode()
    def bytesu16(values):return base64.b64encode(struct.pack('<'+'H'*len(values),*values)).decode()
    print(builder.c.name,len(verts),'vertices',len(idx)//3,'triangles',bounds)
    return dict(v=bytes16([v for p in pos for v in p]),i=bytesu16(idx),tones=colors,lights=builder.lights,bounds=bounds)
atlas={b.c.name:packed(b) for b in assets+far_assets}
pathlib.Path(args[0]).write_text(json.dumps(atlas,separators=(',',':'))+'\n')
for b in far_assets:
    b.c.hide_render=True
    b.c.hide_viewport=True
if len(args)>1:bpy.ops.wm.save_as_mainfile(filepath=str(pathlib.Path(args[1]).absolute()),compress=True)
if len(args)>2:
    # Render a true 3/4 model lineup at its authored scale; main cathedral
    # dominates the frame, secondary forms recede along the processional axis.
    offsets=[(-7,0,3),(18,0,19),(-25,0,17),(25,0,-5),(-15,0,-20),(-31,0,-1),(11,0,-23)]
    for b,offset in zip(assets,offsets):
        for o in b.c.objects:o.location+=Vector(to_bl(offset))
    bpy.ops.mesh.primitive_plane_add(size=400,location=(0,0,-.08));m=bpy.data.materials.new('Night marble');m.diffuse_color=(.027,.023,.040,1);bpy.context.object.data.materials.append(m)
    bpy.ops.object.camera_add(location=(39,77,34));cam=bpy.context.object;cam.rotation_euler=(Vector((2,0,9))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO';cam.data.ortho_scale=77;sc.camera=cam
    for loc,power,size,rgb in [((8,28,34),40000,42,(1,.72,.56)),((-25,9,24),19000,27,(.52,.62,1)),((18,-26,29),25000,33,(.78,.57,1))]:
        bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.rotation_euler=(Vector((0,0,10))-l.location).to_track_quat('-Z','Y').to_euler();l.data.energy=power;l.data.size=size;l.data.color=rgb
    sc.world=bpy.data.worlds.new('Eclipse night');sc.world.color=(.24,.19,.30)
    sc.render.engine='CYCLES';sc.cycles.samples=14;sc.cycles.use_denoising=False
    sc.render.resolution_x=1180;sc.render.resolution_y=720;sc.render.resolution_percentage=100
    sc.render.filepath=str(pathlib.Path(args[2]).absolute());bpy.ops.render.render(write_still=True)
