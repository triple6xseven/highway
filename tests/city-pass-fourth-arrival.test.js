import test from 'node:test'
import assert from 'node:assert/strict'
import {clamp,eventById} from '../src/city/atlas.js'
import {climbs} from '../src/city/climbs.js'
import {City} from '../src/city/drive.js'

const placement=({x,z,azimuth})=>({x,z,azimuth})

for(const gate of climbs)test(`${gate.name}: the fourth map arrival can drive straight onto the slip road`,()=>{
  const game=new City(173,0,'sport'),p=game.player,a=eventById[gate.id]
  const seats=[]
  for(let seat=0;seat<4;seat++){
    assert.ok(game.travel(gate.id,seat))
    seats.push(placement(p))
  }
  assert.deepEqual(seats.slice(0,3),[0,4,-4].map((x,i)=>({x:a.x+x,z:a.z+(i?7:0),azimuth:a.angle})))
  assert.equal(p.x,gate.x)
  assert.ok((gate.z-p.z)*gate.dir>15,'a guest starts behind the lead car, outside the tunnel')
  for(const other of seats.slice(0,3))
    assert.ok(Math.abs(other.x-p.x)>2.28||Math.abs(other.z-p.z)>4.76,'stock contact envelopes stay separate')
  const warps=game.warps
  for(let n=0;n<1600&&!game.hits&&(p.ridge!==gate.pose||p.climb<46);n++)
    game.step(1/120,{throttle:clamp((11-p.v)*.42,0,1)})
  assert.equal(p.ridge,gate.pose)
  assert.ok(p.climb>=46,'take the physical entrance under power, rather than a portal transfer')
  assert.deepEqual([game.hits,game.streets.total,game.trafficFlow.destroyed,game.warps],[0,0,0,warps])
})

test('fourth-seat road events and explicit parked approach poses retain their placement',()=>{
  const game=new City(173,0,'sport'),p=game.player,a=eventById.long
  assert.ok(game.travel(a.id,3))
  assert.deepEqual(placement(p),{x:a.x+7.5,z:a.z+7,azimuth:a.angle})
  const gate=climbs[0],pose={x:gate.x-2,z:gate.z-16,azimuth:Math.PI}
  assert.ok(game.travel(gate.id,3,pose))
  assert.deepEqual(placement(p),pose)
})
