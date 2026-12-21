import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {cityParkingPose,createCityParkingSave} from '../src/city/parking-save.js'
import {soloNitroBoost} from '../src/physics/nitro.js'
import {mountainRoutes} from '../src/mountain-contract.js'
import {eventById} from '../src/city/atlas.js'

const ordinary=()=>({city:true,player:{x:486,z:225,altitude:0,azimuth:0,ridge:0,climb:0},lastStop:'glass'})
test('pause, pagehide and Home share one receipt for an unchanged City position',()=>{
  const saved={},positions=[]
  const remember=createCityParkingSave(saved,()=>{positions.push({...saved.cityPark});return true})
  const ride=ordinary()
  assert.equal(remember(ride),true)
  assert.equal(remember(ride),false)
  assert.equal(remember(ride),false)
  ride.player.x+=4
  assert.equal(remember(ride),true,'backgrounding after a peer move saves the new pose')
  assert.deepEqual(positions.map(v=>v.x),[486,490])
  assert.equal(saved.cityPark.spot,'glass')
})
test('unavailable storage is retried and an uncommitted parking object never suppresses a write',()=>{
  const saved={};let writes=0,available=false
  const remember=createCityParkingSave(saved,()=>{writes++;return available})
  const ride=ordinary()
  assert(remember(ride))
  assert(remember(ride))
  available=true
  assert(remember(ride))
  assert(!remember(ride))
  saved.cityPark={...saved.cityPark}
  assert(remember(ride),'an outside writer changed the owned parking object')
  assert.equal(writes,4)
})
test('park eligibility and vista/pass metadata survive separation from the UI lifecycle',()=>{
  const ride=ordinary()
  const changed=[{...ride,city:false},{...ride,daily:{}},{...ride,arena:{active:true}},
    {...ride,nitroRule:soloNitroBoost},{...ride,player:{...ride.player,altitude:NaN}},
    {...ride,player:{...ride.player,airborne:true}},{...ride,player:{...ride.player,prototype:1}}]
  for(const entry of changed)assert.equal(cityParkingPose(entry),null)
  assert.equal(cityParkingPose({...ride,lastStop:'solstice',lastVista:'windglass'}).vista,'windglass')
  assert.equal(cityParkingPose({...ride,lastStop:'glass',lastVista:'windglass'}).vista,undefined)
  const extra=mountainRoutes.find(route=>route.layout>1)
  assert.ok(extra)
  const entered={...ride,lastStop:eventById[extra.id]?.id,player:{...ride.player,ridge:extra.pose,climb:75}}
  assert.equal(cityParkingPose(entered).layout,extra.layout)
  assert.equal(cityParkingPose(entered).vista,undefined)
  assert.equal(cityParkingPose(new City(77)).spot,'orbital')
})
