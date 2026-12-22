import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {City} from '../src/city/drive.js'
import {Arcade} from '../src/arcade.js'
import {Drift} from '../src/drift.js'
import {startPass,activatePass,passCommand,stepPass} from '../src/touge-run.js'
import {chooseDrive} from '../src/physics/session.js'
import {getSetup} from '../src/physics/profiles.js'
import {initVehicle,stepVehicle} from '../src/physics/vehicle.js'
import {axleRuleset,ruleset,stepSeconds as dt} from '../src/physics/version.js'
import {lineLock,burnoutScrub} from '../src/physics/burnout.js'
import {setWeather} from '../src/conditions.js'
import {makeSkid} from '../src/skid.js'

const overlap={brake:1,throttle:1}
function start(place,car=0,mode='sport'){
  let game
  if(place==='City'){
    game=new City(8274,car,mode)
    assert(game.travel('drift',0,{x:-480,z:190,azimuth:0}))
  }else if(place==='Highway'){
    game=new Arcade(8274,car)
    assert(chooseDrive(game,mode))
  }else{
    game=new Drift(668,car)
    assert(startPass(game,'practice',1,{index:0,preset:mode}))
  }
  setWeather(game,'clear')
  return game
}
function tick(game,cmd){
  if(game.pass){
    assert(activatePass(game,cmd))
    game.step(dt,passCommand(game,cmd));stepPass(game)
  }else game.step(dt,cmd)
}
for(const place of ['City','Highway','Pass'])test(place+' can spin its actual tyres without earning drift points or travelling down the course',()=>{
  const game=start(place,31,'pro'),p=game.player,d=p.dynamics
  const origin=p.s,gear=p.gear
  let max=0
  for(let i=0;i<480;i++){
    tick(game,overlap);max=Math.max(max,Math.abs(p.s-origin))
  }
  assert(max<.9,'a burnout is not a launch: distance = '+max)
  assert(p.rpm>5000&&d.rearWheel-d.longitudinal>12&&Math.abs(d.frontWheel)<1.5)
  assert.equal(p.gear,gear);assert(!p.nitro&&!p.reverse)
  assert.equal(game.score,0);assert(game.hits===0)
  assert(burnoutScrub(p)>.7)
  for(let i=0;i<160;i++)tick(game,{throttle:1})
  assert(p.v>4&&!p.reverse,'release brake while keeping the gas to launch')
  assert.equal(burnoutScrub(p),0)
})
for(const [id,preset] of [[0,'sport'],[3,'pro'],[0,'adrenaline']]){
  test('City '+preset+' car '+id+' can complete a player-steered donut in either direction',()=>{
    for(const sign of [-1,1]){
      const game=start('City',id,preset),p=game.player
      const x=p.x,z=p.z
      let arc=0,bite=0,radius=0,rack=0
      for(let i=0;i<1200;i++){
        tick(game,{...overlap,steer:sign})
        arc+=dt*p.dynamics.yawRate
        rack=Math.max(rack,sign*p.steer)
        bite=Math.max(bite,Math.abs(p.dynamics.frontFy)+Math.abs(p.dynamics.rearFy))
        radius=Math.max(radius,Math.hypot(p.x-x,p.z-z))
      }
      assert(sign*arc>Math.PI*2,'must finish the circle in the requested direction: '+arc)
      assert(radius>1&&radius<13,'should carve a tight footprint, not snap yaw in place')
      assert(bite>500&&rack>.4&&game.hits===0&&game.score===0)
    }
  })
}
test('stationary contact respects the drive layout, first gear and a deliberate low-speed pedal overlap',()=>{
  const road={preset:'pro',version:ruleset,grip:1}
  for(const driveFront of [0,.42,.7,1]){
    const setup={...getSetup(0),driveFront},p=initVehicle({})
    for(let i=0;i<360;i++)stepVehicle(p,dt,overlap,setup,road)
    const front=driveFront>.5,d=p.dynamics
    assert(Math.abs(p.s)<.4&&Math.abs(p.yaw)<.01)
    assert((front?d.frontWheel:d.rearWheel)>12&&(front?d.rearWheel:d.frontWheel)<1.5)
    assert((front?-1:1)*burnoutScrub(p)>.8)
    for(let i=0;i<240;i++)stepVehicle(p,dt,{brake:1},setup,road)
    assert(Math.abs(d.frontWheel)<1&&Math.abs(d.rearWheel)<1&&p.boost<.01)
  }
  const p=initVehicle({v:0})
  assert.equal(lineLock(p,p.dynamics,{...road,version:axleRuleset},overlap),0)
  assert.equal(lineLock(p,p.dynamics,{...road,reverse:true},overlap),0)
  for(const cmd of [{brake:1},{throttle:1},{...overlap,throttle:.4},{...overlap,nitro:true},{...overlap,handbrake:1}]){
    assert.equal(lineLock(p,p.dynamics,road,cmd),0)
  }
  for(const v of [10,23]){
    // Even unintentional simultaneous W/S during an emergency stop must
    // reproduce the same pre-workshop forces, down to the actual tyre spin.
    const a=initVehicle({v}),b=initVehicle({v})
    for(let i=0;i<12;i++){
      stepVehicle(a,dt,overlap,getSetup(0),road)
      stepVehicle(b,dt,overlap,getSetup(0),{...road,version:axleRuleset})
    }
    assert.deepEqual(a,b)
  }
})
test('actual stationary tread slip emits bounded, axle-specific smoke; releasing both pedals lets it dissipate',()=>{
  for(const driveFront of [0,1]){
    const setup={...getSetup(0),driveFront},p=initVehicle({})
    const road={preset:'pro',version:ruleset,grip:1},scene=new T.Scene()
    const draw=makeSkid(scene,(d,x,out)=>out.set(x,0,-d)),smoke=scene.children[1]
    let max=0
    for(let i=0;i<480;i++){
      stepVehicle(p,dt,overlap,setup,road)
      draw(p,dt,0,true,true,false)
      max=Math.max(max,smoke.geometry.instanceCount)
    }
    assert(max>0&&max<=6,'bounded existing Eco smoke pool, even with no distance samples')
    assert(smoke.visible)
    const z=smoke.geometry.attributes.origin.getZ(0)
    assert(driveFront?z<0:z>0,'cloud must start at the actual spinning axle')
    for(let i=0;i<240;i++){
      stepVehicle(p,dt,{brake:1},setup,road)
      draw(p,dt,0,true,true,false)
    }
    assert.equal(smoke.visible,false)
  }
})

