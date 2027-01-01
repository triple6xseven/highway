import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
const source=path.resolve(process.argv[2]),out=process.argv[3]
const {City}=await import(pathToFileURL(path.join(source,'src/city/drive.js')))
const {setWeather}=await import(pathToFileURL(path.join(source,'src/conditions.js')))
const routes=[]
for(const [name,heading,dead,expectedTakeoff,expectedLanding] of [['NW',-Math.PI/4,.15,570,602],['NE-slow',Math.PI/4,.035,1158,1188]]){
 const g=new City(668,31,'sport');setWeather(g,'clear');let p=g.player,d=p.dynamics
 const state=()=>({pose:[p.x,p.z,p.altitude,p.mx,p.mz,p.v,p.azimuth,d.yawRate,p.airV,p.tumbleRoll,d.bankRate,p.landAt,p.airY??0,p.bank,p.airPitch,p.roll,p.pitch],gear:p.gear,airborne:p.airborne,wall:g.hits,street:g.streets.total,traffic:g.trafficFlow.destroyed})
 const initial=state(),rows=[];let first=0,land=0,air=0
 for(let t=1;t<=1400;t++){
  const angle=Math.atan2(Math.sin(heading-p.azimuth),Math.cos(heading-p.azimuth));const u=angle*1.35-d.yawRate*.1
  const steer=Math.abs(u)>dead?Math.sign(u):0
  const target=name==='NE-slow'?9:Math.abs(angle)>.25?8:35
  const throttle=p.v<target-.15?.4:0,brake=p.v>target+.25?.4:0
  const command={steer,throttle,brake,handbrake:0,nitro:false}
  g.step(1/120,command);const expected=state();assert(expected.pose.every(Number.isFinite));rows.push({command,expected})
  if(p.airborne){air++;if(!first)first=t}
  else if(first&&!land){land=t}
  assert(!g.hits&&!p.ridge,'unqualified contact')
  if(land&&t===land+60)break
 }
 assert.equal(first,expectedTakeoff);assert.equal(land,expectedLanding);assert.equal(rows.length,land+60);assert.equal(air,land-first)
 routes.push({name,first,land,initial,rows})
 console.log('CITY_POOL_DIGITAL_SOURCE_PASS',name,'ticks',rows.length,'takeoff',first,'landing',land,'air',air)
}
fs.writeFileSync(out,JSON.stringify({sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',sourceTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',routes})+'\n')
