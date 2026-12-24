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

    boot = Part('02 · rolled boot edge, handle and recessed registration tub')
    # The lid ends on a rolled section. The coloured ledge above the number
    # plate is a stamping on the lid with a finger return underneath, not a
    # silver strip laid across the two taillights. Preserve the mounting plane
    # for the garage's number plate and its programmable lettering.
    crest = [(0,.948,2.222),(.329,.947,2.222),(.416,.947,2.222),(.519,.941,2.221),
             (.623,.938,2.217),(.635,.938,2.216),(.688,.936,2.214),(.831,.923,2.202),
             (.913,.896,2.168),(.975,.844,2.099)]
    trunk_rows=[]
    for x,y,z in crest:
        grip=max(0,min(1,(.407-x)/.078))
        well=max(0,min(1,(.417-x)/.084))
        corner=max(0,(x-.865)/(.975-.865))
        # In a rear view the lid widens toward its top edge; curve it in
        # between the outer lamp and its boot-mounted reverse-light section.
        flare=max(0,1-abs(x-.629)/.065)*.027
        upper=min(y-.021,.863)
        shelf=upper-.024
        ankle=.597+.006*well-.008*corner
        trunk_rows.append([
            (x,y,z),(x+flare*.12,y-.010,z+.009),(x+flare*.46,upper,z+.008),
            (x+flare*.59,shelf,z+.008+.022*grip),
            (x+flare*.70,shelf-.013,z+.006+.023*grip),
            (x+flare*.80,shelf-.027,z+.002-.016*grip),
            (x,shelf-.052,z-.009-.061*well),
            (x,.629-.012*corner,z-.009-.061*well),
            (x,ankle,z+.009),(x,ankle-.007,z+.003),(x,.573-.001*corner,z+.001),
        ])
    for i,(a,b) in enumerate(zip(trunk_rows,trunk_rows[1:])):
        lid=0 if i<3 else 2
        mats=[lid,lid,lid,lid,1 if i<2 else lid,1 if i<2 else lid,lid,lid,6,3]
        if i==4:
            mats=[6]*9+[3]  # actual narrow shut between lid and quarter
        if i<=1:
            boot.skin([a,b],mats,(0,0,1))
        else:
            # After the handle has blended out there is no grip on the
            # quarter. Retire its three rows instead of carrying a dense
            # grid behind the lamps. Fan once on the final handle station.
            keep=[0,1,2,6,7,8,9,10]
            for j,k in zip(keep,keep[1:]):
                if i==2 and k-j>1:
                    boot.face(mats[j],[a[j],b[j],b[k]],(0,0,1))
                    for v in range(j,k):boot.face(mats[j],[a[v],b[k],a[v+1]],(0,0,1))
                else:
                    boot.face(mats[j],[a[j],b[j],b[k],a[k]],(0,0,1))
    boot.object(coll,materials)

    fascia = Part('03 · curved bumper, impact rail and return')
    tags = [3,4,4,3,4,3,4,5,5,12]
    rows = []
    # Crown through the centre, then tighten the radius around the quarter.
    # No hanging diffuser pipes: this car exhausts through its right sill.
    for x,y,z in (crest[i] for i in [0,2,6,7,8,9]):
        q=(x/.975)**4
        zs=[z+.001,z+.037,z+.058,z+.056,z+.027,z+.017,z+.035,z+.046,
            z+.056,z+.030,z-.096]
        ys=[.573-.001*q,.550,.529,.502,.488,.431,.237+.011*q,.185+.020*q,
            .161+.020*q,.144+.024*q,.143+.024*q]
        # Pull the heavy, low heel of the quarter forward and inward. The
        # overhang is fullest at the rub moulding, not at the road surface.
        rows.append([(x-.042*q*max(0,(.42-hh)/.28),hh,
                      zz-.032*q*max(0,(.42-hh)/.28)) for hh,zz in zip(ys,zs)])
    # Carry the bumper into the coupe's existing side rub rail at its actual
    # height. Only the quarter above it rises to the shoulder. The old wrap
    # drove the impact strips diagonally up into the base of the rear glass.
    to=[seam[6]]+[vec(seam[6],seam[7],(.577-yy)/(.577-.189))
                   for yy in [.550,.529,.502,.488,.431,.237]]+seam[7:11]
    blend=[]
    for u,z,x in [(.42,1.985,.999),(.77,1.875,1.009)]:
        rr=[]
        for i,(a,b) in enumerate(zip(rows[-1],to)):
            _,height,_=vec(a,b,u)
            # Maintain the physical rub rail in the side elevation too.
            offset=[-.006,.003,.012,.011,-.001,-.004,-.009,-.014,-.023,-.030,-.22][i]
            rr.append((x+offset,height,z))
        blend.append(rr)
    strip=[*rows,*blend,to]
    for i,(a,b) in enumerate(zip(strip,strip[1:])):
        outward=(1,0,0) if a[0][0]>.95 else (0,0,1)
        for j,mat in enumerate(tags):
            if j==5 and i<4:
                # A shallow second pressing rolls the face of the valance
                # under the rub beam. Fade it out around the soft elbow;
                # don't carry a black stripe or extra loops onto the side.
                def cheek(rr):
                    pts=[rr[5]]
                    for fraction,depth in [(.53,.001),(.70,-.007)]:
                        xx,yy,zz=vec(rr[5],rr[6],fraction)
                        pts.append((xx,yy,zz+depth*(1-.46*(xx/.91)**4)))
                    return pts+[rr[6]]
                left=cheek(a)
                if i<3:fascia.skin([left,cheek(b)],[mat]*3,outward)
                else:
                    fascia.face(mat,[left[0],b[5],b[6]],outward)
                    for u,v in zip(left,left[1:]):fascia.face(mat,[u,b[6],v],outward)
            else:fascia.face(mat,[a[j],a[j+1],b[j+1],b[j]],outward if j<9 else (0,-1,0))
    # Match the entire outside edge of the boot, including its roll at the
    # top, to the quarter. None of the curved cap is left as a floating lip.
    quarter=[[trunk_rows[-1][i] for i in [0,1,2,6,7,8,9,10]]]
    for top,bottom in [(mid[-1],blend[0][0]),(seam[5],seam[6])]:
        quarter.append([vec(top,bottom,(trunk_rows[-1][0][1]-v[1])/
            (trunk_rows[-1][0][1]-trunk_rows[-1][-1][1])) for v in quarter[0]])
    fascia.skin(quarter,[2]*7,(1,0,0))
    fascia.object(coll,materials)

    # Broad red/clear period lamps. Each housing is a single ruled stamping:
    # shallow twin reflector bowls form the red cell; highlights follow those
    # bowls, rather than a row of individual LED dots or a full-width strip.
    # The red lower cell tapers to a rounded tip as it wraps onto the flank.
    def lamp(name,stations):
        block=Part(name); rows=[]
        for i,(x,lo,split,hi,z,bowl) in enumerate(stations):
            before=stations[max(0,i-1)];after=stations[min(i+1,len(stations)-1)]
            dx,dz=after[0]-before[0],after[4]-before[4]
            length=math.hypot(dx,dz); nx,nz=-dz/length,dx/length
            def point(y,depth):return (x+nx*depth,y,z+nz*depth)
            r=split-lo; c=hi-split
            rows.append([point(lo-.003,-.003),point(lo+.10*r,.005),
                point(lo+.52*r,.006+.012*bowl),point(split-.13*r,.008),
                point(split+.07*c,.008),point(hi-.004,.006+.003*bowl),point(hi+.003,-.003)])
        for i,(a,b) in enumerate(zip(rows,rows[1:])):
            warm=8 if max(stations[i][5],stations[i+1][5])>.5 else 7
            block.skin([a,b],[7,warm,warm,10,9 if i%3!=1 else 11,6],(0,0,1))
        for idx,direction in [(0,-1),(-1,1)]:
            a=rows[idx]; x,lo,split,hi,z,_=stations[idx]
            back=(x,(lo+hi)/2,z-.015)
            for j in range(len(a)-1):block.face(6,[a[j],a[j+1],back],(direction,0,0))
        block.object(coll,materials)

    lamp('04 · trimmed boot-mounted reverse and red lenses',[
        (.446,.655,.714,.745,2.218,0),(.462,.644,.714,.755,2.225,0),
        (.516,.636,.715,.762,2.228,1),
        (.623,.639,.718,.762,2.225,0)])
    lamp('05 · quarter-mounted twin-bowl stop and indicator',[
        (.637,.636,.749,.789,2.222,0),(.659,.628,.751,.810,2.225,0),
        (.704,.626,.753,.820,2.222,1),(.767,.625,.755,.824,2.218,0),
        (.830,.627,.757,.824,2.208,1),(.884,.638,.758,.817,2.189,0),
        (.929,.646,.759,.810,2.163,.23),(.961,.654,.757,.803,2.132,.16),
        (.982,.665,.754,.793,2.094,0),(.994,.683,.749,.776,2.056,0),
        (.996,.704,.742,.761,2.042,0)])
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
            for idx in tri.vertices:
                p=tuple(round(v*1000) for v in bl_to_body(o.matrix_world @ mesh.vertices[idx].co))
                n=normal(poly,idx)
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
