import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Box3,Scene} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {indexWindow} from '../src/draw-window.js'

assert(process.argv[2],'usage: node tests/bench-section-window-bake.mjs <baseline-checkout>')
const {indexWindow:before}=await import(pathToFileURL(resolve(process.argv[2],'src/draw-window.js')))
const parts=[],direct=new Int32Array(256)
let oldCorners=0,newCorners=0,bytes=0
for(let route=0;route<15;route++){
  const draw=makeTouge(new Scene(),{clock:{value:0},valleyRange:{value:270}},null,route)
  try{
    for(let i=0;i<20;i++){
      const geo=draw.prepare(i*120+60,0,route).children[0].geometry
      const a=new Box3(),b=new Box3(),original=before(geo,null,a),candidate=indexWindow(geo,null,b)
      assert.deepEqual(candidate,original);assert.deepEqual(a,b)
      bytes+=candidate.bounds.byteLength
      parts.push(geo)
      const indices=geo.index.array
      for(let j=0;j<candidate.count;j++){
        if(!(j%192))direct.fill(-1)
        const id=indices[j],k=id&255
        oldCorners++
        if(direct[k]!==id){newCorners++;direct[k]=id}
      }
    }
  }finally{draw.release()}
}
const ms=[[],[]],box=new Box3(),fn=[before,indexWindow]
for(let n=0;n<40;n++)for(const j of n%2?[1,0]:[0,1]){
  const t=performance.now()
  for(const geo of parts)fn[j](geo,null,box.makeEmpty())
  if(n>=8)ms[j].push(performance.now()-t)
}
const sorted=ms.map(row=>row.sort((a,b)=>a-b))
console.log(JSON.stringify({sections:parts.length,sameWindowBytes:bytes,coordinateTriples:[oldCorners,newCorners],
  medianBatchMs:sorted.map(row=>+row[row.length>>1].toFixed(2)),p95BatchMs:sorted.map(row=>+row[Math.floor(row.length*.95)].toFixed(2))},null,2))
