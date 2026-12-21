// Run from any directory: node scripts/city-collision-census.mjs
// The index checks below are invariants, not a proof that every rendered
// primitive needs (or has) a collider. The art candidates are a triage aid.
import {districtName,elevation,wrap} from '../src/city/atlas.js'
import {chunks,obstacles,solidsAt,insideSolid} from '../src/city/blocks.js'
import {sites,contactsAt} from '../src/city/street-plan.js'
import {streetTouches} from '../src/city/street-footprints.js'
import {localPocket} from '../src/city/pockets.js'
import {districtArt} from '../src/city/district-art.js'
import {streetscape} from '../src/city/monuments.js'
import {paintBiome} from '../src/city/biome-art.js'
import {parkingTile} from '../src/city/parking.js'

const areas=new Map(),sample=[]
const region=(x,z)=>localPocket(x,z)?.title??districtName(x,z)
function row(x,z){
  const area=region(x,z)
  if(!areas.has(area))areas.set(area,{area,tiles:0,solids:0,movable:0,candidates:0})
  return areas.get(area)
}
let checks=0,misses=0
function check(found,label){
  checks++
  if(!found){misses++;if(misses<=12)console.error('Missing owner or lookup:',label)}
}
for(const c of chunks)row(c.x,c.z).tiles++
for(const s of obstacles){
  row(s.x,s.z).solids++
  // Centre and opposing corners just inside the catalogued footprint.
  for(const d of [0,.49,-.49])
    check(solidsAt(s.x+d*s.w,s.z+d*s.d).includes(s),'static '+s.serial)
}
for(const o of sites){
  row(o.x,o.z).movable++
  for(const dx of [-5,0,5])for(const dz of [-5,0,5])
    check(contactsAt(o.x+dx,o.z+dz).includes(o),'movable '+o.id)
}

// Probe only bumper-height BOX centres from these named painters; not
// triangle-built trunks, decals, foliage, airborne or conditional actors.
// A hit can be another nearby prop; a miss may be intentional ornament.
const probe={quad(){},glow(){},brush(){},box(x,y,z,w,h,d){
  if(w<.28||d<.28||h<.55)return
  const ground=elevation(x,z)
  if(y>ground+.7||y+h<ground+.7||insideSolid(x,ground+.7,z))return
  const nearby=contactsAt(x,z).some(o=>{
    const dx=wrap(o.x-x),dz=wrap(o.z-z)
    return Math.abs(dx)<=5&&Math.abs(dz)<=5&&ground<=o.y+o.h&&ground+1.1>=o.y&&streetTouches(o,dx,dz,0,1,1.41)
  })
  if(nearby)return
  const r=row(x,z)
  if(r.candidates===0)sample.push({area:r.area,x:+x.toFixed(2),z:+z.toFixed(2),w:+w.toFixed(2),h:+h.toFixed(2),d:+d.toFixed(2)})
  r.candidates++
}}
for(const c of chunks)if(!parkingTile(c)){
  streetscape(probe,c);districtArt(probe,c);paintBiome(probe,c)
}
console.table([...areas.values()].sort((a,b)=>a.area.localeCompare(b.area)))
console.log(`${chunks.length} owner tiles; ${obstacles.length} solids and ${sites.length} movable sites; ${misses} missing in ${checks} index lookups.`)
console.log('First candidate box per area (review in City before treating it as a bug):')
console.table(sample)
if(misses)process.exitCode=1
