import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {stepSeconds} from '../src/physics/version.js'

// node tests/bench-vehicle-response.mjs /path/to/baseline
// Math.exp counts describe work, not FPS. Time the 120 Hz vehicle solver,
// not the renderer, benchmark input preparation, or state comparisons.
assert(process.argv[2],'Supply a baseline checkout')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
async function side(root){
  const load=p=>import(new URL('src/physics/'+p+'.js',root))
  const {stepVehicle,initVehicle}=await load('vehicle'),{profiles}=await load('profiles')
  return {stepVehicle,initVehicle,profiles}
}
const sides=await Promise.all(roots.map(side))
const controls=Array.from({length:256},(_,i)=>({
  steer:.48*Math.sin(i*.039),throttle:i<156?.91:.35,brake:i>200?.52:0,
  handbrake:i>141&&i<168?.64:0,nitro:i>98&&i<126
}))
const roads=[
 {preset:'sport',curvature:.0016,grip:1},
 {preset:'pro',curvature:-.001,grip:.91},
 {preset:'sport',citySport:true,streetClutch:true,free:true,grip:.97},
 {preset:'adrenaline',free:true,grip:1}
]
function fleet(side){
  return side.profiles.map((setup,i)=>({
    setup,road:roads[i%roads.length],
    car:side.initVehicle({v:16.48+i*.16,vx:(i%4-1.6)*.6,yaw:.075,gear:2},i%8!==7)
  }))
}
function step(side,rows,i,dt){
  for(let n=0;n<rows.length;n++){
    const {setup,road,car}=rows[n]
    side.stepVehicle(car,dt,controls[(i+n*3)&255],setup,road)
  }
}
function parity(){
  const rows=sides.map(fleet)
  for(let i=0;i<512;i++){
    const dt=[stepSeconds,stepSeconds,1/90,stepSeconds,1/144,1/60][i%6]
    for(const [j,side] of sides.entries())step(side,rows[j],i,dt)
    for(let n=0;n<rows[0].length;n++)
      assert.deepEqual(rows[1][n].car,rows[0][n].car,'Variant '+n+' tick '+i)
  }
}
function work(side){
  const rows=fleet(side),exp=Math.exp
  let calls=0
  Math.exp=x=>{calls++;return exp(x)}
  try{for(let i=0;i<256;i++)step(side,rows,i,stepSeconds)}
  finally{Math.exp=exp}
  return {ticks:rows.length*256,expCalls:calls}
}
function bench(side){
  const rows=fleet(side),start=process.cpuUsage()
  for(let i=0;i<576;i++)step(side,rows,i,stepSeconds)
  const {user,system}=process.cpuUsage(start)
  return (user+system)/1000
}
parity()
const counts=sides.map(work),times=[[],[]]
for(let i=-5;i<23;i++)for(const j of i%2?[1,0]:[0,1]){
  const t=bench(sides[j]);if(i>=0)times[j].push(t)
}
const pct=(a,p)=>a.toSorted((x,y)=>x-y)[Math.ceil(a.length*p)-1]
console.log(JSON.stringify({fleet:sides[1].profiles.length,parityTicks:sides[1].profiles.length*512,
   throughputTicksPerBatch:sides[1].profiles.length*576,counts,cpuMsP50:times.map(t=>pct(t,.5)),
   cpuMsP95:times.map(t=>pct(t,.95)),pairedWins:times[0].filter((v,i)=>times[1][i]<v).length,pairs:times[0].length}))
