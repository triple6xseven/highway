import {endTouches} from './physics/endwise.js'
import {rampRoll} from './physics/air-chassis.js'
import {hasDrive3Rules,continuousSupport} from './physics/version.js'
import {familyOf} from './collection.js'
import { stepVehicle } from './physics/vehicle.js'
import { gravity as roadGravity,touchdown,liftOff,airborneRotation } from './physics/suspension.js'
import { settleImpact,trafficOverlap } from './physics/collision.js'

// All distances are road-relative metres, all velocities metres per second.
const lanes = [-5.7, -1.9, 1.9, 5.7]
const flow = 19.5
const redline = [22.5, 30.5, 39.5, 49, 61, 81]
// Top speed, lateral grip and turn-in rate trade off across the five builds.
const setups = [
  { speed: 0, power: 1, grip: 20.4, turn: 21, lateral: 9.25 },
  { speed: -1.6, power: 1.03, grip: 24.9, turn: 26, lateral: 10.1 },
  { speed: 2.4, power: 1.13, grip: 19.8, turn: 18, lateral: 9.3 },
  { speed: -2.7, power: 1.22, grip: 27.1, turn: 19, lateral: 9.1 },
  { speed: 3.2, power: 1.08, grip: 18.5, turn: 28, lateral: 10.6 }
]
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const follow = (x, target, rate, dt) => x + (target - x) * (1 - Math.exp(-rate * dt))
const idle = { steer: 0, boost: false, brake: false, nitro: false }
const alive=car=>car.alive
const minSpeed = 26.5
const maxSpeed = 82
const gravity = 22.5
const deckHalfWidth = 1.677
const wheelTrackHalf = .84
const lip = (id, x, s, truck = false) => ({
  id, x, s, origin: s, truck, length: truck ? 12 : 9, height: 1.15, v: truck ? flow : 0
})

// Sample by wave number so separate views of the same stretch always agree.
function sample(seed, key) {
  let x = seed ^ Math.imul(key + 1, 0x9e3779b9)
  x = Math.imul(x ^ x >>> 16, 0x7feb352d)
  x = Math.imul(x ^ x >>> 15, 0x846ca68b)
  return ((x ^ x >>> 16) >>> 0) / 4294967296
}

// The traffic moves together. Every wave has at least one open middle lane.
// After the opening three waves, each group of four covers all four lanes.
class Traffic {
  constructor(seed, ahead, duel) {
    this.seed = seed
    this.ahead = ahead
    // Both seats see the same waves. Vary which starting lane needs
    // the first dodge so the right-hand driver has no permanent advantage.
    this.firstDodge = duel && sample(seed, -23) < .5 ? 2 : 1
    this.cars = []
    this.trucks = []
    this.remaining = []
    this.wave = 0
    this.next = duel?.traffic === false ? Infinity : 47
    this.update(0, 0)
  }

  spawn() {
    const i = this.wave++
    const r = n => sample(this.seed, i * 8 + n)
    let main
    if (i < 2) main = r(0) < .5 ? 0 : 3
    else if (i === 2) main = this.firstDodge
    else {
      if (!this.remaining.length) this.remaining = [0, 1, 2, 3]
      main = this.remaining.splice(Math.floor(r(0) * this.remaining.length), 1)[0]
    }
    const open = main === 1 ? 2 : main === 2 ? 1 : r(1) < 0.5 ? 1 : 2
    const extras = [0, 1, 2, 3].filter(lane => lane !== main && lane !== open)
    if (r(2) < 0.5) extras.reverse()
    const density = r(3)
    const add = lane => this.cars.push({
      id: i * 4 + lane, x: lanes[lane], v: flow, s: 0,
      origin: this.next + (r(lane + 4) - 0.5) * 10,
      passed: false, closest: 20
    })
    add(main)
    if (i >= 3 && density < Math.min(0.91, 0.43 + i * 0.018)) add(extras[0])
    if (density < Math.min(0.46, (i - 6) * 0.025)) add(extras[1])
    // The carrier occupies the open lane 18 m before this wave, so even
    // a slow jumper has a clear landing in the same lane. A fast jump
    // spans the wave, leaving room before the next possible obstacle.
    if (i % 4 === 3) this.trucks.push(lip(i, lanes[open], this.next - 18, true))
    // At full nitro the player still needs time to switch middle lanes
    // between adjacent waves. Keep a minimum clear corridor of 66 m.
    this.next += i < 2 ? 78 : Math.max(i % 4 === 3 ? 105 : 85, 114 - i * 1.4) + r(2) * 10
  }

