"""Rebuild the vertex-painted scenery with Blender 5 in background mode."""
import bpy
import random
from math import sin, cos, pi
from mathutils import Vector

random.seed(982)
jitter = random.uniform
verts, faces, colors = [], [], []


def facet(tint, *points):
    start = len(verts)
    verts.extend(points)
    faces.append(range(start, start+len(points)))
    colors.append(tint)


def mesh(name):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    paint = data.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
    for polygon, color in zip(data.polygons, colors):
        for i in polygon.loop_indices:
            paint.data[i].color_srgb = (*[v/255 for v in color], 1)
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.select_set(True)
    verts.clear()
    faces.clear()
    colors.clear()


def trunk(t, j):
    angle = j * pi/4
    radius = .225 - .107*t + .13*(1-t)**14
    return Vector((1.28*t*t + radius*cos(angle), .12*sin(t*4)+radius*sin(angle), t*7.7))


def palm():
    for k in range(22):
        for j in range(8):
            c = jitter(.7,1.12)
            base = (26,14,50) if j not in (0,5) else (62,25,72)
            facet([int(x*c) for x in base], trunk(k/22,j),trunk(k/22,j+1),
                  trunk((k+1)/22,j+1),trunk((k+1)/22,j))
    # Curved ribs and asymmetric split leaflets. Vary pitch as the crown opens.
    for n in range(17):
        angle = n*2.39996
        radial = Vector((sin(angle), cos(angle), 0))
        side = Vector((cos(angle), -sin(angle), 0))
        reach = jitter(3.1,4.2) * (1 if n<12 else .74)
        drop = jitter(1.7,2.4)
        rise = -.8 + n*.22
        def spine(t):
            return Vector((1.28,-.09,7.65+rise*t+4.4*t*(1-t)-drop*t*t)) + radial*reach*t
        for k in range(13):
            t, u = k/13, (k+1)/13
            p, q = spine(t), spine(u)
            facet((21,16,51), p-.05*side, p+.05*side, q+.036*side, q-.036*side)
            for direction in [-1,1]:
                col = random.choice([(20,13,44),(15,19,51),(26,16,55),(16,25,57),(41,19,62)])
                span = (.62*max(.02,sin(u*pi))**.61+.038)*jitter(.82,1.17)
                tip = q+direction*side*span + radial*(span*.65) + Vector((0,0,-span*jitter(.58,1.23)))
                facet(col, p, q, tip, tip+(p-q)*jitter(.04,.64))
    mesh('Palm')


def ray():
    # Manta, heading Blender +Y. The live vertex shader articulates the fins.
    for sign in (-1,1):
        for n in range(20):
            def shell(i,j,under=1):
                u, t = i/20, j/14
                w = 3.75*(1-u**1.3)+.08
                y = 1.5-.75*u**.65 - w*t
                z = (.28*(1-u)**6+.12*(1-u))*sin(t*pi)**.65
                return Vector((sign*5*u, y, z*under+.22*sin(u*pi)+.04*sin(8*t)))
            for j in range(14):
                for a in (-1,1):
                    tint = ((52,36,110) if n>1 else (33,27,83)) if a==1 else (79,52,134)
                    if j==0 or j==13: tint=(84,233,248)
                    if j==12 or (n+j)%11==0 and j<6: tint=(245,115,203)
                    facet(tint,shell(n,j,a),shell(n+1,j,a),shell(n+1,j+1,a),shell(n,j+1,a))
        facet((108,212,234), (sign*.58,1.21,.04), (sign*.23,1.39,0),
              (sign*.45,2.09,-.22),(sign*.58,2.12,-.18))
    for j in range(16):
        def tip(n,s):
            return (s*.08*(1-n/16)+.2*sin(n*.47), -2.04-n*.27, .32*sin(n*.39))
        facet((226,124,206),tip(j,1),tip(j,-1),tip(j+1,-1),tip(j+1,1))
    mesh('Manta')


bpy.ops.object.select_all(action='DESELECT')
palm()
ray()
from pathlib import Path
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/'public/islands.glb'),
    export_format='GLB', use_selection=True, export_normals=False, export_vertex_color='ACTIVE',
    export_all_vertex_colors=True, export_active_vertex_color_when_no_material=True)
