import {elevation} from './atlas.js'

export const tapeShelterBeamBase=u=>4.49-.073*(u+4.18)-.32-.19
export const tapeShelterRoof=u=>tapeShelterBeamBase(u)+.51
export const tapeShelterBays=Object.freeze([-3.025,3.025])
export const tapeShelterRear=2.31

const solid=(x,y,z,w,h,d)=>Object.freeze({x,y,z,w,h,d,kind:'sceneProp'})
function shade(tileX,tileZ,x,z,roof,accent){
  const side=Math.sign(x),y=elevation(x,z)
  const posts=tapeShelterBays.map(v=>{
    const X=x+side*tapeShelterRear,Z=z+v,ground=elevation(X,Z)
    const foundation=solid(X,ground-.035,Z,.64,.30,.48)
    const capY=y+tapeShelterBeamBase(tapeShelterRear)-.22
    const post=solid(X,ground+.265,Z,.50,capY-ground-.265,.38)
    const capital=solid(X,capY,Z,.64,.24,.46)
    return Object.freeze({foundation,post,capital})
  })
  const benchX=x+side*1.95
  const legs=[-1.57,1.57].map(v=>solid(benchX,y-.05,z+v,.53,.54,.49))
  const seat=solid(benchX,y+.48,z,.96,.135,4.65)
  return Object.freeze({tileX,tileZ,x,y,z,side,roof,accent,posts:Object.freeze(posts),legs:Object.freeze(legs),seat})
}

// The three bays have the same sound structural layout but different
// glazes. Only the exact visible grounded furniture has collision.
export const tapeBeachShelters=Object.freeze([
  shade(-60,660,-24,628,0xa96d70,0xb27b79),
  shade(60,540,24,575,0x52847f,0x71928b),
  shade(-60,420,-24,405,0xb88163,0xba9276)
])
export const tapeBeachShelterSolids=Object.freeze(tapeBeachShelters.flatMap(s=>[
  ...s.posts.flatMap(p=>[p.foundation,p.post,p.capital]),...s.legs,s.seat
]))
