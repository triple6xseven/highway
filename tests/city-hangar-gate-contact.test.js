import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {City} from '../src/city/drive.js'
import {CityChallenges} from '../src/city/challenges.js'
import {makeMarkers} from '../src/city/markers.js'
import {localBook} from '../src/city/records.js'
import {StreetState} from '../src/city/street.js'
import {sites} from '../src/city/street-plan.js'
import {bike,strip} from '../src/city/test-rides.js'

// Seat 3's real Volt launch strip is on the Pulse street. Hold ordinary gas
// from rest: no teleport, hand-set speed, injected collision or steering.
function run(ride,enabled){
  const game=new City(173,0,'sport',null,{}, {seat:2,drivers:[]}),p=game.player
  game.events=new CityChallenges(localBook(null),'Driver',enabled,()=>{})
  if(ride)assert(game.testRide(ride))
  else assert(game.travel('pulse',2,strip(bike,2)))
  assert.deepEqual([p.x,p.z,p.azimuth,p.v],[120,108,0,0])
  const scene=new Scene(),markers=makeMarkers(scene,{reach:{value:240},clock:{value:0}})
  markers(game,{intersectsSphere:()=>true},false,false)
  const rendered=scene.children.some(m=>m.visible&&m.count)
  const ids=new Set()
  let ticks=0
  for(;ticks<1600&&p.z>-170;ticks++){
    game.step(1/120,{throttle:1})
    for(const [id] of game.streets.outgoing(game.time)??[])ids.add(id)
  }
  for(const geometry of new Set(scene.children.map(m=>m.geometry)))geometry.dispose()
  for(const material of new Set(scene.children.map(m=>m.material)))material.dispose()
  assert(p.z<=-170&&p.v>40&&game.hits===0,'complete the ordinary street run at speed')
  return {rendered,kinds:[...ids].map(id=>sites[id].kind),total:game.streets.total,ticks,speed:p.v}
}

test('Volt rides the whole Helios Pulse street without colliding with hidden challenge posts',()=>{
  const on=run(bike,true),off=run(bike,false)
  assert.deepEqual([on.rendered,on.total,on.kinds],[false,0,[]])
  assert.deepEqual(on,off,'the exact same ride with challenges off is a control for bumps and speed loss')
})

test('a normal car on precisely the same lane can still strike visible Pulse posts',()=>{
  const on=run(0,true),off=run(0,false)
  assert.equal(on.rendered,true)
  assert(on.total>=4&&on.kinds.length===on.total&&on.kinds.every(k=>k==='post'))
  assert.deepEqual([off.rendered,off.total,off.kinds],[false,0,[]])
})

test('old room clients cannot knock down an invisible gate for a bike, but real street hits still sync',()=>{
  const pole=sites.find(s=>s.kind==='post'&&Math.abs(s.x-120)<2&&s.z===27)
  const lamp=sites.find(s=>s.kind==='lamp')
  function relay(site,ride){
    const state=new StreetState(),row=[site.id,0,-21]
    const car={x:site.x,z:site.z,altitude:site.y,mx:0,mz:-21,prototype:ride}
    return state.receive([row],car,2,{})
  }
  assert.equal(relay(pole,bike),undefined)
  assert.deepEqual(relay(pole,0),[[pole.id,0,-21]])
  assert.deepEqual(relay(lamp,bike),[[lamp.id,0,-21]])
})
