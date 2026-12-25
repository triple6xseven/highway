import {familyOf} from './collection.js'
import { stepWeather } from './conditions.js'
import { driveCourse } from './physics/session.js'
import { railContact,settleImpact } from './physics/collision.js'
import { scoreDrift } from './physics/drift-score.js'
import { hasCatchRules } from './physics/version.js'
import { curvatureAt } from './drift-track.js'

// All angles are radians, positive to the right. The velocity heading and
// the direction the nose points are separate states in the road frame.
const setups = [
  { turn: .88, grip: 20.8, rear: 9.2, recovery: 3.65, top: 39, power: 1 },
  { turn: .95, grip: 21.8, rear: 9.5, recovery: 4.1, top: 38, power: 1.02 },
  { turn: .84, grip: 20.1, rear: 8.5, recovery: 3.2, top: 40, power: 1.11 },
  { turn: .81, grip: 24.7, rear: 11.1, recovery: 4.9, top: 36.5, power: 1.21 },
  { turn: 1.05, grip: 19.5, rear: 7.6, recovery: 2.95, top: 41, power: 1.07 }
]
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const follow = (x, target, rate, dt) => x + (target - x) * (1 - Math.exp(-rate * dt))
const smooth = (a, b, x) => {
  const t = clamp((x-a)/(b-a), 0, 1)
  return t*t*(3-2*t)
}
const gears = [14, 21, 29, 38, 48, 57]
const idle = {}

function drive(p, setup, input, dt, traction) {
  p.wheel = follow(p.wheel, clamp(input.steer || 0, -1, 1), 14, dt)
  p.handbrake = follow(p.handbrake, input.nitro ? 1 : 0, 19, dt)
  p.brake = follow(p.brake, input.brake || input.nitro ? 1 : 0, 19, dt)
  p.boost = follow(p.boost, input.boost && !input.brake ? 1 : 0, 9, dt)
  // Keep the car rolling at walking speed, even when both brakes are held.
  const target = 23.8 + (setup.top - 23.8) * p.boost
  const thrust = (5.2 + 3.65*p.boost) * setup.power * (p.shift ? .45 : 1)
  const power = clamp(1.7*(target - p.v), -3.1, thrust)
  const resistance = 3.7*Math.abs(p.slip) + 1.45*p.wheel*p.wheel
  const accel = input.brake ? -12*traction : power*traction*(1-p.handbrake) - 8*p.handbrake*traction - resistance
  p.v = clamp(p.v + accel*dt, 5, setup.top)
  p.shift = Math.max(0, p.shift-dt)
  if (!p.shift) {
    const gear = p.gear
    if (p.v > gears[gear-1] && gear < 6) p.gear++
    if (gear > 1 && p.v < gears[gear-2]*.85) p.gear--
    if (gear !== p.gear) p.shift = .112
  }
  const spin = 1600*p.boost*Math.abs(p.slip)
  p.rpm = follow(p.rpm, clamp(p.v/gears[p.gear-1]*7550 + spin, 1000, 8300), 16, dt)
  return accel
}

