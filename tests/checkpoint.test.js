import test from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../src/race.js'
import { Drift } from '../src/drift.js'
import { Arcade,builds } from '../src/arcade.js'
import { checkpoint, restoreCheckpoint } from '../src/checkpoint.js'

const dt = 1 / 120

function resume(source) {
  const extra = { combo: 4, flow: .752, world: 'crown', style: { stripe: true, colors: [1, 3] } }
  const json = checkpoint(source, extra)
  assert(json.length > 0 && json.length < 16384)
  const result = restoreCheckpoint(json)
  assert.ok(result)
  assert.deepEqual(result.extra, extra)
  assert.deepEqual(result.race, source)
  assert.notEqual(result.race.player, source.player)
  return result.race
}

function checkViews(race) {
  assert.equal(race.racers[0], race.player)
  race.bots.forEach((bot, i) => assert.equal(race.racers[i + 1], bot))
  assert.equal(race.traffic, race.roads[0].cars)
  const ramps = [...race.fixed, ...race.roads[0].trucks]
  assert.equal(ramps.length, race.ramps.length)
  ramps.forEach((ramp, i) => assert.equal(race.ramps[i], ramp))
  for (const road of race.roads) assert.equal(typeof road.update, 'function')
}

test('a solo highway checkpoint preserves the opening jump and the next traffic windows', () => {
  for (const variant of [0, 1, 2, 3, 4]) {
    const source = new Race(0xffffffff, variant)
    source.match = null
    for (let i = 0; i < 460 && !source.player.airborne; i++) {
      source.step(dt, { nitro: true, boost: true })
    }
    assert(source.player.airborne)
    const copy = resume(source)
    checkViews(copy)
    for (let i = 0; i < 800 && source.player.alive; i++) {
      const input = { boost: i < 135, brake: i >= 135 && i < 250 }
      source.step(dt, input)
      copy.step(dt, input)
      if (i % 90 === 0) assert.deepEqual(copy, source)
    }
    assert.deepEqual(copy, source)
    checkViews(copy)
    assert.deepEqual(copy.finish(), source.finish())
  }
})

test('traffic generation stays deterministic through multiple saves and eliminated rivals', () => {
  const source = new Race(3)
  const p = source.player
  let target = -1.9, copy = resume(source)
  for (let i = 0; i < 24000 && p.alive && p.s < 12000; i++) {
    const next = source.traffic.find(car => car.s > p.s - 5)
    if (next && next.s < p.s + 65 &&
        source.traffic.some(car => car.x === target && Math.abs(car.s - next.s) < 13)) target *= -1
    const input = { steer: (target - p.x - p.vx * .15) * .65, boost: true }
    source.step(dt, input)
    copy.step(dt, input)
    if (i % 1417 === 0) {
      assert.deepEqual(copy, source)
      copy = resume(copy)
      checkViews(copy)
    }
  }
  assert(p.alive && p.s > 9000 && source.bots.every(bot => !bot.alive))
  assert.deepEqual(copy, source)
})

test('drift preserves an active chain, direction transfers and rebounds', () => {
  for (const variant of [0, 1, 2, 3, 4]) {
    const source = new Drift(801, variant)
    for (let i = 0; i < 43; i++) source.step(dt, { steer: .95, nitro: true })
    assert(source.drifting && source.score > 0)
    let copy = resume(source)
    for (let i = 0; i < 1850; i++) {
      const input = { steer: i < 70 ? -.95 : .85, nitro: i < 70, boost: i > 76 }
      source.step(dt, input)
      copy.step(dt, input)
      if (i % 180 === 0) copy = resume(copy)
      if (i % 30 === 0) assert.deepEqual(copy, source)
    }
    assert(copy.hits > 0 && copy.switches > 0)
    assert.deepEqual(copy, source)
  }
})

