// Re-run the exact original selection oracle, recording the actual camera
// matrices in addition to the earlier frusta and source draw rows.
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const sha=b=>createHash('sha256').update(b).digest('hex')
const script=await readFile(new URL('../visual-context-selection/generate-source-witness.mjs',import.meta.url),'utf8')
assert.equal(sha(script),'15ede97aa4cb1eba31be770a39393a1ad2e89f8e9497062dedec78480d415f8a')
assert(process.argv.length===3,'usage: capture-composed-source.mjs OUTPUT')
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const dir=await mkdtemp(join(tmpdir(),'x30-composed-camera-'))
try {
 let body=script
 for(const [a,b] of [
  ["const root=fileURLToPath(new URL('../../../../../../',import.meta.url))","const root="+JSON.stringify(root)],
  ["const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))",
   "const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);const frustum=new T.Frustum().setFromProjectionMatrix(clip)"],
  ["steps.push({label,...numbers,bins:selected})","steps.push({label,...numbers,bins:selected,clipColumns:clip.elements})"]
 ]){assert.equal(body.split(a).length,2,a);body=body.replace(a,b)}
 await writeFile(join(dir,'source.mjs'),body,{flag:'wx'})
 execFileSync(process.execPath,[join(dir,'source.mjs'),join(dir,'regions.bin'),join(dir,'composed.json')],{cwd:root,env:process.env,stdio:'inherit'})
 const result=await readFile(join(dir,'composed.json'))
 const original=JSON.parse(result)
 for(const s of original.steps)delete s.clipColumns
 assert.equal(sha(JSON.stringify(original)),'48706aad2dc5173322eb88cd4b081704e75027a0f9abf53820671a1435ee2f14','original source rows/frusta unchanged')
 await writeFile(resolve(process.argv[2]),result,{flag:'wx'})
 console.log('CONTEXT_COMPOSITION_ORIGINAL_CAMERA_OK',original.steps.length,sha(result))
}finally{await rm(dir,{recursive:true,force:true})}
