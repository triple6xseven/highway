import {passes,tougeLength,tougeHalfWidth} from '../touge-track.js'

// The centre of each slip road is halfway between north/south streets.
// dir is the sign of world Z while climbing. No branch covers an avenue.
// Append only: the row number is also a saved, replayed and shared route ID.
// Keep the clue and its sign with the physical entrance, not in UI-only arrays.
const mouths=[
  [-660,615,1,6,0xff8a66,'Between two ridges, east of the embers'],
  [-540,225,-1,3,0xffbb4e,'Look north beyond the columns'],
  [-660,-495,-1,0,0x89ffab,'Under the giant purple caps'],
  [60,-735,-1,1,0x7affff,'Follow the submerged stars'],
  [540,735,1,8,0xd18aff,'In the shadow of the black spires'],
  [900,15,1,5,0xffb1d6,'West of the giant wood'],
  [-780,615,1,6,0xff6027,'Where the valley glows like a furnace'],
  [780,-615,-1,2,0x94efff,'South of the winter lights'],
  [-60,495,1,7,0xffc9a7,'Tape Beach · West of the sunset runway, look south'],
  [-420,-495,-1,0,0xed9f91,'Orchid Maze · Look north, just east of the moon garden'],
  [1020,735,1,8,0xf5bd7f,'Orrery Court · Look south on the easternmost road']
]
export const climbs=mouths.map(([x,z,dir,zone,ink,clue],index)=>({
  x,z,dir,zone,ink,clue,index,id:index?'ridge'+index:'canyon',name:passes[index][0],
  number:String(index+1).padStart(2,'0')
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
