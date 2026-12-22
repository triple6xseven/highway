import {elevation} from './atlas.js'

// Only structural boxes already emitted by the painters. Never fill the
// space between supports, under a reef span, or above the station slab.
const part=(id,x,y,z,w,h,d)=>({kind:'sceneProp',districtFixture:id,x,y,z,w,h,d})
export const reefLocks=[[-290,12.7],[774,18.45]].map(([z,span])=>({
  z,piers:[-1,1].map(side=>{
    const x=side*span,y=elevation(x,z)
    return {side,x,y,foot:part('reef-lock',x,y-.18,z,3.8,.68,4.7),
      upright:part('reef-lock',x,y+.44,z,2.1,8.75,2.62),
      collar:part('reef-lock',x,y+3.1,z+.02,2.44,.34,2.91)}
  })
}))

// The structure is anchored to the exposed edge of this seeded tower.
// Calculate its real paint/physics coordinates once, after towers exist.
export function windStationAt(tile){
  if(tile.x!==900||tile.z!==-1020)return null
  const tower=tile.solids.find(b=>b.kind==='tower'&&b.x<tile.x-16&&b.z>tile.z+16)
  if(!tower)return null
  const x=tower.x-tower.w*.5+14.05,z=tower.z+tower.d*.5+.58,y=elevation(x+5,z+1.25)
  const box=(u,h,v,w,H,d)=>part('wind-station',x+u,y+h,z+v,w,H,d)
  return {x,y,z,slab:box(5.2,-.055,1.26,10.4,.41,2.52),
    posts:[box(1.05,.34,1.62,.28,2.53,.39),box(4.98,.34,1.85,.30,2.59,.41),
      box(9.49,.34,1.03,.30,2.04,.41)],instrument:box(5.55,.365,1.36,.41,1.40,.43)}
}
