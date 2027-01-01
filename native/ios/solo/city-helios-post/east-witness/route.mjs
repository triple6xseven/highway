import fs from 'node:fs'
import assert from 'node:assert/strict'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const root=path.resolve(process.argv[2]),out=process.argv[3]
const load=n=>import(pathToFileURL(path.join(root,'src',n+'.js')).href)
const {City}=await load('city/drive'),{setWeather}=await load('conditions'),{chunkIndex}=await load('city/blocks'),{heliosPools}=await load('city/helios-pools')
const g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player,d=p.dynamics
assert.equal(p.x,0);assert.equal(p.z,127)
const rows=[],owners=[chunkIndex(p.x,p.z)]
let firstEntry=0
for(let n=0;n<1500;n++){
 const heading=Math.PI/2,angle=Math.atan2(Math.sin(heading-p.azimuth),Math.cos(heading-p.azimuth)),speed=Math.hypot(p.mx,p.mz)
 const target=Math.abs(angle)>.25?8:35,steer=Math.max(-.9,Math.min(.9,angle*1.35-d.yawRate*.1))
 const command={steer,throttle:Math.max(0,Math.min(1,(target-speed)*.27)),brake:Math.max(0,Math.min(.85,(speed-target)*.35)),handbrake:0,nitro:false}
 g.step(1/120,command);const owner=chunkIndex(p.x,p.z)
 if(owners.at(-1)!==owner)owners.push(owner)
 if(owner===172&&!firstEntry)firstEntry=n+1
 const s=g.ground.structure
 const ground=s?s.serial!==undefined?'solid:'+s.serial:'pool:'+heliosPools.indexOf(s):'terrain'
 assert(!p.airborne&&!p.ridge&&ground==='terrain'&&g.hits===0,'clear-road fixture encountered unsupported source event')
 rows.push({command,state:{x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner,gear:p.drivetrain?.gear??p.gear??null,reverse:!!p.reverse,ground,hits:g.hits,streetTotal:g.streets.total}})
 if(p.x>=180)break
}
assert(firstEntry===672&&owners.join(',')==='189,171,172'&&p.x>=180)
fs.writeFileSync(out,JSON.stringify({rows,owners,firstEntry}),{flag:'wx'})
console.log(JSON.stringify({ticks:rows.length,owners,firstEntry,endX:p.x,endZ:p.z,distance:p.s,streetHits:g.streets.total,sourceRealDrive:true}))
