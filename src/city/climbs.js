import {tougeCourse,tougeHalfWidth} from '../touge-track.js'
import {cityMountainRoutes,routeFromPose,tougeLength,cityMountainThreshold} from '../mountain-contract.js'
import {ridgeTopology} from './ridge-surface.js'
import {eclipseRidgeTopology} from './eclipse-ridge-topology.js'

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
  ridge10:[1020,735,1,8,0xf5bd7f,'Orrery Court · Look south on the easternmost road'],
  ridge11:[60,255,1,7,0xff9aba,'Tape Beach · South turn between the runway and the bandstand'],
  ridge12:[-900,225,-1,3,0xffdba5,'Asterion · Take the north turn from the west end of the temple avenue'],
  ridge13:[900,465,-1,8,0xff9167,'Orrery Court · North of the eastern observatory road'],
  ridge14:[60,225,-1,4,0x9fe5ff,'Helios Plaza · North turn from the eastern avenue, east of the blue ring'],
  ridge15:[420,735,1,8,0xe9b789,'Night Basilica · Turn south from the avenue west of Drowned Court'],
  ridge16:[420,-855,-1,2,0x73fff0,'Signal East · Take the north turn from the next street east of the equalizer monument']
}
export const climbs=Object.freeze(cityMountainRoutes.map(route=>{
  const [x,z,dir,zone,ink,clue]=mouths[route.id]
  const course=tougeCourse(1,route.index),topology=ridgeTopology(course)
  const branch=topology==='branch'?route.index===eclipseRidgeTopology.index?eclipseRidgeTopology:null:null
  if(topology==='branch'&&!branch)throw Error('Divided route needs a native corridor contract: '+route.id)
  return Object.freeze({...route,x,z,dir,zone,ink,clue,roadWidth:route.index<11?tougeHalfWidth:course.halfWidth,...branch?{branch}:null})
}))
export const approach=128,crest=approach+tougeLength,end=crest+38
// Stay on the main lane to climb. The small left arch leads into the
// downhill start. At the top, the optional bypass is off the timed course.
export const entryGate={d:16,side:-3.35,radius:2.29}
export const returnGate={d:crest+26,side:-11.6,radius:4.15}
export const width=tougeHalfWidth
export const mouthFlareEnd=16,mouthFlareSlope=.13,mouthGuardWidth=.26,mouthGuardHeight=.8
// Course indices and City pose IDs are stable wire/save identities, not
// positions in the compact list of physically connected mouths.
const byIndex=[]
for(const gate of climbs)byIndex[gate.index]=gate
export const climbByIndex=index=>Number.isInteger(index)?byIndex[index]:undefined
export const ridgeOf=p=>climbByIndex(routeFromPose(p.ridge)?.index)
export const mountain=p=>p.ridge>0&&p.climb>cityMountainThreshold
export const sameRoad=(a,b)=>a.ridge===b.ridge||(!mountain(a)&&!mountain(b))
export function mapPoint(p){
  const gate=ridgeOf(p)
  return gate?{x:gate.x,z:gate.z+45*gate.dir}:p
}
const blend=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
export function sideAt(s,g){
  if(g?.branch)return g.branch.outerWidth(Math.max(0,Math.min(end,s)))
  // Identical street lens and summit bay for every route. Blend to the
  // authored driving ribbon before the start line, including the reverse.
  const authored=g?.roadWidth??width
  const delta=authored!==width?(authored-width)*blend((s-88)/40)*blend((crest-s)/47):0
  if(s<mouthFlareEnd)return width+mouthFlareSlope*(mouthFlareEnd-s)
  if(s<crest-47)return width+delta
  const t=Math.min(1,(s-crest+47)/52)
  return width+16*t*t*(3-2*t)+delta
}
export function gateTile(x,z){
  for(const g of climbs)if(x===g.x&&z===g.z+45*g.dir)return g
}
