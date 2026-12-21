import {block,elevation,meetSpots} from './atlas.js'

// Only the little gold-and-turquoise entry to Marble Arcade is frangible,
// not the other meet lots, temple portals, or descent checkpoints.
export const marbleMeet=meetSpots.find(m=>m.id==='marble')
export const marbleGateZ=marbleMeet.z-16.5
export const marbleGateY=elevation(marbleMeet.x,marbleGateZ)
export const marbleSupports=[-1,1].map(side=>({
  x:marbleMeet.x+side*5.9,z:marbleGateZ,w:.79,d:.85,h:5.4,
  y:elevation(marbleMeet.x+side*5.9,marbleGateZ)-.2
}))
export const marbleTile=tile=>Math.abs(marbleMeet.x-tile.x+.001)<block*.5&&
  Math.abs(marbleMeet.z-tile.z+.001)<block*.5
export const archBase=160,archEnd=184
export const archMode=(part,finish)=>archBase+8*part+finish
export const archFinish=mode=>mode>=archBase&&mode<archEnd?(mode-archBase)%8:mode