  update(s, time) {
    const offset = time * flow
    const near = s - offset
    while (this.next < near + this.ahead) this.spawn()
    while (this.cars.length && this.cars[0].origin < near - 55) this.cars.shift()
    for (const car of this.cars) car.s = car.origin + offset
    while (this.trucks.length && this.trucks[0].origin < near - 55) this.trucks.shift()
    for (const truck of this.trucks) truck.s = truck.origin + offset
  }
}

function racer(name, lane, s, pace = 0, variant = 0) {
  return {
    name, variant, x: lanes[lane], s, v: 31.5, vx: 0, steer: 0, yaw: 0,
    roll: 0, rollRate: 0, pitch: 0, pitchRate: 0,
    rpm: 6140, gear: 3, shift: 0, brake: 0, boost: 0,
    tank: 1, nitro: 0, passes: 0, closePasses: 0, empty: false,
    airY: 0, airPitch: 0, airV: 0, airborne: false, landings: 0, flight: 0, launchPitch: 0,
    alive: true, cause: null, impactSpeed: 0,
    lane, pace, think: 0, input: { ...idle }
  }
}

function drive(car, dt, input) {
  const setup = setups[familyOf(car.variant)] || setups[0]
  car.steer = follow(car.steer, clamp(input.steer || 0, -1, 1), setup.turn, dt)
  car.brake = follow(car.brake, input.brake ? 1 : 0, 15, dt)
  car.boost = follow(car.boost, input.boost && !input.brake ? 1 : 0, 6, dt)
  // A dry tank stays latched until the button is released, preventing
  // tiny pulses on every pass when the driver keeps holding nitro.
  if (!input.nitro || input.brake) {
    car.tank = Math.min(1, car.tank + dt / 12)
    car.empty = false
  }
  const burning = input.nitro && !input.brake && !car.empty && car.tank > 0
  if (burning) {
    car.tank = Math.max(0, car.tank - dt / 3.25)
    if (car.tank < 1e-8) {
      car.tank = 0
      car.empty = true
    }
  }
  car.nitro = follow(car.nitro, burning ? 1 : 0, burning ? 15 : 10, dt)

  // Automatic gearbox with hysteresis and a short torque cut during shifts.
  car.shift = Math.max(0, car.shift - dt)
  if (!car.shift) {
    const gear = car.gear
    if (gear < 6 && car.v > redline[gear - 1]) car.gear++
    if (gear > 1 && car.v < redline[gear - 2] * 0.83) car.gear--
    if (gear !== car.gear) car.shift = 0.095
  }
  const rpm = 7700 * car.v / redline[car.gear - 1]
  car.rpm = follow(car.rpm, clamp(rpm, 1000, 8400), 16, dt)

  const cruise = 48.5 + 10 * Math.min(1, car.s / 3300) + car.pace + setup.speed
  const drag = 0.28 + 0.00118 * car.v * car.v
  const thrust = Math.min(10, 391 / car.v) * setup.power + car.boost * 4.2
  const target = cruise + 10 * car.boost + (79 + setup.speed - cruise - 10 * car.boost) * car.nitro
  const gas = clamp((target - car.v) * 2, -drag, (car.shift ? 0 : thrust) + 18 * car.nitro - drag)
  const brake = clamp((minSpeed - car.v) * 2.9, -15.5, 0)
  const ax = (gas - 0.008 * car.vx * car.vx) * (1 - car.brake) + brake * car.brake
  car.v = Math.max(minSpeed, car.v + ax * dt)
  car.s += car.v * dt

  // Steering commands a slip-limited lateral velocity. Braking and cornering
  // share available grip. On release the tyres straighten the car automatically.
  const stick = car.steer * (0.72 + 0.28 * Math.abs(car.steer))
  const desired = stick * Math.min(setup.lateral, car.v * 0.29)
  // Exclude the extra jet thrust from tyre load so nitro never steals
  // steering authority. Hard braking still understeers slightly.
  const load = clamp(ax, -15.5, 11) * .65
  const grip = Math.sqrt(setup.grip * setup.grip - load * load)
  const limit = grip * (Math.abs(desired) < Math.abs(car.vx) ? 1.35 : 1)
  const ay = clamp((desired - car.vx) * 11, -limit, limit)
  car.vx += ay * dt
  car.x += car.vx * dt
  car.yaw = Math.atan2(car.vx + 0.055 * ay, car.v)
  // Damped body motion follows load transfer, not the steering input.
  car.rollRate += ((ay * 0.004 - car.roll) * 125 - 17 * car.rollRate) * dt
  car.pitchRate += ((clamp(ax, -14, 14) * 0.0038 - car.pitch) * 100 - 15 * car.pitchRate) * dt
  car.roll += car.rollRate * dt
  car.pitch += car.pitchRate * dt
}

