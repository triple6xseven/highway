import {writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [pin,out]=process.argv.slice(2)
const load=p=>import(pathToFileURL(join(resolve(pin),'src',p+'.js')).href)
const [{City},{setWeather},{chunkIndex},{visitTraffic},{parked}]=await Promise.all(['city/drive','conditions','city/blocks','city/traffic','city/parked'].map(load))
const g=new City(668,31,'sport')
setWeather(g,'clear')
const spawn={x:-180,z:-199,azimuth:0}
assert(g.travel('orbital',0,spawn))
const p=g.player,d=p.dynamics
assert(p.x===spawn.x&&p.z===spawn.z&&p.s===0&&p.v===0)
let phase='north',rows=[],owners=[133],peak=0,reverseTicks=0,air=0,minX=p.x,maxX=p.x,firstEntry=0,returnTick=0,trafficCandidates=0,parkedCandidates=0
for(let i=0;i<8000;i++){
 const v=Math.hypot(p.mx,p.mz)
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
 let target=10,throttle=0,brake=0,steer=clamp(-p.azimuth*1.35-d.yawRate*.1,-.8,.8)
 if(phase==='north'&&p.z<=-290)phase='return'
 if(phase==='north'){
  throttle=clamp((target-v)*.28,0,.7)
  brake=clamp((v-target)*.4,0,.7)
 }else{
  target=7
  brake=p.reverse?clamp((target-v)*.35,.17,.75):.8
  if(p.reverse)steer=-steer
 }
 const command={steer,throttle,brake,handbrake:0,nitro:false}
 g.step(1/120,command)
 const id=chunkIndex(p.x,p.z)
 if(id!==owners.at(-1))owners.push(id)
 if(p.reverse)reverseTicks++
 if(p.airborne)air++
 if(id===115&&!firstEntry)firstEntry=i+1
 if(firstEntry&&id===133&&!returnTick)returnTick=i+1
 if(![133,115].includes(id)||p.ridge){console.log('unexpected',i,p.x,p.z,id,p.ridge);break}
 minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);peak=Math.max(peak,v)
 visitTraffic(p,g.time,16,()=>trafficCandidates++)
 for(const c of parked)if(Math.abs(c.x-p.x)<=5&&Math.abs(c.z-p.z)<=5)parkedCandidates++
 const s=g.ground.structure
 const kind=s?Number.isInteger(s.serial)?(s.mouthRail?'rail:':'solid:')+s.serial:'pool':'terrain'
 rows.push({command,state:{x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,ground:kind,hits:g.hits,reverse:!!p.reverse,owner:id,airborne:!!p.airborne,gear:p.gear,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses}})
 if(returnTick&&p.z>=-216)break
}
console.log({ticks:rows.length,owners,peak,reverseTicks,air,minX,maxX,firstEntry,returnTick,final:[p.x,p.z],hits:g.hits,phase,trafficCandidates,parkedCandidates,streetTotal:g.streets.total})
assert.deepEqual(owners,[133,115,133]);assert(firstEntry>=1&&returnTick>firstEntry&&reverseTicks>0&&air===0&&trafficCandidates===0&&parkedCandidates===0)
await writeFile(out,JSON.stringify({spawn,owners,firstEntry,returnTick,rows})+'\n',{flag:'wx'})
