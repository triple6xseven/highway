import {clamp} from './assists.js'

// City-only fantasy setup. The temporary electric axle shares the load
// during launch, then hands torque back to the original differential. No
// clock or position multiplier. Brake, throttle and steering share an ellipse.
export function launchTorque(p,d,setup,ratio,extra=0){
  const u=Math.max(0,d.longitudinal)
  const low=clamp(1-(u-23)/24,0,1)
  const speed=clamp(1-(u-70)/37,0,1)
  const fill=(.96+.04*setup.grip)*low
  const impulse=(18.8*fill+4.4*speed+((15.2+13.8*(p.afterglow||0))*p.nitro+3.1*extra)*speed)*p.boost
  const drive=d.torque*ratio*setup.finalDrive*setup.efficiency
  d.axleTorque=drive+impulse*(1-.59*(d.breakaway||0))*setup.mass*setup.radius
}

export function frontShare(d,setup){
  const contact=d.frontLoad+d.rearLoad
  if(!contact)return setup.driveFront
  const weight=d.frontLoad/contact
  const share=clamp(1-(d.longitudinal-27)*.017,.33,.98)
  return setup.driveFront+(weight-setup.driveFront)*share*(1-.57*(d.breakaway||0))
}

export function longitudinalGrip(p,d){
  const sprint=clamp(1-(d.longitudinal-23)/38,0,1)
  return 1.92+1.23*sprint+1.44*p.nitro
}

// Rear compliance changes with lateral work and the load on the outside
// tyre. The handbrake starts with the normal hydraulic bite. At high slip
// it feathers pressure, letting the axle roll again under opposite lock.
export function driftGrip(d,p,setup,front){
  const drift=d.breakaway||0
  const balance=clamp(.273+.13*setup.diff-.14*setup.driveFront,.22,.38)
  return (1.92-.16*p.nitro)*(front?1:1-drift*balance)
}
export function linePressure(d,p){
  const angle=clamp((Math.abs(p.slip)-.096)*3.2,0,1)
  const spin=clamp(Math.abs(d.yawRate)-.58,0,1)
  return p.handbrake*(1-.89*angle-.1*spin)
}
