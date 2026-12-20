import test from 'node:test'
import assert from 'node:assert/strict'
import {angle,clamp,elevation,eventById} from '../src/city/atlas.js'
import {insideSolid} from '../src/city/blocks.js'
import {City} from '../src/city/drive.js'

const avenues=[360,600]
const limits=[290,673]
const bodyMargin=1.2

test('Night Basilica streets preserve both paved lanes beside the cathedral',()=>{
  // Check all of the drivable width up to 2 m from the shoulder. This
  // catches encroachment from both court architecture and later assets.
  for(const x of avenues)for(let z=limits[0];z<=limits[1];z++)for(const offset of [-8,-5,0,5,8]){
    const y=elevation(x+offset,z)
    assert.equal(insideSolid(x+offset,y+.7,z,bodyMargin),false,`street x=${x+offset}, z=${z}`)
  }
})

function drive(x,from,to,spot){
  const game=new City(173,0,'sport')
  const north=from>to,heading=north?0:Math.PI
  assert.equal(game.travel(spot,0,{x,z:from,altitude:elevation(x,from),azimuth:heading}),true)
  const p=game.player
  let max=0
  for(let n=0;n<2000&&(north?p.z>to:p.z<to);n++){
    // Ordinary wheel corrections for the west approach's camber; no warp,
    // contact bypass, or test-only adjustment once the rig is moving.
    const steer=clamp(angle(heading-p.azimuth)*.8+(x-p.x)*(north?1:-1)*.025,-.18,.18)
    game.step(1/120,{throttle:1,nitro:true,steer})
    max=Math.max(max,p.v)
    assert.equal(game.hits,0,`impact at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) on lane ${x}`)
  }
  assert.ok(north?p.z<=to:p.z>=to,`lane ${x} never reached ${to}`)
  assert.ok(max>37,`lane ${x} was not exercised at speed`)
}

test('the actual City car can drive straight through both flanks at speed, in both directions',()=>{
  for(const road of avenues)for(const offset of [-4.6,0,4.6]){
    drive(road+offset,673,291,'keep')
    drive(road+offset,290,672,'keep')
  }
})

test('the central Seven Bells line and the two side seal crossings are still open',()=>{
  const entry=eventById.keep
  assert.deepEqual(entry.gates.map(g=>[g.x,g.z]),[648,606,554,480,391,329,264].map(z=>[480,z]))
  drive(entry.x,entry.z,225,entry.id)
  for(const {x,z} of eventById.seals.gates.filter(g=>g.z===480)){
    for(let d=-4;d<=4;d++)assert.equal(insideSolid(x+d,elevation(x+d,z)+.7,z,bodyMargin),false)
  }
})
