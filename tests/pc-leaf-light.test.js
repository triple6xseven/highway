import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {islandGeometry} from '../src/island-assets.js'
import {supportsPalmBlades} from '../src/city/leaf-light.js'
import {makePalms} from '../src/city/nightlife.js'

async function palm(){
  const raw=await readFile(new URL('../public/islands.glb',import.meta.url))
  const {palm}=islandGeometry(await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,''))
  return palm
}
test('Palm structural leaf-mask validation accepts actual layout, not merely the palette',async()=>{
  const geometry=await palm()
  assert.equal(supportsPalmBlades(geometry),true)
  const rgb=geometry.getAttribute('color')
  rgb.array.fill(0)
  assert.equal(supportsPalmBlades(geometry),true)
  const bad=geometry.clone(),pos=bad.getAttribute('position')
  pos.setX(708,pos.getX(708)+.1)
  assert.equal(supportsPalmBlades(bad),false)
  const shuffled=geometry.clone()
  shuffled.index.setX(0,1)
  assert.equal(supportsPalmBlades(shuffled),false)
  const malformed=geometry.clone()
  malformed.getAttribute('position').setY(17,NaN)
  assert.equal(supportsPalmBlades(malformed),false)
  assert.equal(supportsPalmBlades(new T.BufferGeometry()),false)
})

test('PC City tree shader is lazy, does not alter mesh buffers and releases on disable',async()=>{
  const geometry=await palm()
  const u={reach:{value:5000},pcEffects:{value:0}}
  const scene=new T.Scene(),iterator=makePalms(scene,u,geometry,()=>{})
  let step
  do{step=iterator.next()}while(!step.done)
  const frustum=new T.Frustum(...Array.from({length:6},()=>new T.Plane(new T.Vector3(1,0,0),1e6)))
  const frame=()=>step.value({player:{x:0,z:0},time:0},frustum,false,false)
  const meshes=scene.children,materials=meshes.map(v=>v.material),geometries=meshes.map(v=>v.geometry)
  frame()
  const counts=meshes.map(v=>v.count)
  const matrices=meshes.map(v=>Array.from(v.instanceMatrix.array))
  assert.ok(counts.every(n=>n>0))
  assert.equal(materials[0],materials[1])
  assert.ok(materials.every(m=>!m.fragmentShader.includes('leafTransmission')))
  u.pcEffects.value=1;frame()
  const custom=meshes.map(v=>v.material)
  assert.ok(custom.every((m,i)=>m!==materials[i]&&Object.entries(materials[i].uniforms).every(([k,v])=>m.uniforms[k]===v)&&m.fragmentShader.includes('leafTransmission')))
  assert.ok(custom[0].vertexShader.includes('gl_VertexID'))
  assert.ok(custom[1].vertexShader.includes('tint.w == 4.'))
  assert.deepEqual(meshes.map(v=>v.geometry),geometries)
  assert.deepEqual(meshes.map(v=>v.count),counts)
  assert.deepEqual(meshes.map(v=>Array.from(v.instanceMatrix.array)),matrices)
  assert.ok(!custom[0].uniforms.firSprays)
  assert.equal(custom[1].uniforms.firSprays.value.image.data.byteLength,32768)
  let atlasDisposals=0;custom[1].uniforms.firSprays.value.addEventListener('dispose',()=>atlasDisposals++)
  let disposals=0
  custom.forEach(v=>v.addEventListener('dispose',()=>disposals++))
  step.value.releasePc();step.value.releasePc()
  u.pcEffects.value=0;frame();frame()
  assert.deepEqual(meshes.map(v=>v.material),materials)
  assert.equal(disposals,2);assert.equal(atlasDisposals,1)
})
