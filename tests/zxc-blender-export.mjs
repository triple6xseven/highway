// Run from any directory: BLENDER=blender node tests/zxc-blender-export.mjs.
// Blender is a build-time authoring tool only, not a game dependency.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const exporter=join(root,'scripts','coachwork','e46-rear.py')
const checked=join(root,'src','zxc-e46-rear.json')
const temp=await mkdtemp(join(tmpdir(),'highway-zxc-export-'))
const bake=join(temp,'built.json'),blend=join(temp,'roundtrip.blend'),again=join(temp,'roundtrip.json')
// Photos informed the mesh, but the editable Blender scene must neither
// copy private references nor require them on a new developer's machine.
const localSource=[
  'import bpy',
  'assert any(o.type == "MESH" and len(o.data.polygons) for o in bpy.data.objects), "No editable mesh in source"',
  'assert not bpy.data.libraries, "Externally linked Blender library"',
  'assert not any(i.source == "FILE" or i.packed_file for i in bpy.data.images), "Attached or linked reference image"'
].join('; ')
function blender(...args){
  const result=spawnSync(process.env.BLENDER||'blender',
    ['--background','--disable-autoexec','--python-exit-code','1',...args],
    {cwd:root,env:{...process.env,BLENDER_USER_CONFIG:temp},encoding:'utf8',timeout:45000,maxBuffer:2**20})
  if(result.error)throw result.error
  assert.equal(result.status,0,result.stderr+'\n'+result.stdout)
}
try {
  assert((await stat(checked)).size<48000,'keep packed rear data under 48 KB')
  blender('--python',exporter,'--',bake,blend)
  assert((await stat(blend)).size<1000000,'keep the editable source under 1 MB')
  blender(blend,'--python-expr',localSource)
  blender('--python',exporter,'--','--existing',blend,again)
  for(const path of [bake,again])assert.deepEqual(await readFile(path),await readFile(checked),
    'Headless Blender regenerates the exact runtime mesh from source and an editable roundtrip')
  console.log('Blender source -> editable .blend -> packed runtime mesh: two byte-identical exports, no external assets')
}finally{await rm(temp,{recursive:true,force:true})}