function turn(p, k, setup, dt, accel, traction) {
  const wheel = p.wheel*(.82+.18*Math.abs(p.wheel))
  const force = wheel*p.v*Math.min(setup.turn, .046*p.v)
  const speed = smooth(9, 21, p.v)
  const angle = Math.abs(p.slip)
  // Combined drive and braking use up the rear contact patch first.
  // Rear breakaway builds quickly. Lifting restores traction progressively,
  // while power keeps an already sliding rear axle loose.
  const hold = smooth(.08, .32, angle)*p.boost
  const capacity = setup.rear * traction * (1 - .27*p.boost - .16*hold - .58*p.handbrake - .1*p.brake)
  const load = Math.abs(force)*.53 / Math.max(1.3, capacity)
  const loose = speed * Math.max(smooth(.74, 1.48, load), p.handbrake)
  const catchSlide = p.wheel*p.slip < -.012
  const recovery = catchSlide ? 10 : setup.recovery*(1-.66*hold)
  p.rearGrip = follow(p.rearGrip, 1-loose, loose > 1-p.rearGrip ? 14 : recovery, dt)
  const slipTarget = .68 * (1-p.rearGrip) * clamp(wheel*2.7, -1, 1)
  // Controlled yaw inertia around the centre of mass. Countersteering
  // arrests a slide sooner than lifting off, and can link an opposite slide.
  const rate = catchSlide ? 10 : Math.abs(slipTarget) > angle ? 9 : recovery
  const slipSpeed = clamp((slipTarget-p.slip)*rate, -2.7, 2.7)
  p.slipRate = follow(p.slipRate, slipSpeed, 13, dt)
  p.slip = clamp(p.slip+p.slipRate*dt, -.76, .76)
  // On release the front wheels unwind into the slide, helping the driver
  // catch the rear. No lateral position correction or lane snapping.
  const lock = p.slip * (1-Math.abs(wheel)) * 1.44
  p.steer = clamp(p.wheel-lock, -1, 1)

  // The outside of a bend takes longer to cover than its centreline.
  // The turn assist supplies only a fraction of the required cornering
  // force. Full throttle can still run wide on a tightening bend.
  const advance = p.v*Math.cos(p.heading)/(1-k*p.x)
  const demand = k*p.v*advance
  const entryAssist = .13*(1-smooth(66,120,p.s))
  const assist = (.23+entryAssist)*clamp(demand,-17,17)
  const feed = p.slip * (1-.7*p.handbrake) * 7.6
  const damp = p.heading*p.v*(1.77-.54*Math.abs(wheel))
  const grip = setup.grip*traction*(.86+.14*p.rearGrip-.12*p.handbrake)
  const lateral = clamp(force + assist + feed - damp, -grip, grip)
  p.heading = clamp(p.heading + (lateral-demand)/p.v*dt, -.59, .59)
  p.yaw = p.heading+p.slip
  p.vx = p.v*Math.sin(p.heading)
  p.x += p.vx*dt
  p.s += advance*dt
  p.rollRate += (.54*lateral - 121*p.roll - 16*p.rollRate)*dt
  p.roll += p.rollRate*dt
  p.pitchRate += (.42*accel - 103*p.pitch - 16*p.pitchRate)*dt
  p.pitch += p.pitchRate*dt
}

export class Drift {
  constructor(seed = 1, variant = 0) {
    this.seed = seed
    this.time = this.curvature = 0
    this.score = this.bestChain = this.hits = this.switches = 0
    this.points = this.cooldown = this.impactPeak = 0
    this.bots = []
    this.traffic = []
    this.ramps = []
    this.player = {
      name:'You', variant, alive:true, x:0, s:0, v:22, vx:0,
      yaw:0, heading:0, steer:0, wheel:0, slip:0, slipRate:0, rearGrip:1,
      roll:0, rollRate:0, pitch:0, pitchRate:0, gear:3, shift:0, rpm:5700,
      brake:0, handbrake:0, impact:0, boost:0, nitro:0, tank:0,
      airY:0, airPitch:0, airV:0, airborne:false, landings:0,
      passes:0, closePasses:0, cause:null, impactSpeed:0
    }
    this.resetChain()
  }

  resetChain() {
    this.chain = this.comboTime = this.grace = this.entry = 0
    this.links = this.direction = 0
    this.multiplier = 1
    this.drifting = false
  }

  guardrail(fromX=this.player.x) {
    if(this.course&&this.handling)return railContact(this,fromX)
    const p = this.player
    const extent = Math.abs(Math.cos(p.yaw)) + 2.16*Math.abs(Math.sin(p.yaw))
    let side
    if(this.course?.divided){
      const {min,max}=this.course.corridorBounds(p.s,fromX)
      const left=p.x-min-extent,right=max-p.x-extent
      if(Math.min(left,right)>0)return
      side=left<right?-1:1
      p.x=(side===1?max-extent:min+extent)-side*.045
    }else{
      const limit = (this.course?.halfWidth??8.4)-extent
      if (Math.abs(p.x)<limit) return
      side=Math.sign(p.x)
      p.x=side*(limit-.045)
    }
    const impact = clamp((Math.abs(p.vx)+.09*p.v)/11, .26, 1)
    if (this.cooldown <= 0) {
      this.hits++
      p.impactSpeed = p.v
      p.impact = this.impactPeak = impact
      p.v = Math.max(this.handling?0:5, p.v*(.78-.24*impact))
      this.resetChain()
    }
    this.cooldown = .62
    p.heading = -side*(.071+.135*impact)
    p.vx = p.v*Math.sin(p.heading)
    p.slipRate = 0
    p.slip *= .24
    p.yaw = p.heading+p.slip
    p.rearGrip = .92
    if(this.handling)settleImpact(p)
    return true
  }

