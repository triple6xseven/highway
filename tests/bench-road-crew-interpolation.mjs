// node tests/bench-road-crew-interpolation.mjs /path/to/old/checkout
// Local real Crew routing and Duel.update; no sockets, live service or GPU.
// Compare every remote pose, clock, result and sent packet before timing.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Duel} from '../src/duel.js'
import {Crew} from '../src/crew.js'
if(!process.argv[2])throw Error('Pass the baseline checkout with dependencies installed')
const oldURL=pathToFileURL(resolve(process.argv[2],'src/duel.js'))
const old=await import(oldURL),oldCrew=await import(new URL('crew.js',oldURL))
assert.notEqual(Duel,old.Duel)
const ticks=2400
const cases=[[-2,true,3],[-2,false,3],[-4,false,1],[-1,true,1],[3000,false,1]]
const trace=Array.from({length:ticks},(_,i)=>Array.from({length:4},(_,j)=>{
  const t=(i+11*j)/120,q=Math.sin(t*1.7)
  const car={s:31*t+15*j,x:q*3,v:31+q*4,vx:5*Math.cos(t*1.7),yaw:q*3.13,
    steer:q,strut:q*.07,airY:i%120<51?1+q:0,airPitch:q*.53,pitch:q*.3,roll:-q*.42,
    brake:i%33<8?1:0,nitro:i%180<15?1:0,invulnerable:i%200/100,lives:2,impact:i%37/40,
    slip:-q*3.13,alive:true,hits:2,landings:3}
  if(i%120<51)Object.assign(car,{airborne:true,airV:6-15*(i%120)/120,flightGravity:23})
  if(i%180<24)Object.assign(car,{tumbleRoll:Math.cos(t*4)*3.1,tumblePitch:Math.sin(t*4)*2.8})
  return {type:'state',id:88,car,value:i+j,travel:i,hits:2,jumps:3,points:i,warps:i>1400?1:0,alive:true,done:i>=ticks-9,time:Math.round(t*1000)}
}))
function setup(Type,Roster,[length,host,size],capture){
  const wire=[]
  function send(packet){if(capture)wire.push(JSON.stringify(packet));return true}
  const link={multi:size>1,primary:1,seat:1,sendTo:(_,p)=>send(p),broadcast:send}
  const match=new Type(88,{length,lives:3},host,{},0,send,(...result)=>{if(capture)wire.push(JSON.stringify(result))},()=>45)
  const crew=new Roster()
  if(size>1){
    crew.read([1,2,3].map(seat=>({seat,who:{nick:'rider '+seat}})))
    crew.attach(match,link)
  }
  if(length===-4)match.openLAN=true
  const race={player:{},time:0,skipped:0,warps:0,score:0,weather:{mode:'cycle',offset:0}}
  const drivers=match.drivers??[match]
  function step(i){
    const row=trace[i],now=100000+i*1000/120,due=i%6===0
    const dt=i%300<280?1/120:1/60
    race.time+=dt;race.player=row[0].car;race.score=i;race.warps=row[0].warps
    if(due)for(let k=0;k<drivers.length;k++){
      // Long gaps and out-of-order frames as well as a shared manual warp.
      if(i%731>626||(k===1&&i%169>144))continue
      const d=drivers[k],packet=row[k+1]
      const via=d.remoteSeat
      const data=host?packet:{...packet,via}
      if(!crew.route(link,match,data,via))match.receive(data)
      // receive() timestamps in wall time; normalize only the simulated clock.
      d.lastReceived=now
    }
    match.update(race,dt,now)
  }
  return {wire,match,drivers,race,step}
}
let poses=0,packets=0
for(const scenario of cases){
  const a=setup(old.Duel,oldCrew.Crew,scenario,true),b=setup(Duel,Crew,scenario,true)
  for(let i=0;i<ticks;i++){
    a.step(i);b.step(i)
    for(let k=0;k<a.drivers.length;k++){
      assert.deepEqual(a.drivers[k].remote,b.drivers[k].remote)
      assert.deepEqual(a.drivers[k].previous,b.drivers[k].previous)
      poses++
    }
    assert.equal(a.race.time,b.race.time);assert.equal(a.race.weather.offset,b.race.weather.offset)
    assert.deepEqual(a.wire,b.wire);packets+=a.wire.length;a.wire.length=b.wire.length=0
  }
}
function run(Type,Roster){
  const cpu=process.cpuUsage()
  for(const scenario of cases){const r=setup(Type,Roster,scenario,false);for(let i=0;i<ticks;i++)r.step(i)}
  const delta=process.cpuUsage(cpu);return (delta.user+delta.system)/1000
}
const a=[],b=[],ratios=[]
for(let n=0;n<21;n++){
  let oldMs,newMs
  if(n%2){oldMs=run(old.Duel,oldCrew.Crew);newMs=run(Duel,Crew)}
  else{newMs=run(Duel,Crew);oldMs=run(old.Duel,oldCrew.Crew)}
  if(n>=4){a.push(oldMs);b.push(newMs);ratios.push(newMs/oldMs)}
}
const median=arr=>arr.slice().sort((x,y)=>x-y)[arr.length>>1]
console.log({ticks:ticks*cases.length,identicalPoses:poses,identicalPackets:packets,
  oldCpuMs:median(a),newCpuMs:median(b),medianRatio:median(ratios),faster:ratios.filter(v=>v<1).length,pairs:ratios.length})
