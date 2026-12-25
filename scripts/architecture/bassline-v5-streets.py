"""Original echo courts, Blender 4.3. No texture, font, sound or download.
blender -b -t 2 --python-exit-code 1 -P scripts/architecture/bassline-v5-streets.py -- src/course-design/bassline-v5-streets.json [/tmp/Courts.blend /tmp/Courts.png]
Local metres: u outward from shoulder, y upright, z along carriageway.
A visible chamber is much cheaper than a road-length row of little boxes.
"""
import base64, json, math, struct, sys
from pathlib import Path
from math import sin, cos, pi
import bpy
from mathutils import Vector

args=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
# Ceramic midnight blue, warm rose alloy, oyster enamel, teal glass. Light
# registration is independent of albedo: copper in an inactive bay stays copper.
colors=[0x30204f,0x563374,0x985e9c,0xe89ba8,0xffdbbc,0xc0adf2,
        0x32768d,0x6ceed8,0x5366b3,0xba77ec,0xff72ab,0xf5b05c,0x26193d]
D,V,M,R,O,P,G,T,B,L,F,H,K=range(len(colors))
def srgb(c):
    return tuple(((v/255+0.055)/1.055)**2.4 if v>10 else v/3294.6 for v in [(c>>16)&255,(c>>8)&255,c&255])
def packed(fmt,arr):
    return base64.b64encode(struct.pack('<'+str(len(arr))+fmt,*arr)).decode('ascii')