  award(dt,rail=false,landing=null,angularProof=false) {
    if(this.judge)return scoreDrift(this,dt,rail,landing,angularProof)
    const p = this.player
    const slip = Math.abs(p.slip)
    const sign = Math.sign(p.slip)
    // Reject parking manoeuvres and steering chatter. A committed transfer
    // must pass through neutral and hold the new side before it earns a link.
    const valid = (!this.handling||slip<1.17) && this.cooldown<=0 && p.v>12 && slip>.145 && Math.abs(p.heading)<.48
    this.entry = valid ? this.entry+dt : 0
    this.drifting = this.entry>=.10
    if (!this.drifting) {
      this.grace -= dt
      if (this.grace<=0 && this.direction) this.resetChain()
      return
    }
    if (this.direction && sign!==this.direction) {
      this.links++
      this.switches++
    }
    this.direction = sign
    this.grace = 1.55
    this.comboTime += dt
    this.multiplier = Math.min(5, 1 + this.links + Math.floor(this.comboTime/2.5))
    const angleBonus = Math.min(slip,.61)
    const turnBonus = this.curvature*sign > .005 ? 1.35 : 1
    this.points += dt*p.v*(3+angleBonus*16)*turnBonus*this.multiplier
    const total = Math.floor(this.points)
    this.chain += total-this.score
    this.score = total
    this.bestChain = Math.max(this.bestChain,this.chain)
  }

  step(dt, input = idle) {
    const p = this.player
    this.time += dt
    // Unlike Race/Arcade the old drift state has no shield until a real
    // rewind or recovery. Leave untouched archives without that field.
    if(p.invulnerable>0)p.invulnerable=Math.max(0,p.invulnerable-dt)
    this.cooldown = Math.max(0, this.cooldown-dt)
    p.impact = Math.max(0, p.impact-this.impactPeak*dt/.32)
    const traction=stepWeather(this)
    const fromX=p.x,fromS=p.s
    // Rare large angular transitions (e.g. a spinning airborne car just
    // after a rail impulse) can exceed the old per-tick angle ceiling.
    // Capture the actual starting state before integrating, and bind it
    // to the judge's previous observed pose. A pose jump between steps
    // cannot acquire this internal continuity witness.
    const fromSlip=p.slip,fromYaw=p.yaw,fromHeading=p.heading,fromRate=p.dynamics?.yawRate
    const fromV=p.v,fromVX=p.vx,fromCurvature=this.curvature
    const j=this.judge,continuous=hasCatchRules(this.surface?.version)&&j&&
      j.s===fromS&&j.x===fromX&&j.slip===fromSlip
    let landing
    if(this.handling)landing=driveCourse(this,dt,input)
    else {
      const setup = setups[familyOf(p.variant)] || setups[0]
      const accel = drive(p, setup, input, dt, traction)
      turn(p, this.curvature, setup, dt, accel, traction)
    }
    this.curvature = this.course?this.course.curvature(p.s):curvatureAt(p.s)
    const rail=this.guardrail(fromX)
    let angularProof=false
    if(continuous&&!rail&&dt>0&&dt<=.05&&Math.abs(p.slip-fromSlip)>.03+dt*6&&
      Math.abs(p.slip)<=Math.PI&&Math.abs(fromSlip)<=Math.PI&&
      Math.abs(Math.atan2(fromVX,fromV)-fromHeading)<.012&&Math.cos(fromYaw-fromHeading-fromSlip)>.99992){
      // Independent kinematic check of the actual integrator rotation,
      // with the road tangent removed. Only the exact physical step can
      // explain a large angular change; the spatial gates remain intact.
      const error=p.yaw-fromYaw-.5*(fromRate+p.dynamics.yawRate)*dt+fromCurvature*(p.s-fromS)
      angularProof=Math.abs(Math.atan2(Math.sin(error),Math.cos(error)))<.003
    }
    this.award(dt,rail,landing,angularProof)
  }
}
