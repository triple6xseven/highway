import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {profiles,getSetup} from '../src/physics/profiles.js'
import {stepVehicle,initVehicle} from '../src/physics/vehicle.js'
import {stepSeconds as dt} from '../src/physics/version.js'

const previous=profiles.map((_,i)=>getSetup(i,null,false,false,false,true))
function straight(setup,grip=1,preset='sport'){
  const p=initVehicle({}),marks=[],steps=[30,80,100,120]
  const gas={throttle:1},road={preset,grip};let spin=0
  for(let k=1;k<=1800&&marks.length<steps.length;k++){
    stepVehicle(p,dt,gas,setup,road)
    if(p.v<=30/3.6)spin=Math.max(spin,p.dynamics.rearLongSlip)
    if(p.v>=steps[marks.length]/3.6)marks.push(k*dt)
  }
  assert.equal(marks.length,steps.length)
  return {launch:marks[2],roll:marks[3]-marks[1],spin}
}

test('archive inputs retain the exact tune2 chassis registry, including the ZXC donor',()=>{
  const digest=createHash('sha256').update(JSON.stringify(previous)).digest('hex')
  assert.equal(digest,'0d8b0c9e59d2dfc6fa20bdc04450775cace27b77792bd6ec88ace4e801b7ca14')
  assert.equal(profiles[31],previous[31])
})
test('every retuned car gains its own moderate straight-line response without changing chassis identity or engine peaks',()=>{
  for(const [id,p] of profiles.entries()){
    if(id===31)continue
    const old=previous[id],before=straight(old),after=straight(p)
    for(const key of ['name','drive','driveFront','torque','hp','mass','wheelbase','inertia','frontWeight','cgHeight','track','brakeBias','grip','balance','diff','lock','gears','redline','engineBrake','damping','drag'])
      assert.equal(p[key],old[key],old.name+': '+key)
    const gain=1-after.launch/before.launch
    assert.ok(gain>.025&&gain<.13,p.name+': launch gain '+gain)
    assert.ok(after.roll<before.roll,p.name+': 80–120 roll')
    assert.ok(p.shiftTime<old.shiftTime&&p.efficiency>old.efficiency,p.name+': transient response')
  }
})
test('RWD still spins in manual Pro and reduced surface grip slows a launch',()=>{
  const stock=profiles[2],sport=straight(stock),pro=straight(stock,1,'pro'),wet=straight(stock,.67,'pro')
  assert.ok(pro.spin>sport.spin*1.35&&pro.spin>.2,'manual clutch should still let the driver overwhelm the tyres')
  assert.ok(wet.launch>pro.launch*1.15&&wet.spin>pro.spin,'wet contact must remain traction-limited')
})
