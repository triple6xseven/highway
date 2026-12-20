import test from 'node:test'
import assert from 'node:assert/strict'
import { initVehicle,stepVehicle } from '../src/physics/vehicle.js'
import { profiles,getSetup,selectPreset,tuningPresets } from '../src/physics/profiles.js'
import { telemetry } from '../src/physics/telemetry.js'
import { torqueFraction } from '../src/physics/drivetrain.js'
import { gravity } from '../src/physics/suspension.js'
import { TickClock } from '../src/physics/version.js'

const dt=1/120
const [veloce,kaido,riot,orbit,vesper]=profiles
const pro={preset:'pro'}
const gas={throttle:1}
const close=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol,`${a} vs ${b}`)
function run(p,ticks,input={},setup=veloce,road={}) {
  for (let i=0;i<ticks;i++) stepVehicle(p,dt,input,setup,road)
  return p
}

test('no stationary creep or steering pivot, including uphill and downhill parking',()=>{
  for (const slope of [-.3,0,.3]) {
    const p=run({x:1.9,s:20},1200,{steer:1},veloce,{slope})
    assert.equal(p.x,1.9)
    assert.equal(p.s,20)
    assert.equal(p.v,0)
    assert.equal(p.yaw,0)
    assert.equal(p.dynamics.yawRate,0)
    assert(p.steer>0)
  }
  const p=run({},120,gas)
  const speed=p.v
  run(p,120)
  assert(p.v<speed&&p.v>0)
  run(p,120*90)
  assert.equal(p.v,0)
})

test('torque interpolation, gear cuts, turbo response, free acceleration and a hard stop',()=>{
  for (const setup of profiles) {
    const [a,b]=setup.curve
    close(torqueFraction(setup.curve,(a[0]+b[0])/2),(a[1]+b[1])/2)
    const p=initVehicle({})
    let cuts=0
    // A fleet sedan still has to pass the same shift, speed and stop checks,
    // but gets two more seconds to reach the original sports-car test speed.
    const ticks=setup.name==='RAMANCHIK'?1440:1200
    for (let tick=0;tick<ticks;tick++) {
      const was=p.shift
      stepVehicle(p,dt,gas,setup)
      if (p.shift&&!was) {
        cuts++
        assert(p.dynamics.torque<setup.torque*.11)
      }
      assert(p.rpm<=setup.redline)
    }
    assert(cuts>=2&&p.v>35,setup.name+' acceleration and shifts')
    run(p,1200,{brake:1},setup)
    assert.equal(p.v,0)
    assert.equal(p.gear,1)
  }
  const turbo=run({},16,gas,kaido)
  assert(turbo.dynamics.turbo>0&&turbo.dynamics.turbo<turbo.boost)
  assert(run({},60,gas,orbit).v>run({},60,gas,riot).v)
})

test('load transfer, grade, crests and airborne wheels affect traction',()=>{
  const moving=()=>({v:22,gear:2})
  const flat=run(moving(),1).dynamics
  close(flat.frontLoad+flat.rearLoad,veloce.mass*gravity)
  const accel=run(moving(),45,gas)
  const brake=run(moving(),45,{brake:1})
  assert(accel.dynamics.frontLoad<flat.frontLoad&&accel.pitch>0)
  assert(brake.dynamics.frontLoad>flat.frontLoad&&brake.pitch<0)
  const corner=run(moving(),35,{steer:.6})
  assert(corner.dynamics.transfer>0&&corner.roll>0)
  assert(run(moving(),60,{},veloce,{slope:.1}).v<run(moving(),60,{},veloce,{slope:-.1}).v)
  const crest=run(moving(),1,{},veloce,{vertical:-.012}).dynamics
  assert(crest.frontLoad<flat.frontLoad*.6)
  const p=initVehicle({...moving(),airborne:true,airV:-7})
  p.dynamics.yawRate=.6
  run(p,24,{steer:-1,nitro:true})
  const d=p.dynamics
  close(p.yaw,.12)
  close(p.vx,0)
  assert.equal(d.frontLoad+d.rearLoad,0)
  assert.equal(d.frontFx**2+d.frontFy**2+d.rearFx**2+d.rearFy**2,0)
  p.airborne=false
  run(p,1)
  assert(d.frontLoad+d.rearLoad>veloce.mass*gravity)
})

test('road tangent rotates independently of yaw inertia and consumes no energy',()=>{
  const k=.017,p=run({v:20,x:3,airborne:true},60,{},kaido,{curvature:k})
  close(p.yaw,-k*p.s)
  close(p.heading,p.yaw)
  assert(p.vx<0&&p.x<3)
  assert(Math.hypot(p.v,p.vx)<20)
  close(p.dynamics.yawRate,0)
})

test('axle friction circles contain combined demand on dry, slippery and zero grip surfaces',()=>{
  for (const grip of [1,.37,0]) {
    const p=initVehicle({v:36,gear:3})
    for (let i=0;i<240;i++) {
      stepVehicle(p,dt,{steer:.7,nitro:i<135,brake:i>=135?1:0},riot,{...pro,grip})
      const d=p.dynamics
      assert(Math.hypot(d.frontFx,d.frontFy)<=d.frontLimit+1e-7)
      assert(Math.hypot(d.rearFx,d.rearFy)<=d.rearLimit+1e-7)
    }
    if (!grip) assert.equal(p.x,0)
  }
  const fast=()=>({v:51,gear:4})
  const stock=run(fast(),120,gas)
  const boosted=run(fast(),120,{nitro:true})
  assert(boosted.v>stock.v&&boosted.tank<stock.tank)
  run(boosted,300,{nitro:true})
  assert.equal(boosted.empty,true)
  run(boosted,30)
  assert(boosted.tank>0&&!boosted.empty)
})