test('holding brake before gas can still stage a City burnout, but a reversing car must stop first',()=>{
  const game=start('City',31,'pro'),p=game.player
  for(let i=0;i<100;i++)tick(game,{brake:1})
  assert(p.reverse&&p.v>.4)
  tick(game,overlap);assert(p.reverse)
  for(let i=0;i<400;i++)tick(game,overlap)
  assert(!p.reverse&&p.v<.4&&burnoutScrub(p)>.7)
})

test('spinning tyres with no road load produce neither tyre smoke nor line-lock yaw moment',()=>{
  const setup=getSetup(3),p=initVehicle({boost:1,brake:1}),d=p.dynamics
  Object.assign(d,{frontWheel:25,rearWheel:0,frontLongSlip:5,rearLongSlip:0,frontLoad:0,rearLoad:3000})
  assert.equal(burnoutScrub(p),0,'only the spinning axle is off the road')
  const road={preset:'pro',version:ruleset,grip:1}
  assert.equal(lineLock(p,d,road,overlap),0)
  p.airborne=true
  for(let i=0;i<60;i++){
    stepVehicle(p,dt,{...overlap,steer:1},setup,road)
    assert.equal(d.frontLoad+d.rearLoad,0)
    assert.equal(d.frontFx*d.frontFx+d.rearFx*d.rearFx+d.frontFy*d.frontFy+d.rearFy*d.rearFy,0)
    assert.equal(d.yawRate,0);assert.equal(burnoutScrub(p),0)
  }
})
