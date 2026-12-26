import {streetQueryRange} from './street-footprints.js'
import {marbleSupports} from './marble-gate.js'
import {intersections} from './signals.js'
import {trailClear} from './trails.js'
import {climbs} from './climbs.js'
import {size,half,reefBoundary,gates,category,eventById,meetSpots,block,hash,elevation,wrap,region,ramps,hairpin,street} from './atlas.js'
import {chunks,chunkIndex,insideSolid} from './blocks.js'

// Width, depth and height of the solid part, mass (kg), sound family.
// Parasols, overhanging lights and foliage do not stop a passing car.
const catalogue={
  shelter:[5.6,1.94,3.12,125,'glass'],
  phone:[1.28,1.26,2.52,72,'glass'],
  fountain:[4.6,4.6,2.82,150,'stone'],
  hedge:[3.35,1.35,1.29,30,'wood'],
  railing:[4.6,.24,1.13,46,'tin'],
  timber:[4.6,.28,1.05,29,'wood'],
  bench:[2.64,.78,1.04,39,'wood'],
  bin:[.8,.8,1.17,14,'tin'],
  pot:[1.28,1.28,1.65,33,'stone'],
  kiosk:[1.61,1,2.38,118,'glass'],
  table:[2.55,1.44,1.22,29,'wood'],
  board:[.98,.93,1.31,9,'wood'],
  lamp:[.38,.38,5.74,63,'tin'],
  urn:[1.12,1.12,1.86,28,'stone'],
  cone:[.58,.58,.86,3,'tin'],
  bollard:[.48,.48,2.2,42,'tin'],
  crates:[1.55,1,1.41,26,'wood'],
  signal:[.46,.46,6.42,93,'tin']
}
export const streetKinds=Object.keys(catalogue)
const groups=[
  ['pot','urn','lamp','pot','bench'],
  ['urn','pot','urn','crates'],
  ['kiosk','bin','lamp','pot','bench','board','cone'],
  ['urn','bench','lamp','pot','table','urn','board'],
  ['bench','pot','lamp','kiosk','table','board','bin'],
  ['kiosk','lamp','crates','bin','bench','pot','cone'],
  ['crates','bench','lamp','cone'],
  ['table','board','pot','bench','lamp','crates','bin'],
  ['urn','lamp','crates','urn']
]
export const sites=[]
export const districts=chunks.map(()=>[])
export const streetsAt=(x,z)=>districts[chunkIndex(x,z)]
function add(kind,x,z,yaw,seed,curated=false){
  if(x>376&&x<464&&z>138&&z<229)return
  const zone=region(x,z)
  const [w,d,h,mass,sound]=catalogue[kind]
  if(trailClear(x,z,.5*Math.max(w,d)))return
  const y=elevation(x,z)
  const radius=Math.max(w,d)*.5
  if(!curated){
    if(street(x,z)<11.48||Math.hypot(x,z)<84)return
    if(zone===6&&Math.abs(x+480-hairpin(z))<22)return
    if(zone===8&&Math.abs(x-480)<146&&z>225)return
    if(zone===3&&Math.abs(x+480)<28&&Math.abs(z)<222)return
    if(zone===1&&Math.abs(x)<20)return
    if(zone===7&&Math.abs(x)<13)return
  }
  for(const g of climbs)if(g.index<11&&Math.abs(x-g.x)<8+radius&&Math.abs(z-g.z-43*g.dir)<49+radius)return
  if(insideSolid(x,y+.67,z,radius+1.4,true))return
  for(const ramp of ramps)if(Math.abs(wrap(x-ramp.x))<ramp.w*.5+radius+2&&
    Math.abs(wrap(z-ramp.z-(ramp.dir??1)*ramp.d*.5))<ramp.d*.5+4)return
  const bucket=streetsAt(x,z)
  for(const other of bucket){
    if(Math.abs(x-other.x)<radius+(other.radius??other.w)+1.25&&Math.abs(z-other.z)<radius+(other.radius??other.w)+1.25)return
  }
  const item={id:sites.length,kind,x,y,z,yaw,w:w*.5,d:d*.5,h,radius,mass,sound,zone,seed,
    sn:Math.sin(yaw),cs:Math.cos(yaw),gx:(elevation(x+1,z)-elevation(x-1,z))*.5,
    gz:(elevation(x,z+1)-elevation(x,z-1))*.5}
  sites.push(item)
  bucket.push(item)
  return item
}