function crash(car, cause) {
  if (car.lives != null) {
    if (cause === 'rail') {
      // The shield only phases through moving vehicles. A rail always
      // pushes the car back on the road, even during the recovery window.
      const side = Math.sign(car.x)
      car.x = side * 7
      car.vx = -side * (2.8 + .26 * Math.abs(car.vx))
      car.yaw = Math.atan2(car.vx, car.v)
      car.steer = 0
    }
    if (car.invulnerable > 0) return
    car.hits++
    car.impact = 1
    car.lives--
    if (car.lives > 0) {
      car.invulnerable = 2
      car.impactSpeed = car.v
      car.v = Math.max(car.dynamics?0:minSpeed, car.v * .63)
      car.nitro = car.boost = 0
      if (cause !== 'rail') {
        car.vx = -car.vx * .26
        car.pitchRate = -.36
      }
      if(car.dynamics)settleImpact(car)
      return
    }
  }
  car.alive = false
  car.impactSpeed = car.v
  car.v = car.vx = car.nitro = 0
  car.cause = cause
}

// Slightly inset bumpers with rounded corners allow close passes.
function touches(car, other) {
  const dz = other.s - car.s
  if (Math.abs(dz) > 4.12) return false
  if(car.dynamics)return trafficOverlap(other.x-car.x,dz,Math.cos(car.yaw),Math.sin(car.yaw))
  const dx = car.x - other.x + 0.35 * dz * car.yaw
  return Math.abs(dx) < 1.93 - Math.max(0, Math.abs(dz) - 3.6) * 0.55
}

function scorePass(player, other) {
  if (other.passed) return
  const dz = player.s - other.s
  if (Math.abs(dz) <= 3.6) {
    other.closest = Math.min(other.closest, Math.abs(player.x - other.x - .35 * dz * player.yaw))
  }
  if (dz < 4.12) return
  other.passed = true
  player.passes++
  const close = other.closest < 2.88
  if (close) player.closePasses++
  player.tank = Math.min(1, player.tank + (close ? .22 : .06))
}

// The carrier cab runs from the lip to the forward bumper at 3.25 m.
// Test both rectangles on all four face normals to catch diagonal clips.
function touchesCab(dx, past, c, sn) {
  const dz = past - 1.625
  const a = Math.abs(sn), w = .93, l = 2.09
  return Math.abs(dx) < 1.36 + w*c + l*a &&
    Math.abs(dz) < 1.625 + w*a + l*c &&
    Math.abs(dx*c - dz*sn) < w + 1.36*c + 1.625*a &&
    Math.abs(dx*sn + dz*c) < l + 1.36*a + 1.625*c
}

