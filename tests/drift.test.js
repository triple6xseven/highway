import test from 'node:test'
import assert from 'node:assert/strict'
import { Drift } from '../src/drift.js'
import { curvatureAt, courseLength } from '../src/drift-track.js'

const dt = 1/120
function step(race, ticks, input) {
  for (let i=0; i<ticks; i++) race.step(dt,input)
}

test('rolling start leaves three seconds to read the first bend without steering for the player', () => {
  for (let variant=0;variant<3;variant++) {
    const race = new Drift(43,variant)
    const p = race.player
    assert.ok(p.v*3.6 >= 75 && p.v*3.6 <= 85)
    step(race,360)
    assert.equal(race.hits,0)
    assert.ok(p.x < -.5 && p.x > -3)
    assert.ok(Math.abs(p.v*3.6-85)<2)
    assert.equal(race.curvature,curvatureAt(p.s))
    step(race,120*15)
    assert.ok(race.hits>0)
    assert.equal(race.score,0)
    assert.equal(race.bestChain,0)
    assert.equal(p.alive,true)
    const full = new Drift(43,variant)
    step(full,360,{boost:true})
    assert.equal(full.hits,0)
    assert.ok(full.player.v*3.6>120)
    step(full,120,{brake:true})
    assert.ok(full.player.brake>.98 && full.player.v*3.6<105)
  }
})

test('handbrake initiates rear slip, power sustains it and steering into the slide catches it', () => {
  for (let variant=0;variant<3;variant++) {
    const lift = new Drift(3,variant)
    const gas = new Drift(3,variant)
    const catchSlide = new Drift(3,variant)
    for (const race of [lift,gas,catchSlide]) {
      step(race,39,{steer:.46,nitro:true})
      const p=race.player
      assert.equal(p.nitro,0)
      assert.ok(p.brake>.97 && p.handbrake>.97)
      assert.ok(p.slip>.35 && p.rearGrip<.3)
      assert.ok(Math.abs(p.yaw-p.heading-p.slip)<1e-10)
    }
    step(lift,42)
    step(gas,42,{boost:true})
    step(catchSlide,42,{steer:-.51})
    assert.ok(gas.player.slip > lift.player.slip+.1)
    assert.ok(lift.player.steer < 0 && lift.player.slip>.18)
    assert.ok(Math.abs(catchSlide.player.slip)<.08)
    assert.ok(lift.drifting && lift.score>0)
    step(lift,300)
    assert.ok(Math.abs(lift.player.slip)<.02 && lift.player.rearGrip>.98)
    assert.equal(lift.drifting,false)
    assert.equal(lift.chain,0)
    assert.ok(lift.score>=lift.bestChain && lift.bestChain>0)
  }
})

test('guardrails end the current chain, leave lifetime points intact and decay the impact pulse', () => {
  const race = new Drift(278,1)
  const p = race.player
  let before = 0, speed = 0
  for (let tick=0;tick<240 && !race.hits;tick++) {
    before=race.score
    speed=p.v
    race.step(dt,{steer:1})
  }
  assert.equal(race.hits,1)
  assert.ok(before>0)
  assert.equal(race.score,before)
  assert.equal(race.chain,0)
  assert.equal(race.multiplier,1)
  assert.ok(p.impact>0 && p.impact<=1 && p.v<speed)
  const s=p.s
  step(race,43)
  assert.equal(p.impact,0)
  assert.ok(p.s>s && p.alive && p.vx<0)
  assert.equal(race.hits,1)
})

test('a deliberate left-right transfer earns a link but brake lock alone earns nothing', () => {
  const race=new Drift(4)
  step(race,43,{steer:.95,nitro:true})
  const first=race.score
  assert.ok(first>0 && race.drifting)
  step(race,70,{steer:-.95,nitro:true})
  assert.equal(race.switches,1)
  assert.equal(race.multiplier,2)
  assert.ok(race.player.slip<0 && race.chain>first)
  const locked=new Drift(4)
  step(locked,500,{nitro:true,boost:true})
  assert.equal(locked.score,0)
  assert.equal(locked.switches,0)
})

for (const [variant,name] of ['Veloce','Kaido','Riot'].entries()) {
  test(name+' scores a clean Switchback lap at 30 and 60 Hz steering input rates', () => {
    for (const hz of [30,60]) {
      const race=new Drift(7,variant)
      const p=race.player
      let best=0
      // This test pilot sees the approaching bend and the car's lateral
      // velocity. It can only steer and press pedals via the same inputs.
      for (let frame=0;frame<80*hz && p.s<courseLength;frame++) {
        const k=curvatureAt(p.s+p.v*.14)
        const steer=.88*p.v*k-.119*p.x-.107*p.vx
        const nitro=Math.abs(k)>.011 && (frame/hz)%2.4<.25
        const points=race.score
        step(race,120/hz,{steer,boost:p.v<29,nitro})
        assert.ok(race.score>=points && race.bestChain>=best)
        best=race.bestChain
        assert.ok(Math.abs(p.steer)<=1 && Math.abs(p.x)<4)
        assert.ok(Number.isInteger(race.score) && race.multiplier>=1 && race.multiplier<=5)
      }
      assert.ok(p.s>=courseLength && p.alive)
      assert.equal(race.hits,0)
      assert.ok(race.score>1000 && best>300 && race.switches>=1)
      assert.equal(race.curvature,curvatureAt(p.s))
    }
  })
}
