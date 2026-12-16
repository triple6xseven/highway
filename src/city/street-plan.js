import {block,hash,elevation,wrap,region,ramps,hairpin,street} from './atlas.js'
import {chunks,chunkIndex,insideSolid} from './blocks.js'

// Width, depth and height of the solid part, mass (kg), sound family.
// Parasols, overhanging lights and foliage do not stop a passing car.
const catalogue={
  bench:[2.64,.78,1.04,39,'wood'],
  bin:[.8,.8,1.17,14,'tin'],
  pot:[1.28,1.28,1.65,33,'stone'],
  kiosk:[1.61,1,2.38,118,'glass'],
  table:[2.55,1.44,1.22,29,'wood'],
  board:[.98,.93,1.31,9,'wood'],
  lamp:[.38,.38,5.74,63,'tin'],
  urn:[1.12,1.12,1.86,28,'stone'],
  cone:[.58,.58,.86,3,'tin'],
  crates:[1.55,1,1.41,26,'wood']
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
  const zone=region(x,z)
  const [w,d,h,mass,sound]=catalogue[kind]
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
  if(insideSolid(x,y+.67,z,radius+1.4))return
  for(const ramp of ramps)if(Math.abs(wrap(x-ramp.x))<ramp.w*.5+radius+2&&
    Math.abs(wrap(z-ramp.z-ramp.d*.5))<ramp.d*.5+4)return
  const bucket=streetsAt(x,z)
  for(const other of bucket){
    if(Math.abs(x-other.x)<radius+other.radius+1.25&&Math.abs(z-other.z)<radius+other.radius+1.25)return
  }
  const item={id:sites.length,kind,x,y,z,yaw,w:w*.5,d:d*.5,h,radius,mass,sound,zone,seed,
    sn:Math.sin(yaw),cs:Math.cos(yaw),gx:(elevation(x+1,z)-elevation(x-1,z))*.5,
    gz:(elevation(x,z+1)-elevation(x,z-1))*.5}
  sites.push(item)
  bucket.push(item)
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
      const tag=i*257+dir*27+n*5+21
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
