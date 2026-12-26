import {wrap,elevation} from './atlas.js'
import {isSoloNitroPractice} from '../nitro-practice.js'
import {cityDescentBlock} from './descent-entry.js'
export {orbitalDescentIndex} from './descent-entry.js'

// The City landmark points to the local standalone course, never a City
// mountain pose, network/replay slot, or ranked activity ID.
export const orbitGate=Object.freeze({
  id:'orbital-descent',name:'Orbital Descent',number:'15',zone:4,
  x:-120,z:174,radius:13,ink:0x9fe5ff,markerX:-142,
  location:'Helios Plaza · West road',
  approach:'Drive past the blue ring on the road west of the Orbital Radar.'
})
const altitude=elevation(orbitGate.x,orbitGate.z)
// Park outside the discovery band, on the same road and facing the ring.
// This is an ordinary City spawn, not a new activity or a valid score gate.
export const orbitArrival=Object.freeze({
  x:orbitGate.x,z:orbitGate.z+48,altitude:elevation(orbitGate.x,orbitGate.z+48),azimuth:0
})

export function passesOrbitGate(game){
  const p=game?.player
  return !!game?.city&&!!p&&!p.ridge&&!p.prototype&&!p.airborne&&p.v>.4&&
    !game.arena?.active&&!isSoloNitroPractice(game)&&
    Math.abs(p.altitude-altitude)<2.7&&
    // A band across the street, not a circle that narrows towards the curb.
    Math.abs(wrap(p.x-orbitGate.x))<=orbitGate.radius&&Math.abs(wrap(p.z-orbitGate.z))<=orbitGate.radius
}
export const orbitEntryBlock=game=>cityDescentBlock(game,orbitGate.name)