test('Arcade resumes on a jump, during a combo, at impact and after stopping in an outside lane', () => {
  const causes = new Set()
  for (const variant of [0, 1, 2, 3, 4]) {
    const source = new Arcade(11, variant)
    source.match = null
    const p = source.player
    let copy = resume(source)
    function advance(input, until) {
      for (let i = 0; i < 1200 && !until(); i++) {
        source.step(dt, input)
        copy.step(dt, input)
      }
      assert.ok(until())
      assert.deepEqual(copy, source)
      copy = resume(copy)
    }
    advance({ nitro: true }, () => p.airborne && p.airY > 1.5)
    advance({ nitro: true }, () => p.landings > 0 && source.combo > 0)
    advance({ boost: true, steer: 1 }, () => p.hits > 0)
    assert.ok(p.invulnerable > 0 && p.impact > 0 && p.x > 9)
    causes.add(p.cause)
    advance({ brake: true }, () => p.v === 0)
    advance({}, () => source.time >= 15)
    advance({ boost: true, steer: -.5 }, () => p.v > 22)
  }
  assert.deepEqual(causes, new Set(['rail', 'traffic']))
})

test('Arcade rejects corrupted traffic slots, ramp cursors, geometry and awards', () => {
  const json = checkpoint(new Arcade(74))
  for (const mutate of [
    s => { s.nextRamp = -1e9 },
    s => { s.traffic[8].id = 0 },
    s => { s.traffic[3].lane = 7 },
    s => s.traffic.pop(),
    s => { s.ramps[0].length = 0 },
    s => { s.lastMove = 'invalid' },
    s => { s.player.cause = 'rival' }
  ]) {
    const snapshot = JSON.parse(json)
    mutate(snapshot.state)
    assert.equal(restoreCheckpoint(JSON.stringify(snapshot)), null)
  }
})

test('network matches and eliminated players never produce resumable saves', () => {
  assert.equal(checkpoint(new Race(23, 1, { seat: 1, lives: 3, traffic: true })), '')
  const drift = new Drift()
  drift.match = { id: 8 }
  assert.equal(checkpoint(drift), '')
  const race = new Race()
  for (let i = 0; i < 1200; i++) race.step(dt)
  assert(!race.player.alive)
  assert.equal(checkpoint(race), '')
})

test('invalid, oversized or incompatible data cannot overwrite simulation prototypes', () => {
  const json = checkpoint(new Race(110))
  for (const invalid of ['', null, undefined, '{}', 'true', '[]', json.slice(0, -2), json + ' '.repeat(65536)]) {
    assert.equal(restoreCheckpoint(invalid), null)
  }
  for (const mutate of [
    v => v.version++,
    v => { v.mode = 'other' },
    v => { v.state.player.alive = false },
    v => { v.state.player.variant = builds.length },
    v => { v.state.bots[0].lane = 4 },
    v => { v.state.roads[1].next = -1e20 },
    v => { v.state.roads[0].cars[0].s = '0' },
    v => { v.state.roads[2].spawn = null },
    v => { delete v.state.player.rpm },
    v => { v.state.step = 3 },
    v => { v.extra.nested = JSON.parse('{"__proto__":{"badCheckpoint":true}}') },
    v => { v.state.player.constructor = { prototype: { badCheckpoint: true } } }
  ]) {
    const data = JSON.parse(json)
    mutate(data)
    assert.equal(restoreCheckpoint(JSON.stringify(data)), null)
  }
  assert.equal({}.badCheckpoint, undefined)
  assert.equal(typeof new Race().step, 'function')
})

test('solo checkpoints do not persist a camera hold, including older menu-written saves', () => {
  for (const Simulation of [Race, Drift, Arcade]) {
    const ride = new Simulation(29)
    for (const rear of [false, true]) {
      ride.lookBack = rear // live main screen transition and mirror input
      const record = JSON.parse(checkpoint(ride))
      assert.equal(Object.hasOwn(record.state, 'lookBack'), false)
      const current = restoreCheckpoint(JSON.stringify(record))
      assert.ok(current)
      record.state.lookBack = rear // previously persisted by the live UI
      const prior = restoreCheckpoint(JSON.stringify(record))
      assert.deepEqual(prior, current)
      assert.equal(Object.hasOwn(prior.race, 'lookBack'), false)

      record.state.lookBack = 'false'
      assert.equal(restoreCheckpoint(JSON.stringify(record)), null)
      record.state.lookBack = rear
      record.state.unknownView = true
      assert.equal(restoreCheckpoint(JSON.stringify(record)), null)
    }
  }
})
