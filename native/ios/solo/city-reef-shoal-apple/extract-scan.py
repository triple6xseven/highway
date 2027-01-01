#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,sys
D=Path(__file__).parent
S=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/tmp/hwy-city-reef-shoal91')
O=Path(sys.argv[2]) if len(sys.argv)>2 else Path('/tmp/hwy-city-reef91/source')
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=(S/'captures/shoal-source-frames.json').read_bytes();assert sha(raw)=='03d11535fe61c84a5551d76f9ef96b39d6ab6064057533a3f3e99115a087b8eb'
frames=json.loads(raw)
asset=(S/'captures/ReefShoal.assets.bin').read_bytes();assert sha(asset)=='f395cd961b345b83f75431812d4b58e80b7b7ab07a508591f25aeeb5d439479a'
(D/'inputs/ReefShoal.assets.bin').write_bytes(asset)
v=(S/'captures/shoal.vert.glsl').read_bytes();f=(S/'captures/shoal.frag.glsl').read_bytes()
assert sha(v)=='3110a87dfbb2b6c6bca1c80e8a391902588c70a1522460ff87b9306e94b3cdba' and sha(f)=='ba281d08b1e5ae50b5cc6c49b9ece19744727ea268f387734ee97f7b41ccdc69'
chunk=(O/'node_modules/three/src/renderers/shaders/ShaderChunk/colorspace_pars_fragment.glsl.js').read_text().split('/* glsl */',1)[1].strip()
chunk=chunk[1:chunk.rfind(chr(96))]
assert 'value.rgb * 0.9478672986 + vec3( 0.0521327014 )' in chunk
# Same source standard Three GLSL3 aliases/uniforms, no WHALE definition.
vert=('#version 300 es\nprecision highp float;precision highp int;\n#define attribute in\n#define varying out\nuniform mat4 modelViewMatrix,projectionMatrix;\nin vec3 position;in vec2 uv;in mat4 instanceMatrix;\n'+v.decode()).encode()
frag=('#version 300 es\nprecision highp float;precision highp int;\n#define varying in\nout highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n'+chunk+'\n'+f.decode()).encode()
(D/'inputs/Vertex.glsl').write_bytes(vert);(D/'inputs/Fragment.glsl').write_bytes(frag)
select=[i for i,r in enumerate(frames) if r['count'] and (r['real'] or r['count']==120)]
compact={'originalSourceRevision':'9c9b6057e748332cb172de3b7a96a4158debb9c6','sourceFixtureSHA':sha(raw),'assetSHA':sha(asset),'vertexSHA':sha(vert),'fragmentSHA':sha(frag),'samples':[{'sourceIndex':i,'key':(r['route']+'-'+str(r['tick'])) if r['real'] else 'control-'+str(i),'real':r['real'],'count':r['count'],'width':986,'height':455,'originalMatrix':r['matrix'],'originalUniform':r['uniform']} for i,r in enumerate(frames) if i in select]}
(D/'inputs/scan.json').write_text(json.dumps(compact,separators=(',',':'),sort_keys=True))
print('SHOAL_SCAN_INPUT',len(select),sha((D/'inputs/scan.json').read_bytes()),compact['vertexSHA'],compact['fragmentSHA'])
