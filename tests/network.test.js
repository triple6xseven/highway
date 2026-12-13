import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Vector3 } from 'three'
import { Duel, matchRules, metric, profile } from '../src/duel.js'
import { Race } from '../src/race.js'
import { courseLength, curvatureAt, driftRibbon, headingAt } from '../src/drift-track.js'

test('profiles keep valid garage choices and trim names by Unicode code point', () => {
  const clean = { nick: 'Ночная 🚘', hero: 2, variant: 1, paint: 4, rim: 3, stripe: true }
  assert.deepEqual(profile({ ...clean, nick: ' \u2067Ноч\nная 🚘\u202e\u0090 ', extra: true }), clean)
  assert.equal(profile({ nick: '1234567890123🚗X' }).nick, '1234567890123🚗')
  const fallback = { nick: 'Driver', hero: 0, variant: 0, paint: 0, rim: 0, stripe: false }
  assert.deepEqual(profile(), fallback)
  assert.deepEqual(profile({ nick: '\0\t', hero: -1, variant: '1', paint: 1.5, rim: 99, stripe: 1 }), fallback)
})

test('only supported modes, distances and lives survive negotiation', () => {
  const defaults = { abyss: false, lives: 3, traffic: true, length: 1000 }
  assert.deepEqual(matchRules(null), defaults)
  assert.deepEqual(matchRules({ abyss: 1, lives: 2, traffic: 0, length: '0' }), defaults)
  for (const length of [-1, 0, 1000, 3000]) {
    const rules = { abyss: true, lives: 1, traffic: false, length }
    assert.deepEqual(matchRules(rules), rules)
  }
  assert.equal(metric(1809.98, true), '1,809 pts')
  assert.equal(metric(1200.34, false), '1,200 m')
})

// Queue real wire payloads so updates can arrive in either order. The callback
// on each device reports a winner relative to that device, then its own score.
function match(length) {
  const rules = matchRules({ length, traffic: false, lives: 1 })
  const results = [[], []], queue = []
  const peers = [0, 1].map(seat => new Duel('run', rules, seat === 0, profile(), 0, packet => {
    queue.push([1 - seat, JSON.parse(JSON.stringify(packet))])
    return true
  }, (...result) => results[seat].push(result)))
  function flush() {
    while (queue.length) {
      const [to, packet] = queue.shift()
      peers[to].receive(packet)
    }
  }
  function drive(seat, time, s, alive = true, score = 0) {
    peers[seat].update({ time, player: { s, alive }, score }, 1 / 60, time * 1000)
    flush()
  }
  function expectResult(winner, home, away) {
    assert.ok(peers.every(peer => peer.finished))
    assert.deepEqual(results, [[[winner, home, away]], [[winner === -1 ? -1 : 1 - winner, away, home]]])
  }
  return { rules, peers, results, flush, drive, expectResult }
}

test('two actual races at 30 and 60 fps agree on the winner and distances', () => {
  const { rules, peers, flush, expectResult } = match(1000)
  const races = peers.map((_, seat) => new Race(477, seat, { seat, ...rules }))
  for (let tick = 1; tick <= 120 * 40 && !peers[0].finished; tick++) {
    for (const [seat, race] of races.entries()) {
      race.step(1 / 120, { boost: seat === 1 })
      const ticks = seat ? 2 : 4
      if (tick % ticks === 0) peers[seat].update(race, ticks / 120, tick * 1000 / 120)
    }
    flush()
  }
  assert.ok(races[0].player.s < 1000 && races[1].player.s >= 1000)
  expectResult(1, peers[0].mine.value, peers[1].mine.value)
})

test('a late photo finish is decided by simulation time and announced only once', () => {
  for (const [time, winner] of [[59.99, 1], [60, -1], [60.01, 0]]) {
    const { drive, peers, results, expectResult } = match(3000)
    drive(1, 59, 2950)
    drive(0, 60, 3001)
    assert.deepEqual(results, [[], []])
    drive(1, time, 3000)
    peers[1].receive({ id: 'run', type: 'result', winner: 0, home: 2, away: 1 })
    drive(0, 61, 3050)
    expectResult(winner, 3001, 3000)
  }
})

