import test from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../src/race.js'

const dt = 1 / 120
function run(race, seconds, input) {
  for (let i = 0; i < Math.round(seconds / dt); i++) race.step(dt, input)
}

test('opening overtake and flying start lead into the first necessary dodge', () => {
  for (const seed of [0, 1, 2, 20, 99, 31415]) {
    for (const variant of [0, 1, 2]) {
      for (const input of [{}, { boost: true }, { boost: true, nitro: true }]) {
        const race = new Race(seed, variant)
        assert.deepEqual(race.racers.map(car => car.x), [-1.9, -5.7, 1.9, 5.7])
        assert.equal(race.player.v, 31.5)
        run(race, 4, input)
        assert.ok(race.player.alive)
        assert.equal(race.player.x, -1.9)
        assert.equal(race.player.landings, 1)
        assert.ok(race.player.passes >= 1)
        if (!input.boost) {
          run(race, 2, input)
          assert.ok(race.player.alive)
        }
        run(race, 4, input)
        assert.equal(race.player.cause, 'traffic')
        assert.ok(race.player.impactSpeed > 40)
      }
    }
  }
})

test('gear shifts, gas, braking and suspension respond to changes in speed', () => {
  const race = new Race()
  const p = race.player
  run(race, 2, { boost: true })
  assert.ok(p.pitch > 0 && p.gear > 1)
  run(race, 2, { boost: true })
  assert.ok(p.gear >= 5 && p.rpm > 6000 && p.v > 52)
  run(race, 1, { brake: true, boost: true })
  assert.ok(p.pitch < 0 && p.brake > 0.99 && p.boost < 0.01)
  run(race, 3, { brake: true })
  assert.ok(p.v >= 26 && p.v < 27 && p.gear < 4)
  assert.ok(p.alive)
})

test('a short steering input moves about one lane and neutral damps body motion', () => {
  for (const direction of [-1, 1]) {
    const race = new Race()
    const p = race.player
    const start = p.x
    run(race, 0.25, { steer: direction })
    assert.ok(p.roll * direction > 0 && p.yaw * direction > 0)
    assert.ok(p.vx * direction > 0 && Math.abs(p.vx) < 5)
    run(race, 0.25, { steer: direction })
    run(race, 1.3)
    assert.ok(Math.abs((p.x - start) - 3.8 * direction) < 0.3)
    assert.ok(Math.abs(p.vx) < 0.01 && Math.abs(p.roll) < 0.001)
    assert.ok(p.alive)
    if (direction === -1) {
      run(race, 2, { steer: direction })
      assert.equal(p.cause, 'rail')
    }
  }
})

test('a rival hitting from behind cannot knock the player out', () => {
  const race = new Race()
  const bot = race.bots[0]
  Object.assign(bot, { x: race.player.x, s: -4.15, v: 44 })
  race.step(dt)
  assert.ok(race.player.alive)
  assert.equal(bot.cause, 'rival')
})

test('a direct hit on the back of a rival eliminates the player', () => {
  const race = new Race()
  const bot = race.bots[0]
  Object.assign(bot, { x: race.player.x, s: 4.15 })
  race.player.v = 44
  race.step(dt)
  assert.ok(bot.alive)
  assert.equal(race.player.cause, 'rival')
})

test('settlement is deterministic, ranks final distances and preserves the crash frame', () => {
  const race = new Race(987)
  run(race, 3, { steer: -1 })
  assert.equal(race.player.cause, 'rail')
  assert.ok(race.bots.every(car => car.alive))
  const frame = () => [race.time, race.player, race.traffic, race.ramps]
  const before = structuredClone(frame())
  const standings = race.finish()
  assert.equal(standings.length, 4)
  assert.ok(standings.every((car, i) => !car.alive && (!i || car.s <= standings[i - 1].s)))
  assert.equal(standings.at(-1), race.player)
  race.step(dt)
  assert.deepEqual(frame(), before)
  assert.deepEqual(race.finish(), standings)
  const replay = new Race(987)
  run(replay, 3, { steer: -1 })
  assert.deepEqual(replay.finish(), standings)
})

