// CPU cost of the new fixed-tick physics, independently of WebGL. This is
// deliberately not an FPS prediction and is not a pass/fail timing threshold.
// node tests/bench-drive3-work.mjs /path/to/72fc616
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
assert(process.argv[2],'Supply the original Drive2 checkout')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
async function side(root){
  const load=p=>import(new URL('src/physics/'+p+'.js',root))
  const [{stepVehicle,initVehicle},{getSetup,profiles},{ruleset,stepSeconds:dt}]=await Promise.all(['vehicle','profiles','version'].map(load))
  return {stepVehicle,initVehicle,getSetup,profiles,ruleset,dt}
}
const sides=await Promise.all(roots.map(side))
const commands=Array.from({length:256},(_,i)=>({steer:.42*Math.sin(i*.039),throttle:i<156?.91:.35,brake:i>200?.52:0,handbrake:i>141&&i<168?.64:0,nitro:i>98&&i<126}))
function batch(side,stunt=false){
  const rows=side.profiles.map((_,id)=>({setup:side.getSetup(id),road:{version:side.ruleset,preset:id%2?'pro':'sport',free:true,citySport:id%2===0,streetClutch:id%2===0,grip:1},p:side.initVehicle({v:stunt?0:16.48+id*.16,vx:0,yaw:0,gear:stunt?1:2})}))
  const start=process.cpuUsage()
  const hold={throttle:1,brake:1,steer:1}
  for(let i=0;i<576;i++)for(let id=0;id<rows.length;id++){
    const {p,setup,road}=rows[id]
    side.stepVehicle(p,side.dt,stunt?hold:commands[(i+id*3)&255],setup,road)
  }
  const {user,system}=process.cpuUsage(start)
  assert(rows.every(({p})=>Number.isFinite(p.v)&&Number.isFinite(p.dynamics.yawRate)))
  return (user+system)/1000
}
function pct(a,p){return a.toSorted((a,b)=>a-b)[Math.ceil(a.length*p)-1]}
for(const stunt of [false,true]){
  const times=[[],[]]
  for(let i=-5;i<17;i++)for(const j of i%2?[1,0]:[0,1]){
    const t=batch(sides[j],stunt);if(i>=0)times[j].push(t)
  }
  console.log(JSON.stringify({scenario:stunt?'two pedal + steer':'normal drive',ticksPerBatch:sides[1].profiles.length*576,cpuMsP50:times.map(t=>pct(t,.5)),cpuMsP95:times.map(t=>pct(t,.95))}))
}
