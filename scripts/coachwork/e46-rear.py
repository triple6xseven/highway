"""Form ZXC's E46 touring tail in Blender. Editable .blend and indexed in-game bake.

blender -b --python-exit-code 1 -P scripts/coachwork/e46-rear.py -- src/zxc-e46-rear.json /tmp/ZXC-E46-rear.blend
Optional third argument renders a material-lit rear three-quarter PNG.
Pass --existing <blend> <json> to re-export an edited Blender file.
Coordinate convention: body (X,Y,Z), Blender (X,-Z,Y), in metres.
"""
import base64, json, math, pathlib, struct, sys
import bpy
from mathutils import Vector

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

    # Straight E46 deck shoulders, dropped boot face and squared quarter
    # edge. First section locks to the existing chassis aft of wheel arch.
    joint = 1.782
    wx = 1.041 + (joint-1.70)/.24 * (.994-1.041)
    h = .949 + (joint-1.70)/.24 * (.927-.949)
    seam = [
        (0,h,joint),(.44,h+.006,joint),(.694,h-.013,joint),
        (wx-.064,h-.009,joint),(wx-.015,h-.067,joint),(wx-.008,h-.129,joint),
        (wx-.019,.577,joint),(wx-.008,.189,joint),(wx-.021,.165,joint),
        (.721,.165,joint),(.715,.14,joint),
    ]
    deck = Part('01 · stamped deck and shoulder')
    # The silver stripe has its own rail; it meets the existing paint cut
    # at the arch joint. No overlay or extra face shares the same surface.
    panel = vec(seam[1],seam[2],(.56-.44)/(.694-.44))
    deck_front = [*seam[:2],panel,*seam[2:6]]
    deck_tail = [(0,.948,2.222),(.416,.947,2.222),(.519,.941,2.221),
                 (.688,.936,2.214),(.831,.923,2.202),(.913,.896,2.168),(.975,.844,2.099)]
    mid = [(0,.949,1.98),(.427,.950,1.982),(.547,.942,1.981),(.69,.938,1.975),
           (.921,.926,1.971),(.98,.891,1.969),(1.003,.833,1.966)]
    deck.skin([deck_front,mid,deck_tail],[0,0,2,2,2,3],(0,1,0))
    deck.object(coll,materials)

    boot = Part('02 · lid, plate well and outer tail panel')
    # In rear silhouette the boot lip is horizontal. The plate recess has
    # four real walls; its outer rim is broad above and narrower at the heel.
    crest = [(0,.948,2.222),(.329,.947,2.222),(.416,.947,2.222),(.519,.941,2.221),
             (.630,.938,2.216),(.688,.936,2.214),(.831,.923,2.202),
             (.913,.896,2.168),(.975,.844,2.099)]
    trunk_rows = []
    for x,y,z in crest:
        top = min(y-.012,.871)
        cap_x = x
        z_upper = z+.006
        inwell = x < .33
        corner = max(0,(x-.865)/(.975-.865))
        boot_shut = .614 < x < .64
        floor_z = z-.074 if inwell else z-.022 if boot_shut else z-.013
        floor_y = .617 if inwell else .628
        trunk_rows.append([
            (x,y,z),(cap_x,top,z_upper),(x,.817-min(.015,.03*corner),z+.003),
            (x,.784-min(.021,.028*corner),floor_z),
            (x,floor_y-.012*corner,floor_z),
            (x,.598-.008*corner,z+.008),(x,.573-.001*corner,z+.001),
        ])
    # The cut line remains visible below and above the E46's split lens.
    for i,(a,b) in enumerate(zip(trunk_rows,trunk_rows[1:])):
        mats = [0,0,1,0,0,3]
        if i>=3:
            mats = [2,2,2,2,2,3]
        boot.skin([a,b],mats,(0,0,1))
    # The E46's proper boot shut: separate black press line with clear air
    # between light blocks, not one lamp with a narrow black slash.
    seal = [(x,y,z) for x,y,z in [(.414,.881,2.231),(.430,.877,2.230),(.634,.785,2.228),
            (.640,.619,2.237),(.622,.617,2.239),(.618,.773,2.229)]]
    boot.face(6,seal,(0,0,1))
    boot.object(coll,materials)

    fascia = Part('03 · rectangular bumper, impact rail and graphite lip')
    tags = [3,4,4,3,4,3,4,5,5,12]
    rows = []
    for x,y,z in crest:
        # Keep the rub rail near-horizontal through the bevel, a separate
        # low splitter nearly square left-to-right, and a truly recessed
        # dark horizontal wash beneath the impact face.
        q=min(1,(x/.98)**10)
        zs = [z+.001,z+.036,z+.058,z+.056,z+.025,z+.018,z+.035,z+.045,
              z+.055,z+.032,z-.116]
        ys = [.573-.001*q,.548,.526,.496,.483,.431,.237+.011*q,.185+.028*q,
              .161+.029*q,.144+.037*q,.143+.037*q]
        rows.append([(x-.018*q*max(0,(.42-hh)/.28),hh,zz) for hh,zz in zip(ys,zs)])
    # Planar bumper centre, two genuine chamfer corners. This loop wraps
    # the rail to the actual wheel opening and terminates on the existing
    # shoulder, bottom edge, wheelhouse and undertray stations.
    to = [vec(seam[5],seam[6],v) for v in [0,.12,.19,.28,.35,.47,.77]]
    to += [seam[6],seam[7],seam[8],seam[9]]
    blend = []
    for weight,z,x in [(.44,1.981,1.001),(.76,1.878,1.01)]:
        rr=[]
        for i,(a,b) in enumerate(zip(rows[-1],to)):
            xyz=vec(a,b,weight)
            rr.append((x-((i>=8)*.020+(i==10)*.24),xyz[1],z+.02*(i==2)))
        blend.append(rr)
    fascia.skin([*rows,*blend,to],tags,lambda j,a,b:(1,0,0) if a[0][0]>.95 else (0,0,1) if j<9 else (0,-1,0))
    # Fill outer tail corner above the rub rail. Reaches the actual deck,
    # not a black gap under or outside the lamp's wide shoulder.
    quarter = [[deck_tail[-1],trunk_rows[-1][3],trunk_rows[-1][4],rows[-1][0]],
               [mid[-1],vec(mid[-1],blend[0][0],.28),vec(mid[-1],blend[0][0],.7),blend[0][0]],
               [seam[5],vec(seam[5],to[0],.28),vec(seam[5],to[0],.7),to[0]]]
    # At the welded front section the upper panel becomes a single point.
    for a,b in zip(quarter,quarter[1:]):
        for i in range(3):
            p=[a[i],a[i+1],b[i+1],b[i]]
            if p[-1]==p[-2]:p.pop()
            fascia.face(2,p,(1,0,0))
    fascia.object(coll,materials)

    # Both halves are separate objects with independent boot-mounted and
    # quarter-mounted lenses. Compact, ruled 3D trapezoids with flat faces,
    # and broad red/clear horizontal cells (not sculpted red ovals).
    def lamp(name,stations,outer):
        block=Part(name)
        rows=[]
        for x,start,red_top,end,z in stations:
            hh=end-start
            t=.013 if hh>.060 else .008
            rows.append([
                (x,start-.012,z-.011),(x,start,z),(x,start+t,z+.013),
                (x,red_top-.013,z+.017),(x,red_top,z+.015),
                (x,red_top+.010,z+.016),(x,end-.004,z+.013),
                (x,end,z+.005),(x,end+.006,z-.014),
            ])
        block.skin(rows,[6,7,8,7,10,9,11,6],(0,0,1))
        for rr in (rows[0],rows[-1]):
            rw=[(x+(.002 if outer else 0),y,z-.022) for x,y,z in rr]
            block.skin([rr,rw],[6]*8,(1 if rr is rows[-1] else -1,0,0))
        block.object(coll,materials)

    lamp('04 · split lid / reverse lenses',[(.447,.641,.709,.749,2.228),
        (.472,.631,.709,.762,2.230),(.589,.631,.713,.765,2.233),
        (.614,.632,.711,.757,2.228)], False)
    lamp('05 · outer stop-lamp trapezoids',[(.646,.629,.749,.791,2.227),
        (.674,.621,.751,.818,2.229),(.847,.625,.756,.824,2.215),
        (.913,.643,.759,.815,2.194),(.952,.650,.756,.804,2.166),
        (.976,.665,.755,.795,2.122),(.998,.694,.752,.781,2.048)], True)
    return coll

