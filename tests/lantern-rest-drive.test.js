import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {mountainRoute,tougeLength} from '../src/mountain-contract.js'
import {startPass,activatePass,stepPass} from '../src/touge-run.js'
import {followRoad} from './pilot.js'

test('Lantern Rest can be driven entirely in either direction at an easy or brisk pace',()=>{
  const route=mountainRoute(12)
  assert.equal(route.name,'Lantern Rest')
  assert.equal(route.shared,false)
  for(const direction of [1,-1])for(const target of [16,24,29]){
    const race=new Drift(321,0)
    const label='direction '+direction+', target '+target+' m/s'
    assert(startPass(race,'practice',direction,{index:route.index,preset:'sport'}),label)
    let offset=0,grade=0,flight=0
    for(let i=0;i<120*220&&race.player.s<tougeLength;i++){
      const command=followRoad(race,race.course.curvature,target)
      activatePass(race,command)
      race.step(1/120,command)
      stepPass(race)
      offset=Math.max(offset,Math.abs(race.player.x))
      grade=Math.max(grade,Math.abs(race.course.grade(race.player.s)))
      flight+=Number(race.player.airborne)
    }
    assert(race.player.s>=tougeLength,label+' reaches the end')
    assert.equal(race.hits,0,label+' untouched rails')
    assert.equal(flight,0,label+' no surprise launch')
    assert(offset<4.2&&grade<.073,label+' bounded lateral offset and slope')
  }
})
