// Actual original bundled City uninterrupted trajectories. Only original
// City.step receives the recorded raw input; there are no observers.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {greenSnapshot,greenInput,witnesses} from '../../vehicle-green-start/tests/green-start-witnesses.mjs'
import {checkpointSnapshot,createRecoveryWitness} from '../../vehicle-checkpoint/tests/checkpoint-witnesses.mjs'
import {performRecover} from '../../vehicle-recover-transition/tests/recover-witnesses.mjs'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const output=process.argv[2],towerMode=process.argv[3]==='--tower',westMode=process.argv[3]==='--west',recoverMode=process.argv[3]==='--recover',checkpointMode=process.argv[3]==='--checkpoint'||recoverMode,greenMode=process.argv[3]==='--green-start'||checkpointMode,trafficMode=process.argv[3]==='--traffic'||greenMode,streetMode=process.argv[3]==='--street'||westMode||trafficMode;assert(output&&(process.argv.length===3||(towerMode||streetMode)&&process.argv.length===4))
const work=await mkdtemp(join(tmpdir(),'native-city-session-pin-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(work,'src',name+'.js')).href)
try{
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths);execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [drive,blocks,conditions,burnout,walls,streetPlan,footprints,atlas]=await Promise.all(['city/drive','city/blocks','conditions','physics/burnout','city/walls','city/street-plan','city/street-footprints','city/atlas'].map(load))
 const dt=1/120,ids=(westMode||trafficMode)?[169,170,171,187,188,189]:[170,171,188,189],qualified=(x,z)=>ids.includes(blocks.chunkIndex(x,z))
 function city(start){const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');if(start)assert(g.travel('orbital',0,start));return g}
 const recovery=checkpointMode?createRecoveryWitness({drive,blocks,atlas,rampWalls:await load('city/ramp-walls')}):null
 const config=city(),setup=config.setup
 assert(setup.name==='ZXC mobile'&&setup.splitDrift&&!setup.driftPack&&setup.driveFront===0&&setup.turbo===0)
 const command=c=>({steer:0,throttle:0,brake:0,handbrake:0,nitro:false,...c})
 const state=(p,d=p.dynamics)=>({assists:{wheelAngle:d.wheelAngle,steer:p.steer,boost:p.boost,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,tank:p.tank,empty:p.empty},
   drivetrain:{rpm:p.rpm,gear:p.gear,shift:p.shift,turbo:d.turbo,torque:d.torque,axleTorque:d.axleTorque,overrun:d.overrun}})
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
 function wallHistory(g){const p=g.player;return {hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}
 const streetHit=h=>h?{id:h.id,at:h.at,sound:h.sound,vx:h.vx,vz:h.vz,seq:h.seq,negativeZeroX:Object.is(h.vx,-0),negativeZeroZ:Object.is(h.vz,-0)}:null
 function localHistory(g,ticks){const s=g.streets;return {active:[...s.active.values()].map(streetHit),queue:s.queue.map(streetHit),total:s.total,revision:s.revision,audio:streetHit(s.audio),until:s.until,time:ticks?g.time:null}}
 const sparse=(a,base)=>Array.from(a,(value,id)=>({id,value})).filter(x=>x.value!==base)
 function trafficSnapshot(g){const f=g.trafficFlow;return {clock:f.clock,combo:f.combo,until:f.until,reward:f.reward,serial:f.serial,destroyed:f.destroyed,
   bursts:f.bursts.map(b=>({...b,negativeZeroSpeed:Object.is(b.speed,-0)})),last:sparse(f.last,-100),hiddenUntil:sparse(f.hiddenUntil,0),parkedUntil:sparse(f.parkedUntil,0),
   cache:{time:Number.isFinite(f.contacts.time)?f.contacts.time:null,x:f.contacts.x??null,z:f.contacts.z??null,ids:f.contacts.cars.map(c=>c.id)}}}
 function trafficBody(g){const p=g.player,r=world(g);return {support:r.body,invulnerable:p.invulnerable,tank:p.tank,empty:p.empty,closePasses:p.closePasses,yawRate:r.yawRate}}
 function snapshot(g,ticks){const p=g.player,d=p.dynamics
   return {ticks,pose:world(g),ground:support(g.ground),controls:state(p,d),tyres:priorState(p,d),ax:d.ax,ay:d.ay,
     forces:ticks?forces(d,Math.cos(d.wheelAngle),Math.sin(d.wheelAngle)):null,wallHistory:wallHistory(g),
     ...(streetMode?{streetHistory:localHistory(g,ticks)}:{}),
     ...(trafficMode?{trafficHistory:trafficSnapshot(g),closePasses:p.closePasses}:{}),
     ...(greenMode?{greenStartHistory:greenSnapshot(g.greenStart,g.trafficFlow.clock)}:{}),
     ...(checkpointMode?{checkpointHistory:checkpointSnapshot(g)}:{}),
     ...(recoverMode?{recoveryWarp:g.warps}:{}),
     patch:{words:Array.from(new Uint32Array(g.wheels.patches.buffer)),ready:!!g.wheels.ready,quiet:g.wheels.quiet,time:ticks?g.time:null},
     source:{airborne:p.airborne,airY:p.airY,airV:p.airV,hits:g.hits,streetHits:g.streets.total,ridge:p.ridge,traffic:g.traffic.length,...((westMode||trafficMode)?{trafficDestroyed:g.trafficFlow.destroyed,trafficScored:g.trafficFlow.serial}:{})}}
 }
 const starts={orbital:null,eastSeam:{x:-.5,z:116,azimuth:Math.PI/2},curbApproach:{x:8,z:61,azimuth:Math.PI/2},gradedCurb:{x:-110,z:29,azimuth:1.3},
   streetBoundary:{x:-108,z:32,azimuth:.7},wallBoundary:{x:-100,z:210,azimuth:.8},ridgeBoundary:{x:60,z:224,azimuth:0},crestWitness:{x:-100,z:20,azimuth:Math.PI/4},
   towerEast:{x:-12,z:156,azimuth:-Math.PI/2},towerNorth:{x:-32,z:138,azimuth:Math.PI},towerWest:{x:-55,z:156,azimuth:Math.PI/2},towerSouth:{x:-32,z:175,azimuth:0},
   towerGraded:{x:-108.76226019638125,z:69.32498697794239,azimuth:Math.PI/2},
   wallRounded:{x:-103.06726019638126,z:65.11538562866768,azimuth:0},wallMultiple:{x:51.65588470636867,z:199.41325886722444,azimuth:Math.PI/2},
   wallTip:{x:-65.98345210432603,z:85.2563337068563,azimuth:-.8},wallCollider:{x:51.71588470636867,z:207.22375642076508,azimuth:Math.PI/2},
   streetPalm:{x:-74,z:22,azimuth:0},streetSignal:{x:16.42,z:112.68,azimuth:0},streetTable:{x:13.5,z:100,azimuth:0},
   streetRailing:{x:-86.23050416018813,z:110.9,azimuth:0},streetFountain:{x:-60,z:185,azimuth:0},
   streetWallBoard:{x:-103.54159052308648,z:215.2807544239331,azimuth:.39630345729829264},
   streetWallLamp:{x:-108.01392756786197,z:210.46129950811155,azimuth:1.029524546001184},streetMulti:{x:-44.880400601634754,z:106.46069466259331,azimuth:-Math.PI/2},
   westNorthCross:{x:-85,z:120,azimuth:-Math.PI/2},westSouthCross:{x:-85,z:132,azimuth:-Math.PI/2},westCrossroads:{x:-85,z:120.5,azimuth:-Math.PI/2},
   westNorthTower:{x:-132.90557278110646,z:31.63562221173197,azimuth:-Math.PI/2},westSouthTower:{x:-134.08119738311507,z:151.56196394236758,azimuth:-Math.PI/2},
   trafficWestTruck:{x:-85,z:105,azimuth:-Math.PI/2},trafficWestReverse:{x:-85,z:112,azimuth:-Math.PI/2},trafficOncomingPass:{x:-110.5,z:100,azimuth:Math.PI},
   trafficSameDirectionPass:{x:-110.5,z:150,azimuth:0},trafficParked:{x:-40,z:42,azimuth:0},trafficCombined:{x:-48.124472039297025,z:11.959459872832916,azimuth:-3.0090679829596056},
   signalNorth:{x:0,z:210,azimuth:0},signalAcross:{x:100,z:120,azimuth:-Math.PI/2},
   checkpointTie:{x:30,z:150,azimuth:Math.PI/4},checkpointTieMirror:{x:-30,z:150,azimuth:-Math.PI/4},checkpointStreetEdge:{x:8,z:138,azimuth:0},
   checkpointUnsafeStop:{x:-52,z:7,azimuth:0},checkpointEastOutside:{x:108,z:30,azimuth:0},
   recoverArmedAcross:{x:96,z:120,azimuth:-Math.PI/2},recoverTower:{x:-7.5,z:156.3236531522125,azimuth:-Math.PI/2}}
 function fresh(name){const g=city(starts[name]);if(name==='crestWitness'||name==='wallTip'){const p=g.player,speed=name==='crestWitness'?136:90;p.v=speed;p.mx=speed*Math.sin(p.azimuth);p.mz=-speed*Math.cos(p.azimuth);p.dynamics.longitudinal=p.dynamics.frontWheel=p.dynamics.rearWheel=speed}return g}
 const traces=[]
 function trace(name,start,n,recipe,expect=null){const g=fresh(start),initial=snapshot(g,0),rows=[];let blocked=null
   for(let i=0;i<n;i++){
     const raw=command(recipe(i)),p=g.player
     const burn=burnout.lineLock(p,p.dynamics,g.surface,raw)
     g.step(dt,raw)
     const row=snapshot(g,i+1),candidates=walls.bodyWallCandidates(p.x,p.z).length
     const reason=burn>0?'lineLock':p.ridge?'ridge':p.airborne?'flight':g.streets.total>0?'street':candidates>0?'wall':null
     if(reason){blocked={tick:i+1,command:raw,reason,site:g.streets.audio?.id??null,sourceAirborne:p.airborne,sourceRidge:p.ridge,sourceStreetHits:g.streets.total,wallCandidates:candidates,burn};break}
     assert.equal(g.hits,0,`${name} actual source wall hit`);assert.equal(g.traffic.length,0);assert.equal(p.airY,0);assert.equal(p.airV,0)
     assert(qualified(p.x,p.z),`${name} left real admitted tiles`);rows.push({command:raw,expected:row})
   }
   assert.equal(blocked?.reason??null,expect,`${name}: ${JSON.stringify(blocked)}`)
   traces.push({name,start,initial,rows,blocked})
 }
 const park=n=>n<190?{throttle:1}:n<450?{brake:.95}:{}
 if(towerMode||streetMode){
   // Independent primary City receives raw commands only. An observed
   // twin verifies actual pre-wall source order and unsupported shapes;
   // its states NEVER feed either the primary or native feedback loop.
   const face=(b,p,next)=>{const x=atlas.wrap(p.x-b.x),z=atlas.wrap(p.z-b.z),R=.135,L=2.38-R,W=1.14-R,s=Math.sin(p.azimuth),c=Math.cos(p.azimuth),hw=b.w*.5+.21,hd=b.d*.5+.21
     const reach=(f,r)=>R+L*Math.abs(f)+W*Math.abs(r),dx=hw+reach(s,c)-Math.abs(x),dz=hd+reach(c,s)-Math.abs(z),u=x*s-z*c,v=x*c+z*s
     const du=L+R+Math.abs(s)*hw+Math.abs(c)*hd-Math.abs(u),dv=W+R+Math.abs(c)*hw+Math.abs(s)*hd-Math.abs(v),depth=Math.min(dx,dz,du,dv)
     let nx,nz;if(depth===dx){nx=Math.sign(x)||1;nz=0}else if(depth===dz){nx=0;nz=Math.sign(z)||1}else if(depth===du){nx=s*Math.sign(u);nz=-c*Math.sign(u)}else{nx=c*Math.sign(v);nz=s*Math.sign(v)}
     return Math.abs(atlas.wrap(p.x+nx*depth)-next.x)<1e-10&&Math.abs(atlas.wrap(p.z+nz*depth)-next.z)<1e-10
   }
   function sourceContacts(g,pre,oldY,after){
     const p={...pre.player,dynamics:{...pre.player.dynamics}},sim={player:p,setup:g.setup,surface:g.surface,hits:pre.hits,bump:pre.bump,time:g.time,streets:g.streets},list=walls.bodyWallCandidates(p.x,p.z),seq=[]
     for(const b of list){let n=0,v=p.x;Object.defineProperty(p,'x',{enumerable:true,configurable:true,get(){return v},set(x){v=x;n++}})
       const before={...p};walls.walls(sim,oldY,[b]);if(n){assert.equal(n,1);seq.push({id:b.serial,kind:b.kind,face:face(b,before,p),tip:!!p.dynamics.bankRate||!!p.dynamics.endRate})}}
     // Exact same source wall output as the real uninterrupted flight path.
     for(const key of ['x','z','altitude','mx','mz','rollRate','pitchRate','tumbleRoll','tumblePitch','impact','impactSpeed','scrape','invulnerable','hits','hitArm','hitSide'])assert.equal(p[key],after.player[key],`source wall replay ${key}`)
     for(const key of ['yawRate','bankRate','endRate'])assert.equal(p.dynamics[key],after.player.dynamics[key],`source wall replay ${key}`)
     assert.equal(sim.hits,after.hits);assert.equal(sim.bump,after.bump)
     const r=seq[0];return {ids:seq.map(x=>x.id),candidates:list.length,reason:!r?null:r.kind!=='tower'?'collider':!r.face?'rounded':r.tip?'tip':!qualified(p.x,p.z)||blocks.chunkIndex(pre.player.x,pre.player.z)!==blocks.chunkIndex(p.x,p.z)?'projection':seq.length>1?'multiple':null}
   }
   function towerTrace(name,start,n,recipe,expect=null,recoverAt=[]){const g=fresh(start),twin=fresh(start),p=twin.player,rows=[],initial=snapshot(g,0);let pre,after,local,npc,signal,checkpoint,blocked=null
     const initialRecovery=checkpointMode?recovery.selection(g):null,recoveries=[]
     const applyRecover=ticks=>{if(recoverMode)for(const at of recoverAt)if(at===ticks)recoveries.push(performRecover(g,twin,ticks,snapshot,recovery))}
     const capture=()=>({player:{...p,dynamics:{...p.dynamics}},hits:twin.hits,bump:twin.bump})
     function watch(key,fn){let old=p[key];Object.defineProperty(p,key,{configurable:true,enumerable:true,get(){return old},set(v){old=v;fn()}})}
     watch('strutRate',()=>{if(!pre)pre=capture()});watch('airY',()=>{if(pre&&!after)after=capture()})
     if(trafficMode){
       const update=twin.trafficFlow.update
       twin.trafficFlow.update=function(game,x,z,step){
         assert.equal(step,dt);npc={input:trafficBody(game),previousX:x,previousZ:z,clock:this.clock}
         if(checkpointMode)checkpoint={history:checkpointSnapshot(game),body:world(game).body,station:game.player.s,impact:game.player.impact,ground:support(game.ground)}
         update.call(this,game,x,z,step);npc.output=trafficBody(game);npc.history=trafficSnapshot(game)
       }
     }
     if(streetMode){
       const tick=twin.streets.tick,knock=twin.streets.knock
       twin.streets.knock=function(site,...args){if(local)local.attempts.push(site.id);const success=knock.call(this,site,...args);if(success&&local)local.ids.push(site.id);return success}
       twin.streets.tick=function(game,step){const before=world(game);local={before:before.body,yawRate:before.yawRate,ids:[],attempts:[]};tick.call(this,game,step);const after=world(game);local.after=after.body;local.afterYawRate=after.yawRate}
     }
     if(greenMode){
       const run=twin.greenStart.tryAt
       twin.greenStart.tryAt=function(game){
         signal={input:greenInput(game.player),clock:game.trafficFlow.clock,warp:game.warps}
         run.call(this,game);signal.history=greenSnapshot(this,game.trafficFlow.clock);signal.tank=game.player.tank;signal.empty=game.player.empty
       }
     }
     applyRecover(0)
     for(let i=0;i<n;i++){
       const raw=command(recipe(i)),oldY=p.altitude-p.kerbLift,burn=burnout.lineLock(g.player,g.player.dynamics,g.surface,raw)
       const previousX=g.player.x,previousZ=g.player.z,priorTrafficHits=g.trafficHits,previousCheckpoint=checkpointMode?checkpointSnapshot(g).point:null
       pre=after=local=npc=signal=checkpoint=null;g.step(dt,raw);twin.step(dt,raw)
       const row=snapshot(g,i+1);assert.deepEqual(row,snapshot(twin,i+1),`${name}/${i+1} observation changed source`)
       const q=g.player
       if(westMode){assert.equal(g.trafficFlow.destroyed,0,`${name}/${i+1} actual timetable/parked traffic impact outside scope`);assert.equal(g.trafficFlow.serial,0,`${name}/${i+1} actual traffic pass reward outside scope`);assert.equal(twin.trafficFlow.destroyed,0);assert.equal(twin.trafficFlow.serial,0)}
       let reason=burn>0?'lineLock':q.ridge?'ridge':q.airborne?'flight':null,contact={ids:[],candidates:0,reason:null}
       if(!reason){assert(pre&&after);contact=sourceContacts(twin,pre,oldY,after);reason=contact.reason??(!streetMode&&g.streets.total>0?'street':null)}
       if(reason){blocked={tick:i+1,command:raw,reason,site:g.streets.audio?.id??null,sourceAirborne:q.airborne,sourceRidge:q.ridge,sourceStreetHits:g.streets.total,wallCandidates:contact.candidates,burn,wallIDs:contact.ids,sourceBankRate:q.dynamics.bankRate,sourceEndRate:q.dynamics.endRate};break}
       assert(qualified(q.x,q.z),`${name} left real admitted tiles`);assert.equal(q.airY,0);assert.equal(q.airV,0);assert.equal(g.traffic.length,0);assert.equal(q.dynamics.bankRate,0);assert.equal(q.dynamics.endRate,0)
       const resampled=support(drive.floorAt(q.x,q.z,q.altitude-q.kerbLift)),different=row.ground.y!==resampled.y||row.ground.gx!==resampled.gx||row.ground.gz!==resampled.gz||row.ground.kind!==resampled.kind||row.ground.id!==resampled.id
       if(streetMode){assert(local);assert.deepEqual(row.pose.body,local.after,`${name}/${i+1} later source body changes`);assert.equal(row.pose.yawRate,local.afterYawRate);assert.equal(local.before.x,after.player.x);assert.equal(local.before.z,after.player.z)}
       if(trafficMode){
         assert(npc&&local,`${name}/${i+1} absent actual traffic/StreetState stage`);assert.equal(npc.clock,g.time);assert.equal(g.trafficOffset,0)
         assert.equal(npc.previousX,previousX);assert.equal(npc.previousZ,previousZ)
         assert.equal(npc.input.invulnerable,row.wallHistory.invulnerable,`${name}/${i+1} traffic must observe actual post-wall invulnerability`)
         assert.deepEqual(npc.output.support,local.before,`${name}/${i+1} StreetState source post-traffic input`);assert.equal(npc.output.yawRate,local.yawRate)
         assert.equal(npc.output.closePasses,row.closePasses)
         if(greenMode){
           assert(signal);assert.equal(signal.clock,g.time);assert.equal(signal.warp,recoverMode?g.warps:start==='orbital'?0:1)
           const b=local.after;for(const k of ['x','z','v','azimuth','airborne'])assert.equal(signal.input[k],b[k],`${name}/${i+1} source post-street GreenStart ${k}`)
           assert.equal(signal.input.tank,npc.output.tank);assert.equal(signal.input.empty,npc.output.empty)
           for(const k of ['boost','brake'])assert.equal(signal.input[k],row.controls.assists[k])
           assert.equal(signal.input.reverse,row.pose.reverse);assert.deepEqual(signal.history,row.greenStartHistory)
           assert.equal(signal.tank,row.controls.assists.tank);assert.equal(signal.empty,row.controls.assists.empty)
         }else{
           assert.equal(npc.output.tank,row.controls.assists.tank,`${name}/${i+1} other source tank stage outside scope`);assert.equal(npc.output.empty,row.controls.assists.empty)
         }
         npc.outerComboReset=priorTrafficHits!==undefined&&g.hits!==priorTrafficHits
         assert.deepEqual({...npc.history,combo:npc.outerComboReset?0:npc.history.combo},row.trafficHistory,`${name}/${i+1} actual outer traffic combo reset only`);if(!greenMode)assert.equal(g.greenStart.count,0,`${name}/${i+1} other source green-start reward outside scope`)
       }
       let recoverySelection=null
       if(checkpointMode){
         assert(checkpoint);assert.deepEqual(checkpoint.history,row.checkpointHistory)
         assert.deepEqual(checkpoint.body,npc.input.support);assert.equal(checkpoint.station,row.pose.s)
         assert.equal(checkpoint.impact,row.wallHistory.impact);assert.deepEqual(checkpoint.ground,row.ground)
         const changed=JSON.stringify(previousCheckpoint)!==JSON.stringify(checkpoint.history.point)
         if(changed||i%80===0||i===n-1||[949,2407,202,1324].includes(i))recoverySelection=recovery.selection(g)
       }
       rows.push({command:raw,expected:row,wallIDs:contact.ids,resampled,different,preWall:{x:pre.player.x,z:pre.player.z,altitude:pre.player.altitude},
         ...(trafficMode?{trafficStage:npc}:{}),
         ...(greenMode?{greenStage:signal}:{}),
         ...(checkpointMode?{checkpointStage:checkpoint,recoverySelection}:{}),
         ...(streetMode?{streetIDs:local.ids,streetAttempts:local.attempts,preStreet:{support:local.before,yawRate:local.yawRate,airY:0}}:{})})
       applyRecover(i+1)
     }
     assert.equal(blocked?.reason??null,expect,`${name}: ${JSON.stringify(blocked)}`)
     if(recoverMode)assert.equal(recoveries.length,recoverAt.length,name+' missing actual recovery actions')
     traces.push({name,start,initial,rows,blocked,...(checkpointMode?{initialRecovery}:{}),...(recoverMode?{recoveries}:{})})
   }
   if(recoverMode){
     const signal=(n,l=948)=>({throttle:n<260||n>=l?1:0,nitro:n<260,brake:n>=260&&n<578?1:0})
     const pass=n=>({throttle:1,nitro:n<100}),wall=n=>({throttle:n<198?1:.25,nitro:n<100,steer:n>=198&&n<238?-1:0})
     const west=n=>({throttle:n<345?.55:0,brake:n>=345?.85:0})
     towerTrace('recover-orbital-stopped','orbital',780,n=>n<480?park(n):n<680?{throttle:.65}:{brake:.85},null,[480])
     towerTrace('recover-original-pass','trafficOncomingPass',498,n=>n<198?pass(n):n<398?{throttle:.65}:{},null,[198])
     towerTrace('recover-truck-patch','trafficWestTruck',585,n=>n<285?{throttle:.55}:n<435?{throttle:.45}:{brake:.85},null,[285])
     towerTrace('recover-west-reverse','trafficWestReverse',1625,n=>n<1325?west(n):n<1485?{throttle:.45}:{brake:.85},null,[1325])
     towerTrace('recover-wall-street','trafficOncomingPass',810,n=>n<510?wall(n):n<710?{throttle:.5}:{},null,[510])
     towerTrace('recover-green-cooldown','signalNorth',1250,n=>n<950?signal(n):n<1050?{throttle:.5}:{brake:.85},null,[950])
     towerTrace('recover-armed-across','recoverArmedAcross',2500,n=>n<1458?{}:n<2380?signal(n-1458):n<2407?{}:{throttle:1},null,[2380])
     towerTrace('recover-empty-tank','orbital',696,n=>n<396?{throttle:1,nitro:true}:n<576?{throttle:.55,nitro:true}:{},null,[396])
     towerTrace('recover-protected-tower','recoverTower',340,()=>({throttle:1}),null,[0])
     towerTrace('recover-expired-tower','recoverTower',421,n=>n<241?{}:{throttle:1},null,[0])
     towerTrace('recover-initial-twice','orbital',120,()=>({throttle:.45}),null,[0,0])
     towerTrace('recover-missing-gradient','checkpointUnsafeStop',0,()=>({}))
     towerTrace('recover-missing-center','checkpointEastOutside',0,()=>({}))
     towerTrace('recover-line-lock-refusal','orbital',2,()=>({throttle:1,brake:1}),'lineLock')
     towerTrace('recover-rounded-refusal','wallRounded',1,()=>({}),'rounded')
     towerTrace('recover-ridge-refusal','ridgeBoundary',20,()=>({throttle:.4}),'ridge')
     towerTrace('recover-flight-refusal','crestWitness',1,()=>({throttle:.5}),'flight')
     towerTrace('recover-mirror-zero','checkpointTieMirror',60,()=>({throttle:.45}),null,[0])
     const passAction=traces[1].recoveries[0];assert.equal(passAction.before.trafficHistory.serial,1);assert.equal(passAction.before.closePasses,1);assert.equal(passAction.before.trafficHistory.combo,1);assert.equal(passAction.after.closePasses,0);assert.equal(passAction.after.trafficHistory.serial,1);assert.equal(passAction.after.controls.assists.tank,.9419191919191935)
     const truck=traces[2].recoveries[0];assert.deepEqual(truck.before.patch.words,[0,0,1031621062,1039373085]);assert(truck.before.pose.body.kerbLift>0);assert.equal(truck.before.trafficHistory.destroyed,1);assert.equal(truck.before.streetHistory.total,1)
     const reverse=traces[3].recoveries[0];assert(reverse.before.pose.reverse);assert.equal(reverse.before.trafficHistory.destroyed,3);assert.equal(reverse.after.pose.reverse,false);assert.equal(traces[3].rows[1400].expected.trafficHistory.destroyed,4);assert(traces[3].rows[1400].expected.wallHistory.invulnerable>0)
     const collision=traces[4].recoveries[0];assert.equal(collision.before.wallHistory.gameHits,1);assert.equal(collision.before.wallHistory.hitArm,2.25);assert.equal(collision.before.wallHistory.hitSide,1);assert(collision.before.wallHistory.impact>0);assert.equal(collision.before.streetHistory.total,3)
     const cooldown=traces[5].recoveries[0];assert.equal(cooldown.before.greenStartHistory.count,1);assert.equal(cooldown.before.greenStartHistory.until,11.416666666666849)
     const armed=traces[6].recoveries[0];assert(armed.before.greenStartHistory.armed);assert.equal(armed.before.greenStartHistory.stop,120);assert.equal(armed.before.greenStartHistory.warp,1);assert.equal(armed.after.recoveryWarp,2)
     const rearm=traces[6].rows[2380].expected.greenStartHistory
     assert.equal(rearm.warp,2);assert.equal(rearm.armed,false);assert.equal(rearm.at,19.841666666666182);assert.equal(traces[6].rows[2407].expected.greenStartHistory.count,0)
     const empty=traces[7].recoveries[0];assert.equal(empty.before.controls.assists.tank,0);assert(empty.before.controls.assists.empty);assert(empty.after.controls.assists.empty);assert(traces[7].rows.slice(396).some(r=>!r.expected.controls.assists.empty))
     const shield=traces[8].rows;assert.deepEqual(shield[146].wallIDs,[477]);assert.equal(shield[146].expected.wallHistory.gameHits,0);assert.equal(shield[146].expected.wallHistory.invulnerable,.7750000000000044);assert.equal(shield[240].expected.wallHistory.invulnerable,0)
     const expired=traces[9].rows;assert.equal(expired[240].expected.wallHistory.invulnerable,0);assert.deepEqual(expired[387].wallIDs,[477]);assert.equal(expired[387].expected.wallHistory.gameHits,1)
     const repeated=traces[10].recoveries;assert.equal(repeated.length,2);assert.equal(repeated[0].after.recoveryWarp,1);assert.equal(repeated[1].after.recoveryWarp,2);assert.equal(repeated[1].after.pose.time,0)
     assert(traces[11].initialRecovery.queries.some(q=>q.refs.some(r=>r.id===152&&r.z<0)));assert.equal(traces[12].initialRecovery.queries[0].refs[0].id,172)
     const mirror=traces.at(-1).recoveries[0];assert(mirror.selection.point.negativeZeroX);assert(Object.is(mirror.after.pose.body.x,-0));assert(mirror.after.checkpointHistory.point.negativeZeroX)
     const all=traces.flatMap(t=>t.rows),actions=traces.flatMap(t=>t.recoveries)
     await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes:[],contactKinds:[],checkpointRamps:recovery.sourceRamps}))
     console.log('CITY_RECOVER_SOURCE',JSON.stringify({ticks:all.length,actions:actions.length,sourceProtectedWallTicks:shield.filter(r=>r.wallIDs.length&&r.expected.wallHistory.invulnerable>0).length,traces:traces.map(t=>[t.name,t.rows.length,t.recoveries.map(a=>a.tick),t.blocked?.reason??null])}))
   }else if(checkpointMode){
     const recipe=(n,l=948)=>({throttle:n<260||n>=l?1:0,nitro:n<260,brake:n>=260&&n<578?1:0})
     towerTrace('checkpoint-orbital-default','orbital',480,park)
     towerTrace('checkpoint-north-green','signalNorth',1180,n=>recipe(n))
     towerTrace('checkpoint-across-green','signalAcross',2578,n=>n<1458?{}:recipe(n-1458))
     towerTrace('checkpoint-west-traffic-loop','trafficWestReverse',1500,n=>({throttle:n<345?.55:0,brake:n>=345?.85:0}))
     towerTrace('checkpoint-traffic-combined','trafficCombined',230,()=>({throttle:.9847524982411414}))
     towerTrace('checkpoint-tower-graded','towerGraded',260,()=>({throttle:.65}))
     towerTrace('checkpoint-traffic-pass','trafficOncomingPass',230,n=>({throttle:1,nitro:n<100}))
     towerTrace('checkpoint-pass-wall-reset','trafficOncomingPass',520,n=>({throttle:n<198?1:.25,nitro:n<100,steer:n>=198&&n<238?-1:0}))
     towerTrace('checkpoint-actual-tie','checkpointTie',0,()=>({}))
     towerTrace('checkpoint-actual-mirror','checkpointTieMirror',0,()=>({}))
     towerTrace('checkpoint-actual-street-edge','checkpointStreetEdge',0,()=>({}))
     towerTrace('checkpoint-unsafe-stored-stop','checkpointUnsafeStop',0,()=>({}))
     towerTrace('checkpoint-outside-source-center','checkpointEastOutside',0,()=>({}))
     towerTrace('checkpoint-line-lock','orbital',2,()=>({throttle:1,brake:1}),'lineLock')
     towerTrace('checkpoint-rounded','wallRounded',1,()=>({}),'rounded')
     towerTrace('checkpoint-ridge','ridgeBoundary',20,()=>({throttle:.4}),'ridge')
     towerTrace('checkpoint-flight','crestWitness',1,()=>({throttle:.5}),'flight')
     const updates=t=>t.rows.flatMap((r,i)=>{
       const before=i?t.rows[i-1].expected.checkpointHistory.point:t.initial.checkpointHistory.point
       return JSON.stringify(before)!==JSON.stringify(r.expected.checkpointHistory.point)?[i+1]:[]
     })
     assert.equal(traces[0].initial.checkpointHistory.point,null)
     assert.deepEqual(traces[0].initialRecovery.point,{x:0,z:127,azimuth:0,s:null,negativeZeroX:false,negativeZeroZ:false,negativeZeroAzimuth:false,negativeZeroS:false})
     assert.deepEqual(updates(traces[0]),[52,231]);assert.deepEqual(updates(traces[1]),[220,327,1000,1174])
     assert.equal(traces[1].rows[949].expected.greenStartHistory.count,1);assert.equal(traces[2].rows[2407].expected.greenStartHistory.count,1)
     assert.equal(traces[8].initialRecovery.point.x,0);assert(traces[8].initialRecovery.ties>0)
     assert(traces[9].initialRecovery.point.negativeZeroX);assert.equal(traces[10].initial.checkpointHistory.point,null)
     const unsafe=traces[11].initialRecovery
     assert(traces[11].initial.checkpointHistory.point);assert.equal(unsafe.queries[0].reason,'solid');assert.equal(unsafe.point.z,0);assert(unsafe.queries.some(q=>q.refs.some(r=>r.z<0&&r.kind==='gradient'&&r.id===152)))
     const outside=traces[12].initialRecovery
     assert.equal(outside.queries[0].x,120);assert.equal(outside.queries[0].refs[0].id,172);assert.equal(outside.point.x,120)
     const combined=traces[4].initialRecovery
     assert.equal(combined.point.z,0);assert(combined.queries.some(q=>q.refs.some(r=>r.z<0&&r.id===152)))
     const all=traces.flatMap(t=>t.rows),selections=traces.flatMap(t=>[t.initialRecovery,...t.rows.map(r=>r.recoverySelection).filter(Boolean)])
     await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes:[],contactKinds:[],checkpointRamps:recovery.sourceRamps}))
     console.log('CITY_CHECKPOINT_SOURCE',JSON.stringify({ticks:all.length,updates:traces.map(t=>[t.name,updates(t)]),selections:selections.length,sourceSafetyQueries:selections.reduce((n,r)=>n+r.queries.length,0),traces:traces.map(t=>[t.name,t.rows.length,t.blocked?.reason??null])}))
   }else if(greenMode){
     const recipe=(n,l=948)=>({throttle:n<260||n>=l?1:0,nitro:n<260,brake:n>=260&&n<578?1:0})
     towerTrace('green-north-reward','signalNorth',1180,n=>recipe(n))
     towerTrace('green-early-launch','signalNorth',1120,n=>recipe(n,943))
     towerTrace('green-late-launch','signalNorth',1145,n=>recipe(n,1045))
     towerTrace('green-across-reward','signalAcross',2578,n=>n<1458?{}:recipe(n-1458))
     towerTrace('green-policy-actual-traffic-reward','trafficOncomingPass',230,n=>({throttle:1,nitro:n<100}))
     towerTrace('green-policy-actual-traffic-street','trafficCombined',230,()=>({throttle:.9847524982411414}))
     towerTrace('green-archive-line-lock','orbital',2,()=>({throttle:1,brake:1}),'lineLock')
     towerTrace('green-archive-rounded','wallRounded',1,()=>({}),'rounded')
     towerTrace('green-archive-ridge','ridgeBoundary',20,()=>({throttle:.4}),'ridge')
     towerTrace('green-archive-flight','crestWitness',1,()=>({throttle:.5}),'flight')
     const north=traces[0].rows,across=traces[3].rows,early=traces[1].rows,late=traces[2].rows
     assert.equal(north[576].expected.greenStartHistory.stop,120);assert(north[617].expected.greenStartHistory.armed);assert.equal(north[949].greenStage.input.tank,.7267676767676668)
     assert.equal(north[949].expected.greenStartHistory.count,1);assert.equal(north[949].expected.controls.assists.tank,.8867676767676669);assert.equal(north[949].expected.greenStartHistory.until,11.416666666666849)
     assert.equal(north[950].expected.controls.assists.tank,.8873232323232224)
     assert.equal(early[944].expected.greenStartHistory.stop,null);assert.equal(early.at(-1).expected.greenStartHistory.count,0)
     assert.equal(late[1041].expected.greenStartHistory.stop,null);assert.equal(late.at(-1).expected.greenStartHistory.count,0)
     assert.equal(across[2407].expected.greenStartHistory.count,1);assert(across[2407].expected.greenStartHistory.across);assert.equal(across[2407].expected.controls.assists.tank,.8867676767676669)
     assert.equal(traces[4].rows[197].greenStage.input.tank,.9419191919191935);assert.equal(traces[4].rows[197].expected.greenStartHistory.count,0)
     assert.equal(traces[5].rows[202].expected.trafficHistory.destroyed,3);assert.deepEqual(traces[5].rows[202].streetIDs,[11294]);assert.equal(traces[5].rows[202].greenStage.input.v,traces[5].rows[202].expected.pose.body.v)
     const direct=witnesses(await load('city/signals')),all=traces.flatMap(t=>t.rows)
     await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes:[],contactKinds:[],greenWitnesses:direct}))
     console.log('CITY_GREEN_START_SOURCE',JSON.stringify({ticks:all.length,rewards:traces.reduce((a,t)=>a+(t.rows.at(-1)?.expected.greenStartHistory.count??0),0),direct:direct.traces.reduce((a,t)=>a+t.rows.length,0),phases:direct.phases.length,traces:traces.map(t=>[t.name,t.rows.length,t.blocked?.reason??null])}))
   }else if(trafficMode){
     const route=n=>({throttle:n<345?.55:0,brake:n>=345?.85:0})
     towerTrace('traffic-truck209-and-two-props','trafficWestTruck',1500,route)
     towerTrace('traffic-west-multiple-reverse','trafficWestReverse',1500,route)
     towerTrace('traffic-nitro-oncoming-reward','trafficOncomingPass',230,n=>({throttle:1,nitro:n<100}))
     towerTrace('traffic-same-direction-reward','trafficSameDirectionPass',320,()=>({throttle:1}))
     towerTrace('traffic-parked321','trafficParked',200,()=>({throttle:.65}))
     towerTrace('traffic-parked320-bollard11294','trafficCombined',230,()=>({throttle:.9847524982411414}))
     towerTrace('traffic-policy-original-tower428','towerGraded',260,()=>({throttle:.65}))
     towerTrace('traffic-pass-then-wall-reset','trafficOncomingPass',520,n=>({throttle:n<198?1:.25,nitro:n<100,steer:n>=198&&n<238?-1:0}))
     towerTrace('traffic-archive-line-lock','orbital',2,()=>({throttle:1,brake:1}),'lineLock')
     towerTrace('traffic-archive-rounded','wallRounded',1,()=>({}),'rounded')
     towerTrace('traffic-archive-ridge','ridgeBoundary',20,()=>({throttle:.4}),'ridge')
     towerTrace('traffic-archive-flight','crestWitness',1,()=>({throttle:.5}),'flight')
     const truck=traces[0].rows[284];assert.equal(truck.expected.trafficHistory.bursts[0].id,209);assert.equal(truck.expected.pose.body.roadPulse,2);assert.equal(truck.expected.pose.body.roadKick,-.9636961917112976);assert(truck.expected.pose.body.kerbLift>0)
     const loop=traces[1].rows;assert.equal(loop[257].expected.trafficHistory.bursts[0].id,209);assert.equal(loop[1212].expected.trafficHistory.bursts.at(-1).id,198);assert.equal(loop[1296].expected.trafficHistory.bursts.at(-1).id,201)
     const pass=traces[2].rows[197];assert.equal(pass.expected.trafficHistory.serial,1);assert.equal(pass.expected.trafficHistory.reward,14);assert.equal(pass.trafficStage.input.tank,.8019191919191935);assert.equal(pass.trafficStage.output.tank,.9419191919191935);assert.equal(pass.expected.controls.assists.tank,.9419191919191935)
     assert.equal(traces[3].rows[281].expected.trafficHistory.serial,1);assert.equal(traces[4].rows[135].expected.trafficHistory.bursts.at(-1).id,321)
     const combo=traces[5].rows[202];assert.equal(traces[5].rows[201].expected.trafficHistory.destroyed,2);assert.equal(traces[5].rows[201].expected.streetHistory.total,0);assert.equal(combo.expected.trafficHistory.destroyed,3);assert.equal(combo.expected.trafficHistory.bursts.at(-1).id,320);assert.deepEqual(combo.streetIDs,[11294]);assert.equal(combo.expected.streetHistory.total,1)
     assert.equal(combo.trafficStage.input.support.v,combo.trafficStage.output.support.v);assert(combo.expected.pose.body.v<combo.trafficStage.output.support.v)
     const reset=traces[7].rows[508],beforeReset=traces[7].rows[507];assert.equal(beforeReset.expected.trafficHistory.combo,1);assert.equal(reset.trafficStage.history.combo,1);assert(reset.trafficStage.outerComboReset);assert.equal(reset.expected.trafficHistory.combo,0);assert.equal(reset.expected.trafficHistory.reward,14);assert.equal(reset.expected.trafficHistory.until,8.149999999999997);assert.equal(reset.expected.trafficHistory.serial,1);assert.equal(reset.expected.source.hits,1);assert.equal(reset.expected.trafficHistory.destroyed,0)
     const all=traces.flatMap(t=>t.rows),hits=traces.reduce((n,t)=>n+(t.rows.at(-1)?.expected.trafficHistory.destroyed??0),0),passes=traces.reduce((n,t)=>n+(t.rows.at(-1)?.expected.closePasses??0),0),knocks=all.reduce((n,r)=>n+r.streetIDs.length,0)
     await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes:[],contactKinds:[]}))
     console.log('CITY_TRAFFIC_SESSION_SOURCE',JSON.stringify({ticks:all.length,hits,passes,knocks,traces:traces.map(t=>[t.name,t.rows.length,t.blocked?.reason??null])}))
   }else if(westMode){
     const route=duration=>n=>({throttle:n<duration?.55:0,brake:n>=duration?.85:0})
     towerTrace('west-north-cross','westNorthCross',1361,route(300))
     towerTrace('west-south-curb-contacts','westSouthCross',1596,route(345))
     towerTrace('west-four-way-crossroads','westCrossroads',1362,route(300))
     towerTrace('west-tower427-impact','westNorthTower',260,()=>({throttle:.65}))
     towerTrace('west-tower473-impact','westSouthTower',260,()=>({throttle:.65}))
     towerTrace('west-archive-line-lock-refusal','orbital',2,()=>({throttle:1,brake:1}),'lineLock')
     const [curbs,climbs,trails]=await Promise.all(['city/curbs','city/climbs','city/trails'].map(load))
     for(const id of [169,187]){
       const t=blocks.chunks[id];assert.equal(curbs.paved(t.x,t.z),true);assert.equal(climbs.gateTile(t.x,t.z),undefined);assert.equal(trails.trailAt(t.x,t.z),null)
       // Actual new west block centres and sampled interiors are neither
       // hairpin, dirt trail, pool, ridge gate, nor ramp.
       for(let i=0;i<120;i+=3)for(let j=0;j<120;j+=3){const x=t.x-60+i,z=t.z-60+j;assert.equal(trails.trailAt(x,z),null);assert.equal(atlas.street(x,z),Math.min(Math.abs(x-120*Math.round(x/120)),Math.abs(z-120*Math.round(z/120))))}
     }
     const probes=[]
     for(const id of [169,187]){const t=blocks.chunks[id]
       for(let i=2;i<119;i+=3)for(let j=2;j<119;j+=3){const x=t.x-60+i,z=t.z-60+j,base=atlas.elevation(x,z)
         for(const altitude of [base,100])probes.push({x,z,altitude,floor:support(drive.floorAt(x,z,altitude)),curb:curbs.curbHeight(x,z)})
       }
       for(const tower of t.solids){const x=tower.x,z=tower.z,altitude=tower.top;probes.push({x,z,altitude,floor:support(drive.floorAt(x,z,altitude)),curb:curbs.curbHeight(x,z)})}
     }
     const all=traces.flatMap(t=>t.rows),knocks=all.reduce((n,r)=>n+r.streetIDs.length,0),wallsFound=[...new Set(all.flatMap(r=>r.wallIDs))]
     for(const t of traces.slice(0,3)){const tiles=t.rows.map(r=>blocks.chunkIndex(r.expected.pose.body.x,r.expected.pose.body.z));assert(tiles.includes(t.start==='westSouthCross'?187:169));assert([170,188].includes(tiles.at(-1)),t.name+' returns old tile '+tiles.at(-1));if(t.start==='westCrossroads')assert([169,170,187,188].every(id=>tiles.includes(id)),t.name+' crosses all four actual tiles');assert(t.rows.some(r=>r.expected.pose.reverse))}
     assert(wallsFound.includes(427)&&wallsFound.includes(473));assert(knocks>=5)
     // Preserve the actual discovered excluded counterexample. An empty
     // game.traffic array is NOT a witness of no TrafficPasses effects.
     const excluded=city({x:-85,z:105,azimuth:-Math.PI/2});let trafficBoundary=null
     for(let i=0;i<345;i++){excluded.step(dt,command(route(345)(i)));if(excluded.trafficFlow.destroyed){trafficBoundary={tick:i+1,destroyed:excluded.trafficFlow.destroyed,reward:excluded.trafficFlow.serial,trafficArray:excluded.traffic.length,roadPulse:excluded.player.roadPulse,roadSound:excluded.player.roadSound,x:excluded.player.x,z:excluded.player.z,roadKick:excluded.player.roadKick};break}}
     assert.equal(trafficBoundary.tick,285);assert.equal(trafficBoundary.destroyed,1);assert.equal(trafficBoundary.trafficArray,0);assert.equal(trafficBoundary.roadSound,false)
     console.log('CITY_UNPORTED_TRAFFIC_BOUNDARY',JSON.stringify(trafficBoundary))
     await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes:[],contactKinds:[],westProbes:probes,trafficBoundary}))
     console.log(`${all.length} actual source west feedback ticks, ${knocks} real street knocks, wall IDs ${wallsFound}, ${all.filter(r=>r.wallIDs.length).length} wall projections, ${probes.length} actual floor/curb samples`)
   }else if(streetMode){
     // Actual raw throttle, brake, stationary handbrake, then reverse;
     // the source site lifetime elapses at the real fixed-step clock.
     const expire=n=>n<90?{throttle:.65}:n<120?{brake:.95}:n<2110?{handbrake:1}:{brake:.7}
     towerTrace('local-lamp6033','streetBoundary',120,()=>({throttle:.4,steer:.08}))
     towerTrace('local-palm6559-expiry','streetPalm',2350,expire)
     towerTrace('local-table45-expiry','streetTable',2350,expire)
     towerTrace('local-signal11252','streetSignal',160,()=>({throttle:.65}))
     towerTrace('local-fountain9993-expiry','streetFountain',2350,expire)
     towerTrace('local-railing9817','streetRailing',150,()=>({throttle:.65}))
     towerTrace('local-tower474-board3529','streetWallBoard',90,()=>({throttle:.65}))
     towerTrace('local-tower474-lamp6100','streetWallLamp',140,()=>({throttle:.65}))
     towerTrace('local-graded-wall-curb','towerGraded',260,()=>({throttle:.65}))
     towerTrace('local-unobstructed-seam','orbital',480,park)
     towerTrace('local-ordered-multi3102-3103','streetMulti',100,()=>({throttle:.65}))
     towerTrace('local-rounded-refusal','wallRounded',1,()=>({}),'rounded')
     towerTrace('local-multiple-refusal','wallMultiple',1,()=>({}),'multiple')
     towerTrace('local-actual-tip-refusal','wallTip',1,()=>({}),'tip')
     towerTrace('local-other-collider-refusal','wallCollider',1,()=>({}),'collider')
     towerTrace('local-ridge-refusal','ridgeBoundary',20,()=>({throttle:.4}),'ridge')
     towerTrace('local-flight-refusal','crestWitness',1,()=>({throttle:.5}),'flight')
     towerTrace('local-line-lock-refusal','orbital',2,()=>({throttle:1,brake:1}),'lineLock')
     towerTrace('local-after-combined-line-lock','streetWallLamp',112,n=>n<111?{throttle:.65}:{throttle:1,brake:1},'lineLock')
     for(const [index,id,tick,again] of [[0,6033,24,0],[1,6559,85,2208],[2,45,62,2207],[3,11252,79,0],[4,9993,35,2207],[5,9817,80,0],[6,3529,26,0],[7,6100,111,0]]){
       const trace=traces[index];assert(trace.rows[tick-1].streetIDs.includes(id),`${trace.name} actual source contact tick`)
       if(again){assert(trace.rows[again-1].streetIDs.includes(id));assert(trace.rows[again-1].expected.pose.time-trace.rows[tick-1].expected.pose.time>=16.58);assert(trace.rows[again-1].expected.pose.reverse)}
     }
     assert.deepEqual(traces[6].rows[25].wallIDs,[474]);assert.deepEqual(traces[7].rows[110].wallIDs,[474])
     assert.deepEqual(traces[10].rows[21].streetIDs,[3102,3103]);assert(traces[10].rows[21].expected.pose.body.v<1.6)
     const all=traces.flatMap(t=>t.rows),knocks=all.reduce((n,r)=>n+r.streetIDs.length,0),suppressed=all.reduce((n,r)=>n+r.streetAttempts.length-r.streetIDs.length,0)
     assert(knocks>=13&&suppressed>100&&all.some(r=>r.streetIDs.length&&r.wallIDs.length&&r.different))
     await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes:[],contactKinds:[]}))
     console.log(`${all.length} actual raw City.step source ticks, ${knocks} real local street knocks, ${suppressed} actual live-site suppressions, ${all.filter(r=>r.streetIDs.length&&r.wallIDs.length).length} same-tick wall/street, ${all.filter(r=>r.different).length} selected vs corrected floor differences`)
     console.log(traces.map(t=>t.name+':'+t.rows.length+(t.blocked?'→'+t.blocked.reason+'/'+t.blocked.tick:'')).join(', '))
   }else{
   const repeat=n=>({throttle:n<185||n>=400?.8:0,brake:n>=185&&n<400?.95:0})
   towerTrace('tower-east-repeat','towerEast',800,repeat)
   towerTrace('tower-north-repeat','towerNorth',860,repeat)
   towerTrace('tower-west','towerWest',420,()=>({throttle:.65}))
   towerTrace('tower-south','towerSouth',420,()=>({throttle:.65}))
   towerTrace('tower-graded-selected-floor','towerGraded',260,()=>({throttle:.65}))
   towerTrace('tower-policy-unobstructed-seam','orbital',480,park)
   towerTrace('tower-policy-curb','gradedCurb',220,()=>({throttle:.4,steer:.08}))
   towerTrace('tower-rounded-refusal','wallRounded',1,()=>({}),'rounded')
   towerTrace('tower-multiple-refusal','wallMultiple',1,()=>({}),'multiple')
   towerTrace('tower-actual-tip-refusal','wallTip',1,()=>({}),'tip')
   towerTrace('tower-other-collider-refusal','wallCollider',1,()=>({}),'collider')
   towerTrace('tower-street-refusal','streetBoundary',100,()=>({throttle:.4,steer:.08}),'street')
   towerTrace('tower-ridge-refusal','ridgeBoundary',20,()=>({throttle:.4}),'ridge')
   towerTrace('tower-flight-refusal','crestWitness',1,()=>({throttle:.5}),'flight')
   towerTrace('tower-line-lock-refusal','orbital',2,()=>({throttle:1,brake:1}),'lineLock')
   const graded=traces[4].rows[103];assert(graded.different&&graded.wallIDs[0]===428);assert.equal(graded.expected.ground.y,2.5909428527690563);assert.equal(graded.resampled.y,2.597076504115358)
   assert(traces[0].rows[122].expected.wallHistory.gameHits===1&&traces[0].rows[660].expected.wallHistory.gameHits===2)
   assert(traces[1].rows[130].expected.wallHistory.gameHits===1&&traces[1].rows[679].expected.wallHistory.gameHits===2)
   await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes:[],contactKinds:[]}))
   console.log(`${traces.reduce((n,t)=>n+t.rows.length,0)} raw source feedback ticks, ${traces.reduce((n,t)=>n+t.rows.filter(r=>r.wallIDs.length).length,0)} actual source wall projections, ${traces.reduce((n,t)=>n+t.rows.filter(r=>r.different).length,0)} selected-floor differences`)
   console.log(traces.map(t=>t.name+':'+t.rows.length+(t.blocked?'→'+t.blocked.reason+'/'+t.blocked.tick:'')).join(', '))
   }
 }else{
 trace('orbital-cross-park','orbital',480,park)
 trace('orbital-nitro-upshifts','orbital',420,n=>({throttle:1,nitro:true,brake:n>=405&&n<412?.65:0}))
 trace('orbital-turn-nitro','orbital',260,n=>({throttle:.65,nitro:n>=100&&n<220,steer:n>=35&&n<85?.10:n>=100&&n<155?-.08:0}))
 trace('east-seam','eastSeam',400,n=>({throttle:n<240?.65:0,brake:n>240?.9:0,steer:n>=35&&n<85?.10:n>=100&&n<155?-.08:0}))
 trace('actual-reverse','orbital',300,n=>({brake:n<135?.7:0,steer:n>=70&&n<110?.13:0,throttle:n>=145&&n<200?.5:0}))
 trace('actual-reverse-nitro','orbital',113,n=>({brake:.7,steer:n>=70&&n<110?.13:0,nitro:n===112}))
 trace('curb-falling-edge','curbApproach',220,()=>({throttle:.4}))
 trace('real-graded-curb','gradedCurb',220,()=>({throttle:.4,steer:.08}))
 trace('actual-street-contact','streetBoundary',100,()=>({throttle:.4,steer:.08}),'street')
 trace('actual-wall-boundary','wallBoundary',1,()=>({throttle:.4}),'wall')
 trace('actual-ridge-boundary','ridgeBoundary',20,()=>({throttle:.4}),'ridge')
 trace('actual-crest-boundary','crestWitness',1,()=>({throttle:.5}),'flight')
 trace('actual-line-lock','orbital',2,()=>({throttle:1,brake:1}),'lineLock')
 assert.equal(traces[0].rows.at(-1).expected.pose.body.v,0);assert(traces[0].rows.some(r=>r.expected.pose.body.z<120));assert(traces[1].rows.some(r=>r.expected.controls.drivetrain.gear===3))
 assert(traces[4].rows.some(r=>r.expected.pose.reverse&&r.expected.pose.body.mz>0));assert(traces[6].rows.some(r=>r.expected.pose.body.kerbLift>0));assert.equal(traces[6].rows.at(-1).expected.pose.body.kerbLift,0)
 assert(traces[7].rows.some(r=>Math.abs(r.expected.ground.gx)+Math.abs(r.expected.ground.gz)>.01));assert.equal(traces[7].rows.at(-1).expected.pose.body.kerbLift,0)
 assert.equal(traces[8].blocked.tick,24);assert.equal(traces[8].blocked.site,6033)
 // Actual source footprint negative query probes over all admitted
 // immutable street records. This is separate from the closed trajectories.
 const fixture=JSON.parse(await readFile(fileURLToPath(new URL('../../fixtures/HeliosOrbitalTiles.json',import.meta.url))))
 assert.equal(fixture.sourceRevision,pin)
 function sourceTouch(x,z,altitude,v,azimuth){
   if(v<1.6)return null
   const f=Math.sin(azimuth),c=Math.cos(azimuth),reach=1.41+Math.min(.65,v*dt*.5)
   for(const o of streetPlan.contactsAt(x,z)){
     if(o.kind==='post')continue
     const dx=atlas.wrap(o.x-x),dz=atlas.wrap(o.z-z),range=footprints.streetQueryRange(o.kind)
     if(Math.abs(dx)>range||Math.abs(dz)>range||altitude>o.y+o.h||altitude+1.1<o.y)continue
     if(footprints.streetTouches(o,dx,dz,f,c,reach))return o
   }
   return null
 }
 const probes=[],kinds=new Set();let seed=0x9bfe6a45
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
 function probe(x,z,altitude,v,azimuth){if(!qualified(x,z))return;const o=sourceTouch(x,z,altitude,v,azimuth);if(o)kinds.add(o.kind);probes.push({x,z,altitude,v,azimuth,id:o?.id??null})}
 for(const row of fixture.streetRecords){const o=streetPlan.sites[row.id];assert.equal(o.kind,row.kind);assert.equal(o.x,row.x);assert.equal(o.z,row.z)
   for(const v of [1.5999999999,1.6,1.6000000001,26,120])for(const a of [0,Math.PI/4,-Math.PI/2])probe(o.x,o.z,o.y,v,a)
   // Exact source prefilter edges and random actual footprint rotations.
   for(const a of [0,.5,Math.PI/4,Math.PI/2])for(const d of [1.4,2.06,5,5.31]){
      probe(o.x+d*Math.cos(a),o.z+d*Math.sin(a),o.y,156,a);probe(o.x-d*Math.cos(a),o.z-d*Math.sin(a),o.y,24,a)
   }
   probe(o.x,o.z,o.y+o.h,10,.4);probe(o.x,o.z,o.y+o.h+1e-10,10,.4);probe(o.x,o.z,o.y-1.1,10,.4);probe(o.x,o.z,o.y-1.1-1e-10,10,.4)
   for(let n=0;n<16;n++){const a=(rnd()*2-1)*Math.PI;probe(o.x+(rnd()*2-1)*5.31,o.z+(rnd()*2-1)*5.31,o.y+(rnd()-.5)*3,1.6+rnd()*150,a)}
 }
 assert(probes.some(p=>p.id===6033)&&probes.some(p=>p.id===null));for(const kind of ['fountain','pot','table','railing','lamp'])assert(kinds.has(kind),kind)
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes,contactKinds:[...kinds].sort()}))
 console.log(`${probes.length} actual original street-footprint probes, ${kinds.size} first-contact kinds`)
 console.log(`${traces.reduce((n,t)=>n+t.rows.length,0)} committed actual unobserved City.step source ticks, ${traces.filter(t=>t.blocked).length} source boundaries`)
 console.log(traces.map(t=>t.name+':'+t.rows.length+(t.blocked?'→'+t.blocked.reason+'/'+t.blocked.tick:'')).join(', '))
 }
}finally{await rm(work,{recursive:true,force:true})}
