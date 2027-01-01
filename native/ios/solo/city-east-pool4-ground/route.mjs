import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const root=path.resolve(process.argv[2]),road=process.argv[3],out=process.argv[4]
const load=n=>import(pathToFileURL(path.join(root,'src',n+'.js')).href)
const {City}=await load('city/drive'),{setWeather}=await load('conditions'),{chunkIndex}=await load('city/blocks'),{heliosPools}=await load('city/helios-pools')
const tape=JSON.parse(fs.readFileSync(road)),g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player,d=p.dynamics
const allowed=new Set([126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,148,149,150,151,154,162,163,164,165,167,168,169,170,171,172,180,182,183,185,186,187,188,189,190])
const rows=[],owners=[chunkIndex(p.x,p.z)]
let poolTicks=0,firstPool=0,firstEntry=0,firstHalo=0
const initialWarp=g.warps
function step(command){
 assert([-1,0,1].includes(command.steer)&&[0,.4].includes(command.throttle)&&[0,.4].includes(command.brake)&&command.handbrake===0&&!command.nitro)
 g.step(1/120,command);const owner=chunkIndex(p.x,p.z)
 const need=[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(p.x+dx,p.z+dz))))]
 assert(need.every(i=>allowed.has(i)),'unsupported new owner')
 if(need.includes(172)&&!firstHalo)firstHalo=rows.length+1
 if(owner!==owners.at(-1))owners.push(owner)
 if(owner===172&&!firstEntry)firstEntry=rows.length+1
 assert(!p.airborne&&!p.ridge&&!g.ground.ramp&&!g.hits&&!g.streets.total&&!g.trafficFlow.destroyed&&g.warps===initialWarp)
 let ground='terrain'
 if(g.ground.structure){assert(g.ground.structure===heliosPools[4],'only actual pool4 grounded support');ground='pool:4';poolTicks++;if(!firstPool)firstPool=rows.length+1}
 rows.push({command,state:{x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner,gear:p.gear,reverse:!!p.reverse,ground,hits:g.hits,streetTotal:g.streets.total}})
}
for(const r of tape.rows.slice(0,1820))step(r.command)
const points=[[176,102,6,5],[176,85,5,5],[176,76,5,4],[184,67,4,4],[195,67,2,3],[197,65,1,1]]
let i=0
for(let n=0;n<10000&&i<points.length;n++){
 const [x,z,r,target]=points[i],dist=Math.hypot(x-p.x,z-p.z)
 if(dist<r){i++;continue}
 const a=Math.atan2(x-p.x,-(z-p.z)),err=Math.atan2(Math.sin(a-p.azimuth),Math.cos(a-p.azimuth))-.22*d.yawRate
 step({steer:Math.abs(err)>.035?Math.sign(err):0,throttle:p.v<target?.4:0,brake:p.v>target+1?.4:0,handbrake:0,nitro:false})
}
assert(i===points.length&&rows.length===3778&&owners.join(',')==='189,171,172'&&firstEntry===1341&&firstHalo===1251&&poolTicks===141&&firstPool>3000&&rows.at(-1).state.ground==='pool:4')
fs.writeFileSync(out,JSON.stringify({rows,owners,firstEntry,firstHalo,poolTicks,firstPool}),{flag:'wx'})
console.log(JSON.stringify({ticks:rows.length,owners,firstEntry,firstHalo,poolTicks,firstPool,endX:p.x,endZ:p.z,distance:p.s,airborne:0,wallHits:g.hits,streetHits:g.streets.total}))
