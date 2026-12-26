import {reefLocks,windStationAt} from './district-fixtures.js'
import {rootedOrchids,orchidSolid,inOrchid} from './orchid-stems.js'
import {copperStemSolids,inCopperStem} from './copper-stems.js'
import {planTwilightMarket} from './twilight-market-plan.js'
import {climbs} from './climbs.js'
import {parkingFasciaSolid,parkingSolids,parkingTile} from './parking.js'
import {mouthRailSolids,mouthRailContains,mouthRailTopAt,mouthRailThickness,legacyMouthPropClearance} from './mouth-rails.js'
import {galleryLampSolids,sanctumWalls} from './keep-plan.js'
import {inGalleryLamp} from './gallery-lamps.js'
import {civicSolids,meetGateSolids} from './site-solids.js'
import {vistaLandmarks} from './vista-landmark-plan.js'
import {heliosPools} from './helios-pools.js'
import {canopyStemRadius,inCanopyStem} from './canopy-stems.js'
import {tapeBandstandSolids} from './tape-beach-bandstand-plan.js'
import {tapeShelterMembers,cityShelterAdditions} from './tape-beach-shelter-plan.js'
import {glasslineCourtSolids} from './glassline-court-plan.js'
import {quarter,block,half,wrap,elevation,region,hash,roofs,ramps,hairpin,street} from './atlas.js'

