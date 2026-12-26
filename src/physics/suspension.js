import {continuousSupport} from './version.js'
import {bothAxes,landBoth,landEnd,settleBoth,settleEnd} from './endwise.js'
import {freeRoll,landRoll,rollRadius2,settleRoll,tireSupport} from './air-chassis.js'
import { clamp } from './assists.js'

export const gravity = 9.81

// Squared radii of gyration around the ground-level roll and pitch axes.
const rollInertia = car => .21*car.track**2+car.cgHeight**2
const pitchInertia = car => .10*car.wheelbase**2+car.cgHeight**2

// Relative body travel in metres, positive at droop. Damper load acts
// through the sprung chassis while a faster path carries tyre deflection.
// Airborne wheels can extend, but the road cannot pull a flying car down.
function heave(d,setup,dt,accel,free){
  const w=setup.stiffness*1.22
  const stop=free ? .055 : 0
  const spring=w*w*(stop-d.deflection)
  const damper=2*setup.damping*w*(d.heaveRate>0?1.06:.83)
  const force=spring-damper*d.heaveRate
  d.heaveRate+=dt*(force-accel)
  d.deflection+=dt*d.heaveRate
  if(d.deflection<-.131){d.deflection=-.131;d.heaveRate=Math.max(0,d.heaveRate)}
  if(d.deflection>.081){d.deflection=.081;d.heaveRate=Math.min(0,d.heaveRate)}
  return force
}

// In flight the nose has its own angular momentum. The body pitches
// slowly into the slipstream. Wheel torque can trim a jump, but cannot
// steer the centre of mass or reduce gravity. Road-relative views subtract
// the grade underneath the car only after integrating world pitch.
export function liftOff(p,grade=0,setup=null){
  const d=p.dynamics
  d.flightAngle=p.airPitch+grade
  if(setup&&!p.prototype){
    p.tumbleRoll??=0
    d.flightRate=clamp(p.pitchRate,-2.4,2.4)
    d.bankRate=clamp((p.tumbleRoll?d.bankRate:0)+p.rollRate,-8,8)
    p.pitchRate=p.rollRate=d.wheelImpulse=0
    return
  }
  if(d.wheelImpulse!=null&&!p.prototype){
    // The contact frame stays tilted when it leaves a sloped or banked lip.
    // Suspension angles remain as offsets, but their angular velocity now
    // belongs to the free body. Do not spend it twice on the first air tick.
    d.flightRate=clamp(p.pitchRate,-.95,.95)
    d.bankRate=clamp(p.rollRate,-.72,.72)
    p.pitchRate=p.rollRate=d.wheelImpulse=0
    return
  }
  d.flightRate=clamp(p.pitchRate*.64+d.heaveRate*.058,-.52,.52)
  d.bankRate=clamp(p.rollRate*.55,-.33,.33)
}
export function airborneRotation(p,dt,speed,grade=0,bankLimit=.34){
  const d=p.dynamics
  const path=Math.atan2(p.airV,Math.max(9,speed))
  if(d.wheelImpulse!=null&&!p.prototype){
    // Air resists cross-flow and angular velocity, not orientation to the
    // horizon. At very low speed the free chassis carries angular momentum.
    const wind=clamp(speed*speed/1600,0,2.4)
    if(p.tumbleRoll!=null)freeRoll(p,dt,wind)
    d.flightRate+=dt*wind*(.92*clamp(path-(d.flightAngle+p.pitch),-.72,.72)-.56*d.flightRate)
    d.flightAngle=clamp(d.flightAngle+dt*d.flightRate,-.68,.64)
    p.airPitch=d.flightAngle-grade
    if(p.tumbleRoll!=null)return
    d.bankRate*=Math.max(0,1-dt*(.09+.37*wind))
    p.roll=clamp(p.roll+d.bankRate*dt,-bankLimit,bankLimit)
    return
  }
  const flow=clamp(speed*.022,.25,1.9)
  const trim=(p.boost||0)*.075-p.brake*.29-(p.handbrake||0)*.13
  const moment=flow*(1.9*(clamp(path,-.53,.53)-d.flightAngle)-1.12*d.flightRate)
  d.flightRate+=dt*(moment+trim-.095)
  d.flightAngle=clamp(d.flightAngle+dt*d.flightRate,-.56,.54)
  p.airPitch=d.flightAngle-grade
  if(p.bank!=null){
    d.bankRate+=dt*(-.85*p.bank-1.42*d.bankRate)
    p.bank=clamp(p.bank+d.bankRate*dt,-bankLimit,bankLimit)
  }
}

