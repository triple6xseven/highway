// A deliberate two-pedal, low-speed manoeuvre. These are pedal, brake and
// contact-patch forces, never prescribed speed, yaw, steering or scored slip.
import {hasDrive3Rules} from './version.js'

const unit=x=>Math.min(1,Math.max(0,x))
export function twoPedals(p,road,input){
  return hasDrive3Rules(road.version)&&!p.prototype&&!p.airborne&&!p.dynamics?.recovering&&p.gear===1&&!input.nitro&&
    (input.handbrake||0)<.08&&input.throttle>=.72&&input.brake>=.72
}
export function lineLock(p,d,road,input){
  // A parked car establishes support on its first tick. Neither an unloaded
  // side nor a car resting on its roof can stage a line lock.
  return !road.reverse&&twoPedals(p,road,input)&&d.frontLoad>0&&d.rearLoad>0?
    unit((7-Math.hypot(d.longitudinal,d.lateral))/3):0
}
// A rear-biased AWD centre coupling still drives both ends, but routes
// most torque away from the held axle (vice versa for front-biased cars).
export const burnShare=front=>front<=.5?.24*front:1-.24*(1-front)

// Hold the non-spinning axle through its contact patch. A locked tyre can
// react DRIVE force at zero wheel speed, which a purely viscous tyre spring
// cannot represent. Steering progressively bleeds holding pressure: driven
// wheels roll the car forward and generate the turn via the real rack.
export function holdAxle(p,d,setup,road,dt,burn,frontShare){
  const front=frontShare<=.5
  const steer=d.wheelAngle,c=Math.cos(steer),s=Math.sin(steer)
  const turn=unit(Math.abs(steer)/setup.lock)
  const lock=burn*p.brake*(1-.96*turn)
  const axis=front?d.frontFx:d.rearFx
  const limit=front?d.frontLimit:d.rearLimit
  const load=front?d.frontLoad:d.rearLoad
  const lateral=front?d.frontFy:d.rearFy
  // Blend a little pressure onto the inside driven wheel once there is real
  // wheelspin. Its longitudinal braking force acts at half a track width;
  // no yaw impulse exists without grounded traction and steering lock.
  const spin=front?d.rearWheel-d.longitudinal:d.frontWheel-d.longitudinal
  const drivenFx=front?d.rearFx:d.frontFx
  const bias=Math.min(Math.max(0,drivenFx),.17*(front?d.rearLimit:d.frontLimit))*
    turn*burn*p.brake*unit((spin-1)/5)
  if(front)d.rearFx-=bias
  else d.frontFx-=bias
  const force=d.frontFx*c-d.frontFy*s+d.rearFx+d.gradeForce
  const alignment=front?c:1
  const u=d.longitudinal
  const room=Math.min(limit,load*1.35)*lock
  const wanted=axis-(force+u*setup.mass/Math.max(1e-6,dt))/alignment
  const max=Math.sqrt(Math.max(0,room*room-lateral*lateral))
  const clamped=Math.max(-max,Math.min(max,wanted))
  if(front)d.frontFx=clamped
  else d.rearFx=clamped
  return Math.sign(steer)*setup.track*.5*bias
}

// Read-only VFX signal: no tyre speed, no smoke, even with both buttons held.
// Signed output identifies the axle; the magnitude follows actual tread slip.
export function burnoutScrub(p){
  const d=p.dynamics
  if(!d||p.airborne||!(p.brake>.48&&p.boost>.45)||Math.abs(d.longitudinal)>8)return 0
  // Use each axle's own measured slip (the front contact is steered), not
  // wheel speed against the centre of mass. An unloaded axle can legitimately
  // keep spinning, including after landing on the roof, but has nothing to rub.
  const front=d.frontLoad>0&&d.frontLongSlip>.4?unit((d.frontLongSlip-.4)/2)*unit(d.frontLoad/300):0
  const rear=d.rearLoad>0&&d.rearLongSlip>.4?unit((d.rearLongSlip-.4)/2)*unit(d.rearLoad/300):0
  return front>rear?-front:rear
}
