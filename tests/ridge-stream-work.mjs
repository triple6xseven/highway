// node tests/ridge-stream-work.mjs BASELINE
// Isolate the profile from centreline integration and record every operation
// over a whole trip. A deferred whole-table build would fail the peak bound.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
assert(process.argv[2],'supply an independent baseline checkout')
async function drive(dir){
  const at=file=>pathToFileURL(resolve(dir,'src',file)).href
  const {mountainSampler}=await import(at('touge-track.js'))
  const {climbs,crest,end}=await import(at('city/climbs.js'))
  const {ridgePoint,roadData}=await import(at('city/ridge-road.js'))
  const g=climbs[4],max=crest+9,hash=createHash('sha256')
  mountainSampler(g.index).point(0,0,{})
  const sin=Math.sin
  let ops=0,cold,initial,repeat,peak=0,total=0
  Math.sin=x=>{ops++;return sin(x)}
  try{
    function sample(d){
      ops=0;hash.update(JSON.stringify(ridgePoint(g,d,-2.45)))
      peak=Math.max(peak,ops);total+=ops;return ops
    }
    cold=sample(max);repeat=sample(max)
    for(let d=max-1;d>=0;d--)sample(d)
    initial=total
    for(let d=0;d<=end;d++)sample(d)
    const {data}=roadData(g)
    hash.update(Buffer.from(data.buffer,data.byteOffset,data.byteLength))
  }finally{Math.sin=sin}
  return {cold,repeat,peak,downhill:initial,total,hash:hash.digest('hex')}
}
const a=await drive(process.argv[2]),b=await drive(fileURLToPath(new URL('../',import.meta.url)))
console.log(JSON.stringify({before:a,after:b}))
assert.equal(a.hash,b.hash,'every pose, and the final full f32 table must agree')
assert(b.cold<a.cold/8&&b.peak<a.peak/8,'no later single request may inherit the removed entry spike')
assert.equal(b.repeat,0)
assert.equal(b.total,a.total,'no row may be recomputed over both directions')
