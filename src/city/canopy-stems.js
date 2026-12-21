import {columnShape,columnContact,columnBoom,inColumn} from './column-profile.js'

// The ground trunks are convex nine-sided frusta. The crowns, caps and
// hanging lights of Little Giant Wood are decorative, not flat platforms.
const n=9
const tree=Object.freeze({base:4.6,tip:2.5,lift:0,n})
const mushroom=Object.freeze({base:4.4,tip:2.8,lift:5,n})
export const canopyStemRadius=Math.max(tree.base,mushroom.base)
export const canopyStem=b=>b.serial%3===0?tree:mushroom
export const canopyStemHeight=(b,s)=>b.top-(b.y+6)+s.lift
const shape=columnShape(n)

export function inCanopyStem(b,x,y,z,margin){
  const s=canopyStem(b)
  return inColumn(shape,canopyStemHeight(b,s),s.base,s.tip,x,y-b.y,z,margin)
}
export function canopyBoom(b,x,y,z,dx,dy,dz,limit,pad){
  const s=canopyStem(b)
  return columnBoom(shape,canopyStemHeight(b,s),s.base,s.tip,x,y-b.y,z,dx,dy,dz,limit,pad)
}
export function canopyContact(out,b,bottom,x,z,s,c,length,width,radius){
  const stem=canopyStem(b)
  return columnContact(out,shape,canopyStemHeight(b,stem),stem.base,stem.tip,bottom-b.y,x,z,s,c,length,width,radius)
}