test('elimination waits for a pass or a second crash, then ranks by distance', () => {
  for (const survivor of [true, false]) {
    const { drive, results, expectResult } = match(0)
    drive(0, 14, 640, false)
    drive(1, 16, 615)
    assert.deepEqual(results, [[], []])
    drive(1, 17, survivor ? 641 : 638, survivor)
    expectResult(survivor ? 1 : 0, 640, survivor ? 641 : 638)
  }
})

test('a tied crash just below the next metre stays a tie through wire serialization', () => {
  const { drive, expectResult } = match(0)
  drive(0, 13, 523.99998, false)
  drive(1, 13, 523.99998, false)
  expectResult(-1, 523, 523)
})

test('a drift duel freezes the first finisher at one lap and compares points after both laps', () => {
  const { drive, results, expectResult } = match(-1)
  drive(1, 75, courseLength - .1, true, 920)
  drive(0, 76, courseLength + .3, true, 900)
  drive(0, 79, courseLength + 32, true, 1300)
  assert.deepEqual(results, [[], []])
  drive(1, 80, courseLength, true, 1001)
  expectResult(1, 900, 1001)
})

test('stale states and a different race cannot overwrite the current opponent', () => {
  const { peers: [host], drive } = match(1000)
  drive(1, 12, 405)
  const packet = { type: 'state', alive: true, car: { s: 7 } }
  host.receive({ ...packet, id: 'run', time: 11500 })
  host.receive({ ...packet, id: 'other', time: 13000 })
  assert.equal(host.remoteDistance, 405)
  drive(1, 13, 455)
  assert.equal(host.remoteDistance, 455)
})

function close(a, b, tolerance = 1e-8) {
  assert.ok(Math.abs(a - b) < tolerance, a + ' vs ' + b)
}

test('track heading and curvature wrap in both directions and agree through every bend', () => {
  const h = .001
  let left = false, right = false
  for (let s = 0; s <= courseLength; s++) {
    const curve = curvatureAt(s)
    close(headingAt(s - courseLength), headingAt(s))
    close(curvatureAt(s + courseLength * 1000), curve)
    close((headingAt(s + h) - headingAt(s - h)) / (2 * h), curve, 1e-6)
    if (curve < -.01) left = true
    if (curve > .01) right = true
  }
  assert.ok(left && right)
})

test('drift ribbon and car placements share the same tangent, width and continuous lap seam', async () => {
  const { instance } = await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm', import.meta.url)))
  const { memory, update, rows, columns } = instance.exports
  const n = columns()
  const template = new Float32Array(memory.buffer, update(0, 0), n * rows() * 5)
  const original = template.slice()
  const road = driftRibbon(template, n, rows())
  const { vertices } = road
  const at = (d, x = 0) => road.at(d, x, new Vector3())
  for (const s of [0, 86, 502.25, courseLength - 7, 100000 * courseLength + .5]) {
    road.update(s)
    assert.equal(road.vertices, vertices)
    close(at(0).length(), 0)
    for (let row = 0; row < rows(); row++) {
      const d = 2 * row - 32
      close(road.yaw(d), headingAt(s) - headingAt(s + d))
      close(at(d, 8.4).distanceTo(at(d, -8.4)), 16.8, 2e-6)
      const edge = (row * n + n / 2) * 5
      const car = at(d, 8.4)
      close(vertices[edge], car.x, 4e-5)
      close(vertices[edge + 2], car.z, 4e-5)
      assert.equal(vertices[edge + 1], 0)
      if (!row) continue
      const step = at(d).sub(at(d - 2))
      const mid = headingAt(s + d - 1) - headingAt(s)
      close(step.x, 2 * Math.sin(mid), 4e-5)
      close(step.z, -2 * Math.cos(mid), 4e-5)
      close(at(d - 1, 1.9).distanceTo(at(d, 1.9).lerp(at(d - 2, 1.9), .5)), 0)
    }
  }
  road.update(courseLength - .0001)
  const before = vertices.slice()
  road.update(courseLength + .0001)
  assert.ok(vertices.every((v, i) => Math.abs(v - before[i]) < .001))
  assert.deepEqual(template, original)
})
