import test from 'node:test'
import assert from 'node:assert/strict'
import {advancedControls,applyAdvancedSettings,applyUpgradeParts,horsepower,upgradeSlots,validateAdvancedSettings,validateUpgradeParts} from '../src/physics/upgrade-parts.js'
import {profiles} from '../src/physics/profiles.js'
import {controls} from '../src/physics/assists.js'
import {drivetrain} from '../src/physics/drivetrain.js'
import {gravity,suspend} from '../src/physics/suspension.js'
import {tire} from '../src/physics/tires.js'
import {initVehicle,stepVehicle} from '../src/physics/vehicle.js'

const dt=1/120,road={preset:'pro',grip:1},base=profiles[0]
function run(setup,start,command,ticks){
  const p=initVehicle({...start})
  for(let i=0;i<ticks;i++)stepVehicle(p,dt,command,setup,road)
  return p
}

test('parts/dials accept only documented JSON choices and detach from caller state',()=>{
  for(const raw of [null,[],{unknown:1},{engine:Infinity},{engine:1.5},{engine:4},{weight:-1},{engine:'2'},
    {compound:'slicks'},{engine:2,brakes:5},Object.create({engine:2}),JSON.parse('{"__proto__":{"engine":3}}')]){
    assert.equal(validateUpgradeParts(raw),null);assert.equal(applyUpgradeParts(base,raw),base)
  }
  assert.equal(validateUpgradeParts({get engine(){throw Error('must not invoke accessors')}}),null)
  for(const c of advancedControls){
    for(const n of [c.min-1,c.max+1,NaN,.5,'1'])assert.equal(validateAdvancedSettings({[c.key]:n}),null)
    assert.equal(validateAdvancedSettings({[c.key]:c.min})[c.key],c.min)
  }
  assert.equal(validateAdvancedSettings({gear7:3}),null)
  const raw={engine:2,gearbox:0,compound:'street'},copy=validateUpgradeParts(raw)
  raw.engine=0;assert.deepEqual(copy,{engine:2});assert(Object.isFrozen(copy))
  assert.deepEqual(validateAdvancedSettings({frontResponse:0,gear1:5}),{gear1:5})
  for(const slot of upgradeSlots)for(const o of slot.options)assert.notEqual(validateUpgradeParts({[slot.key]:o.value}),null)
})

test('factory parts and neutral calibrations preserve the exact setup and stock power ratings on every car',()=>{
  const stock=Object.fromEntries(upgradeSlots.map(s=>[s.key,s.options[0].value])),zero=Object.fromEntries(advancedControls.map(c=>[c.key,0]))
  for(const car of profiles){
    assert.equal(applyUpgradeParts(car,{}),car);assert.equal(applyUpgradeParts(car,stock),car)
    assert.equal(applyAdvancedSettings(car,zero),car);assert.equal(horsepower(car),car.hp)
    const tuned=applyUpgradeParts(car,{engine:3,brakes:3,gearbox:3,suspension:3,weight:3,compound:'drag'})
    assert(Object.isFrozen(tuned));assert.equal(tuned.curve,car.curve);assert.equal(tuned.gears,car.gears)
    assert.equal(tuned.hp,horsepower(tuned));assert(tuned.hp>car.hp)
    // Opposite adjacent extremes are the worst case for crossed ratios.
    for(const sign of [-1,1]){
      const offsets=Object.fromEntries(advancedControls.map(c=>[c.key,c.max*(c.key.startsWith('gear')&&Number(c.key.slice(4))%2===0?-sign:sign)]))
      const geared=applyAdvancedSettings(tuned,offsets)
      assert(Object.isFrozen(geared.gears));assert.notEqual(geared.gears,car.gears)
      assert(geared.gears.every((r,i,a)=>Number.isFinite(r)&&r>0&&(!i||r<a[i-1])))
    }
  }
})

