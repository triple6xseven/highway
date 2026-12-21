import {elevation,wrap} from './atlas.js'

export const tapeShelterBeamBase=u=>4.49-.073*(u+4.18)-.32-.19
export const tapeShelterRoof=u=>tapeShelterBeamBase(u)+.51
export const tapeShelterBays=Object.freeze([-3.025,3.025])
export const tapeShelterRear=2.31
export const shelterFallSeconds=2.2
export const shelterRubbleSeconds=48
export const shelterImpactSpeed=14.5

const solid=(x,y,z,w,h,d)=>Object.freeze({x,y,z,w,h,d,kind:'sceneProp'})
function shade(id,tileX,tileZ,x,z,roof,accent){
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
  return Object.freeze({id,tileX,tileZ,x,y,z,side,roof,accent,posts:Object.freeze(posts),legs:Object.freeze(legs),seat})
}

// The three bays have the same sound structural layout but different
// glazes. Only the exact visible grounded furniture has collision.
export const tapeBeachShelters=Object.freeze([
  shade(0,-60,660,-24,628,0xa96d70,0xb27b79),
  shade(1,60,540,24,575,0x52847f,0x71928b),
  shade(2,-60,420,-24,405,0xb88163,0xba9276)
])
export const tapeShelterMembers=Object.freeze(tapeBeachShelters.flatMap(shade=>[
  ...shade.posts.flatMap(post=>Object.values(post)),...shade.legs,shade.seat
].map(solid=>Object.freeze({solid,shelterId:shade.id}))))
export const tapeBeachShelterSolids=Object.freeze(tapeShelterMembers.map(m=>m.solid))

export function inShelterArea(shade,car){
  return car&&Math.abs(wrap(car.x-shade.x))<14&&Math.abs(wrap(car.z-shade.z))<16
}
