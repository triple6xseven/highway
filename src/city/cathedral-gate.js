import {wrap,elevation} from './atlas.js'
import {isSoloNitroPractice} from '../nitro-practice.js'
import {cityDescentBlock} from './descent-entry.js'

// A street landmark, not a new City physics pose, challenge ID or record.
// The east avenue runs past the Night Basilica without crossing its walls.
export const cathedralDescentIndex=15
export const cathedralGate=Object.freeze({
  id:'eclipse-cathedral',index:cathedralDescentIndex,name:'Eclipse Cathedral',
  number:'13',zone:8,x:600,z:660,radius:13,ink:0xe9b789,markerX:578,travel:'seals',
  location:'Night Basilica · East avenue',
  approach:'Stay on the east avenue and drive past the golden eclipse monument.'
})
const altitude=elevation(cathedralGate.x,cathedralGate.z)
export const cathedralArrival=Object.freeze({
  x:cathedralGate.x,z:cathedralGate.z+48,
  altitude:elevation(cathedralGate.x,cathedralGate.z+48),azimuth:0
})

export function passesCathedralGate(game){
  const p=game?.player
  return !!game?.city&&!!p&&!p.ridge&&!p.prototype&&!p.airborne&&p.v>.4&&
    !game.arena?.active&&!game.cinematic&&!isSoloNitroPractice(game)&&
    Math.abs(p.altitude-altitude)<2.7&&
    Math.abs(wrap(p.x-cathedralGate.x))<=cathedralGate.radius&&
    Math.abs(wrap(p.z-cathedralGate.z))<=cathedralGate.radius
}
export const cathedralEntryBlock=game=>cityDescentBlock(game,cathedralGate.name)
