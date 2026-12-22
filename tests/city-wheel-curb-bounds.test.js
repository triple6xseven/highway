import test from 'node:test'
import assert from 'node:assert/strict'
import {curb,curbHeight,tyresNearCurb,WheelContact} from '../src/city/curbs.js'
import {profiles} from '../src/physics/profiles.js'

test('the four tyre patches never cross a raised curb outside the broadphase, even at grid seams',()=>{
  let excluded=0,tested=0,hits=0
  for(const {wheelbase,track,frontWeight} of profiles){
    for(const angle of [0,.28,.7,1.31,1.57,2.4,3.8,5.2]){
      const f=Math.sin(angle),c=Math.cos(angle)
      for(const wx of [0,5,8,60-curb.edge,60-curb.face,60-curb.back+1,19,23,60])
        for(const z of [-1081,-1066,-72,-23,14,39,120.1,1079.99]){
          const x=(z<0?1080:-1080)+(z<0?-wx:wx)
          const mayTouch=tyresNearCurb(x,z,wheelbase,track,frontWeight)
          if(!mayTouch)excluded++
          tested++
          for(let i=0;i<4;i++){
            const dx=(i&1?1:-1)*track*.5,dz=wheelbase*((i<2?1:0)-frontWeight)
            const h=curbHeight(x+c*dx+f*dz,z+f*dx-c*dz)
            if(h){hits++;assert.ok(mayTouch,'rejected a real wheel patch')}
          }
        }
    }
  }
  assert.ok(excluded>tested/3&&hits>tested/10)
})

test('the last falling curb edge still unloads the suspension on an empty road',()=>{
  const wheels=new WheelContact(),p={x:45,z:12,azimuth:0,altitude:9,mx:1,mz:9,v:9,vx:1,
    pitchRate:0,rollRate:0,dynamics:{heaveRate:0,deflection:0}},g={setup:profiles[0],player:p,time:10}
  wheels.clear();wheels.update(g,{},1/120)
  assert.ok(p.kerbLift>0)
  p.z=0;p.altitude=9
  wheels.update(g,{},1/120)
  assert.deepEqual([...wheels.patches],[0,0,0,0])
  assert.ok(p.dynamics.heaveRate>0)
  assert.equal(p.roadPulse,1)
  const {heaveRate,deflection}=p.dynamics
  wheels.update(g,{},1/120)
  assert.equal(p.kerbLift,0);assert.equal(p.altitude,9)
  assert.deepEqual(p.dynamics,{heaveRate,deflection})
  assert.equal(p.roadPulse,1)
})

test('a rounded negative-zero ripple is rewritten to the same dry patch as the sampler',()=>{
  const wheels=new WheelContact(),p={x:0,z:0,azimuth:0,altitude:-0,dynamics:{}}
  wheels.patches.fill(-0)
  wheels.update({setup:profiles[0],player:p}, {},1/120)
  assert.deepEqual([...wheels.patches],[0,0,0,0])
  assert.equal(p.altitude,0)
})
