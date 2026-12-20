import test from 'node:test'
import assert from 'node:assert/strict'
import {eventById} from '../src/city/atlas.js'
import {driveTrailExit} from './city-trail-exit-fixture.js'

const exits=new Map()
function ride(id){
  if(!exits.has(id))exits.set(id,driveTrailExit(id))
  return exits.get(id)
}
for(const id of ['cinder','orchid','siren']){
  test('City Map '+eventById[id].title+' run collects crests and rejoins the paved road',()=>{
    const r=ride(id)
    assert.deepEqual(r.start,{x:eventById[id].x,z:eventById[id].z,azimuth:0,speed:0})
    assert(r.found&&r.reached&&r.hits===0,'complete trail then drive onto the cross street')
    assert(r.flightStarts>0&&r.peakAir>.2,'authored terrain should offer a crest launch')
    assert(r.dirtDistance>90&&r.dirtGrip<.92,'actual grounded dirt contact')
    assert(r.maxTurnOffset<10&&r.pavedDistance>24&&r.pavedGrip>.97,'stay on asphalt after the east turn')
    assert(r.exit.roadOffset<2&&!r.exit.loose&&!r.exit.airborne&&r.exit.speed>7,'stable paved exit')
    if(id==='orchid')assert(r.exit.z>1075,'the crossover continues through the world seam')
  })
}
test('stock trail ground has a distinct traction order before returning to the same asphalt',()=>{
  assert(ride('orchid').dirtGrip>ride('cinder').dirtGrip+.025)
  assert(ride('cinder').dirtGrip>ride('siren').dirtGrip+.025)
  assert.equal(ride('cinder').pavedGrip,ride('siren').pavedGrip)
  assert.equal(ride('orchid').pavedGrip,ride('siren').pavedGrip)
})