function rampContact(car, ramp, dt, previousY, setup, peers) {
  const past = car.s - ramp.s
  if (past < -ramp.length || past > 5.6 || car.airborne) return
  const dx = car.x - ramp.x
  const c = Math.abs(Math.cos(car.yaw)), sn = Math.sin(car.yaw)
  // Either tyre track can catch the painted edge. Interpolate to the lip
  // on the crossing tick, so turning at speed cannot skip the launch.
  const approach = car.v - ramp.v
  if(approach<=0)return
  const strikeX=dx-car.vx*clamp(past/approach,0,dt)
  const offset=Math.abs(strikeX)
  const onDeck = offset <= deckHalfWidth + wheelTrackHalf*c &&
    (past < 0 || (previousY > .075 && past <= (approach + ramp.v*.13)*dt + 1e-7))
  if (!onDeck) {
    if (ramp.truck && touchesCab(dx, past, c, sn)) crash(car, 'traffic')
    return
  }
  const t = Math.min(1, 1 + past / ramp.length)
  // A diagonal entry partway up the deck shouldn't snap the camera up.
  car.airY = Math.min(ramp.height * t, previousY + 15 * dt)
  car.airPitch = Math.atan2(ramp.height, ramp.length) * Math.min(1, t * 3)
  if (past < 0) return
  car.airborne = true
  car.flight = 0
  car.launchPitch = car.airPitch
  car.airV = car.dynamics?.wheelImpulse!=null?approach*ramp.height/ramp.length:10.1 + (car.v - minSpeed) * .032
  if(car.dynamics?.deflection!=null){
    liftOff(car,0,setup)
    rampRoll(car,setup,strikeX,deckHalfWidth,Math.cos(car.yaw),car.airV,ramp,peers,Math.sin(car.yaw))
  }
}

function jump(car, ramps, trucks, dt, setup, continuous) {
  if (car.airborne) {
    car.flight += dt
    const g=car.dynamics?.wheelImpulse!=null?roadGravity:gravity
    car.airY += (car.airV - .5 * g * dt) * dt
    car.airV -= g * dt
    if(car.dynamics?.deflection!=null)airborneRotation(car,dt,car.v)
    else car.airPitch = car.launchPitch + .044 * Math.sin(car.flight * 4.7) - car.flight * .155
    if (endTouches(car,setup,car.airY,-car.airV,continuous)) {
      if(car.dynamics?.deflection!=null){
        const loss=touchdown(car,-car.airV,car.airPitch,setup,continuous)
        car.v*=1-loss
        car.vx*=1-loss
      }
      car.airborne = false
      car.airY = car.airV = 0
      car.landings++
    }
    return
  }
  const previousY = car.airY
  car.airY = 0
  car.airPitch = follow(car.airPitch, 0, 20, dt)
  for (const ramp of ramps) rampContact(car, ramp, dt, previousY, setup,ramps)
  for (const truck of trucks) rampContact(car, truck, dt, previousY, setup,trucks)
  if (previousY > .075 && car.airY === 0 && car.alive) {
    // Dropping off an edge before reaching the lip gives no launch boost.
    car.airborne = true
    car.flight = car.airV = 0
    car.airY = previousY
    car.launchPitch = car.airPitch
    if(car.dynamics?.deflection!=null)liftOff(car,0,setup)
  }
}

// Predict both lanes during a cut-in. Keep looking at the actual car
// when a rival has already committed to changing lanes.
function evade(bot,player){
  if(!player.alive||Math.abs(player.airY-bot.airY)>1.16)return 0
  const gap=player.s-bot.s
  if(gap>65||gap< -15)return 0
  const closing=bot.v-player.v
  const horizon=clamp(gap/(Math.abs(closing)+2),.12,.53)
  const dx=bot.x-player.x
  const cross=dx+(bot.vx-player.vx)*horizon
  if(Math.abs(dx)>2.35&&Math.abs(cross)>2.38&&dx*cross>0)return 0
  if(gap>0&&gap<5.7+Math.max(0,closing)*.52+Math.max(0,closing)**2/29&&closing>-.5){
    bot.input.brake=true
    bot.input.nitro=bot.input.boost=false
  }
  if(Math.abs(gap)>7.8||Math.abs(dx)<.1||Math.abs(dx)>3.65)return 0
  const sign=Math.sign(dx)
  if(sign*bot.x>5.85)return 0
  return sign*clamp((3.45-Math.abs(dx))*.44,0,.72)
}