// Touchdown velocity is relative to the arriving road. Long jumps on a
// descending road can be kinder than a short jump onto a rising surface.
export function touchdown(p,closing,pitchError,setup=null,continuous=false){
  const d=p.dynamics
  const shock=clamp(closing,0,32)
  d.preLanding=d.touchSpeed=shock
  const kick=Math.min(1,shock/8)
  if(d.wheelImpulse!=null&&!p.prototype){
    // Nose-up lands rear-first: the upward reaction at the rear rotates the
    // nose down, and vice versa. A flat two-axle touchdown doesn't invent
    // a pitching kick. The heave spring below still absorbs the shock.
    p.pitchRate+=clamp((d.flightRate||0)*.64-(pitchError+p.pitch)*shock*.17,-1.05,1.05)*kick
  }else p.pitchRate+=clamp(pitchError*3.1+(d.flightRate||0)*.6,-.98,.98)*kick
  if(setup&&p.tumbleRoll!=null&&!p.prototype){
    if(bothAxes(p))landBoth(p,setup,shock,rollRadius2(setup),continuous)
    else{
      if(p.tumbleRoll)landRoll(p,setup,shock)
      else d.bankRate=0
      if(p.tumblePitch!=null)landEnd(p,setup,shock,pitchError,continuous)
    }
  }else p.rollRate+=clamp(d.bankRate||0,-.28,.28)*kick
  p.rollRate+=clamp(shock*.052*Math.sin(p.slip||0),-.76,.76)
  // Soft compression absorbs most vertical energy. Lateral scrub scales
  // with the difference between the tyre plane and the travel direction.
  return Math.min(.13,shock*(.0011+.003*Math.abs(Math.sin(p.slip||0))+.00022*shock))
}

export function loadAxles(p,d,setup,road,dt) {
  const slope = road.slope||0
  const cosine = 1/Math.sqrt(1+slope*slope)
  const modern=d.deflection!=null
  d.gradeForce = road.deckGrade==null?-setup.mass*gravity*slope*cosine:-setup.mass*gravity*road.deckGrade
  if (p.airborne) {
    if(modern){
      d.gradeForce=d.support=0
      d.airTime+=dt
      heave(d,setup,dt,0,true)
    }
    d.preLanding = Math.max(0,p.v*slope-(p.airV||0))
    d.landing = d.frontLoad = d.rearLoad = d.transfer = 0
    return
  }
  if (d.preLanding>0) {
    d.landing = Math.min(1.3*gravity,d.preLanding*2)
    if(modern){
      d.heaveRate-=Math.min(3.35,d.preLanding*.26)
      d.touchSpeed=d.preLanding
    }
    d.preLanding = 0
  }
  let accel=road.normalAccel??((road.vertical||0)*p.v*p.v*cosine**3)
  if(modern){
    d.airTime=0
    accel=clamp(accel,-gravity*1.8,gravity*2.35)
    const sensed=heave(d,setup,dt,clamp(accel,-gravity,gravity*1.72),false)
    // Keep an immediate load path on sharp edges. A hard landing transfers
    // energy into rebound instead of returning full steady grip instantly.
    accel=.70*accel+.30*sensed
  }
  const resting=road.deckGravity==null?gravity*cosine:road.deckGravity+road.deckAttraction
  const normal = clamp(resting+accel+d.landing,0,3*gravity)
  if(modern)d.support=normal/gravity
  // Once settled, zero times this finite positive decay remains the same
  // signed zero. An actual landing (including its entire tail) is untouched.
  if(d.landing!==0)d.landing *= Math.exp(-dt*setup.stiffness)
  // Use the previous contact acceleration, not gravity on the incline.
  // The spring carries the slower part of the transfer, the links the rest.
  const spring = setup.stiffness**2
  const damper = 2*setup.stiffness*setup.damping
  const pitch = .62*d.ax*setup.cgHeight+.38*pitchInertia(setup)*(spring*p.pitch+damper*p.pitchRate)
  const roll = .62*d.ay*setup.cgHeight+.38*rollInertia(setup)*(spring*p.roll+damper*p.rollRate)
  // Active anti-squat keeps both axles loaded under the city launch motor.
  const lever=road.preset==='adrenaline'?.31:1
  const front = clamp(setup.frontWeight*normal-lever*pitch/setup.wheelbase,
    .055*normal,.945*normal)
  // A car resting on its roof cannot drive through the chassis.
  if((p.tumbleRoll||p.tumblePitch)&&!p.prototype){
    const supported=tireSupport(p.tumbleRoll,p.tumblePitch)
    d.frontLoad=setup.mass*front*supported
    d.rearLoad=setup.mass*(normal-front)*supported
    d.transfer=clamp(setup.mass*roll/setup.track,-.48*setup.mass*normal,.48*setup.mass*normal)*supported
    return
  }
  d.frontLoad = setup.mass*front
  d.rearLoad = setup.mass*(normal-front)
  d.transfer = clamp(setup.mass*roll/setup.track,-.48*setup.mass*normal,.48*setup.mass*normal)
}

export function suspend(p,d,setup,dt,road,bodyContact=false) {
  if(!p.prototype&&(p.tumbleRoll||d.bankRate||p.tumblePitch||d.endRate)){
    const continuous=continuousSupport(road?.version)
    if(bothAxes(p))settleBoth(p,setup,dt,rollRadius2(setup),continuous)
    else{
      if(!bodyContact&&p.tumbleRoll!=null&&(p.tumbleRoll||d.bankRate))settleRoll(p,setup,dt)
      if(p.tumblePitch!=null&&(p.tumblePitch||d.endRate))settleEnd(p,setup,dt,continuous)
    }
  }
  const w = setup.stiffness
  const damper = 2*w*setup.damping
  const roll = d.ay*setup.cgHeight/rollInertia(setup)
  const pitch = d.ax*setup.cgHeight/pitchInertia(setup)
  p.rollRate += (roll-w*w*p.roll-damper*p.rollRate)*dt
  p.pitchRate += (pitch-w*w*p.pitch-damper*p.pitchRate)*dt
  p.roll += p.rollRate*dt
  p.pitch += p.pitchRate*dt
}
