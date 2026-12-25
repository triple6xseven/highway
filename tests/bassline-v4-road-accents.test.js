import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {applyMusicScene} from '../src/surface.js'
const u=()=>Object.fromEntries(Object.entries({musicBands:new Float32Array(16),musicBass:0,musicPulse:0,musicLevel:0,musicActive:0,musicEnergy:new Vector3(),musicPhase:new Vector3(),musicAccent:new Vector3()}).map(([k,value])=>[k,{value}]))
test('spectral accents move independently at identical sustained levels and reuse one scene vector',()=>{
  const uniforms=u(),ref=uniforms.musicAccent.value,levels=new Float32Array(16).fill(.94)
  for(const [bin,g] of [[0,0],[3,0],[4,1],[9,1],[10,2],[15,2]]){
    const accents=new Float32Array(16);accents[bin]=.5625
    applyMusicScene(uniforms,{active:true,bands:levels,accents},true)
    assert.equal(uniforms.musicAccent.value,ref)
    assert.deepEqual(ref.toArray(),[0,1,2].map(i=>i===g?.5625:0))
    assert(uniforms.musicEnergy.value.toArray().every(n=>Math.abs(n-.94)<1e-6))
  }
  applyMusicScene(uniforms,{active:true,bands:levels,accents:new Float32Array([1,1])},true)
  assert.deepEqual(ref.toArray(),[0,0,0])
})
test('unavailable/reduced/invalid input cannot leave a previous transient in the road or architecture',()=>{
  const uniforms=u(),bands=new Float32Array(16).fill(.9),accents=Float32Array.from({length:16},(_,i)=>[2,-2,NaN,Infinity][i%4])
  applyMusicScene(uniforms,{active:true,bands,accents},true)
  assert.deepEqual(uniforms.musicAccent.value.toArray(),[1,1,1])
  applyMusicScene(uniforms,{active:true,bands},true)
  assert.deepEqual(uniforms.musicAccent.value.toArray(),[0,0,0])
  applyMusicScene(uniforms,{active:true,bands,accents},true)
  applyMusicScene(uniforms,{active:true,bands,accents},false)
  assert.deepEqual(uniforms.musicAccent.value.toArray(),[0,0,0])
})
