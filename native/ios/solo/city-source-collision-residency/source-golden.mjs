import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const source=path.resolve(process.argv[2]),out=process.argv[3],load=p=>import(pathToFileURL(path.join(source,p)))
const {chunks,chunkIndex,solidsAt,obstacles}=await load('src/city/blocks.js')
const {bodyWallCandidates}=await load('src/city/walls.js')
const {contactsAt,sites}=await load('src/city/street-plan.js')
const {wrap,size,half,block}=await load('src/city/grid.js')
assert.equal(chunks.length,324);assert.equal(obstacles.length,1369);assert.equal(sites.length,11310)
const serial=list=>list.map(o=>{assert.equal(obstacles[o.serial],o);return o.serial})
const id=list=>list.map(o=>{assert.equal(sites[o.id],o);return o.id})
const bits=new BigUint64Array(1),value=new Float64Array(bits.buffer)
function next(n,sign){if(n===0)return sign*Number.MIN_VALUE;value[0]=n;bits[0]+=BigInt((n>0)===(sign>0)?1:-1);return value[0]}
function src(x,z){
 const c=chunkIndex(x,z),wx=wrap(x),wz=wrap(z)
 const i=Math.floor((wx+half)/7.5),j=Math.floor((wz+half)/7.5),w=(i>>4)+18*(j>>4)
 const ix=Math.floor((wx+half)/20),iz=Math.floor((wz+half)/20),s=Math.floor(ix/6)+18*Math.floor(iz/6)
 let floor,wall,street,error=null
 try{floor=serial(solidsAt(x,z));wall=serial(bodyWallCandidates(x,z));street=id(contactsAt(x,z))}catch(e){if(!(e instanceof TypeError))throw e;error=e.name}
 return {x,z,owner:c,wallOwner:w,streetOwner:s,floor,wall,street,error}
}
const invalid=[],aliases=[];const rows=Array.from({length:324},()=>({wallRows:[],streetRows:[],boundaries:[]}))
let wall=0,street=0,borders=0,distinct=0,wraps=0
for(let o=0;o<324;o++){
 const X=o%18*120-1080,Z=Math.floor(o/18)*120-1080
 for(let j=0;j<16;j++)for(let i=0;i<16;i++){
  const x=X+(i+.5)*7.5,z=Z+(j+.5)*7.5,v=src(x,z)
  assert.equal(v.owner,o);assert.equal(v.wallOwner,o);assert.equal(v.streetOwner,o)
  const r=src(x+2160,z-2160);assert.deepEqual(r.floor,v.floor);assert.deepEqual(r.wall,v.wall);assert.deepEqual(r.street,v.street);wraps++
  rows[o].wallRows.push(v);wall++
 }
 for(let j=0;j<6;j++)for(let i=0;i<6;i++){
  const x=X+(i+.5)*20,z=Z+(j+.5)*20,v=src(x,z)
  assert.equal(v.owner,o);assert.equal(v.wallOwner,o);assert.equal(v.streetOwner,o)
  const r=src(x-2160,z+2160);assert.deepEqual(r.floor,v.floor);assert.deepEqual(r.wall,v.wall);assert.deepEqual(r.street,v.street);wraps++
  rows[o].streetRows.push(v);street++
 }
 // Genuine source query edge/boundary semantics, including coordinates
 // just below/above shared 120m owner and 7.5/20m subcell boundaries.
 for(const a of [0,7.5,20,60,112.5,120])for(const dx of [-1,0,1]){
  for(const [x,z] of [[dx===0?X+a:next(X+a,dx),Z+61.25],[X+59.5,dx===0?Z+a:next(Z+a,dx)]]){
   const v=src(x,z);borders++
   // Past a true canonical edge, rounded global lattice indices can be
   // 18/288/108 in original JS. Web may throw or alias a neighboring row.
   // The read adapter must refuse rather than authorize that address.
   const wx=wrap(x),wz=wrap(z),valid=wx>=-1080&&wx<1080&&wz>=-1080&&wz<1080&&Math.floor((wx+1080)/120)<18&&Math.floor((wz+1080)/120)<18&&Math.floor((wx+1080)/7.5)<288&&Math.floor((wz+1080)/7.5)<288&&Math.floor((wx+1080)/20)<108&&Math.floor((wz+1080)/20)<108
   if(!valid){if(v.error)invalid.push(v);else aliases.push(v);continue}
   assert.equal(v.error,null);assert(v.owner>=0&&v.owner<324&&v.wallOwner>=0&&v.wallOwner<324&&v.streetOwner>=0&&v.streetOwner<324)
   if(v.owner!==v.wallOwner||v.owner!==v.streetOwner)distinct++
   rows[v.owner].boundaries.push(v)
  }
 }
}
console.log('CITY_COLLISION_SOURCE_DIRECT',JSON.stringify({owners:324,wall,street,borders,wraps,distinctOwnerAddresses:distinct,unsafeSourceThrows:invalid.length,unsafeSourceAliases:aliases.length}))
fs.writeFileSync(out,JSON.stringify({sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',sourceTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',rows,invalid,aliases})+'\n')