test('the player can keep racing after all bots crash, with bounded traffic', () => {
  const race = new Race(3)
  const p = race.player
  let peakCars = 0
  let target = -1.9
  // Follow the open centre lane at every wave, using only real steering inputs.
  for (let tick = 0; tick < 300 / dt && p.alive && p.s < 12000; tick++) {
    const next = race.traffic.find(car => car.s > p.s - 5)
    if (next && next.s < p.s + 65) {
      const wave = race.traffic.filter(car => Math.abs(car.s - next.s) < 13)
      if (wave.some(car => car.x === target)) target *= -1
      assert.ok(wave.every(car => car.x !== target))
    }
    race.step(dt, { steer: (target - p.x - p.vx * 0.15) * 0.65, boost: true })
    peakCars = Math.max(peakCars, race.traffic.length)
    assert.ok(race.ramps.length <= 4)
  }
  assert.ok(p.s >= 12000 && p.alive)
  assert.ok(race.bots.every(bot => !bot.alive))
  assert.equal(race.standings()[0], p)
  assert.ok(p.landings >= 20)
  assert.ok(p.passes >= 100)
  assert.ok(peakCars >= 10 && peakCars <= 21)
})

test('nitro spends the tank, coasts cleanly when empty, then refills and re-engages', () => {
  const race = new Race(18)
  const p = race.player
  assert.equal(p.tank, 1)
  run(race, 1, { nitro: true })
  assert.ok(p.nitro > .99 && p.tank > .69 && p.tank < .70)
  run(race, 2.8, { nitro: true })
  assert.equal(p.tank, 0)
  assert.ok(p.v > 76 && p.nitro < .25)
  run(race, .12)
  assert.ok(p.tank > .009)
  run(race, dt, { nitro: true })
  assert.ok(p.nitro > .15)
  run(race, .65, { nitro: true, brake: true, steer: 1 })
  assert.ok(Number.isFinite(p.x) && p.nitro < .01 && p.tank > .05)
})

test('clean passes grant charge once and near misses give a larger reward', () => {
  for (const [gap, earned] of [[2.3, .22], [3.8, .06], [1.7, 0]]) {
    const race = new Race(1)
    const p = race.player
    p.tank = .2
    Object.assign(race.traffic[0], { x: p.x + gap, origin: 5 })
    run(race, 1)
    if (!earned) {
      assert.equal(p.cause, 'traffic')
      assert.equal(p.passes, 0)
    } else {
      assert.equal(p.passes, 1)
      assert.equal(p.closePasses, gap < 2.88 ? 1 : 0)
      assert.ok(Math.abs(p.tank - (.2 + 1 / 12 + earned)) < .00001)
    }
  }
})

test('tuner turns fastest and muscle accelerates hardest', () => {
  const cars = [0, 1, 2].map(variant => {
    const race = new Race(8, variant)
    run(race, .4, { boost: true, steer: 1 })
    return race.player
  })
  const [balanced, tuner, muscle] = cars
  assert.ok(tuner.vx > balanced.vx && balanced.vx > muscle.vx)
  assert.ok(muscle.v > tuner.v && muscle.v > balanced.v)
})

test('the opening ramp clears traffic at the apex and lands level', () => {
  const race = new Race(16)
  const p = race.player
  const intro = race.ramps.find(r => !r.truck)
  assert.equal(intro.s, 120)
  assert.equal(intro.length, 9)
  run(race, 3)
  assert.ok(p.airborne && p.airPitch > 0)
  const traffic = race.traffic.find(c => c.s > p.s)
  Object.assign(traffic, { origin: p.s - race.time * traffic.v + 11, x: p.x })
  run(race, .37)
  assert.ok(p.alive && p.airborne && p.airY > 3.6)
  run(race, 1.1)
  assert.ok(p.alive && !p.airborne && p.landings === 1 && p.airY === 0)
  assert.ok(Math.abs(p.airPitch) < .001)
})

test('a moving truck launches from the open lane at low and high speed', () => {
  for (const input of [{ brake: true }, { nitro: true, boost: true }]) {
    const race = new Race(12)
    const p = race.player
    const truck = race.ramps.find(r => r.truck)
    assert.equal(truck.length, 12)
    assert.equal(truck.v, 19.5)
    Object.assign(p, { x: truck.x, s: truck.s - 12, v: input.brake ? 26.5 : 76 })
    let launched = false
    for (let i = 0; i < 400 && !p.landings; i++) {
      race.step(dt, input)
      if (p.airborne) launched = true
    }
    assert.ok(launched && p.alive && p.landings === 1)
    assert.ok(p.s > truck.s + 5)
    run(race, .4, input)
    assert.ok(p.alive)
  }
})
