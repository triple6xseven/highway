import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'
import {rampBlocksStop} from '../src/city/ramp-walls.js'
import {CityMatch,rendezvous} from '../src/city/session.js'

// A legal moving leader, with a previous legal-on-the-tyres regroup slot
// embedded in the masonry below the deck, on each of the five ground ramps.
const cases=[
  ['Skyglass',466.5,78.48,472.5,74.48],
  ['Roofline',586.5,82.08,592.5,78.08],
  ['Sunrise',-4,-81.76,2,-77.76],
  ['Long jump',-16,461.36,-10,461.36],
  ['Moonshot',-493.5,309.56,-487.5,305.56]
]
const pose=(x,z)=>({x,z,altitude:elevation(x,z),azimuth:-Math.PI/2})
for(const [name,x,z,bx,bz] of cases)test(`${name}: regroup reserves the exact clear spot where the guest arrives`,()=>{
  const match=new CityMatch(7,{},false,{},0,{send(){}},new Map(),true)
  const game=new City(7,0,'sport',null,{},match),before=game.warps
  const leader=pose(x,z),oldSlot=pose(bx,bz)
  assert.equal(rampBlocksStop(x,z,leader.altitude),false)
  assert.equal(rampBlocksStop(bx,bz,oldSlot.altitude),true)
  assert.equal(match.arrive(game,oldSlot),false,'a stale slot must not be accepted and silently redirected')
  assert.equal(game.warps,before)
  const dest=rendezvous(leader)
  assert.ok(dest)
  assert.equal(rampBlocksStop(dest.x,dest.z,dest.altitude),false)
  assert.equal(match.arrive(game,dest),true)
  assert.equal(game.warps,before+1)
  for(let n=0;n<8;n++)game.step(1/120,{})
  assert.deepEqual([game.player.x,game.player.z],[dest.x,dest.z])
  assert.equal(game.hits,0)
})
