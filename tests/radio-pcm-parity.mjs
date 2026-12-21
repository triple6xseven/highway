import vm from 'node:vm'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
// Compare real decoder output and transfer ownership with a local stereo MP3.
const [baseline,candidate,fixture]=process.argv.slice(2)
assert(baseline&&candidate&&fixture,'Supply baseline checkout, candidate checkout, and stereo MP3')
const bytes=await fs.readFile(fixture)
async function run(repo,rate,reuse) {
 const wasm=await fs.readFile(path.join(repo,'public/radio.wasm'))
 const script=await fs.readFile(path.join(repo,'src/radio-worker.js'),'utf8')
 let consumed=false,reply=null,count=0
 const self={postMessage(data,transfer){
   if(!data)throw Error('Decoder failed')
   reply=structuredClone(data,{transfer})
 }}
 class CountedFloat extends Float32Array{
   constructor(...values){super(...values);if(values[0]===16384)count++}
 }
 const ctx=vm.createContext({self,Float32Array:CountedFloat,fetch:async url=>url==='decoder'?{arrayBuffer:()=>wasm}:{ok:true,body:{getReader:()=>({read:async()=>consumed?{done:true}:(consumed=true,{done:false,value:bytes})})}}})
 vm.runInContext(script,ctx)
 let data={url:'station',decoder:'decoder',rate}
 const hash=createHash('sha256');let n=0,nonzero=0
 for(let i=0;i<16;i++){
   await self.onmessage({data})
   assert.equal(reply.l.length,16384)
   for(const channel of [reply.l,reply.r]){hash.update(new Uint8Array(channel.buffer));n+=channel.length;for(const x of channel)if(x!==0)nonzero++}
   data=reuse?structuredClone(reply,{transfer:[reply.l.buffer,reply.r.buffer]}):null
 }
 return {hash:hash.digest('hex'),count,n,nonzero}
}
for(const rate of [44100,48000]){
 const a=await run(baseline,rate,false)
 const b=await run(candidate,rate,true)
 assert.equal(a.hash,b.hash);assert.equal(a.n,b.n);assert.ok(b.nonzero>0);assert.equal(b.count,2);assert.equal(a.count,32)
 console.log(JSON.stringify({rate,before:a,after:b}))
}