// Keep the centre of the plazas and the wide line through Asterion open.
for(const s of [-1,1]){
  const yaw=-s*Math.PI*.5
  for(let i=0;i<8;i++){
    const z=201-56*i
    const x=-480+18*s
    add(i%2?'lamp':'urn',x,z,yaw,i+6*s,true)
    add(i%2?'bench':'pot',x,z-5.8,yaw,i+27*s,true)
    if(i%2===0)add('table',x+3*s,z-13,yaw,i+54*s,true)
  }
  for(const z of [106,95,84,72,-72,-84,-95,-106]){
    const kinds=['bench','bin','lamp','pot','kiosk','table','board','lamp']
    const index=[106,95,84,72,-72,-84,-95,-106].indexOf(z)
    add(kinds[(index+(s>0?4:0))%8],s*(Math.abs(z)>79?13.5:18),z,yaw,z*31+s,true)
  }
}

for(let i=0;i<chunks.length;i++){
  const c=chunks[i],zone=region(c.x,c.z),kinds=groups[zone]
  for(let dir=0;dir<4;dir++){
    const yaw=dir*Math.PI/2
    const sn=Math.round(Math.sin(yaw)),cs=Math.round(Math.cos(yaw))
    for(let n=0;n<4;n++){
      const tag=c.seed*257+dir*27+n*5+21
      const roll=hash(tag)
      if((zone===6||zone===0||zone===8||zone===1)&&roll<.51)continue
      const lateral=block*.5-(12.95+hash(tag+3)*1.44)
      const along=-36+n*24+5*(hash(tag+1)-.5)
      const x=c.x+lateral*sn+along*cs
      const z=c.z+lateral*cs-along*sn
      const kind=n===1&&zone!==1?'lamp':kinds[Math.floor(hash(tag+2)*kinds.length)]
      add(kind,x,z,yaw,tag)
      let other
      if(kind==='kiosk')other='bin'
      if(kind==='bench')other=zone===3?'urn':'bin'
      if(kind==='table')other='board'
      if(kind==='crates')other='cone'
      if(kind==='lamp'&&zone!==6)other=zone===8?'urn':'pot'
      if(other&&roll>.19)add(other,x+cs*3.1,z-sn*3.1,yaw,tag+1)
      if(kind==='cone'){
        for(let j=1;j<=2;j++)add('cone',x+cs*2.35*j,z-sn*2.35*j,yaw,tag+9*j)
      }
    }
  }
}

// Append replacements for the old baked columns to preserve existing IDs.
for(const c of chunks)for(const side of [-1,1])for(const offset of [-28,28]){
  add('lamp',c.x+side*47.5,c.z+offset,-side*Math.PI/2,c.x+offset)
}
function meetLanterns(append){
  for(const m of meetSpots)if(Boolean(m.appendStreet)===append){
    for(const side of [-1,1])for(const offset of [-14,-6,6,14]){
      add('bollard',m.x+side*7.5,m.z+offset,0,offset,true)
    }
  }
}
meetLanterns(false)

// Dedicated tree and marker batches share street hit IDs, replay and LAN.
export const forest={palm:[],pine:[]}
function obstacle(kind,x,z,r,h,mass,sound){
  const site={kind,id:sites.length,x,z,y:elevation(x,z),w:r,d:r,h,mass,sound,cs:1,sn:0}
  sites.push(site)
  streetsAt(x,z).push(site)
  return site
}
function palm(x,z,j){
  if(reefBoundary(x,z)<10)return
  if(street(x,z)<11.5)return
  const scale=1.04+hash(57*j+77)*1.13
  forest.palm.push({...obstacle('palm',x,z,.29,10*scale,86,'wood'),angle:hash(51*j+23)*6.28,scale})
}
for(const s of [-1,1]){
  for(let i=0;i<26;i++){
    const z=264+17*i
    if(Math.abs(z-Math.round(z/block)*block)>12)palm(s*(16+5*hash(i)),z,i*s)
  }
  for(let i=0;i<8;i++){
    const z=17+i*21
    if(z<148)palm(s*(i<3?74-i*9:17),z,71+i*s)
    if(i<6)palm(s*107,-16-i*22,23+i*s)
    if(i<7)palm(-480+36*s,-186+57*i,45+i*s)
  }
}

function pine(x,z,g){
  if(trailClear(x,z,4))return
  for(const a of climbs)if(a.index<11&&Math.abs(x-a.x)<11&&Math.abs(z-a.z-43*a.dir)<52)return
  if(reefBoundary(x,z)<10)return
  const h=6+10*g
  forest.pine.push({...obstacle('pine',x,z,.22,h,97,'wood'),angle:g*6.28,scale:h*.1})
}
for(const c of chunks)if(region(c.x,c.z)===6){
  const here=(x,z)=>x>=c.x-60&&x<c.x+60&&z>=c.z-60&&z<c.z+60

  for(let i=0;i<42;i++){
    const z=c.z-59+118*hash(i+301*c.x-17*c.z),t=hash(c.x+67*i-3*c.z)
    const x=c.x+117*(t-.5)
    if(Math.abs(x+480-hairpin(z))<15||Math.abs(z-Math.round(z/block)*block)<12||Math.abs(x-Math.round(x/block)*block)<13)continue
    pine(x,z,hash(c.x-17*c.z-81*i))
  }
  for(let j=0;j<10;j++)for(const side of [-1,1]){
    const z=c.z-56+j*12
    const x=-480+hairpin(z)+side*(16+4*Math.sin(z*.26))
    if(here(x,z)&&Math.abs(z-block*Math.round(z/block))>12)pine(x,z,hash(Math.floor(34*x+z)))
  }
}

