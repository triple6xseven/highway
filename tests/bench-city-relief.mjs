// Run from the candidate: node tests/bench-city-relief.mjs ../baseline [31]
// The paired import is cold. Warm only the same direct dependencies in each
// fresh process outside timing; this is not a full game-entry or FPS test.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const [arg,n]=process.argv.slice(2)
const entry=root=>pathToFileURL(resolve(root,'src/city/atlas.js'))
if(arg==='--child'){
  const url=entry(n),text=readFileSync(url,'utf8')
  for(const [,path] of text.matchAll(/from '(\.\/.+?)'/g))await import(new URL(path,url))
  const cpu=process.cpuUsage(),wall=performance.now()
  await import(url)
  const ms=performance.now()-wall,use=process.cpuUsage(cpu)
  console.log(JSON.stringify({cpu:(use.user+use.system)/1000,wall:ms}))
}else{
  const pairs=Number(n??31),candidate=fileURLToPath(new URL('../',import.meta.url))
  assert(arg&&Number.isSafeInteger(pairs)&&pairs>0,'Required: baseline checkout path [positive pair count]')
  const roots=[resolve(arg),candidate]
  const [before,after]=await Promise.all(roots.map(root=>import(entry(root))))
  for(const key of ['heights','bends'])assert.deepEqual(
    Buffer.from(before[key].buffer),Buffer.from(after[key].buffer),key)
  const rows=[]
  for(let i=0;i<pairs;i++){
    const order=i%2?[1,0]:[0,1],row=[]
    for(const k of order)row[k]=JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),'--child',roots[k]],{encoding:'utf8'}))
    rows.push(row)
  }
  function percentile(values,p){
    return [...values].sort((a,b)=>a-b)[Math.ceil(values.length*p)-1]
  }
  function report(key){
    const a=rows.map(r=>r[0][key]),b=rows.map(r=>r[1][key]),delta=b.map((ms,i)=>ms-a[i])
    return {median:[percentile(a,.50),percentile(b,.50)],p95:[percentile(a,.95),percentile(b,.95)],
      medDelta:percentile(delta,.50),wins:delta.filter(ms=>ms<0).length}
  }
  console.log(JSON.stringify({pairs,samples:{heights:after.heights.length,bends:after.bends.length},cpuMs:report('cpu'),wallMs:report('wall')}))
}
