import {writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [pin,out]=process.argv.slice(2)
const load=p=>import(pathToFileURL(join(resolve(pin),'src',p+'.js')).href)
const [{City},{setWeather},{chunkIndex},{street},{visitTraffic},{parked}]=await Promise.all(['city/drive','conditions','city/blocks','city/atlas','city/traffic','city/parked'].map(load))
const g=new City(668,31,'sport')
setWeather(g,'clear')
const spawn={x:-199,z:-229,azimuth:Math.PI/3}
assert(g.travel('orbital',0,spawn))
const p=g.player,d=p.dynamics
assert(p.x===spawn.x&&p.z===spawn.z&&p.s===0&&p.v===0)
let phase='eastNorth',rows=[],owners=[133],peak=0,reverseTicks=0,air=0,minX=p.x,maxX=p.x,firstEntry=0,returnTick=0,trafficCandidates=0,parkedCandidates=0,streetTicks=0
for(let i=0;i<8000;i++){
 const v=Math.hypot(p.mx,p.mz)
 if(phase==='eastNorth'&&p.z<=-244)phase='return'
 let throttle=0,brake=0
 if(phase==='eastNorth'){
  throttle=v<6?.4:0
  brake=v>7?.4:0
 }else{
  brake=p.reverse?(v<5?.4:.0):.4
  // At speed brake release is ordinary coast; do not unlock Reverse
  // until the desired return has actually happened.
 }
 const command={steer:0,throttle,brake,handbrake:0,nitro:false}
 g.step(1/120,command)
 const id=chunkIndex(p.x,p.z)
 if(id!==owners.at(-1))owners.push(id)
 if(p.reverse)reverseTicks++
 if(p.airborne)air++
 if(id===115&&!firstEntry)firstEntry=i+1
 if(firstEntry&&id===133&&!returnTick)returnTick=i+1
 if(![133,115].includes(id)||p.ridge){console.log('unexpected',i,p.x,p.z,id,p.ridge);break}
 visitTraffic(p,g.time,16,()=>trafficCandidates++)
 for(const c of parked)if(Math.abs(c.x-p.x)<=5&&Math.abs(c.z-p.z)<=5)parkedCandidates++
 minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);peak=Math.max(peak,v)
 const s=g.ground.structure
 const kind=s?Number.isInteger(s.serial)?(s.mouthRail?'rail:':'solid:')+s.serial:'pool':'terrain'
 const roadDistance=street(p.x,p.z);if(roadDistance<8)streetTicks++
 rows.push({command,state:{x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,ground:kind,hits:g.hits,reverse:!!p.reverse,owner:id,airborne:!!p.airborne,gear:p.gear,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance}})
 if(returnTick&&p.z>=-235)break
}
console.log({ticks:rows.length,owners,peak,reverseTicks,air,minX,maxX,firstEntry,returnTick,final:[p.x,p.z],hits:g.hits,phase,trafficCandidates,parkedCandidates,streetTicks})
assert.deepEqual(owners,[133,115,133]);assert(firstEntry>=1&&returnTick>firstEntry&&reverseTicks>0&&air===0&&trafficCandidates===0&&parkedCandidates===0)
assert(rows[firstEntry-1].state.roadDistance<.2 && rows[returnTick-1].state.roadDistance<.2)
const recovery=g.recoveryPoint();console.log({recovery,checkpoint:g.recovery,checkpointOwner:recovery?chunkIndex(recovery.x,recovery.z):null})
assert(recovery&&[133,115].includes(chunkIndex(recovery.x,recovery.z)))
await writeFile(out,JSON.stringify({spawn,owners,firstEntry,returnTick,recovery,rows})+'\n',{flag:'wx'})