export const posts=new Map()
for(const gate of gates){
  const type=category(gate.event)
  if(eventById[gate.event]?.biome||['seeds','seals'].includes(type))continue
  posts.set(gate.index,[-1,1].map(side=>obstacle('post',gate.x+side*gate.width*.5,gate.z,
    type==='drift'?.42:.18,4.7,34,'tin').id))
}
// Append after legacy IDs so old replays retain the same broken props.
for(const c of chunks){
  const roll=n=>hash(c.seed*193+n*127+1097)
  const zone=region(c.x,c.z)
  const lush=[0,3,6,7].includes(zone)
  for(let i=0;i<4;i++){
    const side=i<2?1:-1,vertical=i%2
    const base=roll(51+i)*58-29
    const yaw=vertical?side*Math.PI/2:side>0?0:Math.PI
    function put(kind,along,inset){
      const offset=side*(60-inset)
      const x=c.x+(vertical?offset:base+along),z=c.z+(vertical?base+along:offset)
      if(street(x,z)<13.4||Math.abs(elevation(x+2,z)-elevation(x-2,z))>.74)return
      add(kind,x,z,yaw,c.seed*71+i+along)
    }
    const n=roll(77+i)
    if(n<.24){
      put('shelter',0,14.7)
      put('phone',6,14.7)
      put('bin',-5,14.7)
    }else if(n<.59){
      const fence=lush?'timber':'railing'
      for(const d of [-6.1,0,6.1])put(fence,d,14.1)
      put('hedge',0,18.3)
    }else{
      put('hedge',-5,15)
      put(n<.77?'phone':'bench',0,15)
      put('hedge',5,15)
    }
  }
  // Place courtyards only on level, unoccupied ground.
  if(roll(98)>.46&&street(c.x,c.z)>21&&Math.hypot(c.x,c.z)>106){
    const first=sites.length
    const type=roll(103)
    add(type<.39?'fountain':type<.66?'table':lush?'urn':'kiosk',c.x,c.z,0,c.seed)
    if(sites.length===first)continue
    c.walk=type
    for(const s of [-1,1]){
      add('bench',c.x,c.z+7*s,s>0?Math.PI:0,c.seed)
      add('hedge',c.x+s*8,c.z,Math.PI/2,c.seed)
    }
  }
}
// The pole is on the far right corner seen from the driver's lane. Its
// cantilever hangs over that lane with more than four metres of clearance.
// Append after all legacy IDs so impacts still refer to the same objects.
for(const {x,z,delay} of intersections){
  for(let i=0;i<4;i++){
    const yaw=i*Math.PI*.5,c=Math.round(Math.cos(yaw)),s=Math.round(Math.sin(yaw))
    for(const radius of [12.26,13.55,14.95,16.42,12.05]){
      const depth=radius===12.05?16.6:12.32
      const px=x+c*radius-s*depth,pz=z-s*radius-c*depth
      if(street(px,pz)<11.46)continue
      const signal=add('signal',px,pz,yaw,x*31+z+i,true)
      if(!signal)continue
      signal.delay=delay
      signal.across=i%2!==0
      break
    }
  }
}
// New meet lots must not renumber any prop saved in a replay or sent over LAN.
meetLanterns(true)
// Append after all existing replay / LAN IDs. Contact is the two feet,
// never a bounding box across the road. Record which side caused the fall.
export const marbleSupportIds=marbleSupports.map(({x,y,z,w,h,d})=>{
  const site=obstacle('marbleGatePost',x,z,w*.5,h,83,'tin')
  site.y=y;site.d=d*.5
  return site.id
})
for(const [i,id] of marbleSupportIds.entries())sites[id].sibling=marbleSupportIds[1-i]
// A bumper can reach across a tile or the periodic world seam. Only
// collision buckets overlap. Rendering keeps exactly one owner per site.
// Both the regular and long-fence probes span < 20 m in each axis,
// so their corner bins cover every cell with at most four references.
const side=size/20,contacts=new Array(side*side),empty=[]
const bin=(x,z)=>Math.floor((wrap(x)+half)/20)+side*Math.floor((wrap(z)+half)/20)
for(const o of sites){
  const r=streetQueryRange(o.kind)
  for(const dx of [-r,r])for(const dz of [-r,r]){
    const bucket=contacts[bin(o.x+dx,o.z+dz)]??=[]
    if(bucket[bucket.length-1]!==o)bucket.push(o)
  }
}
export const contactsAt=(x,z)=>contacts[bin(x,z)]??empty
