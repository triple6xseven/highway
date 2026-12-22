import test from 'node:test'
import assert from 'node:assert/strict'
import {City,floorAt} from '../src/city/drive.js'
import {ramps,rampLevel} from '../src/city/atlas.js'
import {walls} from '../src/city/walls.js'
import {Race} from '../src/race.js'
import {chooseDrive} from '../src/physics/session.js'
import {getSetup} from '../src/physics/profiles.js'
import {initVehicle,stepVehicle} from '../src/physics/vehicle.js'
import {liftOff,airborneRotation} from '../src/physics/suspension.js'
import {rampRoll,rollRadius2,wrapRoll} from '../src/physics/air-chassis.js'
import {LocalFlightPose} from '../src/local-flight-pose.js'
import {stepSeconds as dt} from '../src/physics/version.js'

function runCity(offset){
  const g=new City(101,0,'sport'),p=g.player,r=ramps[0]
  const x=r.x+offset,z=r.z+.26
  Object.assign(p,{x,z,altitude:rampLevel(r,z),azimuth:0,v:42,mx:0,mz:-42})
  floorAt(x,z,p.altitude,g.ground)
  let launch=null,turn=0,last=0,steps=0,peak=p.altitude
  for(let i=0;i<420;i++){
    g.step(dt,{})
    const a=p.tumbleRoll||0
    turn+=wrapRoll(a-last);last=a
    peak=Math.max(peak,p.altitude)
    if(!p.airborne&&launch)break
    if(p.airborne){
      if(!launch)launch=[p.airV,p.dynamics.bankRate]
      steps++
    }
  }
  assert(launch&&steps>35&&p.landings===1)
  return {launch,turn,peak,steps}
}

test('actual City Skyglass lip: centered jumps stay level; opposite edge contacts produce mirrored full rotations at a lower apex',()=>{
  const centre=runCity(0),left=runCity(-6.99),right=runCity(6.99)
  assert.equal(centre.turn,0)
  assert(Math.abs(left.turn+right.turn)<1e-6)
  assert(left.turn>2*Math.PI&&right.turn< -2*Math.PI)
  assert(right.peak<centre.peak-.5&&Math.abs(right.launch[1])<7)
  assert.deepEqual(runCity(6.99),right)
})

test('normal impulse is shared with the roll inertia, not added as bonus energy',()=>{
  for(const id of [0,7,28,31])for(const offset of [1.01,1.3,1.78,-1.78]){
    const s=getSetup(id),p=initVehicle({airV:9.2,airPitch:0,airborne:true})
    liftOff(p,0,s)
    rampRoll(p,s,offset,1.68,1,9.2)
    const mass=s.mass,omega=p.dynamics.bankRate
    assert(.5*mass*p.airV**2+.5*mass*rollRadius2(s)*omega**2<=.5*mass*9.2**2+1e-6)
  }
})

test('paired multiplayer ramps support both tracks on two adjacent decks',()=>{
  const g=new Race(19,0,{seat:0,traffic:false,lives:3}),p=g.player
  assert(chooseDrive(g,'sport'))
  const r=g.ramps.find(item=>!item.truck&&item.x<0)
  Object.assign(p,{s:r.s-r.length-1,x:0,v:50})
  for(let i=0;i<100&&!p.airborne;i++)g.step(dt,{})
  assert(p.airborne&&Math.abs(p.dynamics.bankRate)<1e-10)
  assert(Math.abs(p.airV-(p.v-r.v)*r.height/r.length)<1e-9)
})

test('real low barrier impulse can trip the body; parking taps cannot, and a gliding wall cannot twirl the car',()=>{
  const hit=v=>{
    const g=new City(1),p=g.player
    Object.assign(p,{x:1.75,z:0,altitude:0,mx:-v,mz:0,azimuth:0})
    walls(g,0,[{x:0,z:0,w:1.5,d:12,y:-.1,top:.3,kind:'curb'}])
    for(let n=0;n<75;n++)stepVehicle(p,dt,{},g.setup,g.surface)
    return Math.abs(p.tumbleRoll||0)
  }
  assert.equal(hit(3),0)
  assert(hit(36)>1.7)
})

test('a car slides to a stop on its roof despite full throttle, no driven tyre force or auto-righting',()=>{
  const s=getSetup(0),p=initVehicle({v:12,tumbleRoll:Math.PI})
  for(let n=0;n<520;n++){
    stepVehicle(p,dt,{throttle:1},s,{preset:'sport'})
    assert.equal(p.dynamics.frontLoad+p.dynamics.rearLoad,0)
  }
  assert(p.v<.02&&Math.abs(p.tumbleRoll)===Math.PI)
})

test('the visual angular forecast takes the short arc across the inverted seam; the old integrator stays capped',()=>{
  const p={airborne:true,flight:.25,airY:2,airPitch:.13,tumbleRoll:Math.PI-.015}
  const g={time:.5,player:p},pose=new LocalFlightPose()
  pose.previous(g);g.time+=dt;p.flight+=dt;p.tumbleRoll=-Math.PI+.015
  assert(Math.abs(pose.sample(g,.5).roll-.015)<1e-10)
  const old=initVehicle({airborne:true,airV:0,airPitch:0,roll:.33,rollRate:1})
  liftOff(old)
  for(let i=0;i<100;i++)airborneRotation(old,dt,10)
  assert.equal(old.roll,.34)
  assert(!('tumbleRoll'in old))
})
