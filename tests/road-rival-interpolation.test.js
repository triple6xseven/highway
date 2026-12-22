import test from 'node:test'
import assert from 'node:assert/strict'
import {Duel,pose} from '../src/duel.js'
import {predictLift} from '../src/arcade-track.js'

// The fast path must still consume *all* fields from the actual pose codec.
// If a new word is added there, a populated packet must move that field too.
for(const length of [3000,-4,-1,-2])test('road rival uses the complete pose at length '+length,()=>{
  const arcade=length===-2,dt=1/120
  const m=new Duel(2,{length,lives:3},true,{},0,()=>true,()=>{})
  const car=Object.fromEntries(Object.keys(pose({})).map(k=>[k,.045]))
  Object.assign(car,{s:43,v:62,vx:.9,yaw:-3.1,slip:3.1,airY:.7,airV:-5,airborne:true,flightGravity:24})
  m.remote.s=40
  m.receive({type:'state',id:2,time:2000,car,alive:true})
  const src=m.previous.car
  Object.assign(m.remote,{yaw:3.1,slip:-3.1})
  const race={time:2.06},age=.060,t=arcade?race.time-2:age
  const w=1-Math.exp(-dt*(arcade?29:22)),expect={...m.remote}
  if(arcade){expect.s+=expect.v*dt;expect.x+=expect.vx*dt}
  for(const k of Object.keys(pose({}))){
    const target=k==='airY'&&arcade?predictLift(src,t):src[k]+(k==='s'?src.v*t:k==='x'?src.vx*t:0)
    const d=target-expect[k]
    expect[k]+=(k==='yaw'||k==='slip'?Math.atan2(Math.sin(d),Math.cos(d)):d)*w
  }
  m.lastReceived=100
  m.animateRemote(race,dt,160)
  assert.deepEqual(m.remote,expect)
})
