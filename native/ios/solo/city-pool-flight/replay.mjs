import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
assert(process.argv[3],'pinned source directory is required')
const source=path.resolve(process.argv[3])
const {City}=await import(pathToFileURL(path.join(source,'src/city/drive.js')))
const {setWeather}=await import(pathToFileURL(path.join(source,'src/conditions.js')))
const root=process.argv[2]??'tape'
for(const name of ['NW','NE-slow','NE-impact','N']){
 const rows=JSON.parse(fs.readFileSync(root+'/'+name+'.json')),g=new City(668,31,'sport')
 setWeather(g,'clear')
 let first=0,land=0,was=false,errors={},firstBad=null,air=0
 for(let i=0;i<rows.length;i++){
  const r=rows[i],p=g.player,d=p.dynamics
  g.step(1/120,r.command)
  if(p.airborne){air++;if(!first)first=i+1}
  if(was&&!p.airborne){land=i+1};was=p.airborne
  const structure=g.ground.structure,ground=structure?Number.isInteger(structure.serial)?(structure.mouthRail?'rail:':'solid:')+structure.serial:'pool:'+(structure.x<0?0:1):'terrain'
  const state={x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,yaw:d.yawRate,a:p.azimuth,distance:p.s,airborne:p.airborne,airV:p.airV,grade:p.grade,bank:p.bank,airPitch:p.airPitch,bankRate:d.bankRate,tumbleRoll:p.tumbleRoll,endRate:d.endRate,tumblePitch:p.tumblePitch,roll:p.roll,pitch:p.pitch,rollRate:p.rollRate,pitchRate:p.pitchRate,heaveRate:d.heaveRate,deflection:d.deflection,frontLoad:d.frontLoad,rearLoad:d.rearLoad,flightAngle:d.flightAngle,flightRate:d.flightRate,preLanding:d.preLanding,landing:d.landing,airTime:d.airTime,wheelImpulse:d.wheelImpulse,touchSpeed:d.touchSpeed,ground,hits:g.hits,streetHits:g.streets.total,trafficHits:g.trafficFlow.destroyed,reverse:p.reverse,landAt:p.landAt,frontWheel:d.frontWheel,rearWheel:d.rearWheel,longitudinal:d.longitudinal,lateral:d.lateral,patchReady:!!g.wheels.ready,patchQuiet:g.wheels.quiet,patch0:new Uint32Array(g.wheels.patches.buffer)[0],patch1:new Uint32Array(g.wheels.patches.buffer)[1],patch2:new Uint32Array(g.wheels.patches.buffer)[2],patch3:new Uint32Array(g.wheels.patches.buffer)[3],streetClock:g.time,trafficClock:g.trafficFlow.clock}
  for(const [k,v] of Object.entries(state)){
    let e=typeof v==='number'?Math.abs(v-r.state[k]):v===r.state[k]?0:Infinity
    errors[k]=Math.max(errors[k]??0,e)
    if((!Number.isFinite(e)||e>1e-7)&&!firstBad)firstBad={tick:i+1,key:k,source:v,native:r.state[k],error:e}
  }
 }
 assert.equal(firstBad,null,name+' exact source field comparison failed');
 console.log(name,rows.length,'takeoff',first,'air',air,'land',land,'max error',Math.max(...Object.values(errors)),JSON.stringify(firstBad),JSON.stringify(errors))
}
