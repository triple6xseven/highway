import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3} from 'three'
import {surface} from '../src/surface.js'
import {makeTouge} from '../src/touge-scenery.js'
import {downhill,passIndex,selectPass,tougeCourse} from '../src/touge-track.js'

test('only station, course or look-back changes re-stream the Downhill road positions',async()=>{
  const {instance:{exports:wasm}}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
  const scene=new Scene(),road=surface(scene,wasm),mesh=scene.children[0]
  const update=(s,course,rear=false)=>{road.update(s,79,true,false,rear,course);return mesh.geometry.attributes.position}
  const before=passIndex
  try{
    selectPass(0)
    const station=831.375,forward=update(station,downhill)
    const original=forward.array.slice(),version=forward.version
    const sample=()=>road.at(21,-3,new Vector3())
    const here=sample()
    for(let i=0;i<60;i++){
      assert.equal(update(station,downhill).version,version)
      assert.deepEqual(sample(),here)
    }
    // Streaming a scenery section or changing detail does not replace the position buffer.
    const scenery=makeTouge(scene,{clock:{value:0},valleyRange:{value:213}})
    try{
      scenery.prepare(station,0,0)
      road.u.detail.value=1
      assert.equal(update(station,downhill).version,version)
      assert.deepEqual(forward.array,original)
    }finally{scenery.release()}
    const reverse=update(station,downhill,true)
    assert.equal(reverse,forward)
    assert.equal(reverse.version,version+1)
    assert.notDeepEqual(reverse.array,original)
    update(station,downhill)
    assert.deepEqual(forward.array,original)
    // The selected-course facade is the same object when the player changes routes.
    selectPass(5)
    assert.equal(update(station,downhill).version,version+3)
    assert.notDeepEqual(forward.array,original)
    const last=forward.version
    const fixed=tougeCourse(-1,5)
    assert.equal(update(station,fixed).version,last+1)
    assert.equal(update(station+.001,fixed).version,last+2)
    assert.equal(update(station+.001,fixed).version,last+2)
    road.update(station,79,false,true)
    assert.notEqual(mesh.geometry.attributes.position,forward)
    // A non-mountain mode writes to a different buffer: attaching the old one is enough.
    assert.equal(update(station+.001,fixed),forward)
    assert.equal(forward.version,last+2)
    // Each split seat / rebuilt surface starts dirty even at an identical pose.
    const nextScene=new Scene(),next=surface(nextScene,wasm)
    next.update(station+.001,79,true,false,false,fixed)
    const fresh=nextScene.children[0].geometry.attributes.position
    assert.notEqual(fresh,forward)
    assert.equal(fresh.version,1)
    assert.deepEqual(fresh.array,forward.array)
  }finally{selectPass(before)}
})