function chooseLane(bot, road, racers, seed) {
  const x = lanes[bot.lane]
  const closing = bot.v - flow
  bot.input.brake = false
  // Rivals use the same throttle and tank rules as the player. A trailing
  // driver can sprint to close a gap, then has to refill through passes.
  const gap = racers[0].s - bot.s
  bot.input.boost = gap > -5 || (gap > -24 && sample(seed, Math.floor(bot.s / 125)) > .56)
  bot.input.nitro = !bot.empty && (bot.input.nitro ? gap > 6 : gap > 28 && bot.tank > .32)
  // Each hazard gets one seeded reaction roll. As a run progresses the risk
  // of missing a decision grows to 100%. The lane rotation guarantees a
  // collision once the driver stops reacting, so settlement remains finite.
  const fatigue = Math.max(0, (bot.s - 550) / 4850)
  const risk = fatigue * (fatigue + 0.26)
  if (risk >= 1) return
  const hero=racers[0]
  const projected=hero.x+clamp(.48*hero.vx,-3.6,3.6)
  // A fast approach in the mirror prompts a move into a clear lane.
  // Never start a lane change across a driver already alongside.
  const behind=bot.s-hero.s
  const yielding=hero.alive&&behind>7&&behind<Math.max(12,(hero.v-bot.v)*1.8+6)&&
    hero.v>bot.v+5&&Math.abs(projected-x)<2.05
  let blocked = hero.alive&&gap>0&&gap<10+Math.max(0,bot.v-hero.v)*1.65&&Math.abs(projected-x)<2.3
  for (const car of road) {
    const gap = car.s - bot.s
    if (car.x !== x || gap < 0 || gap > closing * 1.74 + 8) continue
    if (sample(seed, car.id) < risk) return
    blocked = true
    break
  }
  for (const other of racers) {
    if (other === bot || !other.alive || Math.abs(other.x - x) > 2.25) continue
    const gap = other.s - bot.s
    if (gap > 0 && gap < 9 + Math.max(0, bot.v - other.v) * 2) blocked = true
  }
  if (!blocked&&!yielding) return

  // Prefer a short lane change. Check the gaps across the entire manoeuvre,
  // including cars approaching from behind and other rivals' destinations.
  let best = Infinity
  let destination = bot.lane
  for (let lane = 0; lane < lanes.length; lane++) {
    if (lane === bot.lane) continue
    const to = lanes[lane]
    let score = Math.abs(to - bot.x)
    if(hero.alive&&Math.abs(gap)<22&&Math.abs(projected-to)<2.55)continue
    for (const car of road) {
      if ((car.x - to) * (car.x - bot.x) > 0) continue
      const gap = car.s - bot.s
      const crossing = 0.27 + Math.abs(car.x - bot.x) / 6.5
      if (car.x === to && gap > -6 && gap < (crossing + 1.2) * closing + 8) score = Infinity
      if (Math.abs(gap - crossing * closing) < 6) score = Infinity
    }
    for (const other of racers) {
      if (other === bot || !other.alive) continue
      const gap = other.s - bot.s
      if (Math.abs(gap) > 16 + Math.abs(other.v - bot.v) * 2) continue
      if (Math.abs(other.x - to) < 2.65 || (other !== racers[0] && other.lane === lane)) score = Infinity
      if ((other.x - to) * (other.x - bot.x) <= 0 && Math.abs(gap) < 6) score = Infinity
    }
    if (score < best) {
      best = score
      destination = lane
    }
  }
  bot.input.brake = blocked&&destination === bot.lane
  if(yielding||bot.input.brake)bot.input.boost=false
  bot.input.nitro = false
  bot.lane = destination
}

