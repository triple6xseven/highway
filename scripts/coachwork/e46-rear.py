"""Form ZXC's E46 touring tail in Blender. Editable .blend and indexed in-game bake.

blender -b --python-exit-code 1 -P scripts/coachwork/e46-rear.py -- src/zxc-e46-rear.json /tmp/ZXC-E46-rear.blend
Optional third argument renders a material-lit rear three-quarter PNG.
Pass --existing <blend> <json> to re-export an edited Blender file.
Coordinate convention: body (X,Y,Z), Blender (X,-Z,Y), in metres.
"""
import base64, json, math, pathlib, struct, sys
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
# Names and order also bind the game material palette.
names = ['Silver trunk', 'Trunk well', 'Cobalt body', 'Cobalt crease', 'Blue bumper', 'Lower finisher',
         'Trunk seals', 'Smoked red', 'Brake red', 'Clear lens', 'Internal reflector', 'Reverse light', 'Chassis']
colours = ['c2cbd8','9ca9bd','083b7d','092657','104480','183861','12161c','861322',
           'bb1425','b2b9bc','70121f','bbc3c2','22232b']

def body_to_bl(p):
    return (p[0], -p[2], p[1])

def bl_to_body(p):
    return (p[0], p[2], -p[1])

def vec(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))

def corner_fans(mesh):
    # Average within one finish only, never across the hard lip of a stamping.
    # Shared corner normals avoid splitting the flat sides into needless GPU
    # vertices. Use the same rule for the editable .blend and the packed bake.
    fans={}
    for poly in mesh.polygons:
        for idx in poly.vertices:
            fans.setdefault((idx,poly.material_index),[]).append(poly)
    def normal(poly,idx):
        n=sum((q.normal*q.area for q in fans[idx,poly.material_index]
               if q.normal.dot(poly.normal)>.81),Vector())
        if abs(mesh.vertices[idx].co.x)<.0005:n.x=0
        return n.normalized()
    return normal

