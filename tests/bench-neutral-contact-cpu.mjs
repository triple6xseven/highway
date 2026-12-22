// node tests/bench-neutral-contact-cpu.mjs /path/to/previous-main
// CPU time for the solver on this machine, not FPS. Time the uninstrumented
// path and count transcendental calls separately, after warming and timing.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
assert.ok(process.argv[2],'supply an archive checkout')
const dt=1/120
const sides=await Promise.all([process.argv[2],'.'].map(async path=>{
  const load=n=>import(pathToFileURL(resolve(path,'src/physics',n+'.js')))
  return {...await load('vehicle'),...await load('profiles')}
}))
const N=1024,pedals=Object.freeze(Array.from({length:N},(_,i)=>({throttle:i<666?1:.6,steer:i<448?0:.34*Math.sin((i-448)*.04),brake:+(i>910)*.4,handbrake:+(i>700&&i<730)*.5})))
function run(side,m,count=false){
 const cars=side.profiles.map((_,i)=>({p:side.initVehicle({v:16+i*.3}),road:{grip:i%2?.795:1,preset:i%3?'pro':'sport',curvature:m==='bends'?.001:0},
  s:side.getSetup(i,side.tuneParts(null,{engine:2,compound:['grip','drift','drag'][i%3]}))}))
 const old={},counts={}
 if(count)for(const k of ['sin','atan','atan2','exp']){old[k]=Math[k];counts[k]=0;Math[k]=(...a)=>{counts[k]++;return old[k](...a)}}
 const initial=process.cpuUsage()
 try{for(let i=0;i<N;i++){const c=m==='straight'?pedals[0]:pedals[m==='bends'?(i%504+448):i];for(const row of cars)side.stepVehicle(row.p,dt,c,row.s,row.road)}}finally{if(count)Object.assign(Math,old)}
 const cpu=process.cpuUsage(initial);return {cpu:(cpu.user+cpu.system)/1000,counts,cars:cars.map(c=>c.p)}
}
const out={}
for(const mode of ['straight','mixed','bends']){
 const base=run(sides[0],mode,false),now=run(sides[1],mode,false);assert.deepEqual(now.cars,base.cars)
 const t=[[],[]]
 for(let j=-4;j<25;j++)for(const n of (j%2?[1,0]:[0,1])){const {cpu}=run(sides[n],mode);if(j>=0)t[n].push(cpu)}
 const med=arr=>+arr.toSorted((a,b)=>a-b)[arr.length>>1].toFixed(3)
 out[mode]={ticks:33*N,times:t.map(med),medianPairedDeltaPct:med(t[0].map((v,i)=>100*(v-t[1][i])/v)),pairWins:t[1].filter((v,i)=>v<t[0][i]).length}
}
for(const mode of Object.keys(out)){out[mode].calls=sides.map(side=>run(side,mode,true).counts)}
console.log(JSON.stringify(out,null,2))
