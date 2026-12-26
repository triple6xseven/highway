import test from 'node:test'
import assert from 'node:assert/strict'
import {clamp} from '../src/city/atlas.js'
import {chunks,chunkIndex,obstacles} from '../src/city/blocks.js'
import {City} from '../src/city/drive.js'
import {paintParking} from '../src/city/parking.js'

const drive=(pose,finished)=>{
  const city=new City(173,0,'sport'),p=city.player
  assert.equal(city.travel('deck',0,pose),true)
  for(let n=0;n<1500&&!city.hits&&!finished(p);n++)
    city.step(1/120,{throttle:clamp((8-p.v)*.41,0,1)})
  assert.equal(city.warps,1)
  return city
}

test('Prism P fascia is painted once and registers the same box after the original City solids',()=>{
  const tile=chunks[chunkIndex(400,220)],painted=[]
  paintParking({quad(){},box(...args){painted.push(args)}},tile)
  const box=painted.filter(([x,y,z])=>x===400&&y===7&&z===220)
  assert.deepEqual(box,[[400,7,220,6,6,.45,0x211432]])
  const solid=tile.solids.find(b=>b.kind==='sceneProp'&&b.x===400&&b.z===220)
  assert.ok(solid&&solid.serial>obstacles.findLast(b=>b.kind==='portal'&&!b.extensionMouth).serial)
  assert.deepEqual([solid.x,solid.y,solid.z,solid.w,solid.h,solid.d],box[0].slice(0,6))
})

test('a stock car stops at the Prism fascia but the neighboring deck edges still permit an ordinary drop',()=>{
  const exit=p=>p.z>226
  for(const x of [399,400,401]){
    const city=drive({x,z:198,azimuth:Math.PI,altitude:7},exit),p=city.player
    assert.equal(city.hits,1)
    assert.ok(p.z<217.5&&p.impactSpeed>6&&!p.airborne,`hit the fascia face at x=${x}, z=${p.z}`)
  }
  for(const x of [394.1,405.2]){
    const city=drive({x,z:198,azimuth:Math.PI,altitude:7},exit),p=city.player
    assert.equal(city.hits,0,`open deck edge at x=${x}`)
    assert.ok(exit(p)&&p.altitude<6&&p.airborne&&p.launch==='Drop')
  }
})

test('the public approach and both switchback parking ramps are still drivable',()=>{
  const cases=[
    {x:386,z:233,azimuth:0,altitude:0,finish:p=>p.z<155&&p.altitude===7},
    {x:454,z:146,azimuth:Math.PI,altitude:7,finish:p=>p.z>205&&p.altitude===14}
  ]
  for(const {finish,...pose} of cases){
    const city=drive(pose,finish)
    assert.ok(finish(city.player)&&city.hits===0,'reach the upper aisle without moving a collider or the car')
  }
})
