import test from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../src/race.js'

const dt = 1 / 120
function run(race, seconds, input) {
  for (let i = 0; i < Math.round(seconds / dt); i++) race.step(dt, input)
}

test('a rolling start leaves time to learn before the first necessary dodge', () => {
  for (const seed of [0, 1, 2, 20, 99, 31415]) {
    for (const boost of [false, true]) {
      const race = new Race(seed)
      assert.deepEqual(race.racers.map(car => car.x), [-1.9, -5.7, 1.9, 5.7])
      const start = race.bots.map(bot => bot.x)
      run(race, 10, { boost })
      assert.ok(race.player.alive)
      assert.equal(race.player.x, -1.9)
      assert.ok(race.bots.some((bot, i) => Math.abs(bot.x - start[i]) > 2))
      run(race, 6, { boost })
      assert.equal(race.player.cause, 'traffic')
      assert.ok(race.player.impactSpeed > 40)
    }
  }
})

test('gear shifts, gas, braking and suspension respond to changes in speed', () => {
  const race = new Race()
  const p = race.player
  run(race, 2, { boost: true })
  assert.ok(p.pitch > 0 && p.gear > 1)
  run(race, 4, { boost: true })
  assert.ok(p.gear >= 5 && p.rpm > 6000 && p.v > 52)
  run(race, 1, { brake: true, boost: true })
  assert.ok(p.pitch < 0 && p.brake > 0.99 && p.boost < 0.01)
  run(race, 3, { brake: true })
  assert.ok(p.v >= 24 && p.v < 25 && p.gear < 4)
  assert.ok(p.alive)
})

test('a short steering input moves about one lane and neutral damps body motion', () => {
  for (const direction of [-1, 1]) {
    const race = new Race()
    const p = race.player
    const start = p.x
    run(race, 2)
    run(race, 0.25, { steer: direction })
    assert.ok(p.roll * direction > 0 && p.yaw * direction > 0)
    assert.ok(p.vx * direction > 0 && Math.abs(p.vx) < 5)
    run(race, 0.3, { steer: direction })
    run(race, 1.4)
    assert.ok(Math.abs((p.x - start) - 3.8 * direction) < 0.3)
    assert.ok(Math.abs(p.vx) < 0.01 && Math.abs(p.roll) < 0.001)
    assert.ok(p.alive)
    run(race, 2, { steer: direction })
    assert.equal(p.cause, 'rail')
  }
})

test('a rival hitting from behind cannot knock the player out', () => {
  const race = new Race()
  const bot = race.bots[0]
  Object.assign(bot, { x: race.player.x, s: -4.15, v: 34 })
  race.step(dt)
  assert.ok(race.player.alive)
  assert.equal(bot.cause, 'rival')
})

test('a direct hit on the back of a rival eliminates the player', () => {
  const race = new Race()
  const bot = race.bots[0]
  Object.assign(bot, { x: race.player.x, s: 4.15 })
  race.player.v = 34
  race.step(dt)
  assert.ok(bot.alive)
  assert.equal(race.player.cause, 'rival')
})

test('settlement is deterministic, ranks final distances and preserves the crash frame', () => {
  const race = new Race(987)
  run(race, 3, { steer: -1 })
  assert.equal(race.player.cause, 'rail')
  assert.ok(race.bots.every(car => car.alive))
  const frame = () => [race.time, race.player, race.traffic]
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
  // Follow the open centre lane at every wave, using only real steering inputs.
  for (let tick = 0; tick < 300 / dt && p.alive && p.s < 12000; tick++) {
    const next = race.traffic.find(car => car.s > p.s - 5)
    let target = -1.9
    if (next && next.s < p.s + 44) {
      const wave = race.traffic.filter(car => Math.abs(car.s - next.s) < 13)
      if (wave.some(car => car.x === target)) target = 1.9
      assert.ok(wave.every(car => car.x !== target))
    }
    race.step(dt, { steer: (target - p.x - p.vx * 0.29) * 0.49, boost: true })
    peakCars = Math.max(peakCars, race.traffic.length)
  }
  assert.ok(p.s >= 12000 && p.alive)
  assert.ok(race.bots.every(bot => !bot.alive))
  assert.equal(race.standings()[0], p)
  assert.ok(peakCars >= 10 && peakCars <= 21)
})
