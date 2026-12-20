import test from 'node:test'
import assert from 'node:assert/strict'
import { createInput, targetLane, thumbSteer } from '../src/input.js'
import { Race } from '../src/race.js'
import { depthAt,magicAt,nextWorld,worldAt } from '../src/districts.js'

test('thumb release chooses the nearest of four lanes, including off-road swipes', () => {
  for (const [x, expected] of [
    [-100, -5.7], [-3.81, -5.7], [-3.79, -1.9], [-.01, -1.9],
    [.01, 1.9], [3.79, 1.9], [3.81, 5.7], [100, 5.7]
  ]) {
    assert.ok(Math.abs(targetLane(x) - expected) < 1e-8)
    assert.equal(targetLane(targetLane(x)), targetLane(x))
  }
})

test('thumb steering saturates and countersteers to arrest lateral motion', () => {
  const steer = (x, vx) => thumbSteer(0, { x, vx })
  assert.equal(steer(0, 0), 0)
  assert.equal(steer(-10, 0), 1)
  assert.equal(steer(10, 0), -1)
  assert.ok(steer(-1, 0) > steer(-1, 2))
  assert.ok(steer(0, 2) < 0)
  assert.equal(steer(-.5, 3), -steer(.5, -3))
})

// Only the browser event surfaces are stubbed. Pointer movement, release,
// control sampling and every 120 Hz physics tick go through game code.
function thumb(t, player, playing = () => true) {
  const hud = Object.assign(new EventTarget(), {
    closest: () => null, setPointerCapture() {}
  })
  const pad = {
    getBoundingClientRect:()=>({width:0,height:0}),
    classList: { toggle() {}, remove() {} },
    style: { setProperty() {} }
  }
  const surfaces = {
    document: { getElementById: id => id === 'hud' ? hud : pad },
    window: new EventTarget(),
    screen: {}
  }
  for (const [name, surface] of Object.entries(surfaces)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value: surface })
    t.after(() => {
      if (old) Object.defineProperty(globalThis, name, old)
      else delete globalThis[name]
    })
  }
  const input = createInput(playing, () => {}, () => {}, player, () => 'thumb', undefined, undefined, undefined, {analog:{layout:2,pushNitro:true}})
  function pointer(type, dx, dy = 0, pointerId = 1) {
    hud.dispatchEvent(Object.assign(new Event(type), {
      pointerId, button: 0, clientX: 180 + dx, clientY: 340 + dy
    }))
  }
  return { pointer, clear: input.clear, read: hz => input.sample(1 / hz, 100) }
}

for (const [variant, name] of ['Veloce', 'Kaido', 'Riot'].entries()) {
  test(name + ' settles one lane right after a short swipe at 30 and 60 Hz', t => {
    let race
    const { pointer, clear, read } = thumb(t, () => race.player)
    const paths = []
    for (const hz of [30, 60]) {
      clear()
      race = new Race(103, variant)
      const p = race.player
      const path = []
      pointer('pointerdown', 0)
      for (let frame = 0; frame < 2 * hz; frame++) {
        const release = hz / 5
        if (frame < release) pointer('pointermove', 34 * frame / release)
        if (frame === release) {
          // The finger has crossed the lane boundary before the car does.
          assert.ok(p.x > -1.9 && p.x < 0)
          pointer('pointerup', 34)
        }
        const controls = read(hz)
        for (let i = 0; i < 120 / hz; i++) race.step(1 / 120, controls)
        if ((frame + 1) % (hz / 30) === 0) path.push(p.x)
      }
      assert.equal(p.alive, true)
      assert.ok(Math.abs(p.x - 1.9) < .02)
      assert.ok(Math.abs(p.vx) < .04)
      assert.ok(Math.max(...path) < 2.05)
      paths.push(path)
    }
    assert.ok(paths[0].every((x, i) => Math.abs(x - paths[1][i]) < .16))
  })
}

test('one finger can steer under nitro, brake, and release all pedals on cancellation', t => {
  const { pointer, read } = thumb(t, () => ({ x: -1.9, vx: 0 }))
  pointer('pointerdown', 0)
  pointer('pointermove', 15, -20)
  assert.equal(read(60).boost, true)
  assert.equal(read(60).nitro, false)
  pointer('pointermove', 32, -60)
  pointer('pointermove', -90, 90, 2)
  assert.ok(read(60).steer > 0)
  assert.equal(read(60).nitro, true)
  pointer('pointermove', 32, 32)
  assert.equal(read(60).brake, true)
  assert.equal(read(60).nitro, false)
  pointer('pointercancel', 32, 32)
  const state = read(60)
  assert.ok(!state.brake && !state.boost && !state.nitro)
  assert.equal(state.steer,0,'a cancelled swipe must not commit a target lane')
})

test('a late swipe release cannot commit steering after another surface takes input', t => {
  let playing=true
  const {pointer,read}=thumb(t,()=>({x:-1.9,vx:0}),()=>playing)
  pointer('pointerdown',0)
  pointer('pointermove',34)
  assert.ok(read(60).steer>0)
  playing=false
  pointer('pointerup',34)
  playing=true
  assert.equal(read(60).steer,0)
  pointer('pointerdown',0)
  pointer('pointermove',34)
  assert.ok(read(60).steer>0)
  pointer('lostpointercapture',34)
  assert.equal(read(60).steer,0)
})

test('every itinerary blends all three worlds through the same gates', () => {
  for (const start of [false,true,'crown']) {
    assert.equal(worldAt(0,start),start)
    assert.equal(worldAt(860,start),nextWorld(start))
    assert.equal(worldAt(1680,start),nextWorld(nextWorld(start)))
    for (let s=0;s<=2520;s++) {
      const depth=depthAt(s,start),magic=magicAt(s,start)
      assert.ok(depth>=0 && depth<=1 && magic>=0 && magic<=depth+1e-8)
      for (const at of [depthAt,magicAt]) {
        assert.ok(Math.abs(at(s,start)-at(s-1,start))<.012)
        assert.equal(at(s-2520,start),at(s+2520*100,start))
      }
    }
  }
  assert.equal(depthAt(470,false),.5)
  assert.equal(magicAt(1260,false),.5)
  assert.equal(magicAt(2100,false),.5)
})
