import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto'
const [root,out]=process.argv.slice(2),load=p=>import(pathToFileURL(path.resolve(root,p)).href)
const {districtArt}=await load('src/city/district-art.js'),{chunks}=await load('src/city/blocks.js')
const tile=chunks[152],pool=tile.heliosPool;assert(pool.x===-56&&pool.z===-94&&pool.r===9)
let quads=[];
districtArt({quad:(a,b,c,d,hex,mode=0)=>{
 const q=[a,b,c,d]
 if(q.every(([x,y,z])=>Math.hypot(x-pool.x,z-pool.z)<=pool.r+1e-10&&y>=pool.y&&y<=pool.y+.36)&&[0x342b52,0xbcb2ca,0x357c9c].includes(hex)&&[0,4,7].includes(mode))quads.push({points:q.map(v=>v.map(Math.fround)),mode})
},box(){},brush(){},glow(){}},tile)
assert.equal(quads.length,36)
const b=Buffer.from(JSON.stringify(quads)+'\n'); fs.writeFileSync(out,b,{flag:'wx'})
console.log('ORIGINAL_DISTRICT152_POOL_QUADS',quads.length,createHash('sha256').update(b).digest('hex'))
