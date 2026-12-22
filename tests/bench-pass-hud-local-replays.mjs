import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {carAt} from '../src/city/record-identity.js'
import {recordedMotion} from '../src/recorded-motion.js'
import {readLocalPassPair,saveLocalPassGhost} from '../src/local-pass-ghost.js'

// CPU work when the HUD attaches the driver's two personal records, not an
// entire frame. Use only shipped practice traces as isolated storage fixtures.
assert(process.argv[2],'Supply a baseline checkout')
const {readLocalPassGhost:old}=await import(pathToFileURL(resolve(process.argv[2],'src/local-pass-ghost.js')))
const fixtures=[]
for(const city of [true,false]){
  const pack=readFileSync(new URL('../public/'+(city?'paces':'solo-paces')+'.hwg',import.meta.url))
  for(const index of [0,2])for(const direction of [1,-1])for(const shared of [false,true]){
    const board={city,index,direction,forecast:'clear',division:'standard'}
    let reads=0
    const db=new Map(),storage={getItem:k=>{reads++;return db.get(k)},setItem:(k,v)=>db.set(k,v)}
    const rows=[]
    for(let i=0;i<2;i++){
      if(i&&shared){rows.push(rows[0]);break}
      const offset=(4*index+(direction===1?1:0)+2*i)*4
      const film=pack.subarray(pack.readUInt32BE(offset),pack.readUInt32BE(offset+4))
      const row={name:'Local route QA',car:carAt(film[6]),handling:'sport',time:film.readUInt32BE(8),drift:film.readUInt32BE(12)}
      assert(saveLocalPassGhost(board,row,film,i?['drift']:['time','drift'],storage))
      rows.push(row)
    }
    const before=()=>({time:old(board,rows[0],'time',storage),drift:old(board,rows[1],'drift',storage)})
    const after=()=>readLocalPassPair(board,...rows,storage)
    reads=0;const a=before();assert.equal(reads,2)
    reads=0;const b=after();assert.equal(reads,1)
    for(const k of ['time','drift']){
      assert(a[k]&&b[k])
      const {sample,cutAt,...meta}=a[k],{sample:bSample,cutAt:bCut,...bMeta}=b[k]
      assert.deepEqual(bMeta,meta)
      for(let f=0;f<=Math.ceil(meta.duration/meta.step);f++)assert.equal(bCut(f),cutAt(f))
    }
    // Alternate remote seeks and fractional samples on the two slots, even
    // when the underlying film is the same. Include replay wheel/skid state.
    for(let i=0;i<256;i++){
      const k=i%2?'drift':'time',ms=((i*1973.37+a[k].duration*.71)%(a[k].duration+100))-50
      const snap=t=>{const out={rack:{}};recordedMotion(t).pose(ms,out);return recordedMotion(t).sample(ms,out)}
      assert.deepEqual(snap(a[k]),snap(b[k]))
    }
    fixtures.push([before,after])
  }
}
function draw(j){
  for(const pair of fixtures){const bound=pair[j]();assert(bound.time&&bound.drift)}
}
const times=[[],[]],calls=[0,0],bytes=[0,0],original=globalThis.atob
for(let j=0;j<2;j++){
  globalThis.atob=s=>{calls[j]++;const result=original(s);bytes[j]+=result.length;return result}
  try{draw(j)}finally{globalThis.atob=original}
}
const median=v=>v.slice().sort((a,b)=>a-b)[v.length>>1]
for(let i=-5;i<23;i++)for(const j of i%2?[1,0]:[0,1]){
  const start=performance.now();draw(j);if(i>=0)times[j].push(performance.now()-start)
}
console.log(JSON.stringify({fixtures:fixtures.length,interleavedPoseAndWheelComparisons:fixtures.length*256,reads:[fixtures.length*2,fixtures.length],
  decodedFilms:calls,decodedBytes:bytes,pairedPasses:23,medianBatchMs:times.map(median),newFaster:times[0].filter((v,i)=>v>times[1][i]).length}))
