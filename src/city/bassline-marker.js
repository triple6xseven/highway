import {block,elevation} from './atlas.js'
import {basslineGate} from './bassline-gate.js'

const {markerX:x,z,ink}=basslineGate
// A sculptural, non-animated neon equalizer on the verge. Its stacked
// silhouettes and vertical pink edge are recognizable even at road speed.
export function paintBasslineMarker(mesh,tile){
  if(x<tile.x-block/2||x>=tile.x+block/2||z<tile.z-block/2||z>=tile.z+block/2)return
  const y=elevation(x,z),metal=0x20203a
  mesh.box(x,y-.2,z,4.8,.55,5.8,metal,4)
  mesh.box(x,y+.35,z,4.2,.37,4.8,0x563c77,4)
  const heights=[1.8,3.8,5.5,2.7,4.6,3.4,1.9]
  for(let i=0;i<heights.length;i++){
    const zz=z+(i-3)*.65,h=heights[i]
    mesh.box(x,y+.72,zz,.92,h,.46,metal,4)
    mesh.quad([x-.47,y+.88,zz-.19],[x-.47,y+.88,zz+.19],
      [x-.47,y+.52+h,zz+.19],[x-.47,y+.52+h,zz-.19],i%3===0?0xff79bd:ink,2)
  }
  mesh.glow(x,y+3,z,ink,3.5)
}
