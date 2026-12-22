import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {arcadeHeight} from '../src/arcade-track.js'
import {chooseDrive} from '../src/physics/session.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {resetRoadCar} from '../src/ride-contact.js'
import {SplitGame} from '../src/split-game.js'

// Stand on the left ramp, with enough of the chassis on the right of the
// centre line that the actual Recover action selects the +1.9 m lane.
for(const [x,stay] of [[.30,false],[-.30,true]])test('Highway recovery onto '+(stay?'the ramp':'bare asphalt')+' samples the destination deck rather than the old flight',()=>{
  const g=new Arcade(37,31),p=g.player;assert(chooseDrive(g,'pro'))
  const ramp=g.ramps[0];Object.assign(p,{s:ramp.s-4,x,v:8});g.step(dt,{throttle:.6})
  assert.equal(p.airborne,false);assert(p.airY>.6&&p.airPitch>.12)
  const {s,landings}=p,{score,time}=g
  resetRoadCar(g)
  const deck=stay?ramp.height*(1+(s-ramp.s)/ramp.length):0
  assert(Math.abs(p.airY-deck)<1e-10)
  assert.equal(p.airborne,false);assert.equal(p.airV,0);assert.equal(p.flight,0)
  assert.equal(p.altitude,arcadeHeight(s)+deck);assert.equal(g.score,score);assert.equal(g.time,time)
  assert.equal(p.s,s);assert.equal(p.v,0);assert.equal(p.x,stay?-1.9:1.9)
  assert.equal(p.airPitch,stay?Math.atan2(ramp.height,ramp.length):0)
  for(let i=0;i<36;i++){g.step(dt,{});assert.equal(p.airborne,false)}
  assert.equal(p.landings,landings);assert.equal(g.warps,1)
})

test('split-screen passenger recovery during a jump lands only that seat',()=>{
  const split=new SplitGame('highway',0,[{variant:0},{variant:31}],{handling:'sport',weather:'clear'},37)
  const [a,b]=split.games,ramp=b.ramps.find(({x,s})=>x===1.9&&s===115),p=b.player
  Object.assign(p,{s:ramp.s-ramp.length-.7,x:ramp.x,v:40})
  for(let i=0;i<100&&!p.airborne;i++)b.step(dt,{throttle:1,boost:true})
  assert(p.airborne&&p.airY>1);for(let i=0;i<12;i++)b.step(dt,{})
  const s=p.s,{landings}=p,other={...a.player},clock=b.time
  split.recover(1)
  assert.equal(p.airborne,false);assert.equal(p.airY,0);assert.equal(p.airV,0);assert.equal(p.flight,0)
  assert.equal(p.altitude,arcadeHeight(s));assert.equal(p.s,s);assert.equal(clock,b.time);assert.deepEqual(a.player,other)
  for(let i=0;i<12;i++)b.step(dt,{})
  assert.equal(p.landings,landings);assert.equal(p.airborne,false);assert.equal(p.invulnerable>0,true)
})
