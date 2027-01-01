import fs from 'node:fs'
import assert from 'node:assert/strict'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const root=path.resolve(process.argv[2]),out=process.argv[3]
const load=n=>import(pathToFileURL(path.join(root,'src',n+'.js')).href)
const {City}=await load('city/drive'),{setWeather}=await load('conditions'),{chunkIndex}=await load('city/blocks'),{street}=await load('city/atlas')
const g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player,d=p.dynamics
assert(p.x===0&&p.z===127&&p.s===0&&p.v===0)
const initialWarp=g.warps,rows=[],owners=[chunkIndex(p.x,p.z)]
const allowed=new Set([126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,148,149,150,151,154,162,163,164,165,167,168,169,170,171,172,180,182,183,185,186,187,188,189,190])
let firstEntry=0,firstNewHalo=0,roadTicks=0
for(let n=0;n<4500;n++){
 const heading=Math.atan2(15,-(113-p.z))
 const error=Math.atan2(Math.sin(heading-p.azimuth),Math.cos(heading-p.azimuth))-.22*d.yawRate
 // Literal Stage arrow/pedal inputs; reactive source steering, no pose or
 // after-start travel, no analog inputs unavailable in the HUD.
 const command={throttle:p.v<12?.4:0,brake:p.v>13?.4:0,steer:Math.abs(error)>.035?Math.sign(error):0,handbrake:0,nitro:false}
 g.step(1/120,command);const owner=chunkIndex(p.x,p.z),need=[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b)
 assert(need.every(t=>allowed.has(t)),'new route used an unqualified owner')
 if(need.includes(172)&&!firstNewHalo)firstNewHalo=n+1
 if(owners.at(-1)!==owner)owners.push(owner)
 if(owner===172&&!firstEntry)firstEntry=n+1
 assert(!g.ground.structure&&!g.ground.ramp&&!p.airborne&&!p.ridge&&g.hits===0&&g.streets.total===0&&g.trafficFlow.destroyed===0,'clear source roadway')
 const roadDistance=street(p.x,p.z);if(roadDistance<8)roadTicks++
 rows.push({command,state:{x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner,gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance}})
 if(p.x>=180)break
}
const recovery=g.recoveryPoint()
assert(firstEntry===1341&&rows.length===1939&&owners.join(',')==='189,171,172'&&p.x>=180&&roadTicks===rows.length&&g.warps===initialWarp)
assert(recovery&&chunkIndex(recovery.x,recovery.z)===172,'genuine source cached new-owner Recover')
fs.writeFileSync(out,JSON.stringify({rows,owners,firstEntry,firstNewHalo,roadTicks,recovery,sourceNoTravel:true}),{flag:'wx'})
console.log(JSON.stringify({ticks:rows.length,owners,firstEntry,firstNewHalo,roadTicks,endX:p.x,endZ:p.z,distance:p.s,recovery,sourceNoTravel:true}))
