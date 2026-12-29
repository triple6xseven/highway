// Reuse existing qualified artifacts; does not regenerate ZXC or run Metal.
import {readFileSync as read} from 'node:fs'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {bakeVehicleLOD,digest} from './pack-vehicle-lod.mjs'
assert.equal(process.argv.length,4,'node verify-zxc-layout.mjs <qualified-glb-a-b> <qualified-native-a-b>')
const [source,native]=process.argv.slice(2).map(p=>resolve(p))
let meshes=0,bytes=0
for(const rev of ['a','b']) {
  const cat=JSON.parse(read(join(source,rev,'catalog.json'))), nc=JSON.parse(read(join(native,rev,'catalog.json')))
  const rows=cat.artifacts.filter(a=>/^zxc\.(front|skirts|arches|rear|wing)\.part-[1-5]$/.test(a.id))
  assert.equal(rows.length,22);assert.equal(new Set(rows.map(a=>a.id)).size,22)
  for(const a of rows) {
    const [,slot,part]=a.id.split('.'),selector=slot+'-'+part, path='vehicles/zxc-mobile/'+slot+'/'+part+'.glb'
    assert.equal(a.packagePath,path)
    const glb=read(join(source,rev,path)), ref=nc.artifacts.find(r=>r.id===a.id)
    assert.equal(ref.packagePath,path.replace(/\.glb$/,'.native.bin'))
    const golden=read(join(native,rev,ref.packagePath));assert.equal(digest(golden),ref.sha256)
    const {pack}=bakeVehicleLOD(glb,{selector,sha256:a.sha256})
    assert.deepEqual(pack,golden,a.id+' changed in '+rev)
    meshes++;bytes+=pack.length
  }
}
assert.equal(meshes,44);console.log('COMMON_ZXC_PACK_PARITY_PASS',JSON.stringify({meshes,bytes}))
