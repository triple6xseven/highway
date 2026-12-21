import {elevation} from './atlas.js'
import {chunkIndex} from './blocks.js'
import {dawnDial,dawnDialCourt,dawnDialPlinth} from './site-solids.js'
export {dawnDial} from './site-solids.js'

const travertine=0xe6b788,stone=0xb5806e,basalt=0x594052
const patina=0x44666a,copper=0xac6348,brass=0xe9aa5d,amber=0xf5c181

// Between the columns on the west side of Temple Drift. The engraved
// paving is separate from the solid plinth at its center.
const tileIndex=chunkIndex(dawnDial.x,dawnDial.z)
const {rim:octagon,innerScale,lower,upper}=dawnDialCourt

export function paintAsterionCourt(mesh,tile){
  if(chunkIndex(tile.x,tile.z)!==tileIndex)return false
  const {x,z}=dawnDial,y=elevation(x,z)
  const p=(u,v,w)=>[x+u,y+v,z+w]
  const triangle=(a,b,c,ink)=>mesh.quad(a,b,c,c,ink)
  // Two broad steps around the octagonal court. Leave clear gaps between
  // the steps and the old marble columns, rather than filling the verge.
  const at=(i,s,v)=>p(octagon[i][0]*s,v,octagon[i][1]*s)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    mesh.quad(at(j,1,.04),at(i,1,.04),at(i,1,lower),at(j,1,lower),basalt)
    mesh.quad(at(j,1,lower),at(i,1,lower),at(i,innerScale,lower),at(j,innerScale,lower),stone,4)
    mesh.quad(at(j,innerScale,lower),at(i,innerScale,lower),at(i,innerScale,upper),at(j,innerScale,upper),stone,4)
    mesh.quad(at(j,innerScale,upper),at(i,innerScale,upper),p(0,upper,0),p(0,upper,0),travertine,4)
  }
  // An inlaid compass, with the longer arm facing the avenue. Broad
  // copper marks read at road speed without paint or lights in the lane.
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,ca=Math.cos(a),sa=Math.sin(a)
    const length=i===0?6.24:i%2?4.7:5.43
    const dial=(u,v)=>p(u*ca-v*sa,.448,u*sa+v*ca)
    mesh.quad(dial(1.34,-.41),dial(1.34,.41),dial(length,0),dial(length-.58,-.26),
      i%2?patina:copper)
  }
  // A folded blade with real thickness: the split catches dawn light and
  // remains visible from both directions without a second material.
  mesh.box(x,y+dawnDialPlinth.offset,z,dawnDialPlinth.w,dawnDialPlinth.h,dawnDialPlinth.d,basalt,4)
  mesh.box(x,y+1,z,2.34,.32,2.12,stone,4)
  const blade=(u,v,w)=>p(.82*u-.57*w,v,.57*u+.82*w)
  const toe=blade(-1.06,1.30,0),crest=blade(.18,8.85,0),tail=blade(4.5,4.39,0)
  for(const s of [-1,1]){
    const ridge=blade(1.18,4.69,.61*s)
    triangle(toe,crest,ridge,s>0?copper:patina)
    triangle(crest,tail,ridge,s>0?brass:copper)
    triangle(tail,toe,ridge,s>0?patina:stone)
  }
  for(const w of [-4.7,4.7]){
    // Recessed amber markers, not glow sprites or additional lights.
    mesh.quad(p(2.64,.45,w-.25),p(2.64,.45,w+.25),p(3.66,.45,w+.25),p(3.66,.45,w-.25),amber,2)
  }
  return true
}
