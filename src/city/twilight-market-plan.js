import {elevation,hash} from './atlas.js'

// Resolve the old painted stalls once against the original block layout.
// The fabric shade and the open space on either side are not a box.
export function planTwilightMarket(tile){
  const tag=tile.x*7+tile.z
  if(hash(tag)<=.80||tile.x<=0||tile.z>=310||tile.z<=-495)return null
  const x=tile.x+30,z=tile.z-32
  if(tile.solids.some(b=>Math.abs(x-b.x)<=b.w*.5+4&&Math.abs(z-b.z)<=b.d*.5+3))return null
  const y=elevation(x,z)
  const part=(up,w,h,d)=>({x,y:y+up,z,w,h,d,kind:'sceneProp',marketCounter:true})
  return {x,y,z,tag,body:part(.07,6.6,.91,1.52),top:part(.99,6.9,.12,1.71)}
}