def export(coll, path):
    groups, tris, pos, pmap, normals, nmap = {}, [], [], {}, [], {}
    for o in sorted(coll.objects, key=lambda ob: ob.name):
        mesh = o.data
        # Read Blender triangulation (including ngon lamp bucket / pressed
        # seal), rather than duplicating authoring Python geometry in JS.
        mesh.calc_loop_triangles()
        normal_matrix=o.matrix_world.to_3x3().inverted().transposed()
        curve=o.name[:2] in ('01','03')
        adj={}
        if curve:
            for poly in mesh.polygons:
                for idx in poly.vertices:
                    adj.setdefault((idx,poly.material_index),[]).append(poly)
        for tri in mesh.loop_triangles:
            poly=mesh.polygons[tri.polygon_index]
            tag=poly.material_index
            arr=[]
            for idx in tri.vertices:
                p=tuple(round(v*1000) for v in bl_to_body(o.matrix_world @ mesh.vertices[idx].co))
                n=poly.normal
                if curve:
                    # Blender's quad normal avoids diagonal shading on the
                    # stamping; share only same-finish gentle joins. Abrupt
                    # bumper steps retain their hard highlights by design.
                    n=sum((q.normal*q.area for q in adj[idx,tag] if q.normal.dot(n)>.81),Vector())
                    if p[0]==0:
                        n.x=0
                n=n.normalized()
                if n.dot(tri.normal)<.82:
                    # On the isolated twisted underside/corner cells, use
                    # the true Blender triangle plane instead of biasing
                    # across the sharp turn or flipping a shading normal.
                    n=tri.normal
                n=tuple(round(v*32767) for v in bl_to_body((normal_matrix @ n).normalized()))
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
