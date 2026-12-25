import {mountainSampler,tougeKnots,tougeLength} from './touge-track.js'
import {cathedralDiagram} from './eclipse-cathedral-map.js'
import {eclipseIndex} from './course-design/eclipse-cathedral-contract.js'

const cards=new Map([
  [8,{family:'saltglass',tag:'Salt flats · Open causeway'}],
  [9,{family:'kestrel',tag:'Alpine shelf · Switchbacks'}],
  [10,{family:'vesper',tag:'Night relay · Dish array'}],
  [11,{family:'sunline',tag:'Vaporwave coast · Wide expressway'}],
  [12,{family:'lantern-rest',tag:'Flooded forest · Marsh cabins'}],
  [13,{family:'black-sun',tag:'Total eclipse · Remote caldera'}],
  [14,{family:'orbital-descent',tag:'Mag-clamp viaduct · Banked turns'}],
  [15,{family:'eclipse-cathedral',tag:'3 paths · Gothic / Neon / Astral'}],
  [16,{family:'bassline-highway',tag:'Neon spectrum · High-speed expressway'}]
])

// Bearing diagram, not a geographical map. Use the actual station for
// hand-authored profiles so extra control points cannot clip a route card.
export function mountainCard(index,angles,legacySubtitle){
  const card=cards.get(index)
  if(!card)return {line:angles.map((a,i)=>i*5+','+(16-a*10)).join(' '),subtitle:legacySubtitle}
  const track=mountainSampler(index)
  const drop=Math.round(track.height(0)-track.height(tougeLength))
  if(index===eclipseIndex){
    const {line,branches}=cathedralDiagram(120,32,4,3,20)
    return {line,branches,family:card.family,subtitle:card.tag+' · '+drop+' m'}
  }
  const line=tougeKnots(index).map(([station,bearing])=>
    [4+112*station/tougeLength,16-bearing*8.2].map(n=>n.toFixed(2)).join(',')).join(' ')
  return {line,family:card.family,subtitle:card.tag+' · '+drop+' m'}
}
