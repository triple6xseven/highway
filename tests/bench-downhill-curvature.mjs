import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

// node tests/bench-downhill-curvature.mjs <baseline-checkout>
// Count real segment() fallbacks in a separate instrumented module. Measure
// the unmodified production code separately. No WebGL, saves or network.
assert(process.argv[2],'Supply a baseline checkout')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
async function counted(url){
  const source=(await readFile(url,'utf8')).replace(/from '(\.\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url).href+"'")
  const hook='function segment(knots,d){'
  assert(source.includes(hook))
  return import('data:text/javascript;base64,'+Buffer.from(source.replace(hook,'let searches=0;export const readCount=()=>searches;'+hook+'searches++;')).toString('base64'))
}
const urls=roots.map(r=>new URL('src/touge-track.js',r))
const countedModules=await Promise.all(urls.map(counted)),prod=await Promise.all(urls.map(u=>import(u)))
function matrix(m){
  let sum=0
  for(let i=0;i<m.passes.length;i++)for(const dir of [1,-1]){
    const c=m.tougeCourse(dir,i)
    // 0.25m per tick = 108km/h at the game's fixed 120Hz. Cross every knot.
    for(let s=0;s<c.length;s+=.25)sum+=c.curvature(s)
  }
  return sum
}
const counts=countedModules.map(m=>{
  const before=m.readCount(),sum=matrix(m)
  return {sum,searches:m.readCount()-before}
})
assert.equal(counts[0].sum,counts[1].sum)
const times=[[],[]]
for(let n=0;n<28;n++)for(const j of n%2?[1,0]:[0,1]){
  const t=performance.now(),sum=matrix(prod[j]),ms=performance.now()-t
  assert.equal(sum,counts[0].sum)
  if(n>=7)times[j].push(ms)
}
const median=a=>a.toSorted((a,b)=>a-b)[a.length>>1]
console.log(JSON.stringify({routes:prod[0].passes.length,stationCalls:matrixCount(),searches:counts.map(c=>c.searches),
  pairs:times[0].length,wins:times[0].filter((v,i)=>times[1][i]<v).length,medianMs:times.map(a=>+median(a).toFixed(2))},null,2))
function matrixCount(){return prod[0].passes.length*2*prod[0].tougeLength/.25}