class Part:
    def __init__(self, name):
        self.name, self.verts, self.faces, self.tags, self.lookup = name, [], [], [], {}

    def face(self, tag, pts, outward):
        pts = [tuple(round(x, 6) for x in p) for p in pts]
        n = (Vector(pts[1])-Vector(pts[0])).cross(Vector(pts[2])-Vector(pts[0]))
        if n.length_squared < 1e-14:
            raise ValueError(f'Collapsed {self.name} panel')
        if n.dot(Vector(outward)) < 0:
            pts.reverse()
        ids = []
        for p in pts:
            if p not in self.lookup:
                self.lookup[p] = len(self.verts)
                self.verts.append(body_to_bl(p))
            ids.append(self.lookup[p])
        self.faces.append(ids)
        self.tags.append(tag)

    def skin(self, rows, tags, outward):
        for a,b in zip(rows, rows[1:]):
            for j,tag in enumerate(tags):
                if tag is not None:
                    self.face(tag, [a[j],a[j+1],b[j+1],b[j]], outward(j,a,b) if callable(outward) else outward)

    def object(self, collection, materials):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update()
        for mat in materials:
            mesh.materials.append(mat)
        mesh.polygons.foreach_set('material_index', self.tags)
        normal=corner_fans(mesh)
        mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
        mesh.normals_split_custom_set([normal(poly,mesh.loops[i].vertex_index)
            for poly in mesh.polygons for i in poly.loop_indices])
        obj = bpy.data.objects.new(self.name, mesh)
        collection.objects.link(obj)
        flip = obj.modifiers.new('Symmetric shell', 'MIRROR')
        flip.use_clip = True
        return obj

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    coll = bpy.data.collections.new('ZXC E46 · export')
    bpy.context.scene.collection.children.link(coll)
    materials = []
    for name,c in zip(names,colours):
        rgb = tuple((int(c[i:i+2],16)/255)**2.2 for i in [0,2,4])
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = (*rgb,1)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = (*rgb,1)
        bsdf.inputs['Metallic'].default_value = .58 if len(materials)<6 else .14
        bsdf.inputs['Roughness'].default_value = .3 if len(materials)<12 else .7
        materials.append(mat)

    # All measurements are authored in body metres. The forward boundary
    # is the shared C-pillar / rear arch station in zxc-coachwork.js. The
    # upper boot narrows toward the back, above the wide touring bumper.
    joint=1.782
    seam=[(x,y,joint) for x,y in [(0,.924),(.44,.930),(.694,.911),
        (1.017,.915),(1.066,.857),(1.073,.795),(1.062,.577),
        (1.073,.189),(1.060,.165),(.721,.165),(.715,.140)]]
    def interpolate(points,x):
        for (u,y),(v,z) in zip(points,points[1:]):
            if x<=v:return y+(z-y)*(x-u)/(v-u)
        return points[-1][1]
    xs=[0,.265,.329,.407,.49,.539,.622,.635,.688,.80,.85,.90,.946,.98,1.012]
    arc=[(0,2.218),(.54,2.216),(.70,2.212),(.80,2.204),(.90,2.181),
         (.946,2.156),(.98,2.128),(1.012,2.082)]
    crown=[(0,.928),(.40,.926),(.54,.924),(.70,.918),(.80,.912),
           (.90,.886),(.946,.863),(.98,.837),(1.012,.799)]
    crest=[(x,interpolate(crown,x),interpolate(arc,x)) for x in xs]
    deck=Part('01 · curved boot crown and rear quarter tops')
    def deck_row(anchor):
        # Same panel rail count throughout, including each exact wheelhouse
        # vertex. Keep the silver lacquer as part of the curved outer skin.
        keys=[0,.407,.539,.688,.90,.98,1.012]
        return [vec(anchor[k-1],anchor[k],(v-keys[k-1])/(keys[k]-keys[k-1]))
            for v in xs for k in [next(q for q in range(1,len(keys)) if v<=keys[q])]]
    a,b=seam[1],seam[2]
    stripe=vec(a,b,(.56-.44)/(.694-.44))
    front=deck_row([seam[0],a,stripe,b,seam[3],seam[4],seam[5]])
    middle1=deck_row([(0,.924,1.87),(.44,.929,1.87),(.555,.925,1.87),(.695,.919,1.87),
        (1.009,.913,1.87),(1.059,.861,1.87),(1.065,.800,1.87)])
    middle2=deck_row([(0,.929,2.005),(.43,.931,2.005),(.55,.925,2.005),(.692,.920,2.003),
        (.993,.902,1.997),(1.042,.855,1.987),(1.047,.800,1.982)])
    middle3=deck_row([(0,.931,2.115),(.417,.929,2.115),(.545,.926,2.114),(.69,.921,2.112),
        (.940,.891,2.076),(1.022,.850,2.052),(1.031,.798,2.041)])
    deck.skin([front,middle1,middle2,middle3,crest],
        [0 if midpoint<=.539 else 2 for midpoint in xs[1:]],(0,1,0))
    deck.object(coll,materials)

    lid=Part('02 · pressed registration tub and curved lid shut')
    trunk_rows=[]
    # Rearward-curving roll at the upper face; a broad handle with tapered
    # chrome-free ends and a finger recess; silver paint narrows at its heel.
    for x,y,z in crest:
        grip=interpolate([(0,1),(.265,1),(.329,.96),(.407,0),(1.012,0)],x)
        well=interpolate([(0,1),(.329,1),(.407,0),(1.012,0)],x)
        taper=interpolate([(0,0),(.407,0),(.539,-.068),(.622,0),(1.012,0)],x)
        flare=interpolate([(0,0),(.85,0),(.946,.017),(1.012,.038)],x)
        # At the outer ends of the curved lid, height rows compress rather
        # than leaving the lens cluster suspended above the thin boot edge.
        def pt(h,depth,t=0):
            pinch=.026*interpolate([(0,0),(.93,0),(1.012,1)],x)*math.sin(math.pi*t)
            return (x+taper*t+flare*t*t*t-pinch,h,z+depth)
        mid=min(.866,y-.011)
        rows=[pt(y,0),pt(y-.005,.009),pt(y-.015,.015),pt(mid,.014,.1),
              pt(mid-.025,.017+.024*grip,.22),pt(mid-.038,.013+.029*grip,.34),
              pt(mid-.053,.004-.014*grip,.43),pt(mid-.079,-.008-.056*well,.55),
              pt(.627,-.009-.056*well,.91),pt(.608,.002,.96),
              pt(.593,.008,.98),pt(.585,.011,1),pt(.579,.006,1),pt(.573,.004,1)]
        trunk_rows.append(rows)
    for i,(a,b) in enumerate(zip(trunk_rows,trunk_rows[1:])):
        mat=0 if xs[i+1]<=.539 else 2
        mats=[mat]*11+[6 if i<9 else 3,3]
        if xs[i]==.622:mats=[6]*12+[3]
        if xs[i]<.407:
            lid.skin([a,b],mats,(0,0,1))
        else:
            # Keep full detail at the handle and curved lip, but don't carry
            # its finger-return stations through the empty quarter pressing.
            keep=[0,1,2,3,7,8,9,10,11,12,13]
            for k,l in zip(keep,keep[1:]):
                if xs[i]==.407 and l-k>1:
                    lid.face(mats[k],[a[k],b[k],b[l]],(0,0,1))
                    for v in range(k,l):lid.face(mats[k],[a[v],b[l],a[v+1]],(0,0,1))
                else:lid.face(mats[k],[a[k],b[k],b[l],a[l]],(0,0,1))
    lid.object(coll,materials)

    # Allocate the swept outside body once. It joins the deck's real side
    # edge, and the same lower edge is the upper rail of the bumper. No slab
    # stops at a second corner, and no dark floating skirt covers the join.
    quarter=Part('03 · curved rear haunch and wheelhouse bumper')
    side_top=[crest[-1],middle3[-1],middle2[-1],middle1[-1],seam[5]]
    side_heel=[trunk_rows[-1][-1],(1.075,.573,2.033),(1.082,.575,1.977),
        (1.077,.576,1.867),seam[6]]
    qrows=[[trunk_rows[-1][k] for k in [0,1,2,3,7,8,9,10,11,12,13]]]
    for i,(top,bottom) in enumerate(zip(side_top[1:],side_heel[1:])):
        # The upper lamp socket is narrower than the broad lower arch.
        # Pinch the sheet metal gradually through the roll rather than
        # mounting the optical glazing outside an oversized square slab.
        pinch=[.052,.020,.006,0][i]
        rr=[]
        for v in qrows[0]:
            t=(crest[-1][1]-v[1])/(crest[-1][1]-.573)
            x,y,z=vec(top,bottom,t)
            rr.append((x-pinch*math.sin(math.pi*t),y,z))
        qrows.append(rr)
    quarter.skin(qrows,[2]*10,(1,0,0))

    # Bumper runs along the entire curved perimeter: its raised bumper beam
    # follows the belt, the centre is hollowed beneath that rail, and the
    # broad lower rolling edge follows the actual BMW GTR touring kit. Extra
    # cross-section stations are concentrated where the metal turns or where
    # the openings are pressed; no texture, alpha or draw added at runtime.
    contour=[r[-1] for r in trunk_rows]+side_heel[1:]
    # The outer boot face is narrow up top. Under it, the widened race arch
    # rolls toward the camera. The two genuine grilles are stamped INTO this
    # cross section rather than mounted as rectangular overlays.
    ys=[.573,.560,.544,.524,.505,.487,.470,.445,.414,.365,.325,.294,
        .270,.252,.240,.209,.197,.183,.170,.156,.145,.143]
    profile=[0,.021,.043,.052,.045,.026,-.008,-.020,-.017,-.010,-.006,.002,
        .013,.020,.025,.026,.032,.034,.039,.028,.012,-.09]
    def vent_weight(station,j):
        x=xs[station] if station<len(xs) else 1.06
        h=interpolate([(0,0),(.197,0),(.209,1),(.252,1),(.270,0),(.573,0)],ys[j])
        lo=interpolate([(0,0),(.49,0),(.539,1),(.80,1),(.85,0),(1.1,0)],x)
        # Dark vertical outlet close to the back of the wide arch; straight
        # exhaust pipes remain exclusively in the right sill of the car.
        v=interpolate([(0,0),(.85,0),(.90,1),(.946,1),(.98,1),(1.012,.35),(1.06,0)],x)
        vv=interpolate([(0,0),(.156,0),(.170,1),(.365,1),(.414,0),(.573,0)],ys[j])
        return max(lo*h,v*vv)
    bumper=[]
    for i,(x,y,z) in enumerate(contour):
        prev=contour[max(0,i-1)];nxt=contour[min(len(contour)-1,i+1)]
        tx=nxt[0]-prev[0];tz=nxt[2]-prev[2];ln=math.hypot(tx,tz);nx=-tz/ln;nz=tx/ln
        # Side shoulder length controls the blend out of the bumper only at
        # the final 90 mm before the arch. The seam itself stays exact.
        fade=min(1,max(0,(z-joint)/.09))
        broad=math.sin(min(1,i/15)*math.pi/2)
        row=[]
        for j,(yy,depth) in enumerate(zip(ys,profile)):
            if j==0:
                row.append(contour[i]);continue
            # Extra fullness at the touring arch; lower rolling edge tucks
            # inward. Keep the measured wheel envelope completely unchanged.
            bevel=(1-(max(0,(.38-yy)/.24))**2)
            delta=depth+.020*broad*bevel
            delta-=.039*vent_weight(i,j)
            pos=(x+nx*delta,yy,nz*delta+z)
            if i>=len(xs)-1:
                # Explicit inboard underfloor and exact seam lower returns.
                if j<=16:
                    station=vec(seam[6],seam[7],(.577-yy)/(.577-.189))
                else:
                    station=[seam[7],vec(seam[7],seam[8],.5),seam[8],seam[9],seam[10]][j-17]
                base=(station[0],station[1],z)
                pos=vec(base,pos,fade)
                if j==len(ys)-1:pos=vec((.715,.140,z),(x-.19,.143,z-.055),fade)
            elif j==len(ys)-1:pos=(x-.050*broad,.143,z-.092)
            row.append(pos)
        if i==len(contour)-1:row[0]=seam[6]
        bumper.append(row)
    for i,(a,b) in enumerate(zip(bumper,bumper[1:])):
        nx=a[0][0]+b[0][0];out=(.8,0,1) if nx>1.8 else (0,0,1)
        if i>=len(xs)-1:out=(1,0,0)
        for j in range(len(ys)-1):
            mat=4
            if j in [0,5,6,7]:mat=3
            if j>=18:mat=5
            if j==20:mat=12
            v0=min(vent_weight(i,j),vent_weight(i+1,j),vent_weight(i,j+1),vent_weight(i+1,j+1))
            if v0>.95:mat=6
            elif v0>.2:mat=3
            quad=[a[j],a[j+1],b[j+1],b[j]]
            quarter.face(mat,quad,out if j<len(ys)-2 else (0,-1,0))
            if mat==6:
                # Three fine horizontal strands inside each dark floor patch.
                # Unlike a crossed oversize decal they remain on the actual
                # cooling recess and do not cross its rounded rim.
                normal=(Vector(quad[1])-Vector(quad[0])).cross(Vector(quad[2])-Vector(quad[0])).normalized()
                if normal.dot(Vector(out))<0:normal=-normal
                def point(u,v):return tuple(Vector(vec(vec(quad[0],quad[3],u),vec(quad[1],quad[2],u),v))+normal*.002)
                height=(Vector(quad[1])-Vector(quad[0])).length
                n=max(1,round(height/.012))
                for k in range(n):
                    v=(k+.5)/n;w=min(.12/n,.0015/max(height,.001))
                    quarter.face(12,[point(.008,v-w),point(.992,v-w),point(.992,v+w),point(.008,v+w)],out)
    quarter.object(coll,materials)

    # Project the lamp seating rim to the actual pressed sheet metal. The
    # nominal loft is in metres; intersecting these two Blender meshes avoids
    # detached tips or partial occlusion as the E46 lens curves onto the side.
    metal_verts=[];metal_faces=[]
    for panel in [lid,quarter]:
        start=len(metal_verts);metal_verts.extend(panel.verts)
        metal_faces.extend([[start+i for i in f] for f in panel.faces])
    seating=BVHTree.FromPolygons(metal_verts,metal_faces,all_triangles=False)
    # Lamp housings use the E46's pre-facelift upright trapezoid shape.
    # Two distinct chambers per light and fine optical prisms under the
    # continuous incandescent red cover, never a modern LED signature.
    def lamp(name,stations):
        block=Part(name);rows=[];tags=[6,7,8,8,8,8,8,7,10,9,11,9,6]
        for i,(x,lo,split,hi,z,bowl) in enumerate(stations):
            before=stations[max(0,i-1)];after=stations[min(i+1,len(stations)-1)]
            dx,dz=after[0]-before[0],after[4]-before[4];ln=math.hypot(dx,dz);nx,nz=-dz/ln,dx/ln
            # The glass crowns shallowly at its centre, while the gasket
            # and outer edge return to the panel. No floating orange strip.
            def pt(y,dep):
                t=max(0,min(1,(y-lo)/(hi-lo)))
                # Both sides of the tall quarter lens incline inward at its
                # crown. After reaching the side of the car, the red glass
                # tapers down around the object rather than taking the wide
                # modern pale strip onto the whole quarter.
                if name.startswith('05'):
                    shift=interpolate([(.644,.030),(.706,.009),(.767,0),(.83,-.008),(.90,-.025),(.997,-.006)],x)
                    shift*=t*t
                else:shift=.012*t*t if x<.49 else -.012*t*t
                direction=Vector(body_to_bl((nx,0,nz)))
                base=Vector(body_to_bl((x+shift,y,z)))
                point,normal,_,_=seating.ray_cast(base+direction*.22,-direction,.42)
                if point is None or (point-base).length>.12:
                    raise ValueError(f'{name}: optical seating misses its quarter panel')
                # Incandescent cover is only millimetres proud of its panel.
                if name.startswith('05') and x>.90 and dep>0:
                    dep*=max(.35,1-(x-.90)/.11)
                return bl_to_body(point+direction*dep)
            r=split-lo;c=hi-split
            rows.append([pt(lo-.006,-.006),pt(lo,-.001),pt(lo+.08*r,.008),
                pt(lo+.27*r,.013),pt(lo+.46*r,.011+.009*bowl),
                pt(lo+.69*r,.010+.007*bowl),pt(lo+.74*r,.009+.007*bowl),
                pt(split-.010,.010),pt(split-.003,.009),pt(split+.005,.008),
                pt(split+.36*c,.014),pt(split+.68*c,.010),pt(hi-.004,.005),pt(hi+.004,-.006)])
        for i,(a,b) in enumerate(zip(rows,rows[1:])):
            mats=tags if stations[i][0]<.925 else [6,7,8,8,8,8,8,7,7,8,8,7,6]
            if i==len(rows)-2 and name.startswith('05'):mats=[6,7,7,7,7,7,7,7,7,7,7,7,6]
            block.skin([a,b],mats,(0,0,1))
        for idx,direction in [(0,-1),(-1,1)]:
            a=rows[idx];x,lo,split,hi,z,_=stations[idx]
            # Rounded, recessed lamp ends have a true black bucket wall.
            back=tuple(sum(v[k] for v in a)/len(a) for k in range(3)); back=(back[0]-.008 if idx==-1 else back[0],back[1],back[2]-.012)
            for j in range(len(a)-1):block.face(6,[a[j],a[j+1],back],(direction,0,0))
        block.object(coll,materials)

    lamp('04 · split lid / red stop and white reverse lens',[
       (.437,.655,.714,.738,2.218,0),(.456,.637,.716,.748,2.222,.12),
       (.49,.631,.719,.753,2.224,.7),(.535,.628,.719,.756,2.224,.9),
       (.586,.633,.721,.759,2.223,.3),(.622,.646,.720,.758,2.222,0)])
    lamp('05 · tall tapering quarter lamp with two filament cells',[
       (.644,.630,.747,.785,2.224,0),(.662,.614,.750,.821,2.226,.2),
       (.688,.611,.754,.853,2.227,.65),(.706,.610,.756,.864,2.226,1),
       (.735,.609,.757,.864,2.225,.62),(.767,.609,.757,.863,2.220,0),
       (.798,.609,.758,.862,2.216,.6),(.830,.609,.757,.851,2.209,1),
       (.86,.610,.751,.834,2.198,.65),(.893,.611,.747,.811,2.184,.27),
       (.921,.614,.747,.789,2.169,.28),(.946,.625,.738,.770,2.147,.18),
       (.969,.644,.723,.749,2.120,.08),(.985,.664,.713,.738,2.094,0),
       (.991,.682,.711,.728,2.073,0)])
    return coll

