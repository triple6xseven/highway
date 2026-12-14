import {clamp} from './assists.js'

// City-only fantasy setup. The temporary electric axle shares the load
// during launch, then hands torque back to the original differential. No
// clock or position multiplier. Brake, throttle and steering share an ellipse.
export function launchTorque(p,d,setup,ratio){
  const u=Math.max(0,d.longitudinal)
  const low=clamp(1-(u-23)/24,0,1)
  const speed=clamp(1-(u-70)/37,0,1)
  const fill=(.96+.04*setup.grip)*low
  const impulse=(18.8*fill+4.4*speed+15.2*p.nitro*speed)*p.boost
  const drive=d.torque*ratio*setup.finalDrive*setup.efficiency
  d.axleTorque=drive+impulse*setup.mass*setup.radius
}

export function frontShare(d,setup){
  const contact=d.frontLoad+d.rearLoad
  if(!contact)return setup.driveFront
  const weight=d.frontLoad/contact
  const share=clamp(1-(d.longitudinal-27)*.017,.33,.98)
  return setup.driveFront+(weight-setup.driveFront)*share
}

export function longitudinalGrip(p,d){
  const sprint=clamp(1-(d.longitudinal-23)/38,0,1)
  return 1.92+1.23*sprint+1.44*p.nitro
}
