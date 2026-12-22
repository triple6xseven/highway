import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {chooseDrive} from '../src/physics/session.js'
import {stepSeconds as dt} from '../src/physics/version.js'

// Save an actual two-axis ramp launch, rather than setting either angle/rate:
// UI Continue must land on the same patch of road as uninterrupted driving.
test('suspending a real endwise launch in midair preserves both angular velocities through touchdown and settling',()=>{
  const g=new Arcade(321),p=g.player
  chooseDrive(g,'sport')
  for(let n=0;n<32;n++)g.step(dt,{})
  const lip=g.ramps[0],yaw=.85
  Object.assign(p,{x:lip.x+.8,s:lip.s-.8,airY:lip.height*(1-.8/lip.length),v:85,yaw})
  p.dynamics.longitudinal=p.dynamics.frontWheel=p.dynamics.rearWheel=p.v*Math.cos(yaw)
  const controls={throttle:1,nitro:true}
  let resumed=null,grounded=0
  for(let n=0;n<520;n++){
    g.step(dt,controls)
    if(!resumed){
      if(!p.airborne||Math.abs(p.tumblePitch)<.3||Math.abs(p.tumbleRoll)<.2)continue
      resumed=restoreCheckpoint(checkpoint(g))?.race
      assert(resumed,'Continue must accept mid-tumble saves')
      continue
    }
    resumed.step(dt,controls)
    for(const k of ['s','x','v','airY','airPitch','airborne','landings','tumblePitch','tumbleRoll'])
      assert.equal(resumed.player[k],p[k],k+' on tick '+n)
    for(const k of ['endRate','bankRate','yawRate'])
      assert.equal(resumed.player.dynamics[k],p.dynamics[k],k+' on tick '+n)
    if(!p.airborne&&p.landings>0&&++grounded===30)break
  }
  assert(resumed,'actual driving did not reach a combined roll/flip')
  assert.equal(grounded,30,'must compare past touchdown')
})