def export(coll, path):
    groups, tris, pos, pmap, normals, nmap = {}, [], [], {}, [], {}
    for o in sorted(coll.objects, key=lambda ob: ob.name):
        mesh = o.data
        # Read Blender triangulation rather than duplicating the stamping in JS.
        mesh.calc_loop_triangles()
        normal_matrix=o.matrix_world.to_3x3().inverted().transposed()
        normal=corner_fans(mesh)
        for tri in mesh.loop_triangles:
            poly=mesh.polygons[tri.polygon_index]
            tag=poly.material_index
            arr=[]
            # Runtime positions are integer millimetres. Compute their
            # actual triangle plane too, since tiny optical/rim facets can
            # rotate a small amount after quantization. Never emit a normal
            # inconsistent with its packed face winding.
            q=[tuple(round(v*1000) for v in bl_to_body(o.matrix_world @ mesh.vertices[idx].co)) for idx in tri.vertices]
            quantized=(Vector(q[1])-Vector(q[0])).cross(Vector(q[2])-Vector(q[0]))
            if quantized.length_squared==0:raise ValueError(f'{o.name}: export collapsed within 1 mm')
            quantized.normalize()
            for idx,p in zip(tri.vertices,q):
                n=normal(poly,idx)
                if n.dot(tri.normal)<.82:
                    # On the isolated twisted underside/corner cells, use
                    # the true Blender triangle plane instead of biasing
                    # across the sharp turn or flipping a shading normal.
                    n=tri.normal
                n=Vector(bl_to_body((normal_matrix @ n).normalized()))
                if n.dot(quantized)<.82:n=quantized
                n=tuple(round(v*32767) for v in n)
                if p not in pmap:
                    pmap[p]=len(pos)
                    pos.append(p)
                if n not in nmap:
                    nmap[n]=len(normals)
                    normals.append(n)
                g=groups.setdefault(tag,{})
                key=(pmap[p],nmap[n])
                if key not in g:
                    g[key]=len(g)
                arr.append(g[key])
            if len(set(arr))!=3:
                raise ValueError(f'{o.name}: export collapsed within 1 mm')
            tris.append((tag,arr))
    v,r,i,offset=[],[],[],{}
    count=0
    for tag,g in sorted(groups.items()):
        offset[tag]=count
        count+=len(g)
        r.extend([tag,len(g)])
        v.extend(j for pair in g for j in pair)
    i=[offset[tag]+t for tag,arr in tris for t in arr]
    streams=[[c for p in pos for c in p],[c for a in normals for c in a],r,v,i]
    words=[*map(len,streams),*(v for a in streams for v in a)]
    packed=base64.b64encode(struct.pack('<'+'h'*len(words),*words)).decode()
    pathlib.Path(path).write_text(json.dumps(packed)+'\n')
    print(f'E46: {len(coll.objects)} Blender parts; {2*len(tris)} triangles, {count*2} packed vertices')

