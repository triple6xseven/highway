import test from 'node:test'
import assert from 'node:assert/strict'
import {activePassIndex,basslineRide,passRadioOwner} from '../src/pass-audio-route.js'
import {cityMountainRoutes} from '../src/mountain-contract.js'

test('native entry shares the same pass identity only beyond the City mountain handoff',()=>{
  for(const route of cityMountainRoutes){
    const city={city:true,player:{ridge:route.pose,climb:58}}
    assert.equal(activePassIndex(city),-1)
    city.player.climb=58.01
    assert.equal(activePassIndex(city),route.index)
    assert.equal(basslineRide(city),route.index===16)
    city.player.ridge=0
    assert.equal(activePassIndex(city),-1)
  }
  for(const index of [0,14,15,16])assert.equal(activePassIndex({course:{index}}),index)
})

test('pass audio changes once on route or phase transitions; never retunes or churns per frame',()=>{
  const calls=[],streams={orbital:x=>calls.push(['ambient',x]),reactive:x=>calls.push(['reactive',x])}
  const sync=passRadioOwner(streams),bassline={course:{index:16}},city={city:true,player:{ridge:0,climb:0}}
  assert.equal(sync(city,'drive'),true)
  assert.deepEqual(calls.splice(0),[['ambient',false],['reactive',false]])
  assert.equal(sync(bassline,'drive'),true)
  assert.deepEqual(calls.splice(0),[['ambient',true],['reactive',true]])
  for(let i=0;i<1000;i++)assert.equal(sync(bassline,'drive'),false)
  assert.deepEqual(calls,[])
  assert.equal(sync(bassline,'pause'),true)
  assert.deepEqual(calls.splice(0),[['reactive',false]])
  assert.equal(sync(bassline,'drive'),true)
  assert.deepEqual(calls.splice(0),[['reactive',true]])
  assert.equal(sync(city,'drive'),true)
  assert.deepEqual(calls.splice(0),[['ambient',false],['reactive',false]])
  const route=cityMountainRoutes.find(r=>r.index===16)
  assert(route,"Bassline must have a native City route")
  {
    city.player={ridge:route.pose,climb:58.1}
    assert.equal(sync(city,'drive'),true)
    assert.deepEqual(calls.splice(0),[['ambient',true],['reactive',true]])
    city.player.climb=58
    assert.equal(sync(city,'drive'),true)
    assert.deepEqual(calls.splice(0),[['ambient',false],['reactive',false]])
  }
})