test('engine, mass, gearbox, individual gears and rack adjustments act through the solver',()=>{
  const race=applyUpgradeParts(base,{engine:3,gearbox:3,weight:3})
  const start={v:36,gear:3,rpm:5100},cmd={throttle:.65}
  const factory=run(base,start,cmd,140),modified=run(race,start,cmd,140)
  assert(modified.v>factory.v+.4&&modified.s>factory.s)
  const shift=setup=>{const p=initVehicle({v:40,gear:1,boost:1});drivetrain(p,p.dynamics,setup,road,dt);return p.shift}
  assert(shift(base)>0&&shift(race)<shift(base)*.60)
  const geared=applyAdvancedSettings(base,{gear3:5})
  const axle=setup=>{const p=initVehicle({v:36,gear:3,rpm:5000,boost:.6});drivetrain(p,p.dynamics,setup,road,dt);return p.dynamics.axleTorque}
  assert(axle(geared)>axle(base)*1.03);assert.equal(geared.gears[0],base.gears[0])
  const rack=setup=>{const p=initVehicle({});controls(p,p.dynamics,{steer:1},setup,road,dt);return p.dynamics.wheelAngle}
  const fast=applyAdvancedSettings(base,{rackSpeed:20});assert(rack(fast)>rack(base)*1.15);assert.equal(fast.lock,base.lock)
})

test('race springs reduce sustained roll; brake parts amplify partial pedal but not handbrake torque',()=>{
  const tilt=setup=>{const p=initVehicle({});p.dynamics.ay=6;for(let i=0;i<240;i++)suspend(p,p.dynamics,setup,dt);return p.roll}
  assert(tilt(applyUpgradeParts(base,{suspension:3}))<.87*tilt(base))
  const brakes=applyUpgradeParts(base,{brakes:3}),soft=applyAdvancedSettings(brakes,{brakePressure:-20})
  const vel=(s,b,h)=>run(s,{v:22,gear:3},{brake:b,handbrake:h},30).v
  assert(vel(brakes,.28,0)<vel(base,.28,0)-.1);assert(vel(soft,.28,0)>vel(brakes,.28,0)+.07)
  assert.equal(vel(brakes,0,.7),vel(base,0,.7))
})

// Probe the real contact patch at equal load and slip, without steering aids.
function contact(setup,front,slipSide,wheel){
  const p=initVehicle({v:25},false,false),d=p.dynamics
  d.frontLoad=setup.mass*gravity*setup.frontWeight;d.rearLoad=setup.mass*gravity-d.frontLoad
  d.frontWheel=d.rearWheel=wheel;tire(d,p,setup,road,front,25,slipSide,dt)
  return {x:Math.abs(front?d.frontFx:d.rearFx),y:Math.abs(front?d.frontFy:d.rearFy)}
}
test('drag trades cornering for real longitudinal force, drift frees the rear, and response changes only the chosen axle',()=>{
  const drag=applyUpgradeParts(base,{compound:'drag'}),drift=applyUpgradeParts(base,{compound:'drift'}),grip=applyUpgradeParts(base,{compound:'grip'})
  for(const front of [true,false]){
    assert(contact(drag,front,0,85).x>1.18*contact(base,front,0,85).x)
    assert(contact(drag,front,4,25).y<.85*contact(base,front,4,25).y)
    assert(contact(grip,front,4,25).y>1.1*contact(base,front,4,25).y)
    const axle=applyAdvancedSettings(base,{[front?'frontResponse':'rearResponse']:15})
    assert(contact(axle,front,.4,25).y>1.1*contact(base,front,.4,25).y)
    assert.deepEqual(contact(axle,!front,.4,25),contact(base,!front,.4,25))
    assert.equal(contact(axle,front,0,85).x,contact(base,front,0,85).x)
  }
  assert(contact(drift,true,3,25).y>contact(base,true,3,25).y)
  assert(contact(drift,false,3,25).y<.9*contact(base,false,3,25).y)
})