export class Race {
  constructor(seed = 1, variant = 0, duel = null) {
    this.seed = seed
    this.time = 0
    this.duel = duel
    this.player = racer('You', duel?.seat === 1 ? 2 : 1, 0, 0, variant)
    if (duel) Object.assign(this.player, {
      lives: duel.lives === 3 ? 3 : 1, invulnerable: 0, hits: 0, impact: 0
    })
    this.bots = duel ? [] : [racer('Nova', 0, 7, 0.8), racer('Kiro', 2, 14, 1.9), racer('Sol', 3, 2, -1)]
    this.racers = [this.player, ...this.bots]
    // A window per driver keeps memory bounded even if they are miles apart.
    this.roads = this.racers.map((_, i) => new Traffic(seed, i ? 160 : 360, duel))
    this.traffic = this.roads[0].cars
    this.fixed = [lip(-1, lanes[1], 120)]
    this.nextRamp = 270
    this.rampId = -2
    if (duel) {
      this.trafficOffset = 0
      this.fixed.push(lip(this.rampId--, lanes[2], 120))
      this.nextRamp = duel.traffic === false ? 312 : Infinity
      this.pairedRamps(0)
    }
    this.ramps = [...this.fixed, ...this.roads[0].trucks]
  }

  // Never use local speed or elapsed time to place duel ramps. With traffic
  // enabled only the opening pair and the seeded moving carriers are used.
  pairedRamps(s) {
    while (this.nextRamp < s + 340) {
      const x = sample(this.seed, this.rampId) < .5 ? 1.9 : 5.7
      this.fixed.push(lip(this.rampId--, -x, this.nextRamp), lip(this.rampId--, x, this.nextRamp))
      this.nextRamp += 164 + Math.floor(52 * sample(this.seed, this.rampId - 1))
    }
  }

  updateRamps() {
    const s = this.player.s
    const trucks = this.roads[0].trucks
    while (this.fixed.length && this.fixed[0].s < s - 55) this.fixed.shift()
    if (this.duel) {
      this.pairedRamps(s)
    } else if (s >= this.nextRamp) {
      // Check the whole range of arrival times. No same-lane traffic can
      // intersect the deck or landing zone, even under sustained braking.
      const ahead = 206
      const start = s + ahead * (1 - flow / minSpeed) - 25
      const end = s + ahead * (1 - flow / maxSpeed) + 115
      this.nextRamp = s + 42
      if (!trucks.some(r => r.s >= start - 65 && r.s <= end)) {
        const first = Math.floor(sample(this.seed, this.rampId) * 4)
        for (let j = 0; j < 4; j++) {
          const x = lanes[(first + j) % 4]
          if (this.traffic.some(v => v.x === x && v.s >= start && v.s <= end)) continue
          this.fixed.push(lip(this.rampId--, x, s + ahead))
          this.nextRamp = s + 485
          break
        }
      }
    }
    let active = 0
    for (const ramp of this.fixed) this.ramps[active++] = ramp
    for (const truck of trucks) this.ramps[active++] = truck
    this.ramps.length = active
  }

  step(dt, input = idle) {
    if (!this.player.alive) return
    if (this.duel) {
      const p = this.player
      p.invulnerable = p.invulnerable > dt + 1e-9 ? p.invulnerable - dt : 0
      p.impact = Math.max(0, p.impact - dt / .35)
    }
    this.time += dt
    // Keep the host's moving waves and carriers aligned on the guest.
    // The local send and receive timestamps share a clock. Comparing those
    // two samples avoids reading wall time inside the fixed-step simulation.
    // Hold the final correction if the host stops transmitting at the finish.
    const m = this.match
    let time = this.time
    if (this.duel && m && !m.host && this.duel.traffic !== false) {
      if (m.mine && m.previous && !m.previous.done && Math.abs(m.lastSend - m.lastReceived) < 220) {
        const transit = clamp(m.latency(), 0, 200) * .5
        const target = (m.previous.time + transit - m.lastReceived + m.lastSend - m.mine.time) * .001
        const error = target - this.trafficOffset
        if (Math.abs(error) > .005) this.trafficOffset += clamp(error * .08, -dt*.12, dt*.12)
      }
      time += this.trafficOffset
    }
    this.advance(dt, input, time)
  }

