import test from 'node:test'
import assert from 'node:assert/strict'
import {block,half,size,wrap} from '../src/city/grid.js'
import {chunks,chunkIndex,obstacles,solidsAt,visitSolidChunks} from '../src/city/blocks.js'

const visitHalf=(s,d)=>Math.max(d*.5,s.kind==='canopy'?4.6:0)+block*.5+5

test('all City site owners and collision candidate orders match the toroidal full scan',()=>{
  const owners=chunks.map(()=>[])
  for(const solid of obstacles)owners[chunkIndex(solid.x,solid.z)].push(solid.serial)
  for(const [i,c] of chunks.entries()){
    const oracle=obstacles.filter(s=>Math.abs(wrap(s.x-c.x))<visitHalf(s,s.w)&&
      Math.abs(wrap(s.z-c.z))<visitHalf(s,s.d))
    assert.deepEqual(c.solids.map(s=>s.serial),owners[i],`Owner bucket at ${c.x},${c.z}`)
    assert.deepEqual(c.nearby.map(s=>s.serial),oracle.map(s=>s.serial),`Candidate order at ${c.x},${c.z}`)
  }
})

test('synthetic seam and oversized sites visit the same chunks without duplicates',()=>{
  const examples=[
    {x:half-.25,z:half-.25,w:15,d:15},
    {x:half-8.8,z:half-8.8,w:6,d:6,kind:'canopy'},
    {x:-half-6,z:half+6,w:12,d:12},
    {x:123,z:-27,w:size+180,d:300},
    {x:100,z:100,w:30,d:30}
  ]
  for(const s of examples){
    const found=[]
    visitSolidChunks(s,c=>found.push(chunkIndex(c.x,c.z)))
    const oracle=chunks.flatMap((c,i)=>Math.abs(wrap(s.x-c.x))<visitHalf(s,s.w)&&
      Math.abs(wrap(s.z-c.z))<visitHalf(s,s.d)?[i]:[])
    assert.deepEqual(found.sort((a,b)=>a-b),oracle)
  }
  for(const x of [-half+.1,half-.1])for(const z of [-half+.1,half-.1])
    assert.equal(solidsAt(x+size,z-size),solidsAt(x,z))
})