// Group static solids into the same 120 m sections the renderer uses. A
// slightly generous border makes wall checks local even at the world seam.
const count=2*half/block
export const chunkIndex=(x,z)=>Math.floor((wrap(x)+half)/block)+count*Math.floor((wrap(z)+half)/block)
export const chunks=Array.from({length:count*count},(_,i)=>({
  x:i%count*block-half+block*.5,z:Math.floor(i/count)*block-half+block*.5,solids:[],nearby:[],floorRamps:null
}))
// Landing checks already own the current tile. Index the painted ramp
// decks once, preserving atlas order; the floor solver keeps its exact
// footprint/height checks. Include a small margin around wrapped cell edges.
for(const ramp of ramps){
  const centerZ=ramp.z+(ramp.dir??1)*ramp.d*.5
  const maxX=(ramp.w+block)*.5+.01,maxZ=(ramp.d+block)*.5+.01
  for(const tile of chunks)if(Math.abs(wrap(ramp.x-tile.x))<=maxX&&Math.abs(wrap(centerZ-tile.z))<=maxZ)
    (tile.floorRamps??=[]).push(ramp)
}
export const obstacles=[]
const wrappedCell=i=>((i%count)+count)%count
export function visitSolidChunks(item,visit){
  const {x,z,w,d}=item
  const r=item.kind==='canopy'?canopyStemRadius:0
  const dx=Math.max(w*.5,r)+block*.5+5,dz=Math.max(d*.5,r)+block*.5+5
  const x0=Math.floor((x+half-dx)/block),z0=Math.floor((z+half-dz)/block)
  const x1=Math.min(x0+count-1,Math.floor((x+half+dx)/block))
  const z1=Math.min(z0+count-1,Math.floor((z+half+dz)/block))
  // Only test cells whose centres could qualify. The final strict checks
  // are the existing shortest-image predicate, including at the seam.
  for(let j=z0;j<=z1;j++){
    const row=wrappedCell(j)*count
    if(Math.abs(wrap(z-chunks[row].z))>=dz)continue
    for(let i=x0;i<=x1;i++){
      const c=chunks[row+wrappedCell(i)]
      if(Math.abs(wrap(x-c.x))<dx)visit(c,item)
    }
  }
}
const addCandidate=(chunk,item)=>chunk.nearby.push(item)
function add(item){
  const {x,z}=item
  const y=item.y??0
  item.y=y
  item.top=y+item.h
  item.serial=obstacles.length
  item.area=region(x,z)
  obstacles.push(item)
  chunks[chunkIndex(x,z)].solids.push(item)
  visitSolidChunks(item,addCandidate)
}
for(const v of roofs)add({...v})
// The roof and both abutments are real solids. The full road stays open.
for(const [x,z,height] of [[-120,-900,17],[120,-780,11],[120,1020,15]]){
  const y=elevation(x,z)
  for(const side of [-1,1])add({x:x+side*19,z,w:14,d:58,y:y-8,h:height+8,kind:'pier'})
  add({x,z,w:52,d:58,y:y+height,h:x<0?6:9,kind:'dome'})
}
for(let i=0;i<chunks.length;i++){
  const c=chunks[i],n=region(c.x,c.z)
  const seed=Math.max(Math.abs(c.x),Math.abs(c.z))<720?(c.x+660)/block+12*(c.z+660)/block:144+i
  c.seed=seed
  if(parkingTile(c)){parkingSolids(add);continue}
  const roll=j=>hash(157*seed+8731*j+17)
  const grid=n===5||n===2
  for(let j=0;j<4;j++){
    const x=c.x+(j%2?26:-26)+(roll(j+12)-.5)*6
    const z=c.z+(j<2?26:-26)+(roll(j+39)-.5)*6
    if(Math.abs(x)<180&&Math.abs(z)>705&&Math.abs(x)>68)continue
    if(Math.hypot(x,z)<101||n===1&&Math.abs(x)<58||n===6&&Math.abs(x+480-hairpin(z))<50)continue
    if(n===8&&Math.abs(x-480)<169&&z>234)continue
    if(n===5&&z> -273&&z<169&&Math.abs(x-480)<46)continue
    if(n===3&&Math.abs(x+480)<63&&Math.abs(z)<230)continue
    if(n===7&&Math.abs(x)<75)continue
    const chance=roll(j)
    const town=grid||n===4
    if(chance>[.34,.42,.98,.71,.83,.98,.24,.64,.59][n])continue
    const w=town?18+roll(j+101)*17:12+roll(j+97)*14
    const d=w*(.71+.30*roll(j+34))
    if(roofs.some(r=>Math.abs(x-r.x)<(r.w+w)*.5+5&&Math.abs(z-r.z)<(r.d+d)*.5+6))continue
    const h=7+roll(j+25)**2*(grid?137:n===4?71:n===8?62:n===3?17:19)
    const y=elevation(x,z)
    const kind=town?'tower':n===8?'spire':n===3?'marble':n===7?'house':'rock'
    const q=quarter(c.x,c.z)
    if(q===1||q===0&&(j%2===0||j===1)||q===2&&j!==1){
      const size=q===0?1.15:q===1?6:9
      add({x,z,w:size,d:size,y:y-6,h:6+(q===1?44:q===0?19:24)*(1+roll(j+23)),kind:['fir','canopy','orbit'][q]})
    }else if(q===0)add({x,z,w,d,y:y-6,h:13+8*roll(j+71),kind:'lodge'})
    else add({x,z,w,d,y:y-6,h:h+6,kind})
  }
}
// Interventions along the principal roads leave a full drift lane clear.
for(let i=0;i<13;i++)for(const side of [-1,1]){
  const z=-213+i*34
  if(street(-480+side*22,z)>10)add({x:-480+side*22,z,y:0,w:3.1,d:3.1,h:14,kind:'column'})
}
for(let i=0;i<12;i++){
  const a=(i+.5)/6*Math.PI
  const x=480+Math.cos(a)*62,z=480+Math.sin(a)*62
  add({x,z,y:0,w:7,d:7,h:21+9*Math.sin(a*3),kind:'spire'})
}
for(const side of [-1,1])for(let i=0;i<8;i++){
  // Leave the east-west avenue at z=-360 open between the choir columns.
  const z=i===1?-342:-306-i*52
  add({x:side*(21+6*Math.cos(i)),z,y:0,w:4,d:4,h:23+5*Math.sin(i),kind:'column'})
}
sanctumWalls(add)
// The entrance has solid exterior retaining walls. On the deck the car
// follows its own continuous rail profile, independent of the city below.
function addMouth(g){
  const mark=item=>add(g.index<11?item:{...item,extensionMouth:true})
  const y=elevation(g.x,g.z)-1
  for(const k of [-1,1]){
    for(const rail of mouthRailSolids(g,k))mark(rail)
    for(let d=18;d<90;d+=18)mark({x:g.x+k*7,z:g.z+g.dir*(d+9),y,w:1.26,d:18,h:7.6+d*.092,kind:'portal'})
  }
  mark({x:g.x,z:g.z+g.dir*89,y,w:14,d:2,h:16,kind:'portal'})
}
for(const g of climbs)if(g.index<11)addMouth(g)
// Appended independently of seeded blocks: keep their ordering and IDs.
for(const solid of civicSolids)add({...solid})
for(const solid of tapeBandstandSolids)add({...solid})
parkingFasciaSolid(add)
for(const solid of galleryLampSolids)add({...solid})
for(const {solid,shelterId} of tapeShelterMembers)add({...solid,tapeBeachShelter:true,shelterId})
for(const solid of glasslineCourtSolids)add({...solid,glasslineCourt:true})
for(const tile of chunks){
  if(parkingTile(tile))continue
  const stall=planTwilightMarket(tile)
  if(stall){
    tile.twilightMarket=stall
    add(stall.body);add(stall.top)
  }
}
for(const plant of rootedOrchids)add(orchidSolid(plant))
// Keep every existing obstacle serial and every street prop ID stable.
for(const {solid,shelterId} of cityShelterAdditions)add({...solid,tapeBeachShelter:true,shelterId})
for(const b of copperStemSolids)add({...b})
for(const b of meetGateSolids)add({...b})
for(const pool of heliosPools){
  const tile=chunks[chunkIndex(pool.x,pool.z)]
  tile.heliosPool=pool
  add({...pool.mast})
  for(const post of pool.lamps)add({...post})
}
for(const item of vistaLandmarks)for(const solid of item.supports)add({...solid})
// Append, never re-seed: a break/replay/LAN ID must keep referring to
// exactly the same street fixture. Only the touched 120 m buckets change.
for(const lock of reefLocks)for(const pier of lock.piers)
  for(const part of [pier.foot,pier.upright,pier.collar])add({...part})
