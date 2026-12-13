// All distances are road-relative metres, all velocities metres per second.
const lanes = [-5.7, -1.9, 1.9, 5.7]
const flow = 19.5
const redline = [22.5, 30.5, 39.5, 47.5, 57.5, 72]
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const follow = (x, target, rate, dt) => x + (target - x) * (1 - Math.exp(-rate * dt))
const idle = { steer: 0, boost: false, brake: false }

// Sample by wave number so separate views of the same stretch always agree.
function sample(seed, key) {
  let x = seed ^ Math.imul(key + 1, 0x9e3779b9)
  x = Math.imul(x ^ x >>> 16, 0x7feb352d)
  x = Math.imul(x ^ x >>> 15, 0x846ca68b)
  return ((x ^ x >>> 16) >>> 0) / 4294967296
}

// The traffic moves together. Every wave has at least one open middle lane.
// After the tutorial pair, each group of four waves covers all four lanes.
class Traffic {
  constructor(seed, ahead) {
    this.seed = seed
    this.ahead = ahead
    this.cars = []
    this.remaining = []
    this.wave = 0
    this.next = 95
    this.update(0, 0)
  }

  spawn() {
    const i = this.wave++
    const r = n => sample(this.seed, i * 8 + n)
    let main
    if (i === 0) main = [0, 2, 3][Math.floor(r(0) * 3)]
    else if (i === 1) main = 1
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
      origin: this.next + (r(lane + 4) - 0.5) * 10
    })
    add(main)
    if (i >= 3 && density < Math.min(0.9, 0.18 + i * 0.026)) add(extras[0])
    if (density < Math.min(0.5, (i - 8) * 0.026)) add(extras[1])
    this.next += i === 0 ? 185 : Math.max(74, 150 - i * 2.5)
  }

  update(s, time) {
    const offset = time * flow
    const near = s - offset
    while (this.next < near + this.ahead) this.spawn()
    while (this.cars.length && this.cars[0].origin < near - 55) this.cars.shift()
    for (const car of this.cars) car.s = car.origin + offset
  }
}

function racer(name, lane, s, pace = 0) {
  return {
    name, x: lanes[lane], s, v: 20, vx: 0, steer: 0, yaw: 0,
    roll: 0, rollRate: 0, pitch: 0, pitchRate: 0,
    rpm: 6800, gear: 1, shift: 0, brake: 0, boost: 0,
    alive: true, cause: null, impactSpeed: 0,
    lane, pace, think: 0, input: { ...idle }
  }
}

function drive(car, dt, input) {
  car.steer = follow(car.steer, clamp(input.steer || 0, -1, 1), 14, dt)
  car.brake = follow(car.brake, input.brake ? 1 : 0, 15, dt)
  car.boost = follow(car.boost, input.boost && !input.brake ? 1 : 0, 6, dt)

  // Automatic gearbox with hysteresis and a short torque cut during shifts.
  car.shift = Math.max(0, car.shift - dt)
  if (!car.shift) {
    const gear = car.gear
    if (gear < 6 && car.v > redline[gear - 1]) car.gear++
    if (gear > 1 && car.v < redline[gear - 2] * 0.83) car.gear--
    if (gear !== car.gear) car.shift = 0.14
  }
  const rpm = 7700 * car.v / redline[car.gear - 1]
  car.rpm = follow(car.rpm, clamp(rpm, 1000, 8400), 16, dt)

  const cruise = 41.5 + 14 * Math.min(1, car.s / 4000) + car.pace
  const drag = 0.28 + 0.00095 * car.v * car.v
  const thrust = Math.min(7.4, 225 / car.v) + car.boost * 3.1
  const target = cruise + 12 * car.boost
  const gas = clamp((target - car.v) * 1.5, -drag, (car.shift ? 0 : thrust) - drag)
  // Keep the rolling start moving up to the minimum cruise speed even if
  // brake is held from the grid. Otherwise the traffic is almost stationary.
  const brake = clamp((24.5 - car.v) * 2.5, -11.5, 1.6)
  const ax = (gas - 0.008 * car.vx * car.vx) * (1 - car.brake) + brake * car.brake
  car.v = Math.max(20, car.v + ax * dt)
  car.s += car.v * dt

  // Steering commands a slip-limited lateral velocity. Braking and cornering
  // share available grip. On release the tyres straighten the car automatically.
  const stick = car.steer * (0.72 + 0.28 * Math.abs(car.steer))
  const desired = stick * Math.min(8.7, car.v * 0.26)
  const grip = Math.sqrt(15 * 15 - ax * ax)
  const limit = grip * (Math.abs(desired) < Math.abs(car.vx) ? 1.25 : 1)
  const ay = clamp((desired - car.vx) * 9, -limit, limit)
  car.vx += ay * dt
  car.x += car.vx * dt
  car.yaw = Math.atan2(car.vx + 0.055 * ay, car.v)
  // Damped body motion follows load transfer, not the steering input.
  car.rollRate += ((ay * 0.004 - car.roll) * 125 - 17 * car.rollRate) * dt
  car.pitchRate += ((ax * 0.0038 - car.pitch) * 100 - 15 * car.pitchRate) * dt
  car.roll += car.rollRate * dt
  car.pitch += car.pitchRate * dt
}

