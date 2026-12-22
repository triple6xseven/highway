// Optional cosmetic extension on the ordinary City update. Never feed an
// observed wheel speed back into a car, contact impulse, score or input tape.
// The sign identifies the axle; the magnitude is measured wheel surface speed, dm/s.
import {burnoutScrub} from '../physics/burnout.js'

export function encodeTread(p,parked=false){
  if(parked||p.prototype)return 0
  const scrub=burnoutScrub(p)
  if(!scrub)return 0
  const d=p.dynamics
  const spin=scrub<0?d.frontWheel:d.rearWheel
  const speed=Math.min(80,Math.max(0,spin))
  return Math.sign(scrub)*Math.round(speed*10)
}

export function readTread(value,p){
  if(!Number.isInteger(value)||Math.abs(value)>800||!value||p.prototype||
     p.brake<.45||p.airY>.05||Math.abs(p.tumbleRoll||0)>1.1||
     Math.abs(p.tumblePitch||0)>1.1||Math.hypot(p.mx,p.mz)>8.5)return 0
  return value
}
export function liveTread(peer,now){
  // A parked seat updates at 240 ms; tolerate one lost sample. Never let the
  // last plume or wheel rotation run forever on a suspended tab/connection.
  return peer.away||now-peer.lastReceived>570?0:(peer.previous?.tread||0)*.1
}
export function treadSmoke(speed,travel){
  return Math.sign(speed)*Math.min(1,Math.max(0,(Math.abs(speed)-travel-1.6)/8))
}
