#!/usr/bin/env python3
"""Independent exact packed-word comparison against X27's actual JS rows.
No native decoder/exporter code is imported; no GPU or material claims.
"""
import hashlib,json,pathlib,re,struct,subprocess,sys
p=pathlib.Path(sys.argv[1]);oracle=json.loads(pathlib.Path(sys.argv[2]).read_bytes());repo=pathlib.Path(__file__).resolve().parents[6]
manifest=json.loads((p/'street-mesh-catalog.v1.json').read_bytes());geom=(p/'StreetMeshes.native.bin').read_bytes();material=(p/'StreetMaterial.source.bin').read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert oracle['sourceRevision']==manifest['sourceRevision'] and oracle['sourceTree']==manifest['sourceTree']
assert manifest['sourceFiles']['street-view.js']==oracle['sourceDigests']['street-view.js']
assert all(manifest['sourceFiles'][name]==digest for name,digest in oracle['sourceDigests'].items())
g=manifest['geometry'];assert len(geom)==g['byteCount'] and sha(geom)==g['sha256']
assert len(material)==manifest['material']['byteCount'] and sha(material)==manifest['material']['sha256']
source={x['kind']:x for x in oracle['geometry']};assert len(source)==19
vbytes=geom[:g['indexByteOffset']];ibytes=geom[g['indexByteOffset']:]
assert len(vbytes)==g['vertexByteCount'] and len(ibytes)==g['indexByteCount']
checks=words=0;vertices=indices=0
for m in manifest['models']:
    s=source[m['kind']];assert m['firstVertex']==vertices and m['firstIndex']==indices and m['vertexCount']==s['vertexCount'] and m['indexCount']==s['indexCount']
    n=m['vertexCount'];v=vbytes[vertices*32:(vertices+n)*32];i=ibytes[indices*2:(indices+m['indexCount'])*2]
    for name,start,end in [('position',0,12),('hinge',12,28),('tint',28,32)]:
        data=b''.join(v[j+start:j+end] for j in range(0,len(v),32));assert sha(data)==s[name]==m['sourceAttributes'][name],(m['kind'],name);checks+=1;words+=len(data)
    assert sha(i)==s['index']==m['sourceAttributes']['index'];checks+=1;words+=len(i)
    local=struct.unpack('<'+'H'*m['indexCount'],i);assert tuple(a for j in range(0,n,4) for a in (j,j+1,j+2,j,j+2,j+3))==local
    assert all((vertices+a)%4==a%4 for a in local)
    vertices+=n;indices+=m['indexCount']
assert (vertices,indices,words,checks)==(8880,13320,310800,76)
# Actual original source palette and point rows from X27's independent
# renderer capture for each unique owned ID, not native formula or export.
first={}
for s in oracle['samples']:
    if s['id'] not in first:
        assert s['row'] is not None;first[s['id']]=s
assert len(first)==140
palette=[];glow=[]
for id,s in sorted(first.items()):
    prefix=struct.pack('<II',id,s['tile']);palette.append(prefix+struct.pack('<III',*s['row']['palette']))
    if s['glow'] is not None:
        q=s['glow'];glow.append(prefix+struct.pack('<III',*q['position'])+bytes(q['tint'])+struct.pack('<I',q['extent']))
assert len(glow)==40 and sha(b''.join(palette))==manifest['visualScope']['paletteSHA256'] and sha(b''.join(glow))==manifest['visualScope']['glowPointSHA256']
# Verify genuine original GLSL literals (the street fragment additionally
# includes actual source environment from the runtime ShaderMaterial).
original=subprocess.check_output(['git','-C',str(repo),'show',manifest['sourceRevision']+':src/city/street-view.js'])
shader={s['name']:material[s['byteOffset']:s['byteOffset']+s['byteCount']] for s in manifest['material']['shaders']}
for s in manifest['material']['shaders']:assert sha(shader[s['name']])==s['sha256']
assert shader['streetVertex']==re.search(rb'const vertex=`(.*?)`\nconst fragment=',original,re.S).group(1)
assert shader['streetFragment'].endswith(re.search(rb'const fragment=environment\+`(.*?)`\n// Nearby',original,re.S).group(1))
assert b'gl_VertexID%4' in shader['streetVertex'] and b'hinge.w<0.' in shader['streetVertex'] and b'uniform sampler2D adverts;' in shader['streetFragment']
assert b'gl_PointCoord' in shader['glowFragment']
# Deliberate source-negative controls: same byte count, a wrong position,
# hinge, tint or local index must fail that independent authored hash.
firstModel=manifest['models'][0];segment=vbytes[:firstModel['vertexCount']*32];count=0
for attribute,offset,stride,end in [('position',0,32,12),('hinge',12,32,28),('tint',28,32,32)]:
    changed=bytearray(segment);changed[offset]^=1
    probe=b''.join(changed[j+offset:j+end] for j in range(0,len(changed),stride))
    assert sha(probe)!=source[firstModel['kind']][attribute];count+=1
changed=bytearray(ibytes[:firstModel['indexCount']*2]);changed[0]^=1;assert sha(changed)!=source[firstModel['kind']]['index'];count+=1
print(f'CITY_STREET_MESH_INDEPENDENT_SOURCE_PASS models=19 componentHashes={checks} exactBytes={words} vertices={vertices} localIndices={indices} authoredPalettes=140 authoredGlows=40 sourceShaderLiterals=2 negative={count}')
