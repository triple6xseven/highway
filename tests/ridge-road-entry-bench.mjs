import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

// node tests/ridge-road-entry-bench.mjs /path/to/clean/baseline [rounds]
// Each child owns fresh route caches. Time only the immediate pose request
// made by City.startRidge; exclude menu warming and timed-run scaffolding.
const script=fileURLToPath(import.meta.url),current=fileURLToPath(new URL('../',import.meta.url))
const phases=['direct','route','profile','ready']
if(process.argv[2]==='--sample'){
  const url=pathToFileURL(resolve(process.argv[3],'src/city/')+'/')
  const {roadData,prepareRoadData,ridgePoint}=await import(new URL('ridge-road.js',url))
  const {climbs,crest}=await import(new URL('climbs.js',url))
  const phase=process.argv[4],cpu=[],checksum=createHash('sha256')
  // Warm the function implementations on one pass, never the measured routes.
  ridgePoint(climbs[0],crest+9,-2.45)
  for(const g of climbs.slice(1)){
    const gen=prepareRoadData(g)
    const n=phase==='route'?12:phase==='profile'?46:phase==='ready'?100:0
    for(let i=0;i<n&&!gen.next().done;i++){}
    const start=process.cpuUsage()
    const pose=ridgePoint(g,crest+9,-2.45)
    const delta=process.cpuUsage(start)
    cpu.push((delta.user+delta.system)/1000)
    gen.return()
    const {data}=roadData(g)
    checksum.update(Buffer.from(data.buffer,data.byteOffset,data.byteLength))
    checksum.update(JSON.stringify(pose))
  }
  console.log(JSON.stringify({cpu,sum:cpu.reduce((a,b)=>a+b),hash:checksum.digest('hex')}))
}else{
  const baseline=process.argv[2]
  assert(baseline,'supply an independent baseline checkout')
  const rounds=Number(process.argv[3]??11),trees=[baseline,current]
  const sample=(tree,phase)=>JSON.parse(execFileSync(process.execPath,[script,'--sample',tree,phase],{encoding:'utf8'}))
  const median=a=>a.toSorted((x,y)=>x-y)[Math.floor(a.length/2)]
  for(const phase of phases){
    const sums=[[],[]]
    let hash
    for(let r=0;r<rounds;r++)for(const i of r%2?[1,0]:[0,1]){
      const result=sample(trees[i],phase)
      if(!hash)hash=result.hash
      assert.equal(result.hash,hash,'all ten road tables and entry poses must match')
      sums[i].push(result.sum)
    }
    const stats=sums.map(a=>+median(a).toFixed(3))
    console.log(JSON.stringify({phase,routes:10,pairedRounds:rounds,medianTotalCpuMs:stats,hash}))
  }
}