const stationTile=chunks[chunkIndex(900,-1020)]
const station=stationTile.windStation=windStationAt(stationTile)
if(station)for(const part of [station.slab,...station.posts,station.instrument])add({...part})
// Append the later tunnel walls after the persisted obstacle table.
for(const g of climbs)if(g.index>=11)addMouth(g)
export const solidsAt=(x,z)=>chunks[chunkIndex(x,z)].nearby
export function insideSolid(x,y,z,margin=0,propPlacement=false,shelters){
  const obstacles=solidsAt(x,z)
  for(let i=0;i<obstacles.length;i++){
    const b=obstacles[i]
    if(b.copperStem){
      if(!propPlacement){
        const dx=wrap(x-b.x),dz=wrap(z-b.z),r=b.w*.5+margin
        if(Math.abs(dx)<r&&Math.abs(dz)<r&&inCopperStem(b,dx,y,dz,margin))return true
      }
      continue
    }
    if(propPlacement&&(b.extensionMouth||b.marketCounter||b.meetGate||b.heliosPost||b.vistaSupport||b.districtFixture))continue // Keep the original movable prop IDs.
    if(propPlacement&&b.mouthRail){
      if(legacyMouthPropClearance(b,x,y,z,margin))return true
      continue
    }
    // New fixed furniture must never renumber breakable street objects.
    if(propPlacement&&(b.tapeBeachShelter||b.glasslineCourt)||b.tapeBeachShelter&&shelters?.[b.shelterId])continue
    if(b.galleryLamp||b.orchidStem){
      if(!propPlacement){
        const dx=wrap(x-b.x),dz=wrap(z-b.z),r=b.w*.5+margin
        if(Math.abs(dx)<r&&Math.abs(dz)<r&&(b.orchidStem?inOrchid:inGalleryLamp)(b,dx,y,dz,margin))return true
      }
      continue
    }
    if(b.kind==='canopy'&&!propPlacement){
      const dx=wrap(x-b.x),dz=wrap(z-b.z),r=canopyStemRadius+margin
      if(Math.abs(dx)<r&&Math.abs(dz)<r&&inCanopyStem(b,dx,y,dz,margin))return true
      continue
    }
    if(y<=b.y||y>=b.top||Math.abs(wrap(x-b.x))>=b.w*.5+margin||Math.abs(wrap(z-b.z))>=b.d*.5+margin)continue
    if(!b.mouthRail)return true
    if(!mouthRailContains(b,x,z,margin))continue
    const top=mouthRailTopAt(b,x,z)
    if(y<top&&y>top-mouthRailThickness)return true
  }
  return false
}
