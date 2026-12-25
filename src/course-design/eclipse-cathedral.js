// Three equal-width, independently driven corridors share one station and
// one finish. A pointed median grows from the common deck, not from a lane
// teleport. Its outer edges, rail profile, collision and art use one formula.
export const eclipseIndex=15
export const eclipseHalfWidth=15
export const eclipseFork=Object.freeze([320,480,1870,2030])
const clamp01=n=>Math.min(1,Math.max(0,n))
const phase=s=>s-2400*Math.floor(s/2400)
export function eclipseCorridorGap(s){
  const q=phase(s),[from,full,merge,to]=eclipseFork
  const t=clamp01(Math.min((q-from)/(full-from),(to-q)/(to-merge)))
  return .9*t*t*t*(10+t*(-15+6*t))
}
// By shifting the median by g/3, all three clear lanes lose precisely 4g/3
// metres. At full separation each has 8.8m of deck, with 1.8m between lanes.
export const eclipseCorridorDivider=s=>5+eclipseCorridorGap(s)/3
export function eclipseCorridorBounds(s,x,out={}){
  const gap=eclipseCorridorGap(s)
  if(!gap){out.min=-eclipseHalfWidth;out.max=eclipseHalfWidth;out.lane=0;return out}
  const mid=5+gap/3
  const lane=x< -mid?-1:x>mid?1:0
  out.min=lane===-1?-eclipseHalfWidth:lane===1?mid+gap:-mid+gap
  out.max=lane===1?eclipseHalfWidth:lane===-1?-mid-gap:mid-gap
  out.lane=lane
  return out
}
export function eclipseCorridors(s){
  return eclipseCorridorGap(s)?[-10,0,10].map(x=>{
    const {min,max}=eclipseCorridorBounds(s,x)
    return [min,max]
  }):[[-eclipseHalfWidth,eclipseHalfWidth]]
}

export default {
  revision:2,
  halfWidth:eclipseHalfWidth,
  // At both ends of a divided span heading is identical. Offset paths have
  // length integral ds - x*d(heading), so none wins by taking a shortcut.
  headings:[
    [0,0],[120,.18],[225,.24],[320,0],[480,0],[655,-.50],[815,-.71],
    [1010,0],[1180,.60],[1320,.65],[1490,.18],[1650,-.55],[1770,-.36],
    [1870,0],[2030,0],[2160,.41],[2280,-.18],[2400,0]
  ],
  vertical:{
    drop:134,
    harmonics:[[1,-2.8],[2,1.3],[3,.65],[5,.32]],
    crests:[[205,74,.32],[625,83,.51],[1030,94,.65],[1520,88,.78],[2150,70,.36]]
  },
  sections:[
    [0,'Prelude of Glass'],[320,'Threefold Gate'],[480,'The Divided Nave'],
    [815,'Nocturne Bend'],[1180,'Luminous Transept'],[1490,'Eclipse Choir'],
    [1870,'Confluence'],[2030,'The Last Vault'],[2260,'Aperture']
  ],
  // All cathedral structures and the three decks are placed by the route
  // design, rather than borrowing covered roads/bridges from Midnight Touge.
  tunnels:[],bridges:[],lookouts:[[0,220],[815,1010],[1320,1490],[2030,2400]]
}