test('front, rear and all-wheel torque splits govern launch and power oversteer',()=>{
  const front=run({},20,gas,{...veloce,drive:'FWD',driveFront:1})
  const rear=run({},20,gas,veloce)
  const both=run({},20,gas,orbit)
  assert(front.dynamics.frontFx>0&&front.dynamics.rearFx<=0)
  assert(rear.dynamics.rearFx>0&&rear.dynamics.frontFx<=0)
  assert(both.dynamics.frontFx>0&&both.dynamics.rearFx>0)
  const bend=(setup,throttle)=>run({v:20,gear:2},102,{steer:.55,throttle},setup,pro)
  assert(bend(riot,1).slip>bend(riot,0).slip+.15)
  const awd=bend(orbit,1).dynamics
  assert(Math.abs(awd.frontSlip)>Math.abs(awd.rearSlip))
  assert(bend(orbit,1).slip<bend(riot,1).slip*.45)
})

test('a short handbrake entry rotates the car, countersteering catches it before releasing does',()=>{
  for (const setup of profiles) {
    const p=run({v:22,gear:2},58,{steer:.5,handbrake:1},setup)
    assert(p.slip>.14&&p.dynamics.yawRate>.65)
    const next=steer=>run(structuredClone(p),64,{steer},setup)
    const caught=next(-.5), released=next(0), held=next(.5)
    assert(Math.abs(caught.slip)<Math.abs(released.slip))
    assert(Math.abs(released.slip)<Math.abs(held.slip))
    assert(caught.dynamics.wheelAngle<0)
  }
})

test('prolonged lock permits a full spin, then a stop and forward restart',()=>{
  const p=initVehicle({v:22,gear:2})
  let angle=0
  for (let i=0;i<240;i++) {
    stepVehicle(p,dt,{steer:.65,handbrake:1},kaido,pro)
    angle+=p.dynamics.yawRate*dt
  }
  assert(angle>Math.PI*1.5)
  run(p,1200,{brake:1},kaido,pro)
  close(p.yaw,0)
  close(p.v,0)
  const at=p.s
  run(p,120,gas,kaido,pro)
  assert(p.s>at+1)
})

test('assist settings change wheel authority and never steer the velocity directly',()=>{
  const normal=run({v:45},40,{steer:1},veloce)
  const expert=run({v:45},40,{steer:1},veloce,pro)
  const manual=run({v:45},40,{steer:1},veloce,{speedAssist:0,lockAssist:0,counterAssist:0})
  assert(normal.steer<expert.steer&&expert.steer<manual.steer)
  assert(Math.abs(manual.steer-1)<.01)
  const tyreless=run({v:45},40,{steer:1},veloce,{grip:0})
  assert(tyreless.steer>0)
  assert.equal(tyreless.vx,0)
  assert.equal(tyreless.yaw,0)
})

test('rolling starts, JSON restoration and telemetry leave physical state intact',()=>{
  assert.equal(telemetry({}),null)
  const p=initVehicle({s:240,v:31.5,vx:1,gear:3,yaw:.04})
  assert(p.dynamics.frontWheel>31)
  run(p,120,{steer:.35,throttle:.67},vesper)
  const restored=initVehicle(JSON.parse(JSON.stringify(p)))
  const data=telemetry(p)
  assert.equal(data.gear,p.gear)
  data.yawRate=99
  assert.notEqual(p.dynamics.yawRate,99)
  run(p,80,{steer:-.25},vesper)
  run(restored,80,{steer:-.25},vesper)
  assert.deepEqual(restored,p)
})

test('tick-indexed inputs replay consistently at 30, 60, 90 and 120 presentation Hz',()=>{
  function replay(fps) {
    const p=initVehicle({})
    const clock=new TickClock()
    let tick=0
    for (let frame=1;frame<=fps*10;frame++) {
      const count=clock.add(1/fps)
      for (let i=0;i<count;i++) {
        stepVehicle(p,dt,{throttle:.89,steer:.36*Math.sin(tick/105)},kaido)
        tick++
      }
    }
    assert.equal(tick,clock.ticks)
    assert.equal(tick,1200)
    return p
  }
  const expected=replay(120)
  for (const fps of [30,60,90]) {
    const actual=replay(fps)
    for (const field of ['x','s','v','vx','yaw','slip','rpm']) close(actual[field],expected[field])
  }
})

test('all named setups stay finite through alternating inputs, hills, low grip and gear changes',()=>{
  for (const [index] of profiles.entries()) for (const preset of Object.keys(tuningPresets)) {
    const setup=getSetup(index,selectPreset(null,preset))
    const p=initVehicle({v:26,gear:2})
    for (let i=0;i<1800;i++) {
      const t=i*dt
      const before=p.s
      stepVehicle(p,dt,{
        throttle:.64+.35*Math.sin(2*t), brake:i%451<52?.55:0,
        handbrake:i%376<39?.7:0,steer:Math.sin(4*t),nitro:i%499<48
      },setup,{preset:'pro',slope:.21*Math.sin(t),vertical:.004*Math.cos(t),grip:.85})
      assert(p.s>=before&&p.v>=0&&p.v<115)
      assert(Math.abs(p.dynamics.yawRate)<15&&Math.abs(p.yaw)<=Math.PI)
      if (!(i%60)) assert(Object.values(p.dynamics).every(Number.isFinite))
    }
  }
})
