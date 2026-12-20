// Fixed-step input and actual City poses; no remote transport or state writes.
// node tests/city-downhill-pose-receipt.mjs [checkout-root]
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const root=resolve(process.argv[2]??fileURLToPath(new URL('../',import.meta.url)))
const load=path=>import(pathToFileURL(resolve(root,path)))
const [{City},{climbs},{readPose,snapshot},{downhillPilot}]=await Promise.all([
  load('src/city/drive.js'),load('src/city/climbs.js'),load('src/city/session.js'),load('tests/downhill-pilot.js')
])
const receipt=[]
for(const gate of climbs){
  const city=new City(668,1,'sport'),p=city.player
  assert(city.startRidge(gate,1),gate.name+' should launch')
  let samples=0,rejected=0,streak=0,maxGap=0,first
  for(let tick=0;tick<28000&&p.ridge;tick++){
    city.step(1/120,downhillPilot(city,14))
    if(tick%6)continue
    samples++
    if(readPose(snapshot(p))){streak=0;continue}
    rejected++
    maxGap=Math.max(maxGap,++streak)
    first??={x:p.x,z:p.z,y:p.altitude,climb:p.climb,v:p.v,strut:p.strut,roll:p.roll}
  }
  receipt.push({route:gate.name,samples,rejected,rejectSeconds:maxGap/20,exited:!p.ridge,hits:city.hits,first})
}
console.log(JSON.stringify({routes:receipt,total:receipt.reduce((a,r)=>a+r.samples,0)},null,2))
assert(receipt.every(r=>!r.rejected&&r.exited&&!r.hits),'Expected a clean descent and admissible traffic for every stock City route')