  advance(dt, input, time) {
    for (let i = 0; i < this.racers.length; i++) {
      const car = this.racers[i]
      if (!car.alive) continue
      const road = this.roads[i]
      road.update(car.s, time)
      if (!i) this.updateRamps()
      if (i) {
        car.think -= dt
        if (car.think <= 0) {
          chooseLane(car, road.cars, this.racers, this.seed ^ (i * 9037))
          car.think = Math.abs(car.s-this.player.s)<36?.065+i*.009:.118+i*.013
        }
        const room=evade(car,this.player)
        car.input.steer = clamp((lanes[car.lane] - car.x - 0.29 * car.vx) * 0.49+room, -1, 1)
      }
      if(!i&&this.handling)stepVehicle(car,dt,input,this.setup,this.surface)
      else drive(car, dt, i ? car.input : input)
      jump(car, this.fixed, road.trucks, dt,!i&&hasDrive3Rules(this.surface?.version)?this.setup:null,!i&&continuousSupport(this.surface?.version))
      if (!car.alive) continue
      const extent=car.dynamics?.94*Math.abs(Math.cos(car.yaw))+2.11*Math.abs(Math.sin(car.yaw)):.88+1.3*Math.abs(car.yaw)
      if (Math.abs(car.x) + extent >= 8.4) {
        crash(car, 'rail')
        continue
      }
      for (const vehicle of road.cars) {
        if (car.airY < 1.18 && touches(car, vehicle)) {
          // Passing through a vehicle during recovery is not a clean pass.
          if (this.duel) vehicle.passed = true
          crash(car, 'traffic')
          break
        }
        if (car.airY < 1.18 || car.s > vehicle.s + 4.12) scorePass(car, vehicle)
      }
    }

    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i]
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j]
        if (!a.alive || !b.alive || Math.abs(a.airY - b.airY) > 1.16 || !touches(a, b)) continue
        // Rivals cannot eliminate the player by coming up behind or cutting
        // across a blind spot. A direct rear-end hit still counts.
        const separation=b.x-a.x
        const closing=(a.vx-b.vx)*Math.sign(separation)
        if(Math.abs(separation)>1.2&&Math.abs(b.s-a.s)<3.15&&closing<8){
          // A door scrape leaves both cars running. Push the lighter bot
          // farther aside and make it reconsider its passing line.
          const side=Math.sign(separation),loss=clamp(closing*.55,0,4)
          b.x+=side*.055
          b.vx+=loss*side
          b.v=Math.max(minSpeed,b.v-loss*.49)
          b.think=0
          a.vx-=loss*side*.42
          a.rollRate-=loss*side*.025
          continue
        }
        const rearEnd = b.s - a.s > 3.3 && a.v > b.v + 1 && Math.abs(b.vx) < 1.2
        crash(i === 0 ? (rearEnd ? a : b) : (a.s < b.s ? a : b), 'rival')
      }
    }
  }

  standings() {
    return this.racers.slice().sort((a, b) => b.s - a.s)
  }

  settleSlice(timer,budget=2){
    // Yield to painting and audio between small groups of deterministic
    // ticks. The race clock and player remain frozen on the crash frame.
    const until=performance.now()+budget
    do{
      for(let n=0;n<40;n++){
        if(!this.bots.some(alive))return true
        this.advance(1/120,idle,timer.time+=1/120)
      }
    }while(performance.now()<until)
    return false
  }

  finish() {
    // Resolve the remaining race with the same physics, keeping the player's
    // crash frame, clock and visible traffic frozen for the results screen.
    if (!this.player.alive) {
      let t = this.time
      const dt = 1 / 120
      while (this.bots.some(bot => bot.alive)) this.advance(dt, idle, t += dt)
    }
    return this.standings()
  }
}
