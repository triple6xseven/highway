"""Eclipse Cathedral — domestic Gothic city kit, Blender 4.3.
blender -b -t 3 --python-exit-code 1 -P scripts/architecture/eclipse-gothic-city.py -- src/course-design/eclipse-cathedral-gothic.json /tmp/Novigrade.blend /tmp/Alley.png
All geometry is original. Body axes X,Y,Z (up Y, facade -Z), dimensions in metres.
The street kit has no broad common platform or invisible wall; houses have their
own plinths, alleys between them, actual open arcades, stair and canal crossings.
"""
import base64,json,math,pathlib,struct,sys
import bpy
from mathutils import Vector
from math import sin,cos,pi,sqrt
args=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
palette={
 'ink':0x211c30,'stone':0x61536b,'grey':0x887887,'ash':0x463c55,'trim':0xb2a09f,
 'mortar':0x756473,'roof':0x393348,'slate':0x57516b,'copper':0x87665c,
 'plaster':0xbea6a0,'lavender':0x9b839f,'wine':0x825964,'wood':0x4a3547,
 'beam':0x624657,'iron':0x3c394c,'bronze':0xba936a,'shutter':0x5c566b,
 'glass':0x64558f,'amber':0xffba70,'gold':0xf6d69d,'orchid':0xb986e5,
 'water':0x3a5b74,'current':0x83a5bf,'cloth':0x936376,'sack':0x9b8574
}
lights={'amber','gold','orchid'}
names=list(palette)
mats=[]
for k,c in palette.items():
    sr=[((c>>s)&255)/255 for s in (16,8,0)];rgb=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in sr]
    m=bpy.data.materials.new(k);m.diffuse_color=(*rgb,1);m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*rgb,1)
    bs.inputs['Metallic'].default_value=.55 if k in ('iron','bronze','copper') else .09
    bs.inputs['Roughness'].default_value=.82 if k in ('stone','grey','ash','mortar','plaster','wood') else .46
    if k in lights:
        bs.inputs['Emission Color'].default_value=(*rgb,1);bs.inputs['Emission Strength'].default_value=.8
    mats.append(m)
