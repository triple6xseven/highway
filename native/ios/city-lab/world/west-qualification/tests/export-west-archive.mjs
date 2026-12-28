// Project only source-locked X18 data into the existing physical archive
// format. No invented heights, geometry, material or collider IDs.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const out=process.argv[2];assert(out&&process.argv.length===3)
const world=fileURLToPath(new URL('../..',import.meta.url)),temp=await mkdtemp(join(tmpdir(),'city-west-source-'))
const sha=data=>createHash('sha256').update(data).digest('hex')
try{
 const ring=join(temp,'ring.json'),seam=join(temp,'seam.json'),oracle=join(temp,'oracle.json')
 execFileSync(process.execPath,[join(world,'streaming-qualification/tests/export-streaming-oracle.mjs'),'--check',ring,seam,oracle],{stdio:'inherit'})
 const full=JSON.parse(await readFile(ring)),legacy=JSON.parse(await readFile(join(world,'fixtures/HeliosOrbitalTiles.json')))
 const ids=[169,170,171,187,188,189],raw=r=>JSON.parse(Buffer.from(r.raw,'base64').toString('utf8'))
 assert.equal(full.sourceRevision,legacy.sourceRevision);assert.equal(full.sourceTree,legacy.sourceTree)
 const statIDs=new Set(),streetIDs=new Set(),tiles=full.tiles.filter(t=>ids.includes(t.id)).map(t=>{
   assert.equal(t.region,4);assert.equal(t.district,'Helios Plaza')
   assert.deepEqual(t.floorRamps,[]);if(t.id===169||t.id===187)assert.deepEqual(JSON.parse(Buffer.from(t.extras,'base64').toString('utf8')),t.id===169?{}:{walk:0.24646757100708783})
   t.staticNearby.forEach(id=>statIDs.add(id));t.streetOwned.forEach(id=>streetIDs.add(id));t.contactBins.flat().forEach(id=>streetIDs.add(id))
   const {id,x,z,region,seed,heights,staticOwned,staticNearby,wallRows,streetOwned,contactBins,floorRamps}=t
   const pool=t.pool===null?null:(({x,y,z,r})=>({index:t.pool,x,y,z,r}))(raw(full.poolRecords.find(p=>p.id===t.pool)))
   if(id===169||id===187){assert.equal(pool,null);assert(t.staticNearby.every(i=>raw(full.staticRecords.find(r=>r.id===i)).kind==='tower'))}
   return {id,x,z,region,seed,heights,staticOwned,staticNearby,wallRows,streetOwned,contactBins,pool,floorRamps}
 })
 assert.deepEqual(tiles.map(t=>t.id),ids)
 const staticRecords=full.staticRecords.filter(r=>statIDs.has(r.id)).map(r=>{
   const o=raw(r),{serial,kind,x,y,z,w,d,h,top,area,mouthRail,extensionMouth,heliosPost,marketCounter,meetGate}=o
   const rail=mouthRail&&{gate:{index:mouthRail.g.index,id:mouthRail.g.id,pose:mouthRail.g.pose,layout:mouthRail.g.layout,
      x:mouthRail.g.x,z:mouthRail.g.z,dir:mouthRail.g.dir,roadWidth:mouthRail.g.roadWidth},side:mouthRail.side,from:mouthRail.from,to:mouthRail.to,c:mouthRail.c,s:mouthRail.s,hw:mouthRail.hw,hd:mouthRail.hd}
   return {serial,kind,x,y,z,w,d,h,top,area,extensionMouth,heliosPost,marketCounter,meetGate,rail}
 })
 const streetRecords=full.streetRecords.filter(r=>streetIDs.has(r.id)).map(r=>{
   const {id,kind,x,y,z,w,d,h,mass,sn,cs,yaw,radius,gx,gz,sound,zone,seed,delay,across}=raw(r)
   return {id,kind,x,y,z,w,d,h,mass,sn,cs,yaw,radius,gx,gz,sound,zone,seed,delay,across,queryRange:r.queryRange}
 })
 // JSON normalization strips undefined optional fields. Exact equality of
 // every overlapping tile and referenced collider protects legacy data.
 const normalized=x=>JSON.parse(JSON.stringify(x))
 assert.deepEqual(normalized(tiles.filter(t=>legacy.tiles.some(o=>o.id===t.id))),legacy.tiles)
 assert.deepEqual(normalized(staticRecords.filter(r=>legacy.staticRecords.some(o=>o.serial===r.serial))),legacy.staticRecords)
 assert.deepEqual(normalized(streetRecords.filter(r=>legacy.streetRecords.some(o=>o.id===r.id))),legacy.streetRecords)
 assert.equal(staticRecords.length,45);assert.equal(streetRecords.length,236)
 const data={...legacy,schema:2,tiles,staticRecords,streetRecords}
 const bytes=Buffer.from(JSON.stringify(data)+'\n')
 await writeFile(out,bytes)
 console.log('CITY_WEST_ARCHIVE',JSON.stringify({ids,bytes:bytes.length,sha256:sha(bytes),staticRecords:staticRecords.length,streetRecords:streetRecords.length,rawHeightBytes:tiles.length*41*41*4}))
}finally{await rm(temp,{recursive:true,force:true})}
