import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {configureDrive} from '../src/physics/session.js'
import {burnoutRide} from '../src/burnout-control.js'
import {ruleset,crestRuleset,scoreRulesetFor,stepSeconds as dt} from '../src/physics/version.js'

const degrees=180/Math.PI
function highway(mode,version,sign){
  const g=new Arcade(37,31)
  assert(configureDrive(g,mode,null,{},version))
  g.player.x=-9.5*sign  // two symmetric, legal lane centres; start at rest
  return g
}
function tape(mode,sign,version,withRestore=false){
  const g=highway(mode,version,sign),p=g.player,d=p.dynamics
  const pro=mode==='pro',entry=pro?460:500,braking=pro?120:60
  let prev=p.yaw,angle=0,peak=0,entryV,caughtV,armed=false,copy
  for(let i=0;i<entry+445;i++){
    const t=i-entry,cmd=t<0?{throttle:1}:t<braking?{steer:sign,brake:1,handbrake:1}:
      t>=230&&t<246?{steer:-.65*sign}:t>=385?{throttle:.75}:{}
    if(t===0)entryV=p.v
    g.step(dt,cmd)
    if(copy){
      copy.step(dt,cmd)
      assert.deepEqual(copy.player,p,'Continue must not reinitialize a rotating chassis')
    }else if(withRestore&&t===60){
      copy=restoreCheckpoint(checkpoint(g))?.race
      assert.equal(copy?.surface.version,version)
    }
    const change=Math.atan2(Math.sin(p.yaw-prev),Math.cos(p.yaw-prev))
    assert(Math.abs(change)<.06,'no snapped or teleported yaw')
    angle+=change*sign*degrees
    peak=Math.max(peak,angle)
    prev=p.yaw
    if(angle>100&&d.recovering)armed=true
    if(armed&&!d.recovering&&caughtV===undefined){
      assert(angle>345&&p.v>0,'a transient crossing mid-spin is not a catch')
      caughtV=p.v
    }
    assert(!p.airborne&&p.v>=0&&p.hits===0,'no ramp, rail, traffic impulse or reverse travel')
  }
  return {peak,angle,entryV,caughtV,armed,g}
}

for(const mode of ['sport','pro'])test('Highway '+mode+': both brake-pivot directions and rolling recovery use contact alone',()=>{
  for(const sign of [-1,1]){
    const old=tape(mode,sign,crestRuleset,sign===1),current=tape(mode,sign,ruleset,sign===1)
    assert.equal(old.caughtV,undefined,'archived solver keeps the recovery latch')
    if(mode==='sport')assert(old.peak>298&&old.peak<301,'frozen crest2 tape cannot finish on the same input tape')
    assert(current.peak>=360&&current.peak<380)
    assert(Math.abs(current.angle-360)<9)
    assert(current.armed&&current.g.player.dynamics.recovering===0)
    assert(current.entryV>35&&current.caughtV>12&&current.caughtV<current.entryV*.65)
    assert(current.g.player.v>current.caughtV+3,'driver powers out after losing speed to tyre scrub')
    assert.equal(scoreRulesetFor(current.g),scoreRulesetFor(old.g))
    assert(burnoutRide(old.g,true),'Continue on crest2 retains the existing controls')
  }
})

test('no steering request means no pivot; Noobies and single-pedal cornering retain their old rack',()=>{
  for(const [mode,command] of [
    ['sport',{brake:1,handbrake:1}], ['sport',{brake:1,steer:.6}],
    ['pro',{steer:-.5,handbrake:1}], ['noobies',{steer:1,brake:1,handbrake:1}]
  ]){
    const old=highway(mode,crestRuleset,1),now=highway(mode,ruleset,1)
    for(let i=0;i<500;i++){
      const cmd=i<420?{throttle:1}:command
      old.step(dt,cmd);now.step(dt,cmd)
      assert.deepEqual(now.player,old.player)
    }
    if(!command.steer)assert.equal(now.player.dynamics.yawRate,0)
  }
})

test('a stopped backwards Pro cannot convert held throttle to sideways powered motion on the Highway ribbon',()=>{
  for(const mode of ['sport','pro']){
    const g=highway(mode,ruleset,1),p=g.player,d=p.dynamics
    Object.assign(p,{yaw:Math.PI*.83,slip:Math.PI*.83,v:0,vx:.8,boost:1})
    d.recovering=1
    let blocked=0
    for(let i=0;i<35;i++){
      const backwards=p.v===0&&Math.cos(p.yaw)<0
      g.step(dt,{throttle:1})
      if(backwards){
        assert.equal(d.axleTorque,0)
        blocked++
      }
    }
    assert(blocked>5)
  }
})
