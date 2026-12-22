import test from 'node:test'
import assert from 'node:assert/strict'
import {burnoutContact,burnoutRide} from '../src/burnout-control.js'
import {ruleset,supportRuleset} from '../src/physics/version.js'
import {Race} from '../src/race.js'
import {Arcade} from '../src/arcade.js'
import {chooseDrive} from '../src/physics/session.js'
import {createKeymap} from '../src/keyboard.js'

test('dedicated pedal overlap is only available to a current casual road car',()=>{
  const base={handling:'sport',surface:{version:ruleset},player:{alive:true},city:true}
  assert(burnoutRide(base))
  for(const g of [new Race(8274),new Arcade(8274)]){
    assert(chooseDrive(g,'sport'));assert.equal(typeof g.updateRamps,'function')
    assert.equal(burnoutRide(g,g instanceof Arcade),g instanceof Arcade,'unmatched competitive Race also has updateRamps')
  }
  for(const block of [{handling:null},{trial:{}},{pass:{}},{ghost:{}},{lesson:{}},{course:{}},
    {match:{}},{openLAN:{}},{lanFallback:true},{companion:{}},{duel:{}},{surface:{version:supportRuleset}},{player:{alive:false}},
    {player:{alive:true,prototype:1}},{player:{alive:true,ridge:4}},{arena:{active:true}},
    {events:{pulse:1}},{events:{slalom:1}},{events:{score:1}},{daily:{status:'running'}},{daily:{status:'ready'}}])
    assert(!burnoutRide({...base,...block}),JSON.stringify(block))
  const p={gear:1,alive:true,dynamics:{longitudinal:0,lateral:0}}
  assert(burnoutContact(p))
  for(const block of [{gear:2},{reverse:true},{airborne:true},{prototype:1},{dynamics:{recovering:1}},
    {dynamics:{longitudinal:0,lateral:8}},{dynamics:{longitudinal:NaN,lateral:0}}])
    assert(!burnoutContact({...p,...block}),JSON.stringify(block))
  assert(!burnoutContact({...p,dynamics:{longitudinal:3,lateral:3}}))
  assert(burnoutContact({...p,dynamics:{longitudinal:3,lateral:3}},true))
})
test('new hold is remappable without stealing existing custom key bindings',()=>{
  const keys=createKeymap({KeyF:'KeyE'})
  assert.equal(keys.code('KeyE'),'KeyF')
  assert.equal(keys.code('KeyF'),'KeyE')
  assert.equal(keys.code('KeyX'),'KeyX')
})
