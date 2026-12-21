import {tougeHalfWidth} from '../touge-track.js'
import {cityMountainRoutes,routeFromPose,tougeLength} from '../mountain-contract.js'

// The centre of each slip road is halfway between north/south streets.
// dir is the sign of world Z while climbing. No branch covers an avenue.
// Keep the clue and its sign with the physical entrance, not in UI-only arrays.
const mouths={
  canyon:[-660,615,1,6,0xff8a66,'Between two ridges, east of the embers'],
  ridge1:[-540,225,-1,3,0xffbb4e,'Look north beyond the columns'],
  ridge2:[-660,-495,-1,0,0x89ffab,'Under the giant purple caps'],
  ridge3:[60,-735,-1,1,0x7affff,'Follow the submerged stars'],
  ridge4:[540,735,1,8,0xd18aff,'In the shadow of the black spires'],
  ridge5:[900,15,1,5,0xffb1d6,'West of the giant wood'],
  ridge6:[-780,615,1,6,0xff6027,'Where the valley glows like a furnace'],
  ridge7:[780,-615,-1,2,0x94efff,'South of the winter lights'],
  ridge8:[-60,495,1,7,0xffc9a7,'Tape Beach · West of the sunset runway, look south'],
  ridge9:[-420,-495,-1,0,0xed9f91,'Orchid Maze · Look north, just east of the moon garden'],
  ridge10:[1020,735,1,8,0xf5bd7f,'Orrery Court · Look south on the easternmost road']
}
export const climbs=Object.freeze(cityMountainRoutes.map(route=>{
  const [x,z,dir,zone,ink,clue]=mouths[route.id]
  return Object.freeze({...route,x,z,dir,zone,ink,clue})
}))
export const approach=128,crest=approach+tougeLength,end=crest+38
// Stay on the main lane to climb. The small left arch leads into the
// downhill start. At the top, the optional bypass is off the timed course.
export const entryGate={d:16,side:-3.35,radius:2.29}
export const returnGate={d:crest+26,side:-11.6,radius:4.15}
export const width=tougeHalfWidth
export const mouthFlareEnd=16,mouthFlareSlope=.13,mouthGuardWidth=.26,mouthGuardHeight=.8
export const ridgeOf=p=>climbs[routeFromPose(p.ridge)?.index]
export const mountain=p=>p.ridge>0&&p.climb>58
export const sameRoad=(a,b)=>a.ridge===b.ridge||(!mountain(a)&&!mountain(b))
export function mapPoint(p){
  const gate=ridgeOf(p)
  return gate?{x:gate.x,z:gate.z+45*gate.dir}:p
}
export function sideAt(s){
  if(s<mouthFlareEnd)return width+mouthFlareSlope*(mouthFlareEnd-s)
  if(s<crest-47)return width
  const t=Math.min(1,(s-crest+47)/52)
  return width+16*t*t*(3-2*t)
}
export function gateTile(x,z){
  for(const g of climbs)if(x===g.x&&z===g.z+45*g.dir)return g
}
