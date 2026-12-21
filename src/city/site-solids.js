import {elevation,hairpin} from './atlas.js'

// Fields are in metres. Only painted, grounded mass gets a collider;
// the courtyard paving, inscriptions and air above the blade are open.
export const dawnDial=Object.freeze({x:-513,z:76})
const dialX=8,dialZ=7,dialCut=12,innerScale=.84
const dialY=elevation(dawnDial.x,dawnDial.z)
export const dawnDialCourt=Object.freeze({
  rim:Object.freeze([[dialX,dialCut-dialX],[dialCut-dialZ,dialZ],[-(dialCut-dialZ),dialZ],[-dialX,dialCut-dialX],
    [-dialX,-(dialCut-dialX)],[-(dialCut-dialZ),-dialZ],[dialCut-dialZ,-dialZ],[dialX,-(dialCut-dialX)]].map(p=>Object.freeze(p))),
  innerScale,lower:.23,upper:.43
})

// This low, solid paving is a floor, not a wall. It shares the clipped
// corners of the visible octagon. Check the narrow bounds before doing any
// further work, so normal road ticks do not scan a new list of surfaces.
export function dawnDialCourtFloor(x,z,altitude,out){
  const u=Math.abs(x-dawnDial.x),v=Math.abs(z-dawnDial.z)
  if(u>dialX||v>dialZ||u+v>dialCut)return
  const inner=u<=dialX*innerScale&&v<=dialZ*innerScale&&u+v<=dialCut*innerScale
  const y=dialY+(inner?dawnDialCourt.upper:dawnDialCourt.lower)
  if(y<=out.y||y>altitude+.44)return
  out.y=y
  out.structure=dawnDialCourt
  out.gx=out.gz=0
}
export const dawnDialPlinth=Object.freeze({w:2.77,h:.57,d:2.6,offset:dawnDialCourt.upper})
export const dawnDialFooting=Object.freeze({
  x:dawnDial.x,z:dawnDial.z,y:elevation(dawnDial.x,dawnDial.z)-.02,
  w:dawnDialPlinth.w,d:dawnDialPlinth.d,h:dawnDialPlinth.offset+dawnDialPlinth.h+.02,kind:'sceneProp'
})

export function sceneBox(x,y,z,w,h,d){
  return Object.freeze({x,y,z,w,h,d,kind:'sceneProp'})
}

// Permanent ground supports, not one AABB spanning the open gate. The
// previous middle shrine placed its posts directly in the z=480 cross street.
export const lyraShrines=Object.freeze([661,499,336].map(z=>{
  const x=-480+hairpin(z),y=elevation(x,z),span=13
  const bases=[-1,1].map(s=>sceneBox(x+span*s,y,z,1.24,2.2,1.45))
  const posts=[-1,1].map(s=>sceneBox(x+span*s,y-1,z,.84,10.96,.97))
  return Object.freeze({x,y,z,span,bases:Object.freeze(bases),posts:Object.freeze(posts)})
}))

const archZ=666,archX=-480+hairpin(archZ)
export const canyonPiers=Object.freeze([-1,1].map(s=>{
  const x=archX+s*12.7
  return sceneBox(x,elevation(x,archZ)-.35,archZ,3.15,8.5,3.7)
}))

// Paired bridges clear the carriageway and the legacy movable props.
// The deck and light ribbons are overhead; the bases are the contact shape.
export const relayFootbridges=Object.freeze([
  [480,-322,0],[600,-322,1],[480,-440,1],[600,-404,2],
  [480,-521,2],[600,-524,3],[480,-622,3],[600,-632,4]
].map(([x,z,index])=>{
  const piers=[-1,1].map(s=>sceneBox(x+s*15,-.6,z,1.5,18+(index%2)*2,2.1))
  return Object.freeze({x,z,index,piers:Object.freeze(piers)})
}))
export const civicSolids=Object.freeze([
  dawnDialFooting,...lyraShrines.flatMap(a=>[...a.bases,...a.posts]),
  ...canyonPiers,...relayFootbridges.flatMap(a=>a.piers)
])
