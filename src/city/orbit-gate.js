import {wrap,elevation} from './atlas.js'
import {isSoloNitroPractice} from '../nitro-practice.js'

// Display only: neither a mountain index/pose nor a ranked activity ID.
export const orbitGate=Object.freeze({
  id:'orbital-gauntlet',name:'Orbital Gauntlet',number:'12',zone:4,
  x:-120,z:174,radius:13,ink:0x9fe5ff,markerX:-142,
  location:'Helios Plaza · West road',
  approach:'Drive past the blue ring on the road west of the Orbital Radar.'
})
const altitude=elevation(orbitGate.x,orbitGate.z)
export function passesOrbitGate(game){
  const p=game?.player
  return !!game?.city&&!!p&&!p.ridge&&!p.prototype&&!p.airborne&&p.v>.4&&
    !game.arena?.active&&!isSoloNitroPractice(game)&&
    Math.abs(p.altitude-altitude)<2.7&&
    // A band across the street, not a circle that narrows towards the curb.
    Math.abs(wrap(p.x-orbitGate.x))<=orbitGate.radius&&Math.abs(wrap(p.z-orbitGate.z))<=orbitGate.radius
}
export function orbitEntryBlock(game){
  if(game?.openLAN||game?.match||game?.localRiders?.length||game?.splitTags)
    return 'Switch to Solo to enter orbit'
  if(!game?.city||!game.player||game.player.prototype||game.arena?.active||
    game.daily?.status==='running'||isSoloNitroPractice(game))
    return 'Finish the current activity to enter orbit'
  return ''
}
