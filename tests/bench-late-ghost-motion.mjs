import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'

// Usage: node tests/bench-late-ghost-motion.mjs /path/to/old/checkout
// Identical captured hardware-independent lines. Measure CPU when an arriving
// recording is first displayed late in a run, not GPU, FPS or decoder startup.
assert(process.argv[2],'Supply the baseline checkout')
const here=new URL('../',import.meta.url),base=pathToFileURL(resolve(process.argv[2])+'/')
for(const city of [false,true]){
  const buf=Uint8Array.from(readFileSync(new URL('public/'+(city?'paces.hwg':'solo-paces.hwg'),here))).buffer
  const fixtures=[]
  for(const root of [base,here]){
    const {unpackLines}=await import(new URL('src/pass-ghosts.js',root))
    const {recordedMotion}=await import(new URL('src/recorded-motion.js',root))
    const cases=[]
    for(const index of [0,3,7])for(const direction of [1,-1]){
      const clips=unpackLines(buf,index,direction,city)
      cases.push(clips.time,clips.drift)
    }
    fixtures.push(()=>cases.map(clip=>{
      let samples=0
      // A fresh sample identity means this rival hasn't been shown before.
      const motion=recordedMotion({...clip,sample(ms,out){samples++;return clip.sample(ms,out)}})
      const p={},rack={}
      return {duration:clip.duration,p,rack,get samples(){return samples},
        read(ms){motion.sample(ms,motion.pose(ms,p),rack)}}
    }))
  }
  const snapshots=fixtures.map(make=>make().map(t=>{
    const poses=[]
    for(const f of [.9,.92,.35,1,0,.9]){
      t.read(f*t.duration)
      const {observedDrift,...pose}=t.p // new optical-only evidence; pose fields must match
      poses.push([pose,{...t.rack}])
    }
    return poses
  }))
  assert.deepEqual(snapshots[1],snapshots[0],'Late, forward, reverse and finish seeks preserve every field')
  const times=[[],[]],cpu=[[],[]],calls=[]
  for(let n=0;n<21;n++)for(const j of n%2?[1,0]:[0,1]){
    const tapes=fixtures[j]()
    const startCpu=process.cpuUsage(),begin=performance.now()
    for(const t of tapes)t.read(.9*t.duration)
    const elapsed=performance.now()-begin,used=process.cpuUsage(startCpu)
    calls[j]=tapes.reduce((a,t)=>a+t.samples,0)
    if(n>=4){times[j].push(elapsed);cpu[j].push((used.user+used.system)/1000)}
  }
  const median=a=>+a.sort((x,y)=>x-y)[Math.floor(a.length/2)].toFixed(2)
  console.log(JSON.stringify({city,tapes:snapshots[0].length,pairedBatches:times[0].length,
    projections:calls,medianBatchMs:times.map(median),medianCpuMs:cpu.map(median)}))
}
