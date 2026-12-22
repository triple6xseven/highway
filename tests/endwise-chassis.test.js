import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Vector3} from 'three'
import {Arcade} from '../src/arcade.js'
import {City,floorAt} from '../src/city/drive.js'
import {elevation} from '../src/city/atlas.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {chooseDrive} from '../src/physics/session.js'
import {getSetup,profiles} from '../src/physics/profiles.js'
import {stepVehicle,initVehicle} from '../src/physics/vehicle.js'
import {rampRoll,rollRadius2,tireSupport,wrapRoll} from '../src/physics/air-chassis.js'
import {landBoth,pitchRadius2,settleBoth,settleEnd,undersideStrike} from '../src/physics/endwise.js'
import {chassisPose} from '../src/tumble-presentation.js'
import {LocalFlightPose} from '../src/local-flight-pose.js'

function car(params={}){
  const p=initVehicle({tumblePitch:0,tumbleRoll:0,airPitch:0,...params})
  p.dynamics.endRate=0
  return p
}

test('the first Arcade lip launches level from the centre; an oblique approach rotates both axes, then really lands',()=>{
  function cross(yaw,offset){
    const g=new Arcade(321),p=g.player
    chooseDrive(g,'sport')
    for(let i=0;i<32;i++)g.step(dt,{})
    const r=g.ramps[0]
    Object.assign(p,{x:r.x+offset,s:r.s-.8,airY:r.height*(1-.8/r.length),v:85,yaw})
    p.dynamics.longitudinal=p.dynamics.frontWheel=p.dynamics.rearWheel=p.v*Math.cos(yaw)
    let yawed=0,last=0,air=false
    for(let i=0;i<520;i++){
      g.step(dt,{throttle:1,nitro:true})
      yawed+=wrapRoll(p.tumblePitch-last);last=p.tumblePitch
      if(p.airborne)air=true
      if(air&&!p.airborne)return [yawed,p.tumbleRoll,p.landings,g.hits]
    }
    assert.fail('real lip did not land')
  }
  const straight=cross(0,0),oblique=cross(.85,.8)
  assert.equal(straight[0],0)
  assert(Math.abs(oblique[0])>2.65&&Math.abs(oblique[1])>.8)
  assert.equal(oblique[2],1);assert.equal(oblique[3],0)
  assert.deepEqual(oblique,cross(.85,.8))
})

test('crossing the painted deck with one axle: sign mirrors, kinetic energy is never minted and neighbouring decks still share support',()=>{
  for(const id of [0,7,28,31]){
    const s=getSetup(id),speed=8,k=rollRadius2(s),j=pitchRadius2(s)
    for(const offset of [-1.4,-.9,.9,1.4]){
      const p=car({airV:speed})
      rampRoll(p,s,offset,1.677,Math.cos(.8),speed,null,null,Math.sin(.8))
      assert(Math.sign(p.dynamics.endRate)===-Math.sign(offset))
      assert(p.airV*p.airV+k*p.dynamics.bankRate**2+j*p.dynamics.endRate**2<=speed*speed+1e-8)
    }
    const p=car({airV:speed}),a={x:-1,s:10,height:1,length:9,v:0},b={...a,x:1}
    rampRoll(p,s,1,1.68,Math.cos(.5),speed,a,[a,b],Math.sin(.5))
    assert(Math.abs(p.dynamics.endRate)<1e-12&&Math.abs(p.dynamics.bankRate)<1e-12)
  }
})

test('authored City obstacle: on the very same approach a gentle tap stays on its tyres, a hard off-height impact pitches onto its roof',()=>{
  const crash=v=>{
    const g=new City(101,0,'sport'),p=g.player,x=41.695,z=742.68,y=elevation(x,z)
    Object.assign(p,{x,z,altitude:y,azimuth:Math.PI/2,v,mx:v,mz:0})
    floorAt(x,z,y,g.ground)
    let max=0,first=-1
    for(let n=0;n<1500;n++){
      g.step(dt,{})
      if(g.hits&&first<0)first=n
      max=Math.max(max,Math.abs(p.tumblePitch))
    }
    assert(first>8&&g.hits===1,'start is clear of the actual obstacle')
    return [max,p.tumblePitch,p.dynamics.endRate,p.dynamics.frontLoad+p.dynamics.rearLoad]
  }
  const slow=crash(8),fast=crash(48)
  assert.equal(slow[0],0);assert(slow[3]>0)
  assert(fast[0]>3.1)
  assert.equal(Math.abs(fast[1]),Math.PI);assert.equal(fast[2],0);assert.equal(fast[3],0)
})

