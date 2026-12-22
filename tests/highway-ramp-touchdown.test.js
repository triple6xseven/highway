import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {arcadeHeight} from '../src/arcade-track.js'
import {chooseDrive} from '../src/physics/session.js'
import {ruleset,sportRuleset,stepSeconds as dt} from '../src/physics/version.js'

const archived=sportRuleset+'-contact2'
function approach(version,threshold,altitudeAtLip){
  const g=new Arcade(23,0,{seat:0,traffic:false})
  assert(chooseDrive(g,'sport'))
  g.surface.version=version
  const p=g.player,r=g.ramps[0],s=r.s-threshold
  const z=arcadeHeight(r.s)+r.height+altitudeAtLip+12*threshold/65
  Object.assign(p,{s,x:r.x,v:65,airV:-12,altitude:z,airY:z-arcadeHeight(s),flight:.35,airborne:true})
  return {g,p,r,z}
}

test('air above the lip with no deck left to hit is not a second jump',()=>{
  const past=approach(archived,.05,.03),now=approach(ruleset,.05,.03)
  past.g.step(dt,{throttle:.7})
  now.g.step(dt,{throttle:.7})
  assert(past.p.flight===0&&past.p.airV>1,'legacy lip restarts flight without a landing')
  assert(now.p.airborne&&now.p.s>now.r.s&&now.p.flight>.35)
  assert.equal(now.p.s,past.p.s)
  assert.equal(now.p.v,past.p.v)
  assert.equal(now.p.airV,-12.175)
  assert(Math.abs(now.p.altitude-(now.z+(-12-.5*21*dt)*dt))<1e-12)
  const landings=[]
  for(let i=0;i<80;i++){
    const up=now.p.airborne
    now.g.step(dt,{throttle:.7})
    if(up&&!now.p.airborne)landings.push(i)
  }
  assert.equal(landings.length,1)
  assert.equal(now.p.landings,1)
})

test('below an overlapping deck stays ballistic; a real descent onto the same lip compresses the suspension',()=>{
  const bore=approach(ruleset,.05,-.2)
  bore.g.step(dt,{throttle:.7})
  assert(bore.p.airborne&&bore.p.airV< -12)
  assert(bore.p.altitude<bore.z-.10,'no upward snap from under the deck')
  const road=approach(ruleset,.4,-.05),prior=approach(archived,.4,-.05)
  road.g.step(dt,{throttle:.7});prior.g.step(dt,{throttle:.7})
  assert(road.p.airborne&&road.p.flight>0&&road.p.flight<dt)
  assert(road.p.dynamics.touchSpeed>12&&road.p.dynamics.touchSpeed<15)
  assert(prior.p.dynamics.touchSpeed===0)
  assert(road.p.v>60&&road.p.v<prior.p.v)
  assert.equal(prior.p.s,road.p.s)
  assert.equal(road.p.landings,prior.p.landings,'a true deck handoff retains the original award count')
})

test('a descent onto the middle of the deck actually loads the springs next tick',()=>{
  const now=approach(ruleset,.9,-.05),past=approach(archived,.9,-.05)
  for(const s of [now,past]){
    s.p.altitude-=.065
    s.p.airY-=.065
    s.g.step(dt,{throttle:.7})
    assert(s.p.s<s.r.s&&!s.p.airborne)
  }
  assert(now.p.dynamics.preLanding>12)
  assert(past.p.dynamics.preLanding<6)
  for(const s of [now,past])s.g.step(dt,{throttle:.7})
  assert(now.p.dynamics.deflection<past.p.dynamics.deflection-.014)
  assert.equal(now.p.dynamics.preLanding,0,'compress once, no duplicate impact on the next launch')
})

test('a natural crest arc clears generated ramp two without an artificial second launch',()=>{
  const results=[]
  for(const version of [archived,archived+'-body2',ruleset]){
    const g=new Arcade(23,0,{seat:0,traffic:false})
    assert(chooseDrive(g,'sport'));g.surface.version=version
    const p=g.player,s=2890/7
    Object.assign(p,{s,x:0,v:73.1,altitude:arcadeHeight(s)})
    let crests=0,restarts=0
    for(let i=0;i<270;i++){
      const flying=p.airborne,flight=p.flight
      g.step(dt,{throttle:.7})
      if(p.airborne&&(!flying))crests++
      if(flying&&p.airborne&&p.flight<flight-.001)restarts++
      // A new physical crest farther down the ribbon is not a relaunch
      // on this lip. Stop once the tested crest arc really ended.
      if(flying&&!p.airborne)break
    }
    assert.equal(crests,1);assert.equal(g.hits,0)
    results.push([restarts,p.landings])
  }
  assert.deepEqual(results,[[1,0],[0,1],[0,1]])
})
