import test from 'node:test'
import assert from 'node:assert/strict'
import {controls} from '../src/physics/assists.js'
import {profiles} from '../src/physics/profiles.js'
import {stepSeconds as dt} from '../src/physics/version.js'

// Isolate the rack decision at a sampled cornering state. Neither rider
// input nor the integrator's actual velocity/attitude may be rewritten.
function sample(setup,driverSport,overrides={}){
  const {road={},car={},axle={},steer=0}=overrides
  const p={v:19,slip:.32,heading:.10,boost:.6,brake:0,handbrake:.3,tank:1,nitro:0,...car}
  const d={longitudinal:18,lateral:-5,yawRate:.8,ay:5,wheelAngle:0,rearLoad:4500,...axle}
  controls(p,d,{steer,throttle:.6},setup,
    {preset:'sport',driverSport,citySport:true,streetClutch:true,...road},dt)
  return [p,d]
}
test('driver-led Sport winds in less opposite lock without overriding pedals or body motion',()=>{
  for(const id of [0,1,3,14,28,31,32]){
    const setup=profiles[id]
    // Sample at an already-loaded wheel angle so neither rack clips on its
    // first discrete actuator step. Both are rate-limited the same way.
    const options={axle:{wheelAngle:-.26}}
    const [old,oldD]=sample(setup,false,options),[p,d]=sample(setup,true,options)
    assert.ok(d.wheelAngle>oldD.wheelAngle,setup.name+' gives more of the loaded rack back')
    assert.deepEqual({...p,steer:0},{...old,steer:0})
    assert.deepEqual({...d,wheelAngle:0},{...oldD,wheelAngle:0})
  }
})
test('new Sport leaves straight, airborne, reversing, unloaded and stationary rack response intact',()=>{
  const samples=[{car:{slip:0}},{car:{airborne:true}},{road:{reverse:true}},
    {axle:{rearLoad:0}},{axle:{longitudinal:1}},{road:{counterAssist:0}}]
  for(const setup of profiles)for(const state of samples)
    assert.deepEqual(sample(setup,true,state),sample(setup,false,state),setup.name)
})