test('bonnet versus rear under an overhang exchanges vertical and angular momentum; centered roof hit cannot induce a flip',()=>{
  const s=getSetup(0),j=pitchRadius2(s)
  for(const arm of [-1.2,0,1.2]){
    const p=car({airborne:true,airV:8})
    undersideStrike(p,s,arm)
    assert.equal(Math.sign(p.dynamics.endRate),arm===0?0:-Math.sign(arm))
    assert(p.airV*p.airV+j*p.dynamics.endRate**2<=64+1e-9)
    assert(p.airV+arm*p.dynamics.endRate<=0)
    const snapshot=[p.airV,p.dynamics.endRate]
    undersideStrike(p,s,arm)
    assert.deepEqual([p.airV,p.dynamics.endRate],snapshot)
  }
})

test('combined roof support uses one normal impulse; two half-turns never re-engage tyres with the wrong yaw',()=>{
  const s=getSetup(0),k=rollRadius2(s),j=pitchRadius2(s)
  for(const a of [-2.4,-.5,.9,2.4])for(const e of [-2.7,-.6,.6,2.8]){
    const p=car({tumbleRoll:a,tumblePitch:e}),d=p.dynamics
    d.endRate=1.6;d.bankRate=-1.9
    const before=k*d.bankRate**2+j*d.endRate**2+7**2
    landBoth(p,s,7,k)
    assert(k*d.bankRate**2+j*d.endRate**2<=before+1e-9)
  }
  const p=car({tumblePitch:Math.PI,tumbleRoll:-Math.PI})
  for(let n=0;n<180;n++)stepVehicle(p,dt,{throttle:1},s,{preset:'sport'})
  assert.equal(tireSupport(-Math.PI,Math.PI),0);assert.equal(p.v,0)
  assert.equal(p.dynamics.frontLoad+p.dynamics.rearLoad,0)
  assert.equal(p.tumblePitch,Math.PI);assert.equal(p.tumbleRoll,-Math.PI)
})

test('cap is invariant even on the first terrain tick after a saturated hit',()=>{
  for(const id of profiles.keys()){
    const s=getSetup(id)
    for(const e of [-2.7,-1.7,-.5,.5,1.7,2.7])for(const o of [-7,7]){
      const p=car({tumblePitch:e});p.dynamics.endRate=o
      settleEnd(p,s,dt);assert(Math.abs(p.dynamics.endRate)<=7)
      p.tumbleRoll=1;p.dynamics.endRate=o
      settleBoth(p,s,dt,rollRadius2(s));assert(Math.abs(p.dynamics.endRate)<=7)
    }
  }
})

test('compound pitch and roll turn about the same world CG at arbitrary yaw; pitch wrap forecast follows the short arc',()=>{
  const m=new Object3D(),cg=.62,home=new Vector3(3,5,8),axis=new Vector3(0,cg,0)
  for(const yaw of [-2.5,-.4,1.7])for(const pitch of [-.32,.19])for(const bank of [-.21,.18]){
    m.position.copy(home);m.rotation.set(pitch,yaw,bank,'YXZ')
    const expect=m.localToWorld(axis.clone())
    for(const roll of [-3.1,-.8,0,1.6])for(const end of [-2.8,0,.7,Math.PI]){
      chassisPose(m,{},3,5,8,pitch,yaw,bank,pitch,5,cg,roll,end)
      assert(m.localToWorld(axis.clone()).distanceTo(expect)<1e-12)
    }
  }
  const p={airborne:true,airY:2,flight:.25,airPitch:.2,tumbleRoll:0,tumblePitch:Math.PI-.014}
  const g={time:.5,player:p},pose=new LocalFlightPose()
  pose.previous(g);g.time+=dt;p.flight+=dt;p.tumblePitch=-Math.PI+.014
  assert(Math.abs(pose.sample(g,.5).end-.014)<1e-10)
})
