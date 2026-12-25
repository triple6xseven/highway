import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene} from 'three'
import {applyMusicScene,surface} from '../src/surface.js'
import {tougeCourse} from '../src/touge-track.js'
const fixture=()=>Object.fromEntries(Object.entries({musicBands:new Float32Array(16),musicBass:0,musicPulse:0,musicLevel:0,musicActive:0}).map(([key,value])=>[key,{value}]))

test('the scene consumes actual bands, bass, transient and energy without replacing uniform wrappers or buffers',()=>{
  const u=fixture(),wrappers=Object.values(u),bands=u.musicBands.value
  const input={active:true,bands:Float32Array.from({length:16},(_,i)=>i/15),bass:.8,pulse:.32,level:.48}
  assert.equal(applyMusicScene(u,input,true),true)
  assert.deepEqual(u.musicBands.value,input.bands)
  assert.deepEqual([u.musicBass.value,u.musicPulse.value,u.musicLevel.value,u.musicActive.value],[.8,.32,.48,1])
  input.bands.fill(.34)
  assert.notDeepEqual(u.musicBands.value,input.bands,'The render snapshot must not alias analyser memory')
  assert.equal(applyMusicScene(u,input,true),true)
  Object.values(u).forEach((value,i)=>assert.equal(value,wrappers[i]))
  assert.equal(u.musicBands.value,bands)
})

test('paused/reduced/foreign/idle or invalid sample cannot retain loud scenery; clamps malformed numeric values',()=>{
  const u=fixture(),input={active:true,bands:Float32Array.from({length:16},(_,i)=>[2,-2,NaN,Infinity][i%4]),bass:2,pulse:-1,level:NaN}
  assert.equal(applyMusicScene(u,input,true),true)
  assert.deepEqual([...u.musicBands.value],[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0])
  assert.deepEqual([u.musicBass.value,u.musicPulse.value,u.musicLevel.value,u.musicActive.value],[1,0,0,1])
  const isQuiet=()=>Object.values(u).every(({value})=>ArrayBuffer.isView(value)?value.every(v=>v===0):value===0)
  const on=()=>applyMusicScene(u,{active:true,bands:new Float32Array(16).fill(.8),bass:.8,pulse:.6,level:.5},true)
  for(const [sample,allowed] of [[input,false],[null,true],[{...input,active:false},true],[{...input,bands:new Float32Array(17)},true],[{active:true},true]]){
    on();assert.equal(applyMusicScene(u,sample,allowed),false);assert(isQuiet())
    assert.equal(applyMusicScene(u,sample,allowed),false);assert(isQuiet())
  }
})

test('Bassline alone swaps shader source on the same road material and preserves the stationary mesh',async()=>{
  const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
  const scene=new Scene(),road=surface(scene,instance.exports),mesh=scene.children[0]
  const material=mesh.material,classic=material.fragmentShader,uniforms=material.uniforms
  const enter=i=>road.update(540,79,true,false,false,tougeCourse(1,i))
  enter(11);assert.equal(mesh.material.fragmentShader,classic)
  enter(16);const reactive=material.fragmentShader,geometry=mesh.geometry
  const version=material.version
  assert.notEqual(reactive,classic);assert.match(reactive,/basslineBand/)
  assert.equal(mesh.material,material);assert.equal(material.uniforms,uniforms)
  for(let i=0;i<60;i++){
    applyMusicScene(road.u,{active:true,bands:new Float32Array(16).fill(i/59),bass:i/59,level:i/59,pulse:i/59},true)
    enter(16)
  }
  assert.equal(material.version,version);assert.equal(mesh.geometry,geometry)
  enter(15);assert.equal(mesh.material,material);assert.equal(material.fragmentShader,classic)
  enter(16);assert.equal(material.fragmentShader,reactive)
})
