import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {climbs} from '../src/city/climbs.js'
import {passStreetEntry} from '../src/city/pass-street-guide.js'
import {block,half} from '../src/city/atlas.js'

// node tests/bench-city-street-routing.mjs /path/to/previous-checkout
// Independent click-time CPU comparison; neither drives a network room nor
// renders WebGL frames. Inject a counter only in the untimed comparison.
const [baseline]=process.argv.slice(2)
assert(baseline,'Supply the previous checkout')
const files=[pathToFileURL(resolve(baseline,'src/city/scenic-route.js')),new URL('../src/city/scenic-route.js',import.meta.url)]
async function counted(file){
  const needle='export function scenicStreetSegmentClear(a,b){'
  const source=(await readFile(file,'utf8')).replace(/from '(\.\/[^']+)'/g,(_,p)=>"from '"+new URL(p,file).href+"'")
  assert(source.includes(needle))
  return import('data:text/javascript;base64,'+Buffer.from(source.replace(needle,'export let scans=0;'+needle+'scans++;')).toString('base64'))
}
const targets=climbs.map(passStreetEntry),[old,now]=await Promise.all(files.map(counted))
let cases=0,connected=0
for(let z=-half;z<half;z+=block)for(let x=-half;x<half;x+=block)for(const to of targets){
  const from={x,z},before=old.planScenicStreetRoute(from,to),after=now.planScenicStreetRoute(from,to)
  assert.deepEqual(after,before,`junction ${x},${z} → ${to.id}`)
  cases++;if(after)connected++
}
const scans=[old.scans,now.scans]
// Pair alternating production runs of the *same* 77 selections, excluding
// warmup, independently from the geographical/counting check above.
const prod=await Promise.all(files.map(f=>import(f)))
const origins=[[360,0],[360,360],[-600,720],[-360,0],[720,-720],[720,960],[-960,-960]]
function batch(m){for(const [x,z] of origins)for(const to of targets)m.planScenicStreetRoute({x,z},to)}
batch(prod[0]);batch(prod[1])
const times=[[],[]]
for(let n=0;n<17;n++)for(const i of n%2?[1,0]:[0,1]){
  const t=performance.now();batch(prod[i]);times[i].push(performance.now()-t)
}
const medianMs=times.map(a=>+a.toSorted((a,b)=>a-b)[a.length>>1].toFixed(2))
console.log(JSON.stringify({cases,connected,scans,pairedBatches:times[0].length,plansPerBatch:origins.length*targets.length,
  medianMs,faster:times[0].filter((v,i)=>times[1][i]<v).length}))
