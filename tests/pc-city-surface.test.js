import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene} from 'three'
import {surface} from '../src/surface.js'
import {makeGround} from '../src/city/paving.js'
import {facadeMaterial} from '../src/city/blocks-view.js'
import {setPcCitySurface,releasePcCitySurface} from '../src/city/pc-surface.js'

test('City ground and ridge material variants share the one live PC asphalt map',async()=>{
  const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
  const road=surface(new Scene(),instance.exports),{u}=road
  u.pcEffects={value:0}
  const scene=new Scene()
  makeGround(scene,u,true)
  const materials=[...new Set(scene.children.map(o=>o.material)),facadeMaterial(u),facadeMaterial(u,true)]
  const stock=materials.map(m=>m.fragmentShader)
  assert.equal(materials.length,4)
  assert(materials.every(m=>m.uniforms===u))
  assert(stock.every(s=>!s.includes('pcAsphalt')))
  function toggle(enabled){
    u.pcEffects.value=+enabled;road.setPcEffects(enabled);setPcCitySurface(u,enabled)
  }
  toggle(true)
  const map=u.pcAsphalt.value
  assert(materials.every(m=>m.uniforms.pcAsphalt.value===map&&m.fragmentShader.includes('cityParallax')))
  const versions=materials.map(m=>m.version)
  toggle(true);assert.deepEqual(materials.map(m=>m.version),versions)
  let parked=0;map.addEventListener('dispose',()=>parked++)
  u.rough.value.dispose();assert.equal(parked,1)
  const second=facadeMaterial(u,true);assert(second.fragmentShader.includes('cityParallax'))
  toggle(false);assert(!u.pcAsphalt);assert.equal(parked,2)
  assert.deepEqual(materials.map(m=>m.fragmentShader),stock)
  assert.equal(second.fragmentShader,materials[3].fragmentShader)
  // Second world may enter City with PC enabled before any materials exist.
  const isolated=surface(new Scene(),new WebAssembly.Instance(instance.module??await WebAssembly.compile(await readFile(new URL('../public/road.wasm',import.meta.url)))).exports)
  isolated.u.pcEffects={value:1};isolated.setPcEffects(true);setPcCitySurface(isolated.u,true)
  const m=facadeMaterial(isolated.u)
  assert(m.fragmentShader.includes('cityParallax'));assert.notEqual(m.uniforms.pcAsphalt.value,map)
  assert(materials.every(m=>!m.fragmentShader.includes('pcAsphalt')))
  releasePcCitySurface(isolated.u)
  assert(!m.fragmentShader.includes('pcAsphalt'))
  const version=m.version
  const replacement=facadeMaterial(isolated.u)
  assert(replacement.fragmentShader.includes('pcAsphalt'))
  setPcCitySurface(isolated.u,false)
  assert(!replacement.fragmentShader.includes('pcAsphalt'))
  assert.equal(m.version,version,'retired scene no longer receives profile updates')
})
