// Actual bundled City.step and original stepVehicle. Read-only property
// observers expose the intermediate body/force/free seams; original JS
// files are not changed, even in the temporary source archive. Every live
// trace also runs a second unobserved City and compares its final state.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,rm,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const output=process.argv[2];assert(output&&process.argv.length===3)
const work=await mkdtemp(join(tmpdir(),'native-city-motion-pin-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(work,'src',name+'.js')).href)
try{
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths)
 execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [drive,blocks,conditions,atlas,walls,burnout,climbs]=await Promise.all(['city/drive','city/blocks','conditions','city/atlas','city/walls','physics/burnout','city/climbs'].map(load))
 const dt=1/120,ids=[170,171,188,189],qualified=(x,z)=>ids.includes(blocks.chunkIndex(x,z))
 const ridge=climbs.climbs.filter(g=>qualified(g.x,g.z));assert.deepEqual(ridge.map(g=>g.id),['ridge14'])
 assert.equal(climbs.mouthFlareEnd,16);assert.equal(climbs.sideAt(0),8.48)
 function newCity(start){const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');if(start)assert(g.travel('orbital',0,start));return g}
 const config=newCity(null),setup={vehicleID:config.player.variant,name:config.setup.name,mass:config.setup.mass,drag:config.setup.drag,ruleset:config.surface.version,sourceRevision:pin}
 assert.deepEqual([setup.vehicleID,setup.name,setup.mass,setup.drag],[31,'ZXC mobile',1345,.73])
 function body(p,d=p.dynamics){return {x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,v:p.v,vx:p.vx,azimuth:p.azimuth,
   airborne:p.airborne,loose:p.loose,kerbLift:p.kerbLift,heaveRate:d.heaveRate,deflection:d.deflection,strut:p.strut,strutRate:p.strutRate,
   pitchRate:p.pitchRate,rollRate:p.rollRate,roadPulse:p.roadPulse,roadKick:p.roadKick,roadSide:p.roadSide,roadSound:p.roadSound}}
 function pose(g){const p=g.player,d=p.dynamics;return {body:body(p),time:g.time,s:p.s,heading:p.heading,yaw:p.yaw,slip:p.slip,
   grade:p.grade,bank:p.bank,airPitch:p.airPitch,landAt:p.landAt,gear:p.gear,recovering:!!d.recovering,rearWheel:d.rearWheel,frontWheel:d.frontWheel,
   longitudinal:d.longitudinal,lateral:d.lateral,yawRate:d.yawRate,reverse:p.reverse,backTimer:p.backTimer,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,bankRate:d.bankRate,endRate:d.endRate}}
 function floor(g){if(!g.structure)return {kind:'terrain',id:null,y:g.y,gx:g.gx,gz:g.gz}
   if(Number.isInteger(g.structure.serial))return {kind:g.structure.mouthRail?'mouthRail':'solid',id:g.structure.serial,y:g.y,gx:g.gx,gz:g.gz}
   assert.equal(blocks.chunks[blocks.chunkIndex(g.structure.x,g.structure.z)].heliosPool,g.structure)
   return {kind:'pool',id:g.structure.x<0?0:1,y:g.y,gx:g.gx,gz:g.gz}}
 function frame(p){const d=p.dynamics;return {v:p.v,vx:p.vx,x:p.x,s:p.s,yaw:p.yaw,heading:p.heading,slip:p.slip,longitudinal:d.longitudinal,lateral:d.lateral,
   frontWheel:d.frontWheel,rearWheel:d.rearWheel,yawRate:d.yawRate,recovering:!!d.recovering}}
 function copyCommand(c){return {steer:c.steer||0,throttle:c.throttle||0,brake:c.brake||0,handbrake:c.handbrake||0,nitro:!!c.nitro}}
 const raw=(c={})=>({steer:0,throttle:0,brake:0,handbrake:0,nitro:false,...c})
 // Install pure observers of existing mutable fields (same values, no source
 // text patches). The original body-frame partial assignment has finished
 // before d.lateral is first written. The first p.azimuth write marks the
 // actual completed stepVehicle, then p.z marks the actual map projection.
 function observe(g){const p=g.player,d=p.dynamics,r=g.surface;let active=null
   function watch(obj,key,fn){let old=obj[key];Object.defineProperty(obj,key,{configurable:true,enumerable:true,get(){return old},set(v){old=v;if(active)fn(active,v)}})}
   watch(d,'lateral',row=>{if(row.prepared)return
     const effective=p.reverse?g.reverseCommand:row.command
     row.prepared=frame(p)
     row.pedals={backTimer:p.backTimer,reverse:p.reverse,overlap:row.command.brake>=.72&&burnout.twoPedals(p,r,row.command),command:copyCommand(effective)}
     row.surface={slope:r.slope,crossSlope:r.crossSlope,grip:r.grip,normalAccel:r.normalAccel,launch:r.launch,
       free:!!r.free,citySport:!!r.citySport,streetClutch:!!r.streetClutch,practice:!!r.practice,reverse:!!r.reverse,overdrive:r.overdrive||0,extraSoloNitro:0}
     row.burn=burnout.lineLock(p,d,r,effective)
   })
   watch(d,'yawRate',(row,v)=>{row.yawWrites.push(v)})
   watch(d,'frontWheel',(row,v)=>{row.frontWrites.push(v)})
   watch(d,'rearWheel',(row,v)=>{row.rearWrites.push(v)})
   watch(p,'azimuth',(row,a)=>{if(row.relative)return
     assert(row.prepared);row.relative=frame(p)
     const speed=Math.sqrt(row.prepared.v*row.prepared.v+row.prepared.vx*row.prepared.vx)
     row.stationary=speed<.28&&p.boost<.01&&(p.brake>.03||p.handbrake>.03||speed<.05)
     assert(row.yawWrites.length>=1&&row.frontWrites.length>=1&&row.rearWrites.length>=1)
     // Stationary return zeros the post-force wheels and yaw rate. Use the
     // values actually written just BEFORE this source return, not zeros.
     row.after={ax:d.ax,ay:d.ay,gradeForce:d.gradeForce,frontLoad:d.frontLoad,rearLoad:d.rearLoad,
       yawRate:row.yawWrites[0],frontWheel:row.frontWrites.at(row.stationary?-2:-1),rearWheel:row.rearWrites.at(row.stationary?-2:-1),
       boost:p.boost,brake:p.brake,handbrake:p.handbrake,curvature:r.curvature,crossSlope:r.crossSlope,impact:p.impact,railGap:null,
       airborne:p.airborne,prototype:!!p.prototype,modernDeflection:d.deflection!=null,bodyContact:row.preBody,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,burn:row.burn}
     assert(Number.isFinite(row.after.frontWheel)&&Number.isFinite(row.after.rearWheel))
   })
   watch(p,'z',row=>{if(row.relative&&!row.free)row.free={frame:row.relative,stationary:row.stationary,x:p.x,z:p.z,s:p.s,mx:p.mx,mz:p.mz,azimuth:p.azimuth}})
   const update=g.wheels.update
   g.wheels.update=function(game,next,dt){if(active){active.settled={ground:floor(next),altitude:p.altitude,airY:p.airY,airV:p.airV,grade:p.grade,bank:p.bank,airPitch:p.airPitch,
       v:p.v,vx:p.vx,heading:p.heading,yaw:p.yaw,slip:p.slip};active.postFlightAir=p.airborne;active.postFlightHits=p.hits}return update.call(this,game,next,dt)}
   return command=>{
     active={input:pose(g),prior:floor(g.ground),command,preBody:!!(!p.airborne&&(p.tumbleRoll||d.bankRate)&&Math.abs(p.tumblePitch)<=.03),
       yawWrites:[],frontWrites:[],rearWrites:[]}
     g.step(dt,command)
     const row=active;active=null
     assert(row.prepared&&row.free&&row.after)
     const {input,prior,prepared,pedals,surface,after,free,settled,stationary}=row
     const wallCandidates=walls.bodyWallCandidates(free.x,free.z).length
     const ridgeEnvelope=Math.abs(atlas.wrap(free.x-60))<=8.48&&free.z>=209&&free.z<=225
     const joined=!!p.ridge
     const preAltitude=input.body.altitude-input.body.kerbLift
     const next=drive.floorAt(free.x,free.z,preAltitude)
     const edge=!!(g.future.structure&&g.future.structure!==next.structure)
     const vy=g.future.gx*free.mx+g.future.gz*free.mz
     // Direct source decision witnesses from the real original route.
     const leaving=edge&&preAltitude-next.y>.12 || preAltitude+dt*vy-next.y>.115
     const crest=!edge&&!!surface.launch&&input.time+dt-input.landAt>.32&&!next.structure&&!next.ramp
     return {input,prior,command,prepared,pedals,surface,after,free,settled:settled??null,
       wallCandidates,ridgeEnvelope,joined,flight:leaving||crest,postFlightAir:!!row.postFlightAir,postFlightHits:row.postFlightHits??null,
       tile:blocks.chunkIndex(free.x,free.z),wheelResynchronized:Math.abs(prepared.v-input.longitudinal)>3,stationary}
   }
 }
 const traces=[]
 function trace(name,count,start,recipe,initial=null){
   const g=newCity(start),plain=newCity(start)
   initial?.(g);initial?.(plain)
   const run=observe(g),rows=[]
   for(let n=0;n<count;n++){
     const cmd=raw(recipe(n,g.player))
     const r=run(cmd);plain.step(dt,cmd)
     assert.deepEqual(JSON.parse(JSON.stringify(g.player)),JSON.parse(JSON.stringify(plain.player)),`${name}/${n} observer perturbed player`)
     assert.deepEqual(floor(g.ground),floor(plain.ground));assert.equal(g.time,plain.time)
     assert(qualified(r.input.body.x,r.input.body.z)&&qualified(r.free.x,r.free.z),`${name}/${n} left qualified tiles`)
     rows.push(r)
     if(g.player.airborne||g.player.ridge||g.player.hits||g.player.dynamics.bankRate)break
   }
   traces.push({name,rows})
 }
 const park=(n,p)=>n<190?{throttle:1}:p.v>=.16&&n<450?{brake:.95}:{}
 const turn=(n,p)=>({throttle:n<240?.65:0,brake:n>240&&p.v>=.16?.9:0,steer:n>=35&&n<85?.10:n>=100&&n<155?-.08:0})
 trace('orbital-cross-park',480,null,park)
 trace('orbital-turn',460,null,turn)
 trace('east-seam',460,{x:-.5,z:116,azimuth:Math.PI/2},turn)
 trace('actual-reverse',460,null,n=>({brake:n<135?.7:0,steer:n>=70&&n<110?.13:0,throttle:n>=145&&n<200?.5:0}))
 trace('actual-reverse-nitro',113,null,n=>({brake:.7,steer:n>=70&&n<110?.13:0,nitro:n===112}))
 trace('curb-and-slope',100,{x:-108,z:32,azimuth:.7},()=>({throttle:.4,steer:.08}))
 trace('curb-return',160,{x:8,z:61,azimuth:Math.PI/2},()=>({throttle:.4}))
 trace('two-pedal-force-boundary',2,null,()=>({throttle:1,brake:1}))
 // This one deliberately injects an isolated old-speed vs world-velocity
 // discontinuity into a real City constructor. Source stepVehicle, not a
 // surrogate, verifies the genuine >3 wheel resynchronisation threshold.
 trace('discontinuous-wheel-rebase',1,null,()=>({throttle:.2}),g=>{g.player.mz=-3.1;g.player.v=3.1})
 // Actual source conservative wall-candidate region, not an imaginary wall.
 trace('wall-broad-phase',1,{x:-100,z:210,azimuth:.8},()=>({throttle:.4}))
 trace('actual-pool-clutch',1,{x:-46,z:76,azimuth:0,altitude:.36},()=>({throttle:.3}))
 // Actual ridge14 mouth, source joins from the real registered location.
 trace('ridge-mouth',1,{x:60,z:224,azimuth:0},()=>({throttle:.4}),g=>{g.player.v=6;g.player.mz=-6;g.player.dynamics.longitudinal=g.player.dynamics.frontWheel=g.player.dynamics.rearWheel=6})
 // Genuine source crest request and leave predicate, found from actual
 // x9 support witness: high-speed source component probe, not live play.
 // Find one actual clear non-wall point where source launch triggers.
 let found=false
 for(let x=-100;x<=100&&!found;x+=5)for(let z=20;z<=220&&!found;z+=5){
   const g=newCity({x,z,azimuth:Math.PI/4}),p=g.player
   if(g.ground.structure||walls.bodyWallCandidates(p.x,p.z).length||Math.abs(p.x-x)>1e-8||Math.abs(p.z-z)>1e-8)continue
   p.v=136;p.mx=136*Math.sin(p.azimuth);p.mz=-136*Math.cos(p.azimuth);p.dynamics.longitudinal=p.dynamics.frontWheel=p.dynamics.rearWheel=136
   g.step(dt,raw({throttle:.5}))
   if(p.airborne&&g.surface.launch&&!p.ridge){trace('crest-boundary',1,{x,z,azimuth:Math.PI/4},()=>({throttle:.5}),g=>{const p=g.player;p.v=136;p.mx=136*Math.sin(p.azimuth);p.mz=-136*Math.cos(p.azimuth);p.dynamics.longitudinal=p.dynamics.frontWheel=p.dynamics.rearWheel=136});found=true}
 }
 assert(found,'no real crest witness found')
 const all=traces.flatMap(t=>t.rows)
 assert(traces[0].rows.some(r=>r.tile===171)&&traces[0].rows.some(r=>r.tile===189)&&traces[0].rows.at(-1).settled.v===0)
 assert(all.some(r=>r.free.frame.s<0&&r.free.s>r.input.s));assert(all.some(r=>r.pedals.reverse&&r.command.nitro&&r.pedals.command.brake===1&&!r.pedals.command.nitro));assert(all.some(r=>r.input.body.kerbLift>0));assert(all.some(r=>Math.abs(r.surface.slope)>0.01&&Math.abs(r.surface.crossSlope)>0.01))
 assert(all.some(r=>!r.surface.streetClutch&&r.prior.kind==='pool'));assert(all.some(r=>r.after.burn>0));assert(all.some(r=>r.wheelResynchronized));assert(all.some(r=>r.ridgeEnvelope&&r.joined));assert(all.some(r=>r.flight&&r.postFlightAir));assert(all.some(r=>r.wallCandidates>0))
 await writeFile(output,JSON.stringify({setup,traces}))
 console.log(`Actual City.step ${all.length} observed+unobserved steps (${traces.map(t=>t.name+':'+t.rows.length).join(', ')}), source tree ${tree}`)
}finally{await rm(work,{recursive:true,force:true})}
