// Independent original bundled City force oracle for the real airborne
// stepVehicle branch, untouched source bytes from the qualified City pin.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const [owner,output]=process.argv.slice(2)
assert(owner&&output)
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',owner,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'tidal-air-pin-'))
try {
 const archive=join(work,'src.tar')
 git('archive','-o',archive,pin,'src');execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const load=n=>import(pathToFileURL(join(work,'src',n+'.js')).href)
 const [{City},vehicle]=await Promise.all([load('city/drive'),load('physics/vehicle')])
 const city=new City(668,31,'sport'),setup=city.setup
 assert(setup.name==='ZXC mobile'&&setup.splitDrift&&!setup.driftPack&&setup.driveFront===0&&setup.turbo===0)
 const body=(p,d=p.dynamics)=>({v:p.v,vx:p.vx,x:p.x,s:p.s,yaw:p.yaw,heading:p.heading,slip:p.slip,longitudinal:d.longitudinal,lateral:d.lateral,frontWheel:d.frontWheel,rearWheel:d.rearWheel,yawRate:d.yawRate,recovering:!!d.recovering})
 const controls=(p,d=p.dynamics)=>({assists:{wheelAngle:d.wheelAngle,steer:p.steer,boost:p.boost,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,tank:p.tank,empty:p.empty},drivetrain:{rpm:p.rpm,gear:p.gear,shift:p.shift,turbo:d.turbo,torque:d.torque,axleTorque:d.axleTorque,overrun:d.overrun}})
 const tyres=(p,d=p.dynamics)=>({suspension:{roll:p.roll,rollRate:p.rollRate,pitch:p.pitch,pitchRate:p.pitchRate,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,airPitch:p.airPitch,deflection:d.deflection,heaveRate:d.heaveRate,touchSpeed:d.touchSpeed,airTime:d.airTime,flightAngle:d.flightAngle,flightRate:d.flightRate,bankRate:d.bankRate,endRate:d.endRate,wheelImpulse:d.wheelImpulse,preLanding:d.preLanding,landing:d.landing,gradeForce:d.gradeForce,support:d.support,frontLoad:d.frontLoad,rearLoad:d.rearLoad,transfer:d.transfer},tyres:{front:{wheel:d.frontWheel,flex:d.frontFlex,slide:d.frontSlide},rear:{wheel:d.rearWheel,flex:d.rearFlex,slide:d.rearSlide}}})
 const rows=[]
 for(const speed of [-6,0.12,12,29,55])for(const steer of [-0.5,0,0.35])for(const pedal of ['gas','brake','nitro']){
   const reverse=speed<0,command={steer,throttle:pedal==='gas'?0.85:0,brake:pedal==='brake'?0.9:0,handbrake:pedal==='brake'?0.7:0,nitro:pedal==='nitro'&&!reverse}
   const p={v:speed,vx:steer*1.7,yaw:0,heading:0,slip:steer*0.1,x:0,s:0,airborne:true,airV:-1.6,airPitch:0.03,tumbleRoll:0.06,tumblePitch:0,empty:false,tank:0.7,gear:reverse?1:3,shift:0,rpm:3200,impact:0}
   vehicle.initVehicle(p);const d=p.dynamics
   Object.assign(d,{endRate:0,flightAngle:0.03,flightRate:0.12,bankRate:-0.07,deflection:0.024,heaveRate:0.15,
      longitudinal:p.v,lateral:p.vx,frontWheel:speed,rearWheel:speed+2,yawRate:0.25,frontLoad:1900,rearLoad:2700,transfer:0,frontFlex:0.02,rearFlex:-0.04,frontSlide:0.25,rearSlide:0.4})
   const road={...city.surface,free:true,citySport:true,streetClutch:true,practice:false,reverse,preset:'sport',driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0,normalAccel:0,slope:0.12,crossSlope:0.08,grip:1,curvature:0,freeFlight:true}
   const input={observation:{body:body(p),axPrevious:d.ax,ayPrevious:d.ay,frontLoad:d.frontLoad,rearLoad:d.rearLoad,airborne:true},command,road:{free:true,citySport:true,streetClutch:true,practice:false,reverse,driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0,extraSoloNitro:0}}
   const initialControls=controls(p),initialTyres=tyres(p)
   const tyreRoad={free:true,citySport:true,streetClutch:true,reverse,practice:false,airborne:true,slope:road.slope,crossSlope:road.crossSlope,normalAccel:0,grip:1}
   vehicle.stepVehicle(p,1/120,command,setup,road)
   assert(d.frontLoad===0&&d.rearLoad===0&&d.ax===0&&d.ay===0)
   rows.push({input,initialControls,initialTyres,tyreRoad,airV:p.airV,expectedControls:controls(p),expectedTyres:tyres(p),expectedFrame:body(p)})
 }
 await writeFile(output,JSON.stringify(rows))
 console.log('ASHLEY_TIDAL_AIR_WEB_ORACLE_PASS cases='+rows.length+' pin='+pin)
}finally{await rm(work,{recursive:true,force:true})}