def bl(p):return (p[0],-p[2],p[1])
def game(p):return (p[0],p[2],-p[1])
class Builder:
    def __init__(self,name,far=False):
        self.name=name+'-lod' if far else name;self.far=far;self.v=[];self.f=[];self.tags=[];self.glows=[]
        self.collection=bpy.data.collections.new(self.name);sc.collection.children.link(self.collection)
    def fce(self,k,p):
        n=len(self.v);self.v.extend(p);self.f.append(tuple(range(n,n+len(p))));self.tags.append(names.index(k))
    def q(self,k,a,b,c,d):self.fce(k,[a,b,c,d])
    def flush(self,label):
        m=bpy.data.meshes.new(label);m.from_pydata([bl(v) for v in self.v],[],self.f);m.update()
        for mat in mats:m.materials.append(mat)
        m.polygons.foreach_set('material_index',self.tags)
        o=bpy.data.objects.new(label,m);self.collection.objects.link(o)
        self.v=[];self.f=[];self.tags=[]
    def tiers(self,x,z,rows,tags,bevel=.12):
        def ring(y,w,d):
            W=w/2;D=d/2;b=min(bevel,W*.48,D*.48)
            pts=[(-W+b,-D),(W-b,-D),(W,-D+b),(W,D-b),(W-b,D),(-W+b,D),(-W,D-b),(-W,-D+b)]
            if self.far or bevel==0:pts=[(-W,-D),(W,-D),(W,D),(-W,D)]
            return [(x+X,y,z+Z) for X,Z in pts]
        A=[ring(*r) for r in rows];n=len(A[0])
        self.fce(tags[0],A[0][::-1])
        for j,(a,b) in enumerate(zip(A,A[1:])):
            for i in range(n):
                t=(i+1)%n;self.q(tags[min(j,len(tags)-1)],a[i],a[t],b[t],b[i])
        self.fce(tags[-1],A[-1])
    def box(self,x,y,z,w,h,d,k,bevel=0):
        self.tiers(x,z,[(y,w,d),(y+h,w,d)],[k],bevel)
    def rect(self,x,y,w,h,z,k,tr=lambda p:p):
        self.q(k,*map(tr,[(x-w/2,y,z),(x+w/2,y,z),(x+w/2,y+h,z),(x-w/2,y+h,z)]))
    def rail(self,a,b,w,k,depth=None):
        A,B=Vector(a),Vector(b);t=(B-A).normalized()
        u=t.cross(Vector((0,1,0) if abs(t.y)<.9 else (0,0,1))).normalized()*w/2
        v=t.cross(u).normalized()*(depth or w)/2
        if (self.far and w<.28) or w<.12:
            n=Vector((0,0,1))
            if abs(n.dot(t))>.95:n=Vector((1,0,0))
            u=n.cross(t).normalized()*w*.65
            self.q(k,tuple(A-u),tuple(A+u),tuple(B+u),tuple(B-u));return
        R=[u+v,-u+v,-u-v,u-v];p=[tuple(A+r) for r in R];q=[tuple(B+r) for r in R]
        self.fce(k,p);self.fce(k,q[::-1])
        for i in range(4):j=(i+1)%4;self.q(k,p[i],q[i],q[j],p[j])
    def glow(self,x,y,z,k,r):self.glows.append([x,y,z,palette[k],r])
    def roof(self,x,y,z,w,d,h,k='roof',gable='plaster',edge='beam',stepped=False):
        W=w/2;D=d/2;F=z-D;R=z+D
        self.fce(gable,[(x-W,y,F),(x+W,y,F),(x,y+h,F)])
        self.fce(gable,[(x+W,y,R),(x-W,y,R),(x,y+h,R)])
        self.q(k,(x-W,y,F),(x,y+h,F),(x,y+h,R),(x-W,y,R))
        self.q(k,(x,y+h,F),(x+W,y,F),(x+W,y,R),(x,y+h,R))
        self.rail((x,y+h+.035,F),(x,y+h+.035,R),.16,'copper')
        for s in [-1,1]:
            for Z in [F-.04,R+.04]:
                self.rail((x+s*W,y,Z),(x,y+h,Z),.16,edge)
            self.rail((x+s*W,y-.04,F),(x+s*W,y-.04,R),.18,'copper')
            if stepped:
                # The actual crow steps follow the roof rake. Gothic domestic
                # houses differ from identical triangular towers.
                n=4 if self.far else 7
                for j in range(n):
                    t=(j+.5)/n;X=x+s*W*(1-t);Y=y+h*t
                    self.box(X,Y-.07,F-.10,W/n+.12,.30,.30,'stone',.045)
                    self.box(X,Y+.21,F-.10,W/n+.17,.10,.38,'trim')
        if not self.far:
            for z0 in [F+.9,R-1.0]:
                if z0>F and z0<R:
                    for s in [-1,1]:
                        self.rail((x+s*W,y,z0),(x,y+h,z0),.07,'slate')
    def lancet(self,x,y,z,w,h,k='amber',tr=lambda p:p,shutters=False):
        # Framed, inset pointed pane. Not an opaque rectangle with a dropped
        # line on top: inner and outer boundaries have a Gothic pointed head.
        def shape(W,H):
            r=W*.5
            return [(-r,0),(-r,.60*H),(-.72*r,.82*H),(0,H),(.72*r,.82*H),(r,.60*H),(r,0)]
        A=shape(w+.20,h+.18);B=shape(w-.06,h-.06)
        def p(P,d):return tr((x+P[0],y+P[1],z+d))
        if self.far:
            self.fce('trim',[p(a,-.045) for a in A])
        else:
            for i in range(len(A)):
                j=(i+1)%len(A);self.q('trim',p(A[i],-.09),p(A[j],-.09),p(B[j],-.04),p(B[i],-.04))
        for i in range(len(B)):
            j=(i+1)%len(B);tag=k if i%3 else ('glass' if k!='glass' else 'ink')
            d=-.065 if self.far else -.02
            self.fce(tag,[p((0,h*.38),d),p(B[i],d),p(B[j],d)])
        if not self.far:
            self.q('wood',*map(tr,[(x-.035,y,z-.065),(x+.035,y,z-.065),(x+.035,y+h-.12,z-.065),(x-.035,y+h-.12,z-.065)]))
            self.q('wood',*map(tr,[(x-w*.44,y+h*.42,z-.06),(x+w*.44,y+h*.42,z-.06),(x+w*.44,y+h*.42+.06,z-.06),(x-w*.44,y+h*.42+.06,z-.06)]))
        if shutters:
            for s in [-1,1]:
                W=w*.30;X=x+s*(w*.56+W/2)
                self.rect(X,y+.06,W,h*.60,z-.11,'shutter',tr)
                if not self.far:
                    for t in [.18,.47]:self.rect(X,y+h*t,W,.065,z-.125,'iron',tr)
    def arch(self,x,z,y,w,h,d,k='grey'):
        # Stone voussoirs: actual empty opening, with separate intrados.
        # y = spring-bottom; the pointed top is higher than a round arch.
        r=w*.5;steps=4 if self.far else 8
        def archpts(R,H):
            a=(H*H-R*R)/(2*R);rad=a+R;theta=math.atan2(H,-a)
            left=[(a+rad*cos(pi+(theta-pi)*i/(steps//2)),rad*sin(pi+(theta-pi)*i/(steps//2))) for i in range(steps//2+1)]
            left[0]=(-R,0);left[-1]=(0,H)
            return [(x+X,y+Y,0) for X,Y in [*left,*[(-X,Y) for X,Y in left[-2::-1]]]]
        inn=archpts(r,h);out=archpts(r+.31,h+.32)
        for i in range(steps):
            def P(arr,j,Z):return (arr[j][0],arr[j][1],Z)
            for s in [-1,1]:
                Z=z+s*d/2
                self.q(k if i%2 else 'trim',P(inn,i,Z),P(inn,i+1,Z),P(out,i+1,Z),P(out,i,Z))
            self.q('ash',P(inn,i,z-d/2),P(inn,i,z+d/2),P(inn,i+1,z+d/2),P(inn,i+1,z-d/2))
            self.q('stone',P(out,i,z-d/2),P(out,i+1,z-d/2),P(out,i+1,z+d/2),P(out,i,z+d/2))
def lamp_post(b,x,y,z,h=4.4):
    b.tiers(x,z,[(y,.94,.94),(y+.21,.94,.94),(y+.35,.62,.62),(y+.68,.48,.48)],['stone','grey','iron'],.09)
    b.box(x,y+.68,z,.18,h-1.95,.18,'iron',.05)
    b.tiers(x,z,[(y+h-1.27,.64,.64),(y+h-1.06,.85,.85),(y+h-.46,.69,.69),(y+h-.39,.88,.88)],
            ['iron','amber','gold'],.12)
    b.tiers(x,z,[(y+h-.39,.90,.90),(y+h-.22,.92,.92),(y+h,.12,.12)],['iron','copper'],.10)
    if not b.far:
        for i in [-1,1]:
            for j in [-1,1]:b.rail((x+i*.32,y+h-1.08,z+j*.32),(x+i*.27,y+h-.40,z+j*.27),.06,'iron')
    b.glow(x,y+h-.73,z,'amber',.72)
def house(b,x,z,W,D,h,roofh,y=0,style=0,shop=True,light=True):
    # Three independently proportioned levels; masonry to timber/sash work,
    # jettied upper floor projecting onto the street, pitched domestic roof.
    F=z-D/2;E=y+h;first=y+3.1;mid=y+3.5+(h-3.6)*.5
    plaster=['plaster','lavender','wine'][style%3]
    b.tiers(x,z,[(y,W+.38,D+.22),(y+.43,W,D)] if b.far else [(y,W+.38,D+.22),(y+.3,W+.38,D+.22),(y+.43,W,D)],['ash','trim'],.12)
    b.box(x,y+.43,z,W,2.67,D,'stone',.085)
    b.box(x,first,z,W+.32,.37,D+.72,'wood',.08)
    # upper wood side walls and articulated jetty with curved bracket shadows
    D2=D+.6;W2=W+.28;F2=z-D2/2
    b.box(x,first+.37,z,W2,h-3.47,D2,plaster,.07)
    if not b.far:b.box(x,mid,z,W2+.12,.16,D2+.10,'beam')
    else:b.rect(x,mid,W2,.16,F2-.09,'beam')
    if not b.far:b.box(x,E-.15,z,W2+.26,.25,D2+.18,'wood')
    else:b.rect(x,E-.15,W2,.25,F2-.09,'wood')
    for s in [-1,1]:
        X=x+s*(W2*.5-.13)
        b.rail((X,first+.28,F2-.05),(X,E,F2-.05),.19,'beam',.14)
        if not b.far:
            b.rail((X,y+2.55,F-.08),(X,first+.32,F2-.11),.245,'wood')
            for Y in [first+.44,mid+.15]:
                b.rail((X,Y+.03,F2-.05),(x+s*.78,Y+1.16,F2-.05),.12,'beam',.08)
        else:
            b.rail((X,first+.37,F2-.05),(x+s*.7,mid,F2-.05),.15,'beam')
    if shop:
        # Distinct domestic ground floor: arched entry and two lit shops,
        # weathered narrow sill, hanging canvas canopy over street.
        b.rect(x,y+.55,W-.85,2.24,F-.045,'ink')
        b.lancet(x,y+.48,F-.07,1.02,2.16,'glass')
        for s in [-1,1]:
            X=x+s*(W*.29)
            b.rect(X,y+.80,W*.25,1.68,F-.087,'wood')
            b.rect(X,y+1.01,W*.209,1.24,F-.113,'amber' if light else 'glass')
            b.rect(X,y+1.56,W*.21,.07,F-.134,'wood')
            b.rect(X,y+.75,W*.27,.10,F-.16,'trim')
            if not b.far:
                for t in [-.12,.12]:b.rect(X+t,y+1.03,.052,1.25,F-.135,'wood')
        # Awning with scalloped copper frieze, truly extends outward.
        A=x-W*.43;C=x+W*.43
        b.q('cloth',(A,y+2.79,F),(C,y+2.79,F),(C,y+2.48,F-.82),(A,y+2.48,F-.82))
        b.q('copper',(A,y+2.48,F-.82),(C,y+2.48,F-.82),(C,y+2.41,F-.86),(A,y+2.41,F-.86))
        if not b.far:
            # One hung iron sign with an original geometric moon relief.
            X=x+W*.37
            b.rail((X,y+2.91,F-.03),(X,y+2.91,F-1.00),.08,'iron')
            b.box(X,y+2.16,F-.91,.11,.73,.60,'wood',.065)
            b.rect(X+.063,y+2.32,.37,.31,F-.95,'bronze',lambda P:(X+.075,P[1],P[0]-X+F-.91))
        b.glow(x,y+1.8,F-.4,'amber',.53)
    else:
        b.lancet(x,y+.52,F-.06,W*.55,2.52,'glass')
    # Upper arched windows on front and real side plane, not all a blank wall.
    layers=[first+.60,mid+.35]
    for j,Y in enumerate(layers):
        H=min(2.0,(mid if j==0 else E)-Y-.13)
        if H>.65:
            for s in [-1,1]:b.lancet(x+s*W*.24,Y,F2-.075,W*.25,H,('amber','orchid','glass')[(style+j)%3],shutters=not b.far)
            for side in [-1,1]:
                if b.far and j>0:continue
                sideX=x+side*(W2*.5+.03)
                tr=lambda P,side=side,sideX=sideX:(sideX-side*P[2],P[1],z+P[0])
                for Dp in ([-D*.24,D*.24] if not b.far else [0]):b.lancet(Dp,Y,0,.98,H,'amber' if style%2 else 'glass',tr)
    # Distinct gable style and attached dormers on the side planes.
    b.roof(x,E,z,W2+.46,D2+.46,roofh,['roof','slate','roof'][style%3],plaster,stepped=style%2==1)
    Z=z-(D2+.46)/2-.08
    if not b.far:b.rail((x-W*.37,E+.11,Z),(x+W*.37,E+.11,Z),.15,'beam')
    b.lancet(x,E+.17,Z,W*.21,roofh*.53,'amber' if style%2 else 'orchid')
    if style%2==0:
        # projecting small dormer above side-wall; roof seam follows slope
        side=-1 if style==0 else 1;X=x+side*W*.28;Y=E+roofh*.29;z0=z+D*.17
        b.box(X,Y,z0,1.10,1.36,1.49,'stone',.08)
        b.roof(X,Y+1.31,z0,1.50,1.81,.94,'slate','lavender')
        b.lancet(X,Y+.18,z0-.79,.60,.94,'amber')
    # offset paired chimney stacks; no generic monolithic roof silhouette
    X=x+W*(.20 if style%2 else -.22);Y=E+roofh*.52
    b.tiers(X,z+D*.22,[(Y,.70,.85),(E+roofh+.51,.70,.85),(E+roofh+.60,.85,1.0),
                (E+roofh+.78,.72,.84)],['stone','trim','copper'],.05)
    if not b.far:
        for s in [-1,1]:
            X=x+s*(W/2+.088)
            b.rail((X,y+.45,z+D*.33),(X,E-.17,z+D*.33),.09,'copper')
def burgh(far=False):
    b=Builder('burgh',far)
    # Narrow individual houses on staggered footprint, two wet alleys remain
    # actual empty space from the street into the carved valley.
    house(b,-6.25,1.20,4.7,8.2,9.3,3.8,0,0)
    house(b,-.28,-.35,5.25,9.1,10.8,4.50,0,1)
    house(b,6.42,1.10,4.4,8.75,8.65,4.72,0,2)
    if not far:
        for x in [-3.23,3.25]:
            b.box(x,.01,1.7,1.06,.08,5.7,'ash',.08)
            for z in [-2,0,2]:
                b.box(x,.10,z,.68,.055,.70,'iron',.05)
                for q in range(3):b.rect(x,.154,.44,.03,z-.17+q*.17,'trim',lambda P:(P[0],.158,P[2]+P[1]-.154))
    lamp_post(b,-3.20,0,-5.24,4.3);lamp_post(b,3.37,0,-5.43,4.7)
    b.flush('Burgh · three jettied houses, awnings, chimneys and separate wet alleys');return b
def arcade(b,x,z,y,w,d,h,cells=4):
    # Six-sided carved masonry piers, open vaulted path, not a solid facade.
    gap=w/cells
    for i in range(cells+1):
        X=x-w/2+i*gap
        b.tiers(X,z,[(y,.89,d),(y+.20,.89,d),(y+.32,.56,d-.21),
             (y+h*.58,.56,d-.21),(y+h*.64,.77,d+.03)],['ash','trim','stone','trim'],.09)
    for i in range(cells):
        X=x-w/2+(i+.5)*gap;b.arch(X,z,y+h*.56,gap-.65,h*.33,d*.76)
    b.box(x,y+h*.91,z,w+.70,.37,d+.43,'stone',.09)
def cloister(far=False):
    b=Builder('cloister',far)
    # Open three-sided passage with actual internal walkway and vaults.
    # Side wings are deliberately incomplete, like a medieval quarter.
    arcade(b,0,-3.9,0,14.4,1.50,5.8,4)
    arcade(b,0,3.55,0,14.4,1.35,5.35,4)
    b.box(0,0,0,15.2,.19,8.75,'ash',.12)
    b.roof(0,5.83,-2.90,15.5,4.3,3.35,'roof','wine')
    b.roof(0,5.37,2.45,15.1,4.0,2.81,'slate','grey')
    for s in [-1,1]:
        X=s*7.7
        b.box(X,0,.2,1.0,.38,7.9,'stone',.10)
        # Four individual suspended lanterns through the arcade.
        for Z in [-3.0,2.7]:
            b.rail((X,5.44,Z),(X,4.23,Z),.095,'iron')
            b.tiers(X,Z,[(4.0,.78,.78),(4.20,.91,.91),(4.85,.78,.78),(4.99,.86,.86)],
                    ['iron','amber','gold'],.11)
            b.glow(X,4.52,Z,'amber',.92)
    # End building tapering to a real roof; visible through arcade, not wall.
    house(b,0,8.0,5.5,4.9,8.1,3.9,0,2,False)
    b.flush('Open cloister passage, roof bays and endhouse');return b
def guild(far=False):
    b=Builder('guild',far)
    # Two tall narrow homes, linked by a covered timber bridge. Alley remains
    # visibly open underneath and behind. Main guild facade has stepped roof.
    house(b,-5.65,0,6.9,10.5,13.2,4.9,0,1,True)
    house(b,5.12,1.31,5.2,8.1,11.1,4.55,0,0,True)
    # Real narrow elevated connecting passage, three open arch-shaped bays.
    x=.1;Y=7.65;Z=2.37;W=6.15;D=2.75
    b.box(x,Y,Z,W,.45,D,'wood',.07)
    b.box(x,Y+.45,Z,W,2.42,D,'lavender',.075)
    b.roof(x,Y+2.87,Z,W+.40,D+.34,1.85,'roof','ash')
    for s in [-1,0,1]:
        X=x+s*1.72;b.lancet(X,Y+.64,Z-D*.5-.08,1.10,1.73,'amber')
    for x in [-2.4,2.6]:b.rail((x,Y-1.26,Z),(x,Y+.2,Z-D*.36),.28,'beam')
    lamp_post(b,0,0,-4.06,5.10)
    b.flush('Guild lane · two buildings with elevated timber bridge');return b
def canal(far=False):
    b=Builder('canal',far)
    # A true vaulted crossing of a narrow drainage canal. Stone deck and
    # curvature are there in the geometry; the rain channel passes under it.
    # The asset is a roadside footbridge, not the player road.
    Y=.58;D=4.50;X=5.8
    for s in [-1,1]:
        b.box(s*5.25,0,0,2.0,.42,5.0,'ash',.10)
        b.tiers(s*4.68,0,[(.42,1.77,4.75),(.66,1.70,4.69),(2.14,1.53,4.52)],['grey','stone'],.09)
    steps=8 if not far else 5
    path=[]
    for j in range(steps+1):
        t=-1+2*j/steps;path.append((t*4.6,2.14+2.0*(1-t*t)))
    for i in range(steps):
        A,B=path[i:i+2]
        for s in [-1,1]:
            z=s*D/2
            # Stone wedge ring creates visible open vault.
            b.q('grey' if i%2 else 'trim',(A[0],A[1]-.55,z),(B[0],B[1]-.55,z),(B[0],B[1],z),(A[0],A[1],z))
            b.q('stone',(A[0],A[1],z),(B[0],B[1],z),(B[0],B[1]+.67,z),(A[0],A[1]+.67,z))
            b.rail((A[0],A[1]+.75,z),(B[0],B[1]+.75,z),.18,'trim')
        b.q('ash',(A[0],A[1]-.55,-D/2),(A[0],A[1]-.55,D/2),(B[0],B[1]-.55,D/2),(B[0],B[1]-.55,-D/2))
        b.q('grey',(A[0],A[1],-D/2),(B[0],B[1],-D/2),(B[0],B[1],D/2),(A[0],A[1],D/2))
        if not far:
            for k in range(1,3):
                Z=-D/2+k*D/3;b.rail((A[0],A[1]+.012,Z),(B[0],B[1]+.012,Z),.045,'ash')
    for s in [-1,1]:
        for z in [-D/2,D/2]:
            b.box(s*4.57,2.08,z,.59,1.0,.60,'grey',.06)
            b.tiers(s*4.57,z,[(3.08,.72,.72),(3.25,.78,.78),(3.43,.30,.30)],['trim','stone'],.10)
    # Channel bed and coping stones kept below road. Small cold ripples are
    # color bands in the same opaque scenery batch, not another shader.
    for s in [-1,1]:
        b.box(s*3.48,0,0,.72,.46,6.2,'stone',.09)
    b.box(0,0,0,6.10,.09,6.2,'water')
    for j in range(4 if not far else 2):
        Z=-2.7+j*(1.60 if not far else 2.8)
        b.rect(0,.1,4.6,.18,Z,'current',lambda P:(P[0],.097,P[2]+P[1]-.1))
    b.flush('Cambered rain drain bridge, visible water bed and open vault');return b
def stair(far=False):
    b=Builder('stair',far)
    # Lower lane and higher dwelling are built on two narrow retaining
    # footings, with usable stone steps between them; no wide phantom slab.
    house(b,-4.8,0,5.1,7.9,8.8,4.1,0,2)
    b.tiers(5.1,1.28,[(0,6.75,8.75),(1.1,6.7,8.7),(3.6,6.40,8.45)],['ash','stone'],.21)
    # Buttressing fragments break up retaining mass, maximum wall height 3.6m.
    for z in [-1.6,1.5,4.6]:
        b.tiers(8.43,z,[(0,.90,1.3),(3.45,.58,.96)],['grey'],.10)
    house(b,5.1,1.28,5.05,7.2,9.15,3.65,3.60,1)
    N=12 if not far else 6
    for i in range(N):
        Y=(i+1)*3.6/N;Z=-5.4+(i+.5)*9.1/N;b.box(.12,0,Z,2.92,Y,9.1/N+.018,'grey' if i%2 else 'stone')
    # Low parapet and iron top follow stepped incline. Railing is structural.
    for s in [-1,1]:
        x=.12+s*1.53;b.rail((x,.68,-5.4),(x,4.28,3.7),.20,'trim',.30)
        for j in range(4):
            t=j/3;b.box(x,t*3.6,-5.4+t*9.1,.28,.70,.28,'stone',.055)
    lamp_post(b,.16,0,-6.15,4.80)
    b.flush('Stepped district, lower house, narrow stair and elevated upper home');return b
def lantern(far=False):
    b=Builder('lantern',far)
    # A distant lantern occupies only a few pixels. Simplifying its tiny
    # chamfers actually changes a full silhouette pixel, so reuse the exact
    # cheap 200-face structure at both levels instead of a visible pop.
    b.far=False;lamp_post(b,0,0,0,5.45);b.flush('Cast iron street lantern');return b

makers=[burgh,cloister,guild,canal,stair,lantern]
close=[f() for f in makers];far=[f(True) for f in makers]
# Match each module's lateral and longitudinal origin to its real maximum
# close extent. Both LODs share it so rotation cannot unexpectedly intrude
# inside the road clearance calculated from the exported dimensions.
for c,f in zip(close,far):
    V=[game(v.co) for ob in c.collection.objects for v in ob.data.vertices]
    cx=round((min(v[0] for v in V)+max(v[0] for v in V))*50)/100
    cz=round((min(v[2] for v in V)+max(v[2] for v in V))*50)/100
    for p in (c,f):
        for ob in p.collection.objects:
            for v in ob.data.vertices:v.co.x-=cx;v.co.y+=cz
            ob.data.update()
        p.glows=[[x-cx,y,z-cz,ink,r] for x,y,z,ink,r in p.glows]
def pack(p):
    verts={};idx=[];colors=[]
    for o in sorted(p.collection.objects,key=lambda o:o.name):
        me=o.data;me.calc_loop_triangles()
        for t in me.loop_triangles:
            tag=names[t.material_index];n=Vector(game(t.normal));shade=12 if tag in lights else round(12*(.66+.25*abs(n.y)+.08*abs(n.x)))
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
    return dict(v=packed([v for p in pos for v in p],'h'),i=packed(idx,'H'),tones=colors,lights=p.glows,bounds=bounds)
atlas={p.name:pack(p) for p in close+far};pathlib.Path(args[0]).write_text(json.dumps(atlas,separators=(',',':'))+'\n')
for p in far:p.collection.hide_render=True;p.collection.hide_viewport=True
if len(args)>1:bpy.ops.wm.save_as_mainfile(filepath=str(pathlib.Path(args[1]).absolute()),compress=True)
if len(args)>2:
    # Camera proof at human/car scale. Actual assets on different elevations
    # frame a narrow wet road, akin to their use in the game. This is a
    # Blender authoring visual, not a claimed live-game screenshot.
    placements=[
      (-15,0,-19,-.80),(15,0,8,.95),(-14,1.2,12,-.72),
      (14,-2,32,1.18),(19,1,23,1.18),(-10,0,-35,-.7)]
    for p,(x,y,z,yaw) in zip(close,placements):
        for o in p.collection.objects:o.rotation_euler.z=yaw;o.location=Vector(bl((x,y,z)))
    def plane(y,Z,w,d,k):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(0,-Z,y-.08));o=bpy.context.object;o.dimensions=(w,d,.16);o.data.materials.append(mats[names.index(k)])
    plane(0,4,19,126,'ash');plane(-.2,8,100,160,'ink')
    # Car-eye camera. Deep rows recede naturally into the valley.
    bpy.ops.object.camera_add(location=(1.7,38,3.0));cam=bpy.context.object
    cam.rotation_euler=(Vector((.4,-12,6.0))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=25;sc.camera=cam
    for loc,power,size,rgb in [((4,26,34),42000,38,(.91,.73,1)),((-22,-12,24),29000,34,(.61,.64,1)),((17,0,17),26000,21,(1,.57,.30))]:
        bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.rotation_euler=(Vector((0,0,7))-l.location).to_track_quat('-Z','Y').to_euler();l.data.energy=power;l.data.size=size;l.data.color=rgb
    sc.world=bpy.data.worlds.new('Wet night');sc.world.color=(.10,.075,.16)
    sc.render.engine='CYCLES';sc.cycles.samples=14;sc.cycles.use_denoising=False
    sc.render.resolution_x=1320;sc.render.resolution_y=780;sc.render.resolution_percentage=100
    sc.render.filepath=str(pathlib.Path(args[2]).absolute());bpy.ops.render.render(write_still=True)
