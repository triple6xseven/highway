import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'

// Compare the actual cold first request for a previously unseen pass in two
// checkouts. Fresh module instances keep route caches independent. Exclude
// loading, parity checks and benchmark scaffolding from the measured work.
const base=process.argv[2]
assert(base,'Usage: node tests/bench-downhill-route-table.mjs /path/to/baseline')
const paths=[pathToFileURL(resolve(base,'src/touge-track.js')),new URL('../src/touge-track.js',import.meta.url)]
for(const sliced of [false,true]){
  const times=[[],[]]
  for(let n=0;n<28;n++){
    const builds=await Promise.all(paths.map(url=>import(url+'?cold='+sliced+n)))
    for(const i of n%2?[1,0]:[0,1]){
      const list=builds[i].passes.map((_,j)=>builds[i].mountainSampler(j))
      const start=performance.now()
      for(const sampler of list){
        if(!sliced)sampler.point(2400,0,{})
        else{const gen=sampler.prepare(true);while(!gen.next().done){}}
      }
      const elapsed=performance.now()-start
      if(n>=4)times[i].push(elapsed)
    }
    if(!n)for(let k=0;k<builds[0].passes.length;k++){
      const a=builds[0].mountainSampler(k),b=builds[1].mountainSampler(k)
      for(let j=0;j<=4800;j++)assert.deepEqual(a.point(j/2,0,{}),b.point(j/2,0,{}))
    }
  }
  function stats(list){list.sort((a,b)=>a-b);return [0.5,.95].map(f=>Number(list[Math.ceil(f*list.length)-1].toFixed(3)))}
  console.log(JSON.stringify({sliced,routes:11,pairedBatches:times[0].length,p50p95Ms:times.map(stats)}))
}
