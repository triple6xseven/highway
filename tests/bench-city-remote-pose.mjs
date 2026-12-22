// node tests/bench-city-remote-pose.mjs /path/to/previous/checkout
// Run the actual public driver tick from both versions in one process. Pose
// arrival times and the local camera path are synthetic, not a network RTT.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import * as current from '../src/city/session.js'
import {wrap} from '../src/city/atlas.js'
const base=process.argv[2]
assert(base,'Pass the previous checkout to compare')
const old=await import(pathToFileURL(resolve(base,'src/city/session.js')))
const seats=3,dt=1/120
const packet=Array.from({length:128},(_,n)=>{
  const t=n/17,s=Math.sin(t),c=Math.cos(t)
  return {x:wrap(1060+7*n),z:33*n%450,altitude:4+2*s,azimuth:t%6.2-3.1,mx:31*c,mz:32*s,slip:s*.4,
    steer:s,pitch:s*.1,roll:c*.12,airPitch:s*.05,airY:Math.max(0,c),strut:.02*c,airV:4*s,brake:n%4/3,
    nitro:n%7/6,impact:n%11/10,afterglow:n%3/2,prototype:0,bank:0,ridge:0,climb:0,adrenaline:n%7===0}
})
const local={x:49,z:88,ridge:0,climb:0}
function run(mod,ticks){
  const ds=Array.from({length:seats},(_,i)=>mod.driver({},i+1))
  let check=0
  for(let f=0;f<ticks;f++){
    const now=1000+f*dt*1000
    for(let i=0;i<seats;i++){
      const d=ds[i]
      if(f%6===0){d.previous={car:packet[(f/6+i*31)%packet.length]};d.lastReceived=now;d.lead=i*.025}
      mod.moveCityDriver(d,local,dt,now)
      check+=d.gap+d.remote.pitch+d.remote.s
    }
  }
  return check
}
const samples=[[],[]],win=[]
for(let i=0;i<25;i++){
  const order=i%2?[1,0]:[0,1],checks=[],times=[]
  for(const k of order){
    const t=performance.now();checks[k]=run([old,current][k],3600);times[k]=performance.now()-t
  }
  assert.equal(checks[0],checks[1])
  if(i>=4){samples[0].push(times[0]);samples[1].push(times[1]);win.push(times[1]<times[0])}
}
const median=a=>a.toSorted((a,b)=>a-b)[a.length>>1]
console.log(JSON.stringify({driverTicks:seats*3600,simulatedSeconds:30,pairs:win.length,wins:win.filter(Boolean).length,
  medianMs:samples.map(a=>+median(a).toFixed(2)),scope:'City remote interpolation only, not whole-game FPS'}))
