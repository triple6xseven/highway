import {elevation} from './atlas.js'

const x=61,z=759,y=elevation(x,z)
export const tapeBandstand=Object.freeze({x,y,z})
export const tapeStage=Object.freeze({bottom:-.13,top:.78,outline:Object.freeze([
  [-11.3,-8],[11.3,-8],[13,-6.5],[13,5.7],[11.7,8],[-11.7,8],[-13,5.7],[-13,-6.5]
].map(Object.freeze))})

// Local metres as [x, bottom, z, width, height, depth] in paint order.
// A seat, its back, and the central footing each keep their own envelope.
export const tapeBenchParts=Object.freeze([-1,1].flatMap(side=>[-16.32,-11.63].flatMap(w=>[
  [side*6.9,.13,w,.81,.62,1.02], [side*6.9,.67,w,5.4,.15,.96], [side*6.9,.71,w-.39,5.37,.68,.15]
])).map(Object.freeze))

const solid=([u,v,s,w,h,d])=>Object.freeze({x:x+u,y:y+v,z:z+s,w,h,d,kind:'sceneProp'})
const stage=[]
const strip=([a,z0],[b,z1],n)=>{
  const d=(z1-z0)/n
  for(let i=0;i<n;i++){
    const w=2*Math.min(a+(b-a)*i/n,a+(b-a)*(i+1)/n)
    stage.push([0,tapeStage.bottom,z0+(i+.5)*d,w,tapeStage.top-tapeStage.bottom,d])
  }
}
const [,front,frontCorner,backCorner,back]=tapeStage.outline
// Use inner steps on the two chamfers; never extend a rectangular
// collider past the visible timber. The long edge and flat front remain
// exact. The shell is open scenery and contributes no enclosing box.
strip(front,frontCorner,4)
strip(frontCorner,backCorner,1)
strip(backCorner,back,4)
export const tapeBandstandSolids=Object.freeze([...stage,...tapeBenchParts].map(solid))
