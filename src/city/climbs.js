import {passes,tougeLength,tougeHalfWidth} from '../touge-track.js'

// The centre of each slip road is halfway between north/south streets.
// dir is the sign of world Z while climbing. No branch covers an avenue.
const mouths=[
  [-660,615,1,6],[-540,225,-1,3],[-660,-495,-1,0],[60,-735,-1,1],
  [540,735,1,8],[900,15,1,5],[-780,615,1,6],[780,-615,-1,2]
]
export const climbs=mouths.map(([x,z,dir,zone],index)=>({
  x,z,dir,zone,index,id:index?'ridge'+index:'canyon',name:passes[index][0],
  ink:[0xff8a66,0xffbb4e,0x89ffab,0x7affff,0xd18aff,0xffb1d6,0xff6027,0x94efff][index]
}))
export const approach=128,crest=approach+tougeLength,end=crest+38
// Stay on the main lane to climb. The small left arch leads into the
// downhill start. At the top, the optional bypass is off the timed course.
export const entryGate={d:16,side:-3.35,radius:2.29}
export const returnGate={d:crest+26,side:-11.6,radius:4.15}
export const width=tougeHalfWidth
export const ridgeOf=p=>climbs[p.ridge-1]
export const mountain=p=>p.ridge>0&&p.climb>58
export const sameRoad=(a,b)=>a.ridge===b.ridge||(!mountain(a)&&!mountain(b))
export function mapPoint(p){
  const gate=ridgeOf(p)
  return gate?{x:gate.x,z:gate.z+45*gate.dir}:p
}
export function sideAt(s){
  if(s<16)return width+.13*(16-s)
  if(s<crest-47)return width
  const t=Math.min(1,(s-crest+47)/52)
  return width+16*t*t*(3-2*t)
}
export function gateTile(x,z){
  for(const g of climbs)if(x===g.x&&z===g.z+45*g.dir)return g
}
