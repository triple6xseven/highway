import {elevation,wrap} from './atlas.js'

export const tapeShelterBeamBase=u=>4.49-.073*(u+4.18)-.32-.19
export const tapeShelterRoof=u=>tapeShelterBeamBase(u)+.51
export const tapeShelterBays=Object.freeze([-3.025,3.025])
export const tapeShelterRear=2.31
export const shelterFallSeconds=2.2
export const shelterRubbleSeconds=48
export const shelterImpactSpeed=14.5

const solid=(x,y,z,w,h,d)=>Object.freeze({x,y,z,w,h,d,kind:'sceneProp'})
function shade(id,tileX,tileZ,x,z,roof,accent,side=Math.sign(x),fascia=0xa98d72,seatColor=0x94684e){
  const y=elevation(x,z)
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
  return Object.freeze({id,tileX,tileZ,x,y,z,side,roof,accent,fascia,seatColor,posts:Object.freeze(posts),legs:Object.freeze(legs),seat})
}

// The three bays have the same sound structural layout but different
// glazes. Only the exact visible grounded furniture has collision.
export const tapeBeachShelters=Object.freeze([
  shade(0,-60,660,-24,628,0xa96d70,0xb27b79),
  shade(1,60,540,24,575,0x52847f,0x71928b),
  shade(2,-60,420,-24,405,0xb88163,0xba9276)
])
// Curated pull-offs at real destinations, clear of the driving lines, parking
// spots and pass approaches. Side is away from the adjacent avenue, NOT
// the sign of world X. Append new IDs: the three original ones never move.
export const cityShelters=Object.freeze([...tapeBeachShelters,
  // Asterion, west sidewalk of the marble arcade: pale clay and bronze.
  shade(3,-540,-60,-505,-24,0xc0ad80,0xa78350,-1,0x917349,0x856641),
  // Signal East, walk south of Relay Yard: blue enamel and steel trim.
  shade(4,420,-540,458,-568,0x658495,0x7d969c,-1,0x607583,0x697478),
  // Glassline, west side of the Roofline avenue: smoke glass-green glaze.
  shade(5,540,300,578,265,0x66968f,0x8db6ae,-1,0x697c81,0x706969),
  // Night Basilica, outer street for the Violet Vigil court: plum and brass.
  shade(6,540,540,574,554,0x856f83,0xa69087,-1,0x927c69,0x795b54)
])
const membersOf=shades=>Object.freeze(shades.flatMap(shade=>[
  ...shade.posts.flatMap(post=>Object.values(post)),...shade.legs,shade.seat
].map(solid=>Object.freeze({solid,shelterId:shade.id}))))
export const tapeShelterMembers=membersOf(tapeBeachShelters)
export const cityShelterAdditions=membersOf(cityShelters.slice(tapeBeachShelters.length))
export const tapeBeachShelterSolids=Object.freeze(tapeShelterMembers.map(m=>m.solid))

export function inShelterArea(shade,car){
  return car&&Math.abs(wrap(car.x-shade.x))<14&&Math.abs(wrap(car.z-shade.z))<16
}
