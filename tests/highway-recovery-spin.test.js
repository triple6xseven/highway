import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {configureDrive} from '../src/physics/session.js'
import {stepSeconds as dt,ruleset} from '../src/physics/version.js'
import {recoverFreeRoad} from '../src/free-road-recovery.js'

// Recreate the spin from rest with driver inputs only, not a malformed pose.
// Compare to a frozen input-tape revision, not an expectation that all later
// physics must retain this understeer/oversteer or its stall duration.
const recorded='3.1.1.1.2.1.2-air2-zxc2-tune2-drive3-end2-support2-sport2'
const run=(side,version)=>{
  const g=new Arcade(37,11)
  assert(configureDrive(g,'sport',null,{},version))
  let atFour
  for(let i=0;i<720;i++){
    const slide=i>=240&&i<336
    g.step(dt,{throttle:1,steer:slide?side:0,handbrake:slide?1:0})
    if(i===479)atFour={s:g.player.s,yaw:g.player.yaw}
  }
  return {g,atFour}
}
for(const side of [-1,1])test('Highway manual recovery after a full-throttle spin '+side,()=>{
  const baseline=run(side,recorded)
  assert(Math.abs(baseline.atFour.yaw)>2.6)
  assert(Math.abs(baseline.g.player.yaw)>1.9)
  assert(Math.abs(baseline.g.player.s-baseline.atFour.s)<.01,'historic spin spends 2s without forward progress')
  const {g}=run(side,ruleset),p=g.player,{s,tank}=p,{score,time,prisms}=g
  assert(p.alive&&s>0)
  assert.equal(recoverFreeRoad(g),true)
  assert.equal(g.warps,1)
  assert.deepEqual([p.v,p.vx,p.yaw,p.dynamics.yawRate],[0,0,0,0])
  assert.deepEqual([p.s,p.tank,g.score,g.time,g.prisms],[s,tank,score,time,prisms])
  assert([1.9,5.7,9.5,13.3].includes(Math.abs(p.x)))
  for(let i=0;i<240;i++)g.step(dt,{throttle:1})
  assert(p.alive&&p.s>s+3&&p.v>3,'recovery must let the driver accelerate again')
  assert.equal(g.warps,1)
})