models={}
class Court:
    def __init__(self,name):
        self.name=name;self.verts=[];self.faces=[];self.memo={};self.paint=[]

    def v(self,point,attr):
        x,y,z=point; c,level,bin=attr
        key=(round(x*100),round(y*100),round(z*100),c,16*level+bin)
        if key in self.memo:return self.memo[key]
        i=len(self.verts);self.memo[key]=i;self.verts.append((x,-z,y));self.paint.append((c,key[4]))
        return i

    def loft(self,steps,profile,close=False):
        # Rows share vertices; upper light liner, aluminium lip and concave
        # underside retain separate paint rather than stacked closed solids.
        prev=None
        for n in range(steps+1):
            t=n/steps
            row=[self.v(p,a) for p,a in profile(t)]
            if prev:
                for j in range(len(row) if close else len(row)-1):
                    k=(j+1)%len(row)
                    a,b,c,d=prev[j],prev[k],row[k],row[j]
                    if len({a,b,c})==3:self.faces.append((a,b,c))
                    if len({a,c,d})==3:self.faces.append((a,c,d))
            prev=row

    def spar(self,a,b,w,col,bin=5):
        A,B=Vector(a),Vector(b); t=(B-A).normalized()
        n=t.cross(Vector((0,1,0) if abs(t.y)<.8 else (0,0,1))).normalized()*w
        m=t.cross(n).normalized()*w*.65
        self.loft(1,lambda f:[(tuple(A+(B-A)*f+p),(c,6,bin)) for p,c in [(n,col),(m,P),(-n,V),(-m,D)]],True)

    def done(self):
        m=bpy.data.meshes.new(self.name);m.from_pydata(self.verts,[],self.faces);m.update()
        obj=bpy.data.objects.new(self.name,m);sc.collection.objects.link(obj)
        rgba=m.color_attributes.new(name='Glaze',type='BYTE_COLOR',domain='POINT')
        for i,(c,b) in enumerate(self.paint):rgba.data[i].color=(*srgb(colors[c]),1)
        m.color_attributes.active_color=rgba
        m.calc_loop_triangles()
        words=[]; faces=[j for tri in m.loop_triangles for j in tri.vertices]
        for i,v in enumerate(m.vertices):
            p=v.co;c,b=self.paint[i]
            words.extend([round(p.x*100),round(p.z*100),round(-p.y*100),c+16*b])
        models[self.name]={'v':packed('h',words),'i':packed('H',faces)}
        print(self.name,len(m.vertices),'vertices,',len(faces)//3,'faces')
        return obj

def surface(tier,k,court,angle,fn,segments,lo=.0,hi=1.):
    def row(f):
        tt=lo+(hi-lo)*f; a=angle(tt)
        return fn(tt,a)
    court.loft(segments,row)

def tide():
    c=Court('tide')
    # A scallop amphitheatre: a real crescent section, not a closed plaque.
    # Three rows independently widen outwards. Two radial aisles cut through.
    for j in range(3):
        for lo,hi in [(0,.26),(.30,.70),(.74,1)]:
            def row(t,a,j=j):
                b=j%4;out=[]
                for dr,dy,col,l in [(0,-.65,V,3),(0,-.06,G,7),(.07,0,T,14),(.95,.04,O if j==2 else P,5),(1.05,-.38,M,4)]:
                    r=2+j*1.14+dr
                    out.append(((2+r*cos(a),-.13+j*.69+dy,(8.1+1.28*r)*sin(a)),(col,l,b)))
                return out
            surface(j,0,c,lambda t:-1.45+2.9*t,row,6,lo,hi)
    # Backwall splits and twists open over the stalls, like the flared,
    # angled petals of a nautilus. Each shell has depth and a dark soffit.
    for k in [-1,1]:
        def row(f):
            a=.14+1.27*f; s=sin(pi*f)**.9
            rad=6.9+.9*s;Z=k*(1+13.8*sin(a)); X=2+rad*cos(a)
            Y=.94+s*(6.80 if k>0 else 8.20)+2.6*(1-f)
            return [((X+dx,Y+dy,Z+k*dz),(col,l,(int(f*3.999)+1)%4)) for dx,dy,dz,col,l in
                [(1.26,-1.7,-.26,V,4),(.38,.14,-.07,R,5),(-.11,.30,0,O,6),(-1.28,.13,.02,T,15),(-1.42,-.22,.04,G,8),(-.17,-1.02,0,D,3)]]
        c.loft(18,row,True)
        for j in [1,3,5,7,9]:
            f=j/10;a=.14+1.27*f;s=sin(pi*f)**.9
            X=2+(6.9+.9*s)*cos(a);Z=k*(1+13.8*sin(a));Y=.94+s*(6.8 if k>0 else 8.2)+2.6*(1-f)
            c.spar((X+1.04,-.35,Z-k*1.6),(X+.48,Y-.7,Z),.16,R,j%4)
        # Seven radial aerofoil louvers, with daylight between them: from
        # the road the same two horns now read as a shell with a striped
        # mother-of-pearl underside, not a featureless arch and poles.
        for j in range(7):
            f=(j+.75)/8;a=.14+1.27*f;s=sin(pi*f)**.9
            X=2+(6.9+.9*s)*cos(a);Z=k*(1+13.8*sin(a));Y=.94+s*(6.8 if k>0 else 8.2)+2.6*(1-f)
            def fin(t):
                x=X-.5-2.95*t;y=Y-.46-t*(.93+1.53*f)-.45*t*t;z=Z+k*.54*t
                return [((x+dx,y+dy,z+k*dz),(col,l,j%4)) for dx,dy,dz,col,l in
                        [(0,.18,-.25,P,5),(-.21,.23,0,O,6),(-.34,.04,.16,T,14),(-.16,-.21,.28,B,5)]]
            c.loft(3,fin,True)
    return c.done()

def cloister():
    c=Court('cloister')
    # Pleated ceramic vaults shelter the six reeds. Clear space under
    # their flared ends and alternating cross-bracing reads from road level.
    for j in range(5):
        Z=-11+j*5.45; h=7.6+3.1*sin((j+.65)/6*pi)
        def row(f):
            a=pi*.95*f; X=9.55-6.7*f-.74*sin(a);Y=.05+h*sin(a*.86)+2.05*f
            # roof surface broadens towards the cantilever, one glazed seam
            # on its tyre-facing outer corner, not a rectangle of equalizers
            w=(.38+1.24*sin(pi*f*.7));b=4+j
            return [((X+dx,Y+dy,Z+dz*w-.8*f),(col,l,b)) for dx,dy,dz,col,l in
                [(.53,-.42,-1,V,3),(.72,.04,-1,M,5),(.34,.26,-.87,R,5),(-.33,.34,-.67,O,6),(-.78,.13,.1,P,5),
                 (-1.12,-.11,.79,L,15),(-.80,-.48,1,B,8),(.20,-.61,.48,D,4)]]
        c.loft(12,row,True)
        c.spar((9.75,-.55,Z-1.6),(8.45,h*.44,Z-.28),.19,M,4+j)
        # A luminous jewel hangs under every vault (iris, recess, centre
        # lens). The cylinder faces the road/uphill three-quarter camera,
        # not upward where the driver could only see its rim.
        cy=4.34+.85*sin((j+.65)/6*pi);cx=4.43;cz=Z-.54;r=1.30+.38*(j%2)
        def iris(f):
            a=2*pi*f
            return [((cx+.35*Rr*cos(a)+depth,cy+Rr*sin(a),cz+.94*Rr*cos(a)-.38*depth),
                     (col,l,4+j)) for Rr,depth,col,l in
                   [(r,.14,M,4),(r+.09,-.10,R,6),(r-.02,-.26,O,7),
                    (.83*r,-.32,L,15),(.66*r,-.24,B,6),(.30*r,-.11,V,4),(.16*r,-.24,F,14),(.01,-.26,P,7)]]
        c.loft(16,iris)
        for side in (-1,1):
            c.spar((cx+.05,cy+r*.8,cz+.55*side),(cx+.31,h*.91,cz+side*.78),.095,R,4+j)
    # An inset, double curved promenade stitches the five roof feet into
    # one public arcade. Light lands in the recess, not on all top faces.
    for j in range(2):
        def row(f):
            X=6.24+j*1.45+1.05*cos(f*2*pi);y=.23+j*.65;z=-13.5+27*f
            return [((X+dx,y+dy,z),(col,l,4+min(5,int(f*6)))) for dx,dy,col,l in
                    [(-.12,-.61,D,4),(-.14,-.16,B,8),(-.06,.02,L,15),(.98,.08,P,6),(1.18,-.21,M,4)]]
        c.loft(16,row)
    return c.done()

def slip():
    c=Court('slip')
    # A pair of tape spools unroll into one luminous overhead ribbon. The
    # crossing is offset in depth, and has a reflective spine and open slots.
    # A counter-curved bridge below casts an independent silhouette.
    for j in range(2):
        def row(f):
            a=(-.60+f*1.95)*pi
            X=6.8+1.54*sin(a*1.9+j*.45)+j*2.35
            Y=6.08+4.9*sin(a+j*.19)+.68*f; Z=10.4*cos(a)+2.2*(f-.5)
            nY=sin(a); nZ=cos(a); b=9+min(6,int(f*7))
            return [((X+dx,Y+dy*nY,Z+dy*nZ),(col,l,b)) for dx,dy,col,l in
                    [(-.53,-.43,D,3),(-.72,-.18,M,5),(-.76,.04,F,15),(-.53,.39,O,7),
                     (.45,.40,R,6),(.72,.10,M,5),(.64,-.42,V,4)]]
        c.loft(26,row,True)
    # Suspended metallic ribbons of a chromatic harp: the bright inlay
    # follows treble while half the neighbouring cords stay dark. Mounts
    # follow the real elliptical upper and lower bearing, not a flat wall.
    for j in range(13):
        f=(j+1)/14; a=math.acos(-.91+1.82*f)
        X=6.8+1.54*sin(a*1.9);Y=6.08+4.9*sin(a);Z=10.4*cos(a)
        aa=2*pi-a;xx=6.8+1.54*sin(aa*1.9);yy=6.08+4.9*sin(aa)
        def key(t):
            width=.10+.11*sin(t*pi)+.05*(j%3);x=xx*(1-t)+X*t+.27*sin(t*pi)
            y=(yy+.27)*(1-t)+(Y-.27)*t;z=Z+.14*sin(t*pi)
            return [((x+dx,y,z+w*width),(col,l,9+j%7)) for dx,w,col,l in
                    [(-.12,-1,R,6),(-.15,-.32,H if j%2 else F,15),(-.12,.62,P,6),(.10,1,V,4)]]
        c.loft(3,key,True)
    for j in range(3):
        def row(f):
            a=(f-.5)*pi*1.15; X=3.35+j*1.47+2.0*cos(a); Z=13.8*sin(a);Y=-.12+j*.62+1.8*f*f
            return [((X+dx,Y+dy,Z),(col,l,9+min(6,int(f*7)))) for dx,dy,col,l in
                [(-.20,-.77,D,3),(-.21,-.19,M,5),(-.18,-.03,H,14),(.0,.08,O,5),(1.31,.10,R,5),(1.51,-.22,V,4)]]
        c.loft(17,row)
    for z in [-9.2,-4.8,5.1,10.2]:
        c.spar((6.83,-.91,z-.66),(7.15,3.8,z+.35),.29,R,12)
        c.spar((9.24,-.91,z+1.2),(7.15,3.8,z+.35),.21,P,13)
    return c.done()

objs=[tide(),cloister(),slip()]
Path(args[0]).write_text(json.dumps({'palette':colors,'models':models},separators=(',',':'))+'\n')
if len(args)>1:
    for i,o in enumerate(objs):o.location.y=(i-1)*32
    cam=bpy.data.cameras.new('Court inspection');cam.type='ORTHO';cam.ortho_scale=99
    co=bpy.data.objects.new('Court inspection',cam);sc.collection.objects.link(co);sc.camera=co
    co.location=(-76,-20,33);co.rotation_euler=(Vector((6,0,4))-co.location).to_track_quat('-Z','Y').to_euler()
    sc.render.engine='BLENDER_WORKBENCH'; ds=sc.display.shading
    ds.light='STUDIO';ds.color_type='VERTEX';ds.show_shadows=True;ds.show_cavity=True;ds.cavity_type='WORLD'
    ds.background_type='WORLD';sc.world=bpy.data.worlds.new('Midnight');sc.world.color=(.022,.013,.046)
    sc.view_settings.view_transform='Standard';sc.render.resolution_x=1500;sc.render.resolution_y=480;sc.render.resolution_percentage=100
    bpy.ops.wm.save_as_mainfile(filepath=args[1])
    if len(args)>2:sc.render.filepath=args[2];bpy.ops.render.render(write_still=True)
