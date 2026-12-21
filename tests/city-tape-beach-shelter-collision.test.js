import assert from 'node:assert/strict'
import test from 'node:test'
import {elevation} from '../src/city/atlas.js'
import {insideSolid,obstacles} from '../src/city/blocks.js'
import {City} from '../src/city/drive.js'
import {stepSeconds} from '../src/physics/version.js'
import {eastSupport} from './city-photo-collider-fixture.js'
import {cityShelters,tapeBeachShelters,tapeBeachShelterSolids,cityShelterAdditions} from '../src/city/tape-beach-shelter-plan.js'

function parked(x,z,azimuth){
  const run=new City(1,0,'sport')
  assert(run.travel('long',0,{x,z,azimuth,altitude:elevation(x,z)}))
  return run
}

test('all city shelters register their visible supports and benches without making an overhead wall',()=>{
  const {kind,x,y,z,w,h,d}={...tapeBeachShelterSolids[0]}
  assert.equal(kind,'sceneProp')
  assert.deepEqual(obstacles.filter(b=>b.tapeBeachShelter).map(b=>[b.x,b.y,b.z,b.w,b.h,b.d]),
    [...tapeBeachShelterSolids,...cityShelterAdditions.map(v=>v.solid)].map(b=>[b.x,b.y,b.z,b.w,b.h,b.d]))
  assert(w>0&&h>0&&d>0&&insideSolid(x,y+h*.35,z))
  for(const s of cityShelters){
    const front=s.x-2*s.side
    assert(!insideSolid(front,s.y+.9,s.z,1.14),'clear driveable side of the canopy')
    assert(!insideSolid(front,s.y+4,s.z),'no synthetic roof wall')
    assert(insideSolid(s.seat.x,s.seat.y+s.seat.h*.5,s.z),'the visible bench remains real')
  }
})

for(const s of cityShelters){
  test(`City shelter ${s.id}: stock front corner cannot pass through either shelter column`,()=>{
    for(const {foundation} of s.posts){
      // Aim at the outer edge so the wide stock bumper contacts the post
      // rather than the visible bench that terminates between the posts.
      const x=foundation.x-s.side*14,z=foundation.z+Math.sign(foundation.z-s.z)*.74
      const run=parked(x,z,s.side*Math.PI*.5),p=run.player,w=run.warps
      for(let i=0;i<1200&&!run.hits;i++)run.step(1/120,{throttle:1})
      assert.equal(run.hits,1)
      assert.equal(run.warps,w)
      const nose=p.x+s.side*2.38,face=foundation.x-s.side*foundation.w*.5
      assert(Math.abs(nose-face)<.11,`bumper ${nose}, painted foundation ${face}`)
    }
  })
}

test('a later browser frame can see the east support shove without missing the exact first contact',()=>{
  const {x,z,face,bumper,outer,inner}=eastSupport
  const run=parked(x,z,Math.PI/2),p=run.player,w=run.warps
  const input={throttle:1,brake:0,steer:0}
  for(let i=0;i<1200&&!run.hits;i++)run.step(stepSeconds,input)
  assert.equal(run.hits,1)
  assert.equal(run.warps,w)
  assert(Math.abs(p.x+bumper-face)<.02,'the first bumper contact is with the visible foundation face')
  assert(Math.abs(p.z-z)<.02,'the driver reached the foundation on the intended line')
  for(let i=1;i<=60;i++){
    run.step(stepSeconds,input)
    if(i===19)assert(Math.abs(p.z-z)>.2,'a valid earlier impact can move outside the old frame tolerance')
    assert.equal(run.hits,1)
    assert.equal(run.warps,w)
    assert(p.x<24.5&&p.z>=outer&&p.z<inner,'the whole observed contact stays on the foundation side of the bench')
  }
})

test('the signed Tape Beach shelter still lets a stock car drive through the covered bay',()=>{
  const s=tapeBeachShelters[1],x=s.x-2,run=parked(x,s.z+10,0),p=run.player
  for(let i=0;i<1200&&p.z>=s.z-8;i++)run.step(1/120,{throttle:.65})
  assert(p.z<s.z-8&&Math.abs(p.x-x)<.4)
  assert.equal(run.hits,0)
})

test('loading a pre-fix parking pose inside either photographed prop separates harmlessly',()=>{
  const b=tapeBeachShelters[1].posts[0].post
  for(const [spot,x,z] of [['keep',490.94,304],['long',b.x,b.z]]){
    const run=new City(1,0,'sport'),p=run.player
    assert(run.travel(spot,0,{x,z,azimuth:Math.PI*.5,altitude:elevation(x,z)}))
    const w=run.warps
    for(let i=0;i<120;i++)run.step(1/120,{})
    assert(Math.hypot(p.x-x,p.z-z)>.75,'the saved chassis is no longer embedded')
    assert(!insideSolid(p.x,p.altitude+1.10,p.z))
    assert.equal(run.hits,0)
    assert.equal(run.warps,w)
  }
})
