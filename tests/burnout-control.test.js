import test from 'node:test'
import assert from 'node:assert/strict'
import {burnoutContact,burnoutRide,manualDonutRide} from '../src/burnout-control.js'
import {ruleset,supportRuleset} from '../src/physics/version.js'
import {Race} from '../src/race.js'
import {Arcade} from '../src/arcade.js'
import {Drift} from '../src/drift.js'
import {City} from '../src/city/drive.js'
import {startPass} from '../src/touge-run.js'
import {MountainMatch} from '../src/tandem.js'
import {chooseDrive} from '../src/physics/session.js'
import {createKeymap} from '../src/keyboard.js'

test('dedicated pedal overlap follows the actual driven axle preset in every live road mode',()=>{
  const base={handling:'sport',surface:{version:ruleset},player:{alive:true},city:true}
  assert(burnoutRide(base))
  for(const g of [new Race(8274),new Arcade(8274),new Drift(8274)]){
    for(const preset of ['sport','pro','noobies']){
      assert(chooseDrive(g,preset))
      assert(burnoutRide(g),g.constructor.name+' '+preset)
      assert.equal(!!manualDonutRide(g,g instanceof Arcade),g instanceof Arcade)
    }
  }
  for(const preset of ['sport','pro','noobies','adrenaline','downhill']){
    const g=new City(8274,31,preset)
    assert(burnoutRide(g),preset)
  }
  for(const direction of [-1,1])for(const event of ['practice','attack']){
    const g=new Drift(8274,31)
    assert(startPass(g,event,direction,{preset:'pro'}))
    assert(burnoutRide(g),event+' '+direction)
    assert(!manualDonutRide(g))
  }
  // Online guest permission is the real selected setup, not the host
  // preference. Choosing a locked preset must not be a side effect of a hold.
  for(const direction of [-1,1])for(const physics of ['sport','pro','noobies']){
    const g=new Drift(8274,31)
    const match=new MountainMatch(8274,{length:-4,direction,physics,challenge:false},false,{variant:2},0,()=>true,()=>{})
    match.setup(g)
    assert.equal(g.handling,physics)
    assert(burnoutRide(g),physics)
    match.waiting=true;assert(!burnoutRide(g))
    match.waiting=false;assert(burnoutRide(g))
    match.localAway=true;assert(!burnoutRide(g))
    assert.equal(g.handling,physics)
  }
  for(const mode of [{trial:{}},{pass:{}},{ghost:{}},{lesson:{}},{course:{}},
    {match:{host:false,rules:{physics:'pro'}}},{openLAN:{host:false}},{lanFallback:true},{companion:{}},{duel:{}},
    {player:{alive:true,ridge:4}},{arena:{active:true}},{events:{pulse:1}},{events:{slalom:1}},
    {events:{score:1}},{daily:{status:'running'}},{daily:{status:'ready'}}]){
    assert(burnoutRide({...base,...mode}),JSON.stringify(mode))
    assert(!manualDonutRide({...base,...mode}),JSON.stringify(mode))
  }
  for(const block of [{handling:null},{handling:'classic'},{handling:'anything'},{surface:{version:supportRuleset}},
    {surface:{version:ruleset+'unknown'}},{player:{alive:false}},{player:{alive:true,prototype:1}},
    {worldReplay:true},{cinematic:true},{pass:{finished:true}},{lesson:{complete:true}},{lesson:{failed:true}},
    {match:{localAway:true}},{match:{paused:true}},{match:{waiting:true}},{match:{finished:true}},{match:{atLine:true}},
    {match:{mine:{done:true}}}])
    assert(!burnoutRide({...base,...block}),JSON.stringify(block))
  const classic=new Race(8274)
  assert(!burnoutRide(classic),'no arcade fallback replaces Classic physics')
})
test('hold only arms on grounded low-speed contact, never a reversing pass or roof',()=>{
  const p={gear:1,alive:true,dynamics:{longitudinal:0,lateral:0}}
  assert(burnoutContact(p))
  for(const block of [{gear:2},{reverse:true},{reverseSpeed:.02},{airborne:true},{prototype:1},
    {tumbleRoll:1.2},{tumblePitch:-1.2},{dynamics:{recovering:1}},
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
