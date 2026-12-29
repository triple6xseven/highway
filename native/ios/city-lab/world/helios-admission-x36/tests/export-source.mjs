// Test positions are synthetic, answers are the actual pinned source owners.
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [root,out]=process.argv.slice(2)
const load=path=>import(pathToFileURL(join(root,path)))
const {chunks,chunkIndex}=await load('src/city/blocks.js')
const {region}=await load('src/city/atlas.js')
const helios=chunks.map((c,id)=>({c,id})).filter(({c})=>region(c.x,c.z)===4)
assert.equal(helios.length,16)
const features=helios.filter(({c})=>c.heliosPool||c.floorRamps?.length).map(({id})=>id)
assert.deepEqual(features,[152,153,170,171,172])
const ids=helios.filter(({c,id})=>[170,171].includes(id)||(!c.heliosPool&&!c.floorRamps?.length)).map(({id})=>id)
const probes=(x,z,r)=>[...new Set([-r,0,r].flatMap(a=>[-r,0,r].map(b=>chunkIndex(x+a,z+b))))].sort((a,b)=>a-b)
// Independent reachability: source chunk centre distances in metres,
 // not native integer neighbor arithmetic. Holes cannot grant a diagonal.
const reachable=(ids,start)=>{
 const seen=new Set([start])
 for(const at of seen)for(const id of ids)if(Math.abs(chunks[id].x-chunks[at].x)+Math.abs(chunks[id].z-chunks[at].z)===120)seen.add(id)
 return [...seen].sort((a,b)=>a-b)
}
const rows=[];const add=(x,z)=>rows.push({x,z,id:chunkIndex(x,z),need:probes(x,z,9),warm:reachable(probes(x,z,17).filter(id=>ids.includes(id)),chunkIndex(x,z))})
const offsets=[-60,-59.999999,-51.000001,-51,-50.999999,-43.000001,-43,-42.999999,0,42.999999,43,43.000001,50.999999,51,51.000001,59.999999,60]
for(const {c} of helios)for(const a of offsets)for(const b of offsets)add(c.x+a,c.z+b)
for(const c of chunks)add(c.x,c.z)
for(const {c} of helios){add(c.x+2160,c.z-2160);add(c.x-2160,c.z+2160)}
// Unmodified City.step, independently driven by the established X19 raw
// crossroads recipe. The native planner NEVER receives these reference poses.
const {City}=await load('src/city/drive.js'),{setWeather}=await load('src/conditions.js')
const g=new City(668,31,'sport');setWeather(g,'clear')
assert(g.travel('orbital',0,{x:-85,z:120.5,azimuth:-Math.PI/2}))
const drive=[]
for(let i=0;i<1362;i++){
  const throttle=i<300?.55:0,brake=i>=300?.85:0
  g.step(1/120,{throttle,brake,steer:0,handbrake:0,nitro:false})
  const {x,z,reverse}=g.player
  assert.equal(g.trafficFlow.destroyed,0);assert.equal(g.trafficFlow.serial,0)
  drive.push({throttle,brake,x,z,reverse,id:chunkIndex(x,z)})
}
assert.deepEqual([...new Set(drive.map(r=>r.id))],[188,187,169,170]);assert.equal(drive.filter(r=>r.reverse).length,754)
await writeFile(out,JSON.stringify({ids,features,rows,drive}))
