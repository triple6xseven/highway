import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene} from 'three'
import {surface} from '../src/surface.js'
import {Visibility} from '../src/visibility.js'
import {tougeCourse} from '../src/touge-track.js'

test('road draw and pending upload include the fade boundary, retaining folded passes and parked range changes',async()=>{
  const {instance:{exports:wasm}}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
  const scene=new Scene(),road=surface(scene,wasm),mesh=scene.children[0]
  new Visibility(road.u).update(0,'eco',0)
  const check=(s,range,rear=false)=>{
    road.u.roadRange.value=range
    road.update(s,71,false,false,rear)
    const {index,attributes:{station,position},drawRange}=mesh.geometry
    const bands=drawRange.count/(6*(wasm.columns()-1)),last=bands*2-32
    assert(last>range&&last<=range+2)
    assert.equal(drawRange.start,0)
    // Every discarded triangle starts at or beyond this station, in both
    // camera directions. The original shader discards the absolute value.
    for(let i=drawRange.count;i<index.count;i++)assert(station.getX(index.getX(i))>range)
    assert(position.data.updateRanges.some(r=>r.start===0&&r.count>=(bands+1)*wasm.columns()*5))
    return position.data.version
  }
  const moving=check(120,284)
  assert.equal(check(120,284),moving)
  assert.equal(check(120,283.999),moving)
  assert.equal(check(120,428),moving+1)
  assert.equal(check(120,405),moving+1)
  assert.equal(check(121,405,true),moving+2)
  road.update(121,71,true,false,true,tougeCourse(1,14))
  assert.equal(mesh.geometry.drawRange.count,Infinity)
  assert.equal(check(121,284),moving+3)
})