function crash(car, cause) {
  car.alive = false
  car.impactSpeed = car.v
  car.v = car.vx = 0
  car.cause = cause
}

// Slightly inset bumpers with rounded corners allow close passes.
function touches(car, other) {
  const dz = other.s - car.s
  if (Math.abs(dz) > 4.12) return false
  const dx = car.x - other.x + 0.35 * dz * car.yaw
  return Math.abs(dx) < 1.93 - Math.max(0, Math.abs(dz) - 3.6) * 0.55
}

function chooseLane(bot, road, racers, seed) {
  const x = lanes[bot.lane]
  const closing = bot.v - flow
  bot.input.brake = false
  // Each hazard gets one seeded reaction roll. As a run progresses the risk
  // of missing a decision grows to 100%. The lane rotation guarantees a
  // collision once the driver stops reacting, so settlement remains finite.
  const fatigue = Math.max(0, (bot.s - 550) / 4850)
  const risk = fatigue * (fatigue + 0.26)
  if (risk >= 1) return
  let blocked = false
  for (const car of road) {
    const gap = car.s - bot.s
    if (car.x !== x || gap < 0 || gap > closing * 2.15 + 8) continue
    if (sample(seed, car.id) < risk) return
    blocked = true
    break
  }
  for (const other of racers) {
    if (other === bot || !other.alive || Math.abs(other.x - x) > 2.25) continue
    const gap = other.s - bot.s
    if (gap > 0 && gap < 9 + Math.max(0, bot.v - other.v) * 2) blocked = true
  }
  if (!blocked) return

  // Prefer a short lane change. Check the gaps across the entire manoeuvre,
  // including cars approaching from behind and other rivals' destinations.
  let best = Infinity
  let destination = bot.lane
  for (let lane = 0; lane < lanes.length; lane++) {
    if (lane === bot.lane) continue
    const to = lanes[lane]
    let score = Math.abs(to - bot.x)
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
  bot.input.brake = destination === bot.lane
  bot.lane = destination
}

export class Race {
  constructor(seed = 1) {
    this.seed = seed
    this.time = 0
    this.player = racer('You', 1, 0)
    this.bots = [racer('Nova', 0, 7, 0.8), racer('Kiro', 2, 14, 1.9), racer('Sol', 3, 2, -1)]
    this.racers = [this.player, ...this.bots]
    // A window per driver keeps memory bounded even if they are miles apart.
    this.roads = this.racers.map((_, i) => new Traffic(seed, i ? 160 : 360))
    this.traffic = this.roads[0].cars
  }

  step(dt, input = idle) {
    if (!this.player.alive) return
    this.time += dt
    this.advance(dt, input, this.time)
  }

  advance(dt, input, time) {
    for (let i = 0; i < this.racers.length; i++) {
      const car = this.racers[i]
      if (!car.alive) continue
      const road = this.roads[i]
      road.update(car.s, time)
      if (i) {
        car.think -= dt
        if (car.think <= 0) {
          chooseLane(car, road.cars, this.racers, this.seed ^ (i * 9037))
          car.think = 0.1 + i * 0.013
        }
        car.input.steer = clamp((lanes[car.lane] - car.x - 0.29 * car.vx) * 0.49, -1, 1)
      }
      drive(car, dt, i ? car.input : input)
      if (Math.abs(car.x) + 0.88 + 1.3 * Math.abs(car.yaw) >= 8.4) {
        crash(car, 'rail')
        continue
      }
      for (const vehicle of road.cars) {
        if (touches(car, vehicle)) {
          crash(car, 'traffic')
          break
        }
      }
    }

    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i]
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j]
        if (!a.alive || !b.alive || !touches(a, b)) continue
        // Rivals cannot eliminate the player by coming up behind or cutting
        // across a blind spot. A direct rear-end hit still counts.
        const rearEnd = b.s - a.s > 3.3 && a.v > b.v + 1 && Math.abs(b.vx) < 1.2
        crash(i === 0 ? (rearEnd ? a : b) : (a.s < b.s ? a : b), 'rival')
      }
    }
  }

  standings() {
    return this.racers.slice().sort((a, b) => b.s - a.s)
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
