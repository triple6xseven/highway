// Feed real Three r187 matrices and planes, before float packing, into Swift.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
const deps=process.env.HIGHWAY_NODE_MODULES??'node_modules'
const T=await import(pathToFileURL(resolve(deps,'three/build/three.module.js')).href)
assert.equal(T.REVISION,'187')
const fixture=JSON.parse(await readFile(process.argv[2]))
const views=fixture.steps.map(s=>{
  // Original source positions and eye; controlled alt heading, no claim of
  // reconstructing unrecorded projection state or actual gameplay camera.
  const c=new T.PerspectiveCamera(53,s.width/s.height,.23,915)
  c.position.fromArray(s.eye)
  c.lookAt(s.x + 8.5,s.eye[1] - 1.1,s.z - 7.3)
  c.updateMatrixWorld(true)
  const m=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
  return {columns:m.elements,planes:new T.Frustum().setFromProjectionMatrix(m).planes.map(p=>[p.normal.x,p.normal.y,p.normal.z,p.constant])}
})
await writeFile(process.argv[3],JSON.stringify(views),{flag:'wx'})
