// CLI for an offline art build, not a game asset loader. Publish output only
// after every LOD has passed. Source files are addressed solely by SHA.
import assert from 'node:assert/strict'
import {readFileSync,statSync,writeFileSync,mkdirSync,mkdtempSync,renameSync,rmSync,lstatSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {compileVehicleAssets} from './pack-vehicle-lod.mjs'
assert.equal(process.argv.length,5,'node bake-accessories.mjs <authoring.json> <directory-of-sha256.glb> <new-output-dir>')
const [spec,inputs,output]=process.argv.slice(2).map(p=>resolve(p))
assert(statSync(spec).isFile() && statSync(spec).size<=1024*1024)
const input=JSON.parse(readFileSync(spec,'utf8'))
assert.equal(input.schema,1)
const result=compileVehicleAssets(input.assets,hash=>{
  const file=join(inputs,hash+'.glb'),st=lstatSync(file)
  assert(st.isFile() && st.size<=8*1024*1024,'expected bounded regular GLB')
  return readFileSync(file)
})
// Output is a new, exclusively owned folder. Never replace an existing pack
// or partially write the published manifest. Rename immutable staging files
// into the caller's empty reserved directory; commit marker is manifest.json.
const stage=mkdtempSync(join(dirname(output),'.vehicle-bake-'))
let ownOutput=false,complete=false
try {
  mkdirSync(join(stage,'packs'))
  for(const [hash,buffer] of result.blobs)writeFileSync(join(stage,'packs',hash+'.native.bin'),buffer)
  writeFileSync(join(stage,'manifest.json'),JSON.stringify(result.manifest,null,2)+'\n')
  // Nonrecursive mkdir must succeed, including for a previously empty output.
  // A concurrent compiler attempting the same destination gets EEXIST.
  mkdirSync(output);ownOutput=true
  renameSync(join(stage,'packs'),join(output,'packs'))
  renameSync(join(stage,'manifest.json'),join(output,'manifest.json'))
  complete=true
}finally{
  rmSync(stage,{recursive:true,force:true})
  if(ownOutput&&!complete)rmSync(output,{recursive:true,force:true})
}
console.log('VEHICLE_ACCESSORY_BAKE_PASS',JSON.stringify({assets:result.manifest.assets.length,uniquePacks:result.blobs.size}))
