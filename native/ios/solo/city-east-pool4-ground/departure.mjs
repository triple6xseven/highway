import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const root=path.resolve(process.argv[2]),tape=JSON.parse(fs.readFileSync(process.argv[3]))
const load=n=>import(pathToFileURL(path.join(root,'src',n+'.js')).href)
const {City}=await load('city/drive'),{setWeather}=await load('conditions'),{heliosPools}=await load('city/helios-pools'),{chunkIndex}=await load('city/blocks')
const g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player,d=p.dynamics
for(const r of tape.rows)g.step(1/120,r.command)
const rows=[];let firstFlight=0,firstLeave=0
for(let n=0;n<2000;n++){
 const target=Math.atan2(Math.sin(1.06659530893525-p.azimuth),Math.cos(1.06659530893525-p.azimuth))-.22*d.yawRate
 // Request original reverse via brake; no position/velocity injection.
 const command={steer:Math.abs(target)>.06?Math.sign(target)*(p.reverse?-1:1):0,throttle:0,brake:p.v<6||!p.reverse?.4:0,handbrake:0,nitro:false}
 g.step(1/120,command)
 if(!firstLeave&&g.ground.structure!==heliosPools[4])firstLeave=n+1
 if(!firstFlight&&p.airborne)firstFlight=n+1
 rows.push({command,state:{x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,ground:g.ground.structure===heliosPools[4]?'pool:4':'terrain',hits:g.hits,streetTotal:g.streets.total,airborne:!!p.airborne,airV:p.airV}})
 if(p.airborne||g.hits||g.streets.total||n===1999)break
}
assert(rows.length===220&&firstFlight===220&&firstLeave===220&&p.airborne&&g.hits===0&&g.streets.total===0&&rows.every(r=>r.state.owner===172))
console.log(JSON.stringify({ticks:rows.length,firstFlight,firstLeave,last:rows.at(-1),start:tape.rows.at(-1).state}))
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify({...tape,rows:tape.rows.concat(rows),firstFlight:tape.rows.length+firstFlight,firstLeave:tape.rows.length+firstLeave,poolTicks:tape.poolTicks+219}),{flag:'wx'})
