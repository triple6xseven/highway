import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {climbs} from '../src/city/climbs.js'
import {Drift} from '../src/drift.js'
import {handlingFor,loadDriveProfile,quickRules,selectHandling} from '../src/drive-profile.js'
import {startPass} from '../src/touge-run.js'

function openPass(saved,event='practice',direction=1){
  const drive=new Drift(17,0)
  assert(startPass(drive,event,direction,{preset:handlingFor(saved,-4),index:4}))
  assert.equal(drive.course.direction,direction)
  return drive
}

for(const [label,profile,expected] of [
  ['current Pro', {handling:'pro'}, 'pro'],
  ['legacy City Pro', {cityHandling:'pro'}, 'pro'],
  ['current Sport with an older Pro fallback', {handling:'sport',freeHandling:'pro'}, 'sport'],
  ['already Classic with remembered Pro', {handling:'classic',freeHandling:'pro'}, 'pro']
])test(`Classic retains ${label} on free-steering routes`,()=>{
  const saved={...profile,mountainPass:4,passDirection:-1}
  loadDriveProfile(saved)
  selectHandling(saved,'classic')
  // Use the ordinary serialized preference shape and re-enter Classic.
  const reloaded=JSON.parse(JSON.stringify(saved))
  loadDriveProfile(reloaded)
  selectHandling(reloaded,'classic')
  assert.equal(handlingFor(reloaded,1000),'classic')
  assert.equal(new City(17,0,handlingFor(reloaded,-5)).handling,expected)
  assert.equal(openPass(reloaded,'practice',-1).handling,expected)
  assert.equal(quickRules(reloaded,-4).physics,expected)
  assert.equal(quickRules(reloaded,-5).physics,'personal')
})

for(const [flag,preset] of [['adrenaline','adrenaline'],['cityDownhill','downhill']]){
  test(`${preset} remains City-only across a connected ridge and standalone Downhill`,()=>{
    const saved={handling:'pro',[flag]:true}
    loadDriveProfile(saved)
    selectHandling(saved,'classic')
    const before={...saved}
    const city=new City(17,0,handlingFor(saved,-5)), dynamics=city.player.dynamics
    assert.equal(city.handling,preset)
    const gate=climbs[9]
    assert(city.startRidge(gate,1))
    assert.equal(city.player.ridge,gate.pose)
    assert.equal(city.surface.preset,preset)
    assert(city.travel('glass'))
    assert.equal(city.player.ridge,0)
    assert.equal(city.player.dynamics,dynamics)
    assert.equal(city.surface.preset,preset)
    assert.equal(openPass(saved).handling,'pro')
    assert.equal(openPass(saved,'attack').handling,'sport')
    assert.equal(openPass(saved,'slide').handling,'sport')
    assert.equal(new City(17,0,handlingFor(saved,-5)).handling,preset)
    assert.deepEqual(saved,before)
  })
}
