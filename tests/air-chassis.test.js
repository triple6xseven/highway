import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Race} from '../src/race.js'
import {Arcade} from '../src/arcade.js'
import {configureDrive,chooseDrive,readArcadeBest,recordStore} from '../src/physics/session.js'
import {axleRuleset,ruleset,stepSeconds as dt} from '../src/physics/version.js'
import {liftOff,touchdown,airborneRotation,gravity} from '../src/physics/suspension.js'
import {getSetup} from '../src/physics/profiles.js'
import {initVehicle,stepVehicle} from '../src/physics/vehicle.js'
import {decodePass,verifyPass,tougeKey} from '../src/touge-run.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'

test('fixed lips and moving carriers use real relative deck speed and one uninterrupted ballistic arc',()=>{
  for(const truck of [false,true])for(const v of [32,48,59]){
    const g=new Race(19,0,{seat:0,traffic:truck,lives:3}),p=g.player
    assert(chooseDrive(g,'sport'))
    const r=g.ramps.find(item=>item.truck===truck&&(truck||item.x>0))
    Object.assign(p,{s:r.s-r.length-1,x:r.x,v})
    let takeoff,peak=0,flightTicks=0
    for(let i=0;i<500;i++){
      g.step(dt,{throttle:.6})
      if(!takeoff&&p.airborne){
        const vy=(p.v-r.v)*r.height/r.length
        assert(Math.abs(p.airV-vy)<1e-10)
        assert(Math.abs(p.airY-r.height)<1e-10)
        takeoff={vy,y:p.airY}
      }else if(takeoff){
        flightTicks++
        if(!p.airborne)break
        const t=dt*flightTicks
        assert(Math.abs(p.airV-(takeoff.vy-gravity*t))<1e-9)
        assert(Math.abs(p.airY-(takeoff.y+takeoff.vy*t-.5*gravity*t*t))<1e-9)
      }
      peak=Math.max(peak,p.airY)
    }
    assert(takeoff&&p.alive&&!p.airborne)
    assert.equal(p.landings,1)
    assert(Math.abs(takeoff.y+takeoff.vy**2/(2*gravity)-peak)<.0001)
    const impact=Math.sqrt(takeoff.vy**2+2*gravity*takeoff.y)
    assert(Math.abs(p.dynamics.touchSpeed-impact)<gravity*dt)
  }
})

test('in free fall a tilted chassis keeps its inertia; wheel torque changes pitch but not its trajectory',()=>{
  const unsupported=initVehicle({airborne:true,airV:-1,airPitch:.2,pitch:.10,pitchRate:.30,roll:.13,rollRate:.24})
  const setup=getSetup(2),road={preset:'sport'}
  liftOff(unsupported)
  for(let i=0;i<30;i++){
    stepVehicle(unsupported,dt,{},setup,road)
    airborneRotation(unsupported,dt,0)
  }
  assert(Math.abs(unsupported.pitch-.10)<1e-12)
  assert(Math.abs(unsupported.airPitch-(.2+.30*30*dt))<1e-12)
  assert(unsupported.roll>.18&&unsupported.dynamics.frontLoad===0&&unsupported.dynamics.rearLoad===0)
  const fly=cmd=>{
    const p=initVehicle({v:35,gear:3,airborne:true,airV:0,airPitch:0})
    liftOff(p)
    let whileWheelTurns=false,lockedAt=-1,rateWhenLocked
    for(let i=0;i<100;i++){
      stepVehicle(p,dt,cmd,setup,road)
      const d=p.dynamics
      if(d.wheelImpulse<-.002)whileWheelTurns=true
      if(d.frontWheel===0&&d.rearWheel===0&&lockedAt<0){lockedAt=i;rateWhenLocked=d.flightRate}
      if(i>lockedAt&&lockedAt>=0){assert.equal(d.wheelImpulse,0);assert.equal(d.flightRate,rateWhenLocked)}
    }
    return {p,whileWheelTurns,lockedAt}
  }
  const brake=fly({brake:1}),gas=fly({throttle:1})
  assert(brake.whileWheelTurns&&brake.lockedAt>0&&brake.lockedAt<60)
  assert(gas.p.dynamics.flightRate>brake.p.dynamics.flightRate+.22)
  assert.equal(brake.p.s,gas.p.s)
  assert.equal(brake.p.v,gas.p.v)
  assert.equal(brake.p.vx,gas.p.vx)
})

test('axle-first impacts pitch toward the road, and compress then settle the suspension once',()=>{
  const setup=getSetup(2)
  for(const error of [-.18,0,.18]){
    const p=initVehicle({pitch:0,airPitch:error})
    const loss=touchdown(p,9,error)
    assert.equal(p.dynamics.touchSpeed,9)
    assert(Math.sign(p.pitchRate)===-Math.sign(error))
    assert(loss>0&&loss<.13)
    let depth=0
    for(let i=0;i<240;i++){stepVehicle(p,dt,{},setup,{preset:'sport'});depth=Math.min(depth,p.dynamics.deflection)}
    assert(depth<-.03&&Math.abs(p.dynamics.deflection)<.0001)
  }
})

test('old and new midair checkpoints restore their own solver and continue identically',()=>{
  for(const version of [axleRuleset,ruleset]){
    const g=new Arcade(23,28)
    assert(configureDrive(g,'sport',null,{},version))
    const p=g.player,r=g.ramps[0],cmd={throttle:.6}
    Object.assign(p,{s:r.s-r.length-2,x:r.x,v:48})
    for(let i=0;i<180&&!p.airborne;i++)g.step(dt,cmd)
    assert(p.airborne)
    for(let i=0;i<12;i++)g.step(dt,cmd)
    const packet=checkpoint(g),copy=restoreCheckpoint(packet)?.race
    assert(copy)
    assert.equal(copy.surface.version,version)
    assert.equal('wheelImpulse' in copy.player.dynamics,version===ruleset)
    for(let i=0;i<180;i++){g.step(dt,cmd);copy.step(dt,cmd)}
    assert.equal(checkpoint(g),checkpoint(copy))
    assert.equal(copy.player.landings,1)
    const saved={records:{[axleRuleset+'-sport-combined']:{arcadeBest:91,best:84,driftBest:91,mergedForecasts:true}}}
    assert.equal(readArcadeBest(saved,copy),91)
    assert.equal(recordStore(saved,copy).best,84)
  }
})

test('an original ID 28 input tape re-simulates the pre-update Skyfin, keeping its old score slot',()=>{
  // Original shipping build 3c78c21, seed 668, variant 28, pass index 8
  // downhill; non-rounded solver trajectory ended at 2400.1329422207027 m.
  const text=gunzipSync(readFileSync(new URL('./fixtures/skyfin-axle-pass8.json.gz',import.meta.url))).toString()
  const tape=decodePass(text,1,8)
  assert(tape)
  assert.equal(tape.game.surface.version,axleRuleset)
  assert.equal(tape.ticks,15338)
  assert.equal(tape.game.player.variant,28)
  assert(!('wheelImpulse' in tape.game.player.dynamics))
  assert(verifyPass(text,1,8))
  assert(tougeKey('attack',1,8).includes('.'+axleRuleset+'.'))
  assert(!decodePass(text.replace(axleRuleset,'future-integrator'),1,8))
})
