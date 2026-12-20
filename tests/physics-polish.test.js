import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {startPass} from '../src/touge-run.js'
import {stepSeconds as dt} from '../src/physics/version.js'

const brake=Object.freeze({brake:1})
const gas=Object.freeze({throttle:1})

function staged(event,direction,yaw=.5){
  const game=new Drift(668,0)
  assert(startPass(game,event,direction))
  // Park one metre past the starting line, facing slightly across the road.
  Object.assign(game.player,{s:1,yaw,slip:yaw})
  game.curvature=game.course.curvature(game.player.s)
  return game
}

test('angled practice reverse stops at the start line and can immediately drive forward',()=>{
  for(const direction of [1,-1])for(const side of [1,-1]){
    const game=staged('practice',direction,side*.5)
    const p=game.player
    let reversed=false
    for(let i=0;i<240;i++){
      game.step(dt,{...brake,steer:side*.25})
      reversed ||= p.reverseSpeed>0
      assert(p.s>=0)
    }
    assert(reversed)
    assert.equal(p.s,0)
    assert.equal(p.reverseSpeed,0)
    assert.equal(p.v,0)
    assert(p.x*side<0)
    const x=p.x,yaw=p.yaw
    for(let i=0;i<60;i++)game.step(dt,brake)
    assert.equal(p.s,0)
    assert.equal(p.x,x)
    assert.equal(p.yaw,yaw)
    assert.equal(p.reverseSpeed,0)
    game.step(dt,gas)
    assert.equal(p.reverseSpeed,0)
    assert(p.boost>0)
    // The usual brake/engine response still applies on the uphill start.
    for(let i=0;i<11;i++)game.step(dt,gas)
    assert(p.v>0&&p.s>0)
  }
})

test('reverse never engages in time attacks or hosted/LAN practice',()=>{
  const cases=[staged('attack',1),staged('practice',1),staged('practice',1)]
  cases[1].match={practice:true}
  cases[2].openLAN=true
  for(const game of cases){
    for(let i=0;i<240;i++)game.step(dt,brake)
    assert.equal(game.player.s,1)
    assert.equal(game.player.reverseSpeed||0,0)
    game.step(dt,gas)
    assert(game.player.s>1)
  }
})
