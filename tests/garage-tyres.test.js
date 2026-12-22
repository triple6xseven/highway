import test from 'node:test'
import assert from 'node:assert/strict'
import {nominalTyreGrip} from '../src/garage-tyres.js'
import {profiles,getSetup,selectPreset,tuneParts,tuneCustom,ZXC_RAW_PRESET} from '../src/physics/profiles.js'
import {initVehicle} from '../src/physics/vehicle.js'
import {loadAxles} from '../src/physics/suspension.js'
import {tire} from '../src/physics/tires.js'
import {saveSetup,loadSetup} from '../src/garage-setups.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} vs ${b}`)
test('workshop coefficients match both real axles before load, road or mode modifiers',()=>{
  const dt=1/120,u=20,alpha=.01,road={preset:'downhill',grip:1}
  for(const id of profiles.keys())for(const compound of ['street','drag','drift','grip'])for(const balance of [-8,5]){
    const setup=getSetup(id,tuneCustom(tuneParts(null,{compound}),{balance}))
    const shown=nominalTyreGrip(setup),p=initVehicle({v:u}),d=p.dynamics
    loadAxles(p,d,setup,road,dt)
    for(const front of [true,false]){
      const axle=front?'front':'rear'
      // The rig turns with a tiny real slip angle: no longitudinal demand,
      // spin or scrub, and both axles carry their undisturbed static load.
      tire(d,p,setup,road,front,u,Math.sqrt(u*u+12)*Math.tan(alpha),dt)
      near(shown[axle+'Long'],d[axle+'Limit']/d[axle+'Load'])
      const response=d[axle+'Flex'],shape=-Math.sin(1.43*Math.atan((front?9.5:10.4)*response))
      near(shown[axle+'Corner'],d[axle+'Fy']/(shape*d[axle+'Load']))
    }
  }
})
test('a saved Raw build reports the active original ZXC tyres until its parked workshop setup is selected',()=>{
  const tune=tuneCustom(tuneParts(null,{compound:'drift',engine:2}),{balance:7})
  const raw=selectPreset(tune,ZXC_RAW_PRESET),saved={},row=saveSetup(saved,31,'Raw and drift',raw)
  const restored=loadSetup(JSON.parse(JSON.stringify(saved)),31,row.id)
  assert.deepEqual(restored,raw)
  const stock=nominalTyreGrip(getSetup(31,selectPreset(null,ZXC_RAW_PRESET)))
  assert.deepEqual(nominalTyreGrip(getSetup(31,restored)),stock)
  assert.notEqual(stock.frontLong,stock.rearLong)
  const active=getSetup(31,selectPreset(restored,'custom'))
  assert.deepEqual(nominalTyreGrip(active),nominalTyreGrip(getSetup(31,tune)))
  assert.notDeepEqual(nominalTyreGrip(active),stock)
})
