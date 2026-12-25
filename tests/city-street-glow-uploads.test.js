import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {makeStreetProps} from '../src/city/street-view.js'
import {regrow} from '../src/city/street.js'
import {sites} from '../src/city/street-plan.js'

test('A destroyed or regrown street light uploads one 12-byte position row, not every light',()=>{
  const scene=new Scene(),u={reach:{value:464}}
  const prepare=makeStreetProps(scene,u,()=>{})
  let step
  do{step=prepare.next()}while(!step.done)
  const update=step.value
  const glows=scene.children.find(o=>o.isPoints)
  const pos=glows.geometry.attributes.position
  const lights=sites.filter(o=>o.kind==='lamp'||o.kind==='kiosk')
  assert.equal(pos.count,lights.length)
  assert(pos.array.byteLength>29000)
  const row=723,original=pos.getY(row),id=lights[row].id
  const before=pos.array.slice()
  const g={time:1,player:{x:0,z:0,altitude:0},streets:{active:new Map()}}
  const camera={position:new Vector3(0,2.4,6)},miss={intersectsBox:()=>false,intersectsSphere:()=>false}
  const tick=eco=>update(g,camera,miss,eco,false)
  tick(false)
  const indexVersion=glows.geometry.index.version
  const version=pos.version
  g.streets.active.set(id,{at:1,vx:12,vz:3})
  tick(false)
  assert.equal(pos.getY(row),-4000)
  assert.deepEqual(pos.updateRanges,[{start:row*3,count:3}])
  assert.equal(pos.version,version+1)
  assert.equal(glows.geometry.index.version,indexVersion)
  assert.equal(pos.getX(row),before[row*3])
  assert.equal(pos.getZ(row),before[row*3+2])
  pos.clearUpdateRanges()
  g.time=2
  tick(false)
  assert.equal(pos.version,version+1,'A parked broken light does not churn uploads')

  // Saver / low FX and transient frame pressure share this flag. Neither
  // changing tier nor regrowing a lamp should drop the localized halo.
  g.time=regrow+2
  tick(true)
  assert.equal(glows.visible,true)
  assert.equal(pos.getY(row),original)
  assert.deepEqual(pos.updateRanges,[{start:row*3,count:3}])
  assert.deepEqual(pos.array,before)
  assert.equal(pos.version,version+2)
  assert.equal(glows.geometry.index.version,indexVersion)
  pos.clearUpdateRanges()
  tick(false)
  assert.equal(pos.version,version+2,'Returning to full FX must not re-upload the lamp')

  // Seeking a replay across an impact must match the prop's damage interval,
  // even when a caller retains a future event in the active map.
  g.time=0
  tick(true)
  assert.equal(pos.getY(row),original)
  g.time=1.5
  tick(true)
  assert.equal(pos.getY(row),-4000)
  g.time=.5
  tick(true)
  assert.equal(pos.getY(row),original)
})