def render(path):
    sc=bpy.context.scene
    bpy.ops.object.camera_add(location=(4.5,-5.7,1.85))
    camera=bpy.context.object
    camera.rotation_euler=(Vector((0,-1.98,.59))-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type='ORTHO'
    camera.data.ortho_scale=2.8
    sc.camera=camera
    for location,power,size in [((2,-5,5),430,4),((-4,-1,3),370,3),((0,-2,7),440,3)]:
        bpy.ops.object.light_add(type='AREA',location=location)
        light=bpy.context.object
        light.rotation_euler=(Vector((0,-2,.6))-light.location).to_track_quat('-Z','Y').to_euler()
        light.data.energy=power
        light.data.shape='DISK'
        light.data.size=size
    sc.world=bpy.data.worlds.new('Studio')
    sc.world.color=(.22,.22,.22)
    sc.render.engine='CYCLES'
    sc.cycles.samples=24
    sc.cycles.use_denoising=False
    sc.render.resolution_x=960
    sc.render.resolution_y=480
    sc.render.resolution_percentage=100
    sc.render.filepath=path
    bpy.ops.render.render(write_still=True)

if args[0]=='--existing':
    bpy.ops.wm.open_mainfile(filepath=args[1])
    export(bpy.data.collections['ZXC E46 · export'],args[2])
else:
    assembly=build()
    export(assembly,args[0])
    if len(args)>1:
        bpy.ops.wm.save_as_mainfile(filepath=args[1],compress=True)
    if len(args)>2:
        render(args[2])
