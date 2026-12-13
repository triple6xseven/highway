import test from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../src/race.js'

const dt = 1 / 120
const duel = (seat, traffic = true, lives = 3, seed = 34) =>
  new Race(seed, 0, { seat, traffic, lives })
function step(race, ticks, input) {
  for (let i = 0; i < ticks; i++) race.step(dt, input)
}
const layout = ({ id, x, s, v }) => ({ id, x, s, v })

test('both seats start abreast on matching launch ramps without local rival simulations', () => {
  for (const traffic of [true, false]) {
    const a = duel(0, traffic), b = duel(1, traffic)
    assert.equal(a.player.x, -1.9)
    assert.equal(b.player.x, 1.9)
    assert.deepEqual(a.ramps, b.ramps)
    assert.deepEqual(a.traffic, b.traffic)
    for (const race of [a, b]) {
      assert.deepEqual(race.bots, [])
      assert.deepEqual(race.racers, [race.player])
      assert.ok(race.ramps.some(r => !r.truck && r.s === 120 && r.x === race.player.x))
      step(race, 480)
      assert.equal(race.player.landings, 1)
      assert.equal(race.player.lives, 3)
      assert.ok(race.player.alive)
    }
  }
})

test('different speeds still produce identical moving obstacles in the shared stretch', () => {
  const a = duel(0), b = duel(1)
  let sharedCars = 0, sharedTrucks = 0
  for (let frame = 0; frame < 5 * 30; frame++) {
    step(a, 4, { boost: true })
    step(b, 4, { brake: true })
    const near = Math.max(a.player.s, b.player.s) - 25
    const far = Math.min(a.player.s, b.player.s) + 300
    const shared = vehicles => vehicles.filter(v => v.s >= near && v.s <= far).map(layout)
    assert.deepEqual(shared(a.traffic), shared(b.traffic))
    assert.deepEqual(shared(a.ramps), shared(b.ramps))
    sharedCars += shared(a.traffic).length
    sharedTrucks += shared(a.ramps).filter(r => r.v > 0).length
  }
  assert.ok(sharedCars > 100 && sharedTrucks > 0)
  assert.ok(a.player.s > b.player.s + 100)
  for (const race of [a, b]) {
    step(race, 1200)
    assert.ok(race.player.s > 550)
    assert.ok(race.ramps.every(r => r.truck))
  }
})

test('traffic-free duels generate mirrored seeded jumps independent of player speed', () => {
  function collect(race, input) {
    const seen = new Map()
    for (let tick = 0; tick < 120 * 180 && race.player.s < 4200; tick += 12) {
      step(race, 12, input)
      assert.equal(race.traffic.length, 0)
      assert.ok(race.ramps.length <= 6)
      for (const ramp of race.ramps) {
        assert.ok(!ramp.truck && ramp.v === 0)
        if (ramp.s < 4200) seen.set(ramp.id, layout(ramp))
      }
    }
    assert.ok(race.player.s >= 4200 && race.player.landings > 5)
    assert.equal(race.player.hits, 0)
    const ramps = [...seen.values()]
    assert.ok(ramps.length >= 38)
    for (let i = 0; i < ramps.length; i += 2) {
      assert.equal(ramps[i].s, ramps[i+1].s)
      assert.equal(ramps[i].x, -ramps[i+1].x)
    }
    return ramps
  }
  const fast = collect(duel(0, false), { boost: true })
  assert.deepEqual(fast, collect(duel(1, false), { brake: true }))
  assert.notDeepEqual(fast, collect(duel(0, false, 3, 812), {}))
})

test('a traffic collision costs speed and one life, and the shield lasts two seconds', () => {
  const race = duel(0)
  const p = race.player
  p.v = 53
  // Two obstacles on the same line. The second intersects during recovery.
  Object.assign(race.traffic[0], { x: p.x, origin: 1 })
  Object.assign(race.traffic[1], { x: p.x, origin: 18 })
  race.step(dt)
  assert.ok(p.alive && p.v < 40 && p.impactSpeed > 50)
  assert.equal(p.hits, 1)
  assert.equal(p.lives, 2)
  assert.equal(p.invulnerable, 2)
  assert.equal(p.impact, 1)
  step(race, 21)
  assert.ok(Math.abs(p.impact - .5) < 1e-8)
  step(race, 21)
  assert.equal(p.impact, 0)
  step(race, 197)
  assert.ok(p.invulnerable > 0 && p.invulnerable <= dt + 1e-8)
  assert.equal(p.hits, 1)
  assert.equal(p.passes, 0)
  assert.equal(p.closePasses, 0)
  race.step(dt)
  assert.equal(p.invulnerable, 0)
})

test('guardrails bounce even while shielded, then the third damaging hit ends the run', () => {
  for (const seat of [0, 1]) {
    const race = duel(seat, false)
    const p = race.player
    const dir = seat ? 1 : -1
    let bounces = 0, lastHit = -2
    for (let tick = 0; tick < 120 * 10 && p.alive; tick++) {
      const hits = p.hits, vx = p.vx
      race.step(dt, { steer: dir })
      if (p.hits !== hits) {
        assert.ok(race.time - lastHit >= 2 - 1e-8)
        assert.equal(p.lives, 3 - p.hits)
        lastHit = race.time
      } else if (p.invulnerable > 0 && vx * dir > 0 && p.vx * dir < 0) {
        bounces++
      }
      assert.ok(Math.abs(p.x) < 7.53)
    }
    assert.ok(bounces > 0)
    assert.ok(!p.alive && p.lives === 0 && p.hits === 3)
    assert.equal(p.cause, 'rail')
    const s = p.s
    step(race, 60)
    assert.equal(p.s, s)
  }
})

test('side contact with a truck cab uses the same life rules as traffic', () => {
  for (const lives of [1, 3]) {
    const race = duel(0, true, lives)
    const p = race.player
    const truck = race.ramps.find(r => r.truck)
    Object.assign(p, { x: truck.x, s: truck.s + 1.3, v: 50 })
    race.step(dt)
    assert.equal(p.lives, lives - 1)
    assert.equal(p.hits, 1)
    assert.equal(p.alive, lives === 3)
    if (lives === 1) {
      assert.equal(p.cause, 'traffic')
      assert.equal(p.v, 0)
    } else {
      step(race, 35)
      assert.equal(p.hits, 1)
      assert.ok(p.invulnerable > 0)
    }
  }
})
