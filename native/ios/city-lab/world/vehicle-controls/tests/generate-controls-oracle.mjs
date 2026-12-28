// Actual original bundled City and control/drivetrain routines. Runtime
// observers expose only existing writes; original source bytes unchanged.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const output=process.argv[2];assert(output&&process.argv.length===3)
const work=await mkdtemp(join(tmpdir(),'native-city-controls-pin-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(work,'src',name+'.js')).href)
try{
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths);execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [drive,blocks,conditions,assists,engine,burnout,damping]=await Promise.all(['city/drive','city/blocks','conditions','physics/assists','physics/drivetrain','physics/burnout','physics/damping'].map(load))
 const dt=1/120,ids=[170,171,188,189],qualified=(x,z)=>ids.includes(blocks.chunkIndex(x,z))
 function city(start){const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');if(start)assert(g.travel('orbital',0,start));return g}
 const config=city(),setup=config.setup
 const setupWire={sourceRevision:pin,ruleset:config.surface.version,vehicleID:31,name:setup.name,lock:setup.lock,steeringRate:setup.steeringRate,
   wheelbase:setup.wheelbase,frontWeight:setup.frontWeight,rackTrail:setup.rackTrail,driftPack:setup.driftPack,splitDrift:setup.splitDrift,
   curve:setup.curve,gears:setup.gears,finalDrive:setup.finalDrive,radius:setup.radius,redline:setup.redline,idle:setup.idle,driveFront:setup.driveFront,
   shiftTime:setup.shiftTime,turbo:setup.turbo,torque:setup.torque,efficiency:setup.efficiency,engineBrake:setup.engineBrake}
 assert(setup.splitDrift&&!setup.driftPack&&setup.driveFront===0&&setup.turbo===0)
 const gains=[36,32,26,18,30].map(r=>damping.response(r)(dt))
 const command=c=>({steer:0,throttle:0,brake:0,handbrake:0,nitro:false,...c})
 const fromCommand=c=>({steer:c.steer||0,throttle:c.throttle||0,brake:c.brake||0,handbrake:c.handbrake||0,nitro:!!c.nitro})
 const state=(p,d=p.dynamics)=>({assists:{wheelAngle:d.wheelAngle,steer:p.steer,boost:p.boost,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,tank:p.tank,empty:p.empty},
   drivetrain:{rpm:p.rpm,gear:p.gear,shift:p.shift,turbo:d.turbo,torque:d.torque,axleTorque:d.axleTorque,overrun:d.overrun}})
 const body=(p,d=p.dynamics)=>({v:p.v,vx:p.vx,x:p.x,s:p.s,yaw:p.yaw,heading:p.heading,slip:p.slip,longitudinal:d.longitudinal,lateral:d.lateral,
   frontWheel:d.frontWheel,rearWheel:d.rearWheel,yawRate:d.yawRate,recovering:!!d.recovering})
 const road=r=>({free:!!r.free,citySport:!!r.citySport,streetClutch:!!r.streetClutch,practice:!!r.practice,reverse:!!r.reverse,driverSport:!!r.driverSport,
   speedAssist:r.speedAssist,lockAssist:r.lockAssist,counterAssist:r.counterAssist,overdrive:r.overdrive||0,extraSoloNitro:0})
 const input=(p,d,r,c)=>({observation:{body:body(p,d),axPrevious:d.ax,ayPrevious:d.ay,frontLoad:d.frontLoad,rearLoad:d.rearLoad,airborne:p.airborne},command:fromCommand(c),road:road(r)})
 function support(g){if(!g.structure)return {kind:'terrain',id:null,y:g.y,gx:g.gx,gz:g.gz}
   if(Number.isInteger(g.structure.serial))return {kind:g.structure.mouthRail?'mouthRail':'solid',id:g.structure.serial,y:g.y,gx:g.gx,gz:g.gz}
   assert.equal(blocks.chunks[blocks.chunkIndex(g.structure.x,g.structure.z)].heliosPool,g.structure)
   return {kind:'pool',id:g.structure.x<0?0:1,y:g.y,gx:g.gx,gz:g.gz}}
 function world(g){const p=g.player,d=p.dynamics;return {body:{x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,v:p.v,vx:p.vx,azimuth:p.azimuth,
   airborne:p.airborne,loose:p.loose,kerbLift:p.kerbLift,heaveRate:d.heaveRate,deflection:d.deflection,strut:p.strut,strutRate:p.strutRate,
   pitchRate:p.pitchRate,rollRate:p.rollRate,roadPulse:p.roadPulse,roadKick:p.roadKick,roadSide:p.roadSide,roadSound:p.roadSound},
   time:g.time,s:p.s,heading:p.heading,yaw:p.yaw,slip:p.slip,grade:p.grade,bank:p.bank,airPitch:p.airPitch,landAt:p.landAt,gear:p.gear,recovering:!!d.recovering,
   rearWheel:d.rearWheel,frontWheel:d.frontWheel,longitudinal:d.longitudinal,lateral:d.lateral,yawRate:d.yawRate,reverse:p.reverse,backTimer:p.backTimer,
   tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,bankRate:d.bankRate,endRate:d.endRate}}
 function observe(g){const p=g.player,d=p.dynamics,r=g.surface;let active=null
   function watch(obj,key,fn){let old=obj[key];Object.defineProperty(obj,key,{configurable:true,enumerable:true,get(){return old},set(v){old=v;if(active)fn(active)}})}
   watch(d,'lateral',row=>{if(row.input)return
     const effective=p.reverse?g.reverseCommand:row.raw
     row.input=input(p,d,r,effective);row.before=state(p,d);row.burn=burnout.lineLock(p,d,r,effective)
   })
   watch(p,'nitro',row=>{if(row.input&&!row.assists)row.assists=state(p,d).assists})
   watch(d,'overrun',row=>{if(row.input&&!row.after)row.after=state(p,d)})
   return raw=>{active={raw,world:world(g),prior:support(g.ground)};g.step(dt,raw);const row=active;active=null
     assert(row.input&&row.before&&row.assists&&row.after);assert.deepEqual(row.assists,row.after.assists);return row}
 }
 const traces=[]
 function trace(name,n,start,recipe){const g=city(start),plain=city(start),run=observe(g),rows=[]
   let tile=blocks.chunkIndex(g.player.x,g.player.z),seams=0
   for(let i=0;i<n;i++){
     const raw=command(recipe(i,g.player)),row=run(raw);plain.step(dt,raw)
     assert.deepEqual(JSON.parse(JSON.stringify(plain.player)),JSON.parse(JSON.stringify(g.player)),name+'/'+i+' observer changed driver')
     assert.deepEqual(support(g.ground),support(plain.ground));assert.equal(g.time,plain.time)
     assert(qualified(row.world.body.x,row.world.body.z));const next=blocks.chunkIndex(g.player.x,g.player.z)
     if(next!==tile){seams++;tile=next}rows.push(row)
     if(g.player.airborne||g.player.ridge||g.player.hits||g.player.dynamics.bankRate||!qualified(g.player.x,g.player.z))break
   }
   traces.push({name,kind:'live-city',seams,rows})
 }
 trace('orbital-cross-park',480,null,(n,p)=>n<190?{throttle:1}:p.v>=.16&&n<450?{brake:.95}:{})
 trace('orbital-turn-nitro',260,null,n=>({throttle:.65,nitro:n>=100&&n<220,steer:n>=35&&n<85?.10:n>=100&&n<155?-.08:0}))
 trace('east-seam',400,{x:-.5,z:116,azimuth:Math.PI/2},(n,p)=>({throttle:n<240?.65:0,brake:n>240&&p.v>=.16?.9:0,steer:n>=35&&n<85?.10:n>=100&&n<155?-.08:0}))
 trace('actual-reverse',300,null,n=>({brake:n<135?.7:0,steer:n>=70&&n<110?.13:0,throttle:n>=145&&n<200?.5:0}))
 trace('actual-reverse-nitro',113,null,n=>({brake:.7,steer:n>=70&&n<110?.13:0,nitro:n===112}))
 trace('curb-and-slope',100,{x:-108,z:32,azimuth:.7},()=>({throttle:.4,steer:.08}))
 trace('actual-pool-clutch',1,{x:-46,z:76,azimuth:0,altitude:.36},()=>({throttle:.3}))
 trace('actual-line-lock',2,null,()=>({throttle:1,brake:1}))
 // Actual source function calls for explicitly scripted prior observations.
 // These are not claimed as live trajectories. They prove threshold sides,
 // City rack correction, gearbox shift lock, nitro depletion/rearm and
 // reverse engine semantics while threading actual source state over ticks.
 function component(name,scenarios,initial=null){const g=city(),p=g.player,d=p.dynamics,r=g.surface,rows=[]
   Object.assign(r,{free:true,citySport:true,streetClutch:true,practice:false,reverse:false,overdrive:0})
   if(initial)initial(p,d)
   for(const s of scenarios){
     const {v,vx=0,slip=0,yawRate=0,ay=0,frontLoad=4000,rearLoad=4000,reverse=false,streetClutch=true,raw,wheels=[v,v]}=s
     Object.assign(p,{v,vx,x:0,s:0,yaw:0,heading:0,slip,airborne:false})
     Object.assign(d,{longitudinal:v,lateral:vx,yawRate,ax:0,ay,frontLoad,rearLoad,frontWheel:wheels[0],rearWheel:wheels[1],recovering:0})
     Object.assign(r,{reverse,streetClutch})
     const c=command(raw),before=state(p,d),ins=input(p,d,r,c),burn=burnout.lineLock(p,d,r,c)
     assists.controls(p,d,c,setup,r,dt,burn);const a=state(p,d).assists
     engine.drivetrain(p,d,setup,r,dt,0,burn);const after=state(p,d)
     rows.push({input:ins,before,assists:a,after,burn})
   }
   traces.push({name,kind:'component-source',seams:0,rows})
 }
 const varied=[]
 for(const v of [-10.000001,-10,-9.999999,-6,0,1.999999,2,2.000001,2.999999,3,3.000001,4.999999,5,5.000001,8,14,18,30,45,65,120])for(const slip of [-1.4,-.36,-.105,-.035,-.026,0,.026,.035,.105,.36,1.4]){
   const sign=slip<0?-1:1,raw={steer:sign*.75,throttle:.85,handbrake:.11}
   varied.push({v,vx:sign*3,slip,yawRate:sign*.8,ay:sign*4,raw,streetClutch:true})
   varied.push({v,vx:sign*3,slip,yawRate:sign*.8,ay:sign*4,raw,streetClutch:false})
   varied.push({v,vx:sign*3,slip,yawRate:sign*.8,ay:sign*4,raw:{...raw,steer:-sign*.75},reverse:true})
   if(v>0)varied.push({v,vx:sign*3,slip,yawRate:sign*.8,ay:sign*4,raw:{steer:0,throttle:.5,brake:.1},rearLoad:0})
 }
 component('source-rack-matrix',varied)
 component('source-nitro-cycle',Array.from({length:520},(_,i)=>({v:22,raw:i<430?{nitro:true}:i<450?{nitro:true,brake:.65}:i<478?{nitro:true}:i<500?{}:{nitro:true}})))
 const scale=30/Math.PI*setup.finalDrive/setup.radius,shift=[]
 for(let g=0;g<setup.gears.length-1;g++){
   const threshold=setup.redline*.954/(setup.gears[g]*scale)
   for(let i=0;i<13;i++)shift.push({v:threshold-1e-8,raw:{throttle:1},wheels:[threshold,threshold]})
   for(let i=0;i<13;i++)shift.push({v:threshold+1e-8,raw:{throttle:1,nitro:i%2===0},wheels:[threshold,threshold]})
 }
 for(let g=setup.gears.length-2;g>=0;g--){const threshold=setup.redline*.77/(setup.gears[g]*scale);for(let i=0;i<14;i++)shift.push({v:threshold-1e-8,raw:{brake:.7},wheels:[threshold,threshold]})}
 component('source-gear-thresholds',shift)
 component('source-overlap-boundaries',[{v:0,frontLoad:0,rearLoad:0,raw:{throttle:1,brake:1}},{v:0,raw:{throttle:1,brake:1}},
   {v:7,raw:{throttle:1,brake:1}},{v:6.999999,raw:{throttle:1,brake:1}},{v:0,raw:{throttle:.7199999,brake:.72}},
   {v:0,raw:{throttle:.72,brake:.72,handbrake:.08}},{v:0,raw:{throttle:.72,brake:.72,handbrake:.07999999},reverse:true}])
 const all=traces.flatMap(t=>t.rows),live=traces.filter(t=>t.kind==='live-city').flatMap(t=>t.rows)
 assert(live.some(r=>r.input.road.reverse));assert(live.some(r=>r.input.road.streetClutch===false&&r.prior.kind==='pool'));assert(live.some(r=>r.burn>0))
 assert(all.some(r=>r.after.assists.empty));assert(all.some(r=>r.after.drivetrain.gear!==r.before.drivetrain.gear));assert(all.some(r=>r.after.drivetrain.torque<0))
 await writeFile(output,JSON.stringify({setup:setupWire,gains,traces}))
 console.log(`${live.length} observed actual City.step (+unobserved twins), ${all.length-live.length} actual controls/drivetrain component calls, ${traces.length} traces, pinned tree ${tree}`)
}finally{await rm(work,{recursive:true,force:true})}
