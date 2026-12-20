import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {relics} from '../src/city/relics.js'
import {forest} from '../src/city/street-plan.js'
import {insideSolid} from '../src/city/blocks.js'
import {parked} from '../src/city/parked.js'
import {oceanDepth} from '../src/city/atlas.js'

test('ReflexCore hunt covers all districts and stock jump lines',()=>{
  assert.equal(relics.length,70)
  assert.equal(new Set(relics.map(r=>r.zone)).size,9)
  for(const r of relics)assert(!insideSolid(r.x,r.y+.8,r.z,2))
  for(const tree of [...forest.pine,...forest.palm])assert.equal(oceanDepth(tree.x,tree.z),0)
  const race=new City(1)
  for(const id of ['glass','roofs','long','sunrise']){
    race.travel(id)
    for(let i=0;i<1500;i++)race.step(1/120,{throttle:1})
  }
  for(const r of relics)if(r.jump)assert(race.hunt.found.has(r.id))
})

test('Parking switchbacks meet both floors and parked impacts respect height',()=>{
  const race=new City(1)
  race.travel('deck')
  for(let i=0;i<1200&&race.player.z>153;i++)race.step(1/120,{throttle:.6})
  assert.equal(race.player.altitude,7)
  race.travel('deck',0,{x:454,z:148,altitude:7,azimuth:Math.PI})
  for(let i=0;i<1200&&race.player.z<206;i++)race.step(1/120,{throttle:.6})
  assert.equal(race.player.altitude,14)
  assert.equal(race.hits,0)
  for(const car of [parked[0],parked.at(-1)]){
    const {x,z,y}=car
    race.travel('deck',0,{x,z,altitude:y,azimuth:0})
    race.step(1/120,{})
    assert.equal(race.trafficFlow.parkedUntil[car.id],0)
    race.travel('deck',0,{x,z:z-7,altitude:y,azimuth:Math.PI})
    for(let i=0;i<200&&!race.trafficFlow.parkedUntil[car.id];i++)race.step(1/120,{throttle:.6})
    assert.ok(race.trafficFlow.parkedUntil[car.id]>race.trafficFlow.clock)
    assert.equal(race.trafficFlow.bursts.at(-1).y,y)
  }
  assert.equal(race.trafficFlow.destroyed,2)
})
