import {clamp} from './assists.js'

// Explicit, local, unranked City session. Never inferred from a missing peer,
// derived from transient UI state, or negotiated as a competitive ruleset.
export const soloNitroBoost='solo-boost-v1'

export function activeSoloNitro(road,p){
  if(road.nitroRule!==soloNitroBoost||p.empty||p.airborne||road.reverse||!p.nitro)return 0
  // Fade the added boost inside the last ~130 ms of fuel. The regular
  // boost/empty state, throttle assist and recharge keep their stock timing.
  return p.nitro*clamp(p.tank*25,0,1)
}

// Straight boost may use unused front-axle traction, most strongly at
// launch. The axle still goes entirely through its original tyre ellipse.
export function soloDriveShare(p,d,setup,push){
  if(!push)return setup.driveFront
  const load=d.frontLoad+d.rearLoad
  if(!load)return setup.driveFront
  const speed=.27+.18*clamp(1-(d.longitudinal-7)/17,0,1)
  const straight=1-clamp(Math.max(2.4*Math.abs(p.steer),6*Math.abs(p.slip),3*p.brake,4*p.handbrake),0,1)
  const unused=Math.max(0,d.frontLoad/load-setup.driveFront)
  return setup.driveFront+unused*push*speed*straight
}
