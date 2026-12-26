import {wrap,elevation} from './atlas.js'
import {isSoloNitroPractice} from '../nitro-practice.js'

// The original Signal East equalizer landmark stays at its authored
// location. The native Bassline turnoff is a separate physical entrance;
// keep the historical discovery key and the Solo practice shortcut.
export const basslineDescentIndex=16
export const basslineDiscoveryKey='highway.city.bassline1'
export const basslineGate=Object.freeze({
  id:'bassline-highway',index:basslineDescentIndex,name:'Bassline Highway',
  number:'17',zone:2,x:360,z:-780,radius:13,ink:0x73fff0,markerX:382,travel:'beam',
  location:'Signal East · West avenue',
  approach:'Stay on the west avenue and drive past the neon equalizer monument.',
  guideTitle:'Mark the neon equalizer monument on the west avenue'
})
const altitude=elevation(basslineGate.x,basslineGate.z)
export const basslineArrival=Object.freeze({
  x:basslineGate.x,z:basslineGate.z+48,
  altitude:elevation(basslineGate.x,basslineGate.z+48),azimuth:0
})

export function passesBasslineGate(game){
  const p=game?.player
  return !!game?.city&&!!p&&!p.ridge&&!p.prototype&&!p.airborne&&p.v>.4&&
    !game.arena?.active&&!game.cinematic&&!isSoloNitroPractice(game)&&
    Math.abs(p.altitude-altitude)<2.7&&
    Math.abs(wrap(p.x-basslineGate.x))<=basslineGate.radius&&
    Math.abs(wrap(p.z-basslineGate.z))<=basslineGate.radius
}
