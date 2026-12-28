// Actual original bundled City and paired load/tyre/moment routines. Runtime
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
const work=await mkdtemp(join(tmpdir(),'native-city-tyres-pin-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(work,'src',name+'.js')).href)
try{
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths);execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [drive,blocks,conditions,assists,engine,burnout,damping,suspension,tyres]=await Promise.all(['city/drive','city/blocks','conditions','physics/assists','physics/drivetrain','physics/burnout','physics/damping','physics/suspension','physics/tires'].map(load))
 const dt=1/120,ids=[170,171,188,189],qualified=(x,z)=>ids.includes(blocks.chunkIndex(x,z))
 function city(start){const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');if(start)assert(g.travel('orbital',0,start));return g}
 const config=city(),setup=config.setup
 const setupWire={sourceRevision:pin,ruleset:config.surface.version,vehicleID:31,name:setup.name,lock:setup.lock,steeringRate:setup.steeringRate,
   wheelbase:setup.wheelbase,frontWeight:setup.frontWeight,rackTrail:setup.rackTrail,driftPack:setup.driftPack,splitDrift:setup.splitDrift,
   curve:setup.curve,gears:setup.gears,finalDrive:setup.finalDrive,radius:setup.radius,redline:setup.redline,idle:setup.idle,driveFront:setup.driveFront,
   shiftTime:setup.shiftTime,turbo:setup.turbo,torque:setup.torque,efficiency:setup.efficiency,engineBrake:setup.engineBrake,mass:setup.mass,track:setup.track,cgHeight:setup.cgHeight,stiffness:setup.stiffness,damping:setup.damping,inertia:setup.inertia,brakeBias:setup.brakeBias,balance:setup.balance,diff:setup.diff,grip:setup.grip,rearDriveGrip:setup.rearDriveGrip,launchBite:setup.launchBite||0}
 assert(setup.splitDrift&&!setup.driftPack&&setup.driveFront===0&&setup.turbo===0)
 assert(!setup.launchBite&&!setup.compoundLong&&!setup.compoundFront&&!setup.compoundRear&&!setup.frontTireRate&&!setup.rearTireRate&&!setup.brakeGain)
 const gains=[damping.response(12)(dt),damping.response(4.7)(dt),Math.exp(-dt*setup.stiffness)]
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
 function spring(p,d=p.dynamics){return {roll:p.roll,rollRate:p.rollRate,pitch:p.pitch,pitchRate:p.pitchRate,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,airPitch:p.airPitch,
   deflection:d.deflection,heaveRate:d.heaveRate,touchSpeed:d.touchSpeed,airTime:d.airTime,flightAngle:d.flightAngle,flightRate:d.flightRate,bankRate:d.bankRate,
   endRate:d.endRate,wheelImpulse:d.wheelImpulse,preLanding:d.preLanding,landing:d.landing,gradeForce:d.gradeForce,support:d.support,
   frontLoad:d.frontLoad,rearLoad:d.rearLoad,transfer:d.transfer}}
 function memory(d){return {front:{wheel:d.frontWheel,flex:d.frontFlex,slide:d.frontSlide},rear:{wheel:d.rearWheel,flex:d.rearFlex,slide:d.rearSlide}}}
 function priorState(p,d=p.dynamics){return {suspension:spring(p,d),tyres:memory(d)}}
 function forces(d,c,s){const a=setup.wheelbase-setup.wheelbase*setup.frontWeight,b=setup.wheelbase*setup.frontWeight
   const fy=d.frontFy*c+d.frontFx*s
   return {front:{fx:d.frontFx,fy:d.frontFy,limit:d.frontLimit,slip:d.frontSlip,longSlip:d.frontLongSlip},
     rear:{fx:d.rearFx,fy:d.rearFy,limit:d.rearLimit,slip:d.rearSlip,longSlip:d.rearLongSlip},ax:d.ax,ay:d.ay,yawMoment:a*fy-b*d.rearFy}}
 const tyreRoad=(p,r)=>({free:!!r.free,citySport:!!r.citySport,streetClutch:!!r.streetClutch,reverse:!!r.reverse,practice:!!r.practice,airborne:p.airborne,
   slope:r.slope,crossSlope:r.crossSlope,normalAccel:r.normalAccel,grip:r.grip})
 const afterMotion=(p,d,r)=>({ax:d.ax,ay:d.ay,gradeForce:d.gradeForce,frontLoad:d.frontLoad,rearLoad:d.rearLoad,yawRate:d.yawRate,
   frontWheel:d.frontWheel,rearWheel:d.rearWheel,boost:p.boost,brake:p.brake,handbrake:p.handbrake,curvature:0,crossSlope:r.crossSlope,impact:p.impact,railGap:null,
   airborne:p.airborne,modernDeflection:true,bodyContact:false,prototype:false,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,burn:0})
 function observe(g){const p=g.player,d=p.dynamics,r=g.surface;let active=null
   function watch(obj,key,fn){let old=obj[key];Object.defineProperty(obj,key,{configurable:true,enumerable:true,get(){return old},set(v){old=v;if(active)fn(active)}})}
   watch(d,'lateral',row=>{if(row.controlsInput)return
     const effective=p.reverse?g.reverseCommand:row.raw
     row.controlsInput=input(p,d,r,effective);row.controlsBefore=state(p,d);row.priorState=priorState(p,d)
     // Preserve the actual stored pre-entry wheel speeds. The source
     // stepVehicle may already have rebased its temporary force witnesses.
     row.priorState.tyres.front.wheel=row.world.frontWheel;row.priorState.tyres.rear.wheel=row.world.rearWheel
     row.burn=burnout.lineLock(p,d,r,effective)
   })
   watch(d,'overrun',row=>{if(row.controlsInput&&!row.tyreInput)row.tyreInput={body:row.controlsInput.observation.body,controls:state(p,d),road:tyreRoad(p,r),
     axPrevious:row.controlsInput.observation.axPrevious,ayPrevious:row.controlsInput.observation.ayPrevious,impact:p.impact,burn:row.burn}})
   watch(d,'transfer',row=>{if(row.tyreInput&&!row.load)row.load=spring(p,d)})
   watch(d,'yawRate',row=>{if(row.load&&!row.forces){row.forces=forces(d,Math.cos(d.wheelAngle),Math.sin(d.wheelAngle));row.motion=afterMotion(p,d,r);row.tireMemory=memory(d)}})
   watch(p,'pitch',row=>{if(row.forces&&!row.after)row.after={suspension:spring(p,d),tyres:row.tireMemory}})
   watch(p,'azimuth',row=>{if(row.after&&!row.frame){row.frame=body(p,d);row.stationary=row.frame.x===0&&row.frame.s===0&&row.frame.v===0&&row.frame.vx===0}})
   watch(p,'z',row=>{if(row.frame&&!row.free)row.free={frame:row.frame,x:p.x,z:p.z,s:p.s,mx:p.mx,mz:p.mz,azimuth:p.azimuth}})
   return raw=>{active={raw,world:world(g),prior:support(g.ground)};g.step(dt,raw);const row=active;active=null
     assert(row.controlsInput&&row.tyreInput&&row.priorState&&row.load&&row.forces&&row.after&&row.motion&&row.free);return row}
 }
 const traces=[]
 function trace(name,n,start,recipe,initial=null){const g=city(start),plain=city(start);initial?.(g);initial?.(plain);const run=observe(g),rows=[]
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
 const park=(n,p)=>n<190?{throttle:1}:p.v>=.16&&n<450?{brake:.95}:{}
 trace('orbital-cross-park',480,null,park)
 trace('orbital-nitro-upshifts',420,null,()=>({throttle:1,nitro:true}))
 trace('orbital-turn-nitro',260,null,n=>({throttle:.65,nitro:n>=100&&n<220,steer:n>=35&&n<85?.10:n>=100&&n<155?-.08:0}))
 trace('east-seam',400,{x:-.5,z:116,azimuth:Math.PI/2},(n,p)=>({throttle:n<240?.65:0,brake:n>240&&p.v>=.16?.9:0,steer:n>=35&&n<85?.10:n>=100&&n<155?-.08:0}))
 trace('actual-reverse',300,null,n=>({brake:n<135?.7:0,steer:n>=70&&n<110?.13:0,throttle:n>=145&&n<200?.5:0}))
 trace('actual-reverse-nitro',113,null,n=>({brake:.7,steer:n>=70&&n<110?.13:0,nitro:n===112}))
 trace('curb-and-slope',100,{x:-108,z:32,azimuth:.7},()=>({throttle:.4,steer:.08}))
 trace('actual-pool-clutch',1,{x:-46,z:76,azimuth:0,altitude:.36},()=>({throttle:.3}))
 trace('actual-line-lock',2,null,()=>({throttle:1,brake:1}))
 trace('actual-wheel-resync',1,null,()=>({throttle:.2}),g=>{g.player.mz=-3.1;g.player.v=3.1})
 // Actual source grounded loadAxles/tire/suspend calls, with explicit input
 // observation scripts. No fake loaded state or copied force formula;
 // only the source orchestration combines the real axle output moment.
 function component(name,scenarios,initial=null){const g=city(),p=g.player,d=p.dynamics,r=g.surface,rows=[]
   Object.assign(r,{free:true,citySport:true,streetClutch:true,practice:false,reverse:false,overdrive:0})
   initial?.(p,d)
   for(const e of scenarios){
     const {v,vx=0,slip=0,yawRate=0,slope=0,crossSlope=0,normalAccel=0,grip=1,reverse=false,streetClutch=true,steer=0,boost=.65,brake=0,handbrake=0,torque=2300,overrun=35,wheels=null}=e
     Object.assign(p,{v,vx,x:0,s:0,yaw:0,heading:0,slip,airborne:false,steer,boost,brake,handbrake,nitro:0,impact:0})
     Object.assign(d,{longitudinal:v,lateral:vx,yawRate,wheelAngle:steer*setup.lock,axleTorque:reverse?-Math.abs(torque):Math.abs(torque),overrun,recovering:0})
     if(wheels)[d.frontWheel,d.rearWheel]=wheels
     Object.assign(r,{slope,crossSlope,normalAccel,grip,reverse,streetClutch})
     const old=priorState(p,d),ins={body:body(p,d),controls:state(p,d),road:tyreRoad(p,r),axPrevious:d.ax,ayPrevious:d.ay,impact:p.impact,burn:0}
     suspension.loadAxles(p,d,setup,r,dt);const load=spring(p,d)
     const b=setup.wheelbase*setup.frontWeight,a=setup.wheelbase-b,c=Math.cos(d.wheelAngle),s=Math.sin(d.wheelAngle),side=vx+a*d.yawRate
     tyres.tire(d,p,setup,r,true,v*c+side*s,side*c-v*s,dt,undefined,0)
     tyres.tire(d,p,setup,r,false,v,vx-b*d.yawRate,dt,undefined,0)
     const frontY=d.frontFy*c+d.frontFx*s
     d.ax=(d.frontFx*c-d.frontFy*s+d.rearFx)/setup.mass;d.ay=(frontY+d.rearFy)/setup.mass;d.yawRate+=(a*frontY-b*d.rearFy)/setup.inertia*dt
     const f=forces(d,c,s),motion=afterMotion(p,d,r)
     suspension.suspend(p,d,setup,dt,r,false)
     rows.push({priorState:old,tyreInput:ins,load,forces:f,motion,after:priorState(p,d),burn:0})
   }
   traces.push({name,kind:'component-source',seams:0,rows})
 }
 // Finite signed velocities, intentionally tiny real cross-flow, reversals,
 // attack/release histories, dry street/verge, loaded/released tyres and
 // actual normal acceleration separate from body forward speed.
 const samples=[]
 for(const v of [-10,-3,0,1.999999,2,2.000001,5,11,15,30,55,110])for(const side of [-.8,-.0870001,-.087,-.0869999,-1e-12,0,1e-12,.0869999,.087,.0870001,.8]){
   const sign=side<0?-1:1,scale=Math.sqrt(v*v+12),vx=Math.tan(side)*scale
   samples.push({v,vx,slip:side,yawRate:0,normalAccel:sign*4,slope:sign*.12,crossSlope:-sign*.04,steer:0,grip:1,wheels:[v,v+sign*2]})
   samples.push({v,vx,slip:side,yawRate:sign*.5,normalAccel:sign*8,slope:-sign*.15,crossSlope:sign*.08,steer:sign*.23,brake:.2,handbrake:.35,grip:.86,streetClutch:false})
   samples.push({v,vx:-vx,slip:-side,yawRate:-sign*.3,normalAccel:sign*11,slope:sign*.18,crossSlope:sign*.05,steer:-sign*.25,reverse:true,brake:.55,grip:1})
 }
 component('source-signed-tyre-matrix',samples)
 const tail=Array.from({length:190},(_,n)=>({v:n<100?22:14,vx:n<55?5:n<95?-7:0,slip:n<55?.35:n<95?-.4:0,
   steer:n<100?.15:0,normalAccel:n<25?40:n<50?-40:n<75?12:0,slope:n<100?.16:-.12,crossSlope:.05,brake:n>120?.6:0,handbrake:n>80&&n<120?.7:0,grip:n%2?.86:1}))
 component('source-load-landing-tail',tail,(p,d)=>{d.preLanding=5.2;d.heaveRate=-1.2;d.deflection=-.09;d.rearFlex=.18;d.frontFlex=-.09;d.rearSlide=.7;d.frontSlide=.4})
 component('source-zero-load-and-recovery',Array.from({length:120},(_,n)=>({v:25,vx:n<35?10:n<70?-10:0,normalAccel:n<45?-100:n<80?100:0,slope:.18,steer:n<80?.3:0,brake:n>90?.9:0,grip:.86})),(p,d)=>{d.deflection=.078;d.heaveRate=3;d.frontFlex=.2;d.rearFlex=.3;d.frontSlide=.2;d.rearSlide=.3})
 const priority=[{v:18,vx:3,slip:.2,yawRate:.7,steer:.2,torque:5000,normalAccel:1,wheels:[18,25]}]
 component('source-rear-clutch-priority-on',priority)
 component('source-rear-clutch-priority-off',priority.map(x=>({...x,streetClutch:false})))
 assert.deepEqual(traces.at(-1).rows[0].after,traces.at(-2).rows[0].after,'stock split rear tyre ignores generic street clutch')
 const all=traces.flatMap(t=>t.rows),live=traces.filter(t=>t.kind==='live-city').flatMap(t=>t.rows)
 assert(live.some(r=>r.tyreInput.road.reverse));assert(live.some(r=>r.world.body.kerbLift>0));assert(live.some(r=>r.burn>0));assert(live.some(r=>r.priorState.tyres.front.wheel!==r.tyreInput.body.frontWheel))
 assert(all.some(r=>r.load.frontLoad===0&&r.load.rearLoad===0));assert(all.some(r=>r.forces.rear.fx<0));assert(all.some(r=>r.forces.rear.fx>0));assert(all.some(r=>r.tyreInput.road.grip===.86));assert(all.some(r=>r.load.touchSpeed>0));assert(all.some(r=>r.load.deflection===-.131));assert(all.some(r=>r.load.deflection===.081))
 await writeFile(output,JSON.stringify({setup:setupWire,gains,traces}))
 console.log(`${live.length} observed actual City.step (+unobserved twins), ${all.length-live.length} actual load/paired tyre/suspend component steps, ${traces.length} traces, pinned tree ${tree}`)
}finally{await rm(work,{recursive:true,force:true})}
