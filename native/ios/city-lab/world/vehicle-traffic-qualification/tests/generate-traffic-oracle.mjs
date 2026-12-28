// Actual bundled fictional City TrafficPasses, not reconstructed NPCs.
// Export only source-derived physical data; no art, media or remote state.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const registryOut=process.argv[2],oracleOut=process.argv[3];assert(registryOut&&oracleOut&&process.argv.length===4)
const work=await mkdtemp(join(tmpdir(),'city-traffic-pin-')),paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(work,'src',name+'.js')).href)
const sha=data=>createHash('sha256').update(data).digest('hex')
try{
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths);execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [signals,traffic,parked,atlas,drive,conditions,blocks]=await Promise.all(['city/signals','city/traffic','city/parked','city/atlas','city/drive','conditions','city/blocks'].map(load))
 const {fleet,corridors}=signals.timetable()
 assert.equal(fleet.length,288);assert.equal(parked.parked.length,63);assert.equal(parked.slots.length,10)
 const registry={schema:1,sourceRevision:pin,sourceTree:tree,world:2160,period:signals.period,parkedWidth:parked.parkedWidth,parkedLength:parked.parkedLength,
   fleet,roads:[...corridors].map(([x,rows])=>({x,rows:rows.map(r=>({x:r.x,ids:r.cars.map(c=>c.id)}))})),
   parked:parked.parked.map(({id,x,y,z,angle,side})=>({id,x,y,z,angle,side})),slots:parked.slots.map(({m,cars})=>({x:m.x,z:m.z,ids:cars.map(c=>c.id)}))}
 const bytes=Buffer.from(JSON.stringify(registry)+'\n');await writeFile(registryOut,bytes)
 console.log('CITY_TRAFFIC_REGISTRY',JSON.stringify({bytes:bytes.length,sha256:sha(bytes),fleet:fleet.length,parked:parked.parked.length,slots:parked.slots.length,fastest:Math.max(...fleet.map(c=>Math.abs(c.speed)))}))
 const dt=1/120
 const lane=(car,time)=>({id:car.id,time,position:signals.lanePosition(car,time),speed:signals.laneSpeed(car,time),negativeZeroSpeed:Object.is(signals.laneSpeed(car,time),-0)})
 const lanes=[]
 for(const c of fleet){for(const t of [0,.001,2.375,18.6,1000,12345.25,c.phase-.001,c.phase,c.phase+.001,c.phase+c.launch-.000001,c.phase+c.launch,c.phase+c.end-c.brake,c.phase+c.end,c.phase+c.leg-.000001,c.phase+c.leg])lanes.push(lane(c,t))}
 // Source direct exact scan and actual short cached contact window must
 // agree in timetable order over a moving, wrapping independent route.
 let n=0,rngState=0xb1cd24e5
 const rng=()=>{rngState=(Math.imul(rngState,1664525)+1013904223)>>>0;return rngState/2**32}
 const windows=[],cache=new traffic.TrafficContactWindow()
 const collect=(dst)=>(car,at,gap,speed)=>dst.push({id:car.id,at,gap,speed,negativeZeroSpeed:Object.is(speed,-0)})
 for(const road of registry.roads){for(let i=0;i<500;i++){
   const time=n++*dt,p={x:atlas.wrap(road.x+Math.sin(i*.027)*21),z:atlas.wrap(1040+i*.84+Math.sin(i*.02)*9)}
   const exact=[],cached=[];traffic.visitTraffic(p,time,16,collect(exact));cache.visit(p,time,collect(cached));assert.deepEqual(cached,exact)
   windows.push({p,time,expected:exact,cache:{time:cache.time,x:cache.x,z:cache.z,ids:cache.cars.map(c=>c.id)}})
 }}
 // The actual source current body schema is decomposed into its unchanged
 // post-wheel channels and traffic-specific invulnerability/tank/counter.
 const support=p=>({x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,v:p.v,vx:p.vx,azimuth:p.azimuth,airborne:p.airborne,loose:p.loose,kerbLift:p.kerbLift,
   heaveRate:p.dynamics.heaveRate,deflection:p.dynamics.deflection,strut:p.strut,strutRate:p.strutRate,pitchRate:p.pitchRate,rollRate:p.rollRate,
   roadPulse:p.roadPulse,roadKick:p.roadKick,roadSide:p.roadSide,roadSound:p.roadSound})
 const body=p=>({support:support(p),invulnerable:p.invulnerable,tank:p.tank,empty:p.empty,closePasses:p.closePasses,yawRate:p.dynamics.yawRate})
 const sparse=(a,base)=>Array.from(a,(value,id)=>({id,value})).filter(x=>x.value!==base)
 const snapshot=f=>({clock:f.clock,combo:f.combo,until:f.until,reward:f.reward,serial:f.serial,destroyed:f.destroyed,bursts:f.bursts.map(b=>({...b,negativeZeroSpeed:Object.is(b.speed,-0)})),
   last:sparse(f.last,-100),hiddenUntil:sparse(f.hiddenUntil,0),parkedUntil:sparse(f.parkedUntil,0),cache:{time:f.contacts.time,x:f.contacts.x,z:f.contacts.z,ids:f.contacts.cars.map(c=>c.id)}})
 const signed=p=>({roadKick:Object.is(p.roadKick,-0),roadSide:Object.is(p.roadSide,-0),rollRate:Object.is(p.rollRate,-0),pitchRate:Object.is(p.pitchRate,-0),heaveRate:Object.is(p.dynamics.heaveRate,-0)})
 const local=(start)=>{const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');assert(g.travel('orbital',0,start));return g}
 // Independent source City.step receives only its actual raw controls.
 // Observe TrafficPasses.update on a twin, and prove that the observer has
 // not changed the source's actual body/traffic state or any other stage.
 const traces=[]
 function trace(name,start,length,recipe){const g=local(start),twin=local(start),rows=[];let event
   const update=twin.trafficFlow.update
   twin.trafficFlow.update=function(game,x,z,step){
     assert.equal(step,dt);const before=body(game.player)
     event={input:before,previousX:x,previousZ:z,clock:this.clock}
     update.call(this,game,x,z,step)
     event.output=body(game.player);event.signed=signed(game.player);event.history=snapshot(this)
   }
   for(let i=0;i<length;i++){
     const raw={steer:0,throttle:0,brake:0,handbrake:0,nitro:false,...recipe(i)}
     event=null;g.step(dt,raw);twin.step(dt,raw)
     assert.deepEqual(body(twin.player),body(g.player));assert.deepEqual(snapshot(twin.trafficFlow),snapshot(g.trafficFlow));assert.equal(twin.player.s,g.player.s);assert.equal(twin.hits,g.hits);assert.deepEqual(twin.ground,g.ground)
     assert(event,`${name}/${i+1} absent actual traffic step`);assert.equal(event.clock,g.time);assert.equal(g.trafficOffset,0)
     assert(!event.input.support.airborne&&!g.player.ridge&&!g.player.prototype&&!g.player.loose,`${name}/${i+1} outside stock ground scope`)
     assert([169,170,171,187,188,189].includes(blocks.chunkIndex(event.input.support.x,event.input.support.z)))
     rows.push({...event,raw})
   }
   traces.push({name,rows});return rows
 }
 const west=trace('actual-excluded-west-truck209',{x:-85,z:105,azimuth:-Math.PI/2},350,()=>({throttle:.55}))
 assert.equal(west[283].history.destroyed,0);assert.equal(west[284].history.destroyed,1);assert.equal(west[284].history.bursts[0].id,209);assert.equal(west[284].output.support.roadKick,-.9636961917112976)
 assert.equal(west[284].output.support.roadPulse,2);assert.equal(west[284].output.support.roadSound,false)
 const loop=trace('actual-west-out-reverse-multiple',{x:-85,z:112,azimuth:-Math.PI/2},1500,n=>({throttle:n<345?.55:0,brake:n>=345?.85:0}))
 assert.equal(loop[257].history.bursts[0].id,209);assert.equal(loop[1212].history.bursts.at(-1).id,198);assert.equal(loop[1296].history.bursts.at(-1).id,201)
 const pass=trace('actual-oncoming-pass',{x:-110.5,z:100,azimuth:Math.PI},230,()=>({throttle:1}))
 assert.equal(pass[198].history.serial,1);assert.equal(pass[198].history.reward,14);assert.equal(pass[198].history.destroyed,0)
 const direct=trace('actual-same-direction-pass',{x:-110.5,z:150,azimuth:0},320,()=>({throttle:1}))
 assert.equal(direct[281].history.serial,1);assert.equal(direct[281].history.reward,14)
 const park=trace('actual-parked-impact',{x:-40,z:42,azimuth:0},200,()=>({throttle:.65}))
 assert.equal(park[135].history.bursts.at(-1).id,321)
 // The direct component corpus exercises the actual source geometry and
 // independent source lifecycle clocks with synthetic body samples. Those
 // are not asserted to be uninterrupted vehicle driving trajectories.
 function sample(x,z,a,v,altitude=atlas.elevation(x,z)){return {x,z,altitude,mx:Math.sin(a)*v,mz:-Math.cos(a)*v,v,vx:0,azimuth:a,airborne:false,loose:0,kerbLift:0,dynamics:{heaveRate:0,deflection:0,yawRate:0},strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false,invulnerable:0,tank:.1,empty:true,closePasses:0}}
 function fixture(name,inputs){const f=new traffic.TrafficPasses(),rows=[];let ch=null
   for(const r of inputs){const p=r.p;f.clock=r.clock;const input=body(p);f.update({player:p},r.previousX,r.previousZ,dt);rows.push({input,previousX:r.previousX,previousZ:r.previousZ,clock:r.clock,output:body(p),signed:signed(p),history:snapshot(f)})}
   traces.push({name,rows});return rows
 }
 const pc=parked.parked[33], parkedID=288+pc.id
 // Discover the actual oriented entering boundary via the source stage,
 // with a guaranteed prior non-overlap; use that same real shape and clock.
 let witness=null
 for(let n=0;n<2000&&!witness;n++){
   const x=pc.x+(rng()-.5)*8,z=pc.z+(rng()-.5)*9,a=(rng()-.5)*2*Math.PI,v=8+rng()*20,dx=Math.sin(a)*1.5,dz=-Math.cos(a)*1.5,p=sample(x,z,a,v,pc.y)
   const f=new traffic.TrafficPasses();f.clock=.2;f.update({player:p},x-dx,z-dz,dt)
   if(f.bursts.some(b=>b.id===parkedID)&&f.destroyed===1)witness={x,z,a,v,dx,dz}
 }
 assert(witness)
 const q=witness,enter=(t,v=q.v)=>({p:sample(q.x,q.z,q.a,v,pc.y),clock:t,previousX:q.x-q.dx,previousZ:q.z-q.dz})
 const overlap=(t)=>({p:sample(pc.x,pc.z,0,0,pc.y),clock:t,previousX:pc.x,previousZ:pc.z})
 const parkLife=fixture('direct-original-parked-lifetime',[enter(.2),enter(.21),overlap(7.21),overlap(7.47),enter(7.5),enter(7.73),enter(7.74),overlap(8.99),overlap(9.05)])
 assert.equal(parkLife[0].history.destroyed,1);assert.equal(parkLife[1].history.destroyed,1);assert.equal(parkLife[2].history.parkedUntil.find(x=>x.id===pc.id).value,7.46);assert.equal(parkLife[4].history.destroyed,1);assert.equal(parkLife[5].history.destroyed,2)
 // Explicit low relative speed: destruction still happens, jolt does not.
 const slow=fixture('direct-parked-low-relative',[enter(.2,2.4)]);assert.equal(slow[0].history.destroyed,1);assert.equal(slow[0].output.support.roadPulse,0)
 const occupied=fixture('direct-parked-existing-overlap',[overlap(.2)]);assert.equal(occupied[0].history.destroyed,0)
 const truck=fleet[209],truckImpact=(time,altitudeDelta=0)=>{const x=truck.x,z=atlas.wrap(signals.lanePosition(truck,time)),p=sample(x,z,0,30,atlas.elevation(x,z)+altitudeDelta);return {p,clock:time,previousX:x,previousZ:z+.25}}
 const movingLife=fixture('direct-moving-hidden-expiry',[truckImpact(2.375),truckImpact(2.375+dt),truckImpact(9.37499),truckImpact(9.375),truckImpact(9.375+dt)])
 assert.equal(movingLife[0].history.destroyed,1);assert.equal(movingLife[1].history.destroyed,1);assert.equal(movingLife[2].history.destroyed,1);assert.equal(movingLife[3].history.destroyed,2);assert.equal(movingLife[3].history.bursts.at(-1).id,209)
 const vertical=fixture('direct-moving-upper-altitude',[truckImpact(2.375,3.400001)]);assert.equal(vertical[0].history.destroyed,0)
 const passInput=(car,time,positive=false,clearance=.45,v=30,invulnerable=0)=>{const at=atlas.wrap(signals.lanePosition(car,time)),x=car.x+car.width+.88+clearance,z=at+(positive?.03:-.03),a=positive?Math.PI:0,p=sample(x,z,a,v,atlas.elevation(x,z));p.invulnerable=invulnerable;return {p,clock:time,previousX:x,previousZ:z+(positive?-v*dt:v*dt)}}
 const clean=fixture('direct-actual-pass-tank',[passInput(truck,2.375)]);assert.equal(clean[0].history.serial,1);assert.equal(clean[0].history.reward,14);assert.equal(clean[0].output.tank,.24000000000000002);assert.equal(clean[0].output.empty,false)
 const invulnerable=fixture('direct-invulnerable-pass',[passInput(truck,2.375,false,.45,30,.1)]);assert.equal(invulnerable[0].history.serial,0)
 const tooSlow=fixture('direct-low-speed-pass',[passInput(truck,2.375,true,.45,15.999999)]);assert.equal(tooSlow[0].history.serial,0)
 const cooldown=fixture('direct-pass-same-car-cooldown',[passInput(truck,.125),passInput(truck,.125+dt),passInput(truck,9.12499),passInput(truck,9.125)])
 assert.equal(cooldown[0].history.serial,1);assert.equal(cooldown[1].history.serial,1);assert.equal(cooldown[2].history.serial,1);assert.equal(cooldown[3].history.serial,2);assert.equal(cooldown[3].history.combo,1)
 // The source component is queried with synthetic stationary/near-pass
 // inputs selected from actual current timetable positions. Source tests
 // choose only genuine one-car effects, then run one independent original
 // state from fresh through the entire ledger lifetime/cap sequence.
 const copies=r=>({...r,p:{...r.p,dynamics:{...r.p.dynamics}}})
 const tryFresh=r=>{const f=new traffic.TrafficPasses(),q=copies(r);f.clock=q.clock;f.update({player:q.p},q.previousX,q.previousZ,dt);return f}
 const targetCars=fleet.slice(144,216)
 const comboInputs=[],marked=new Map();let comboClock=.2
 for(let n=0;n<6000&&comboInputs.length<22;n++,comboClock+=.03){
   for(const c of targetCars){const z=atlas.wrap(signals.lanePosition(c,comboClock));if(z<18||z>222||comboClock-(marked.get(c.id)??-100)<9)continue
     const r=passInput(c,comboClock,c.dir>0),f=tryFresh(r)
     if(f.serial===1&&!f.destroyed&&f.last[c.id]===comboClock){comboInputs.push(r);marked.set(c.id,comboClock);break}
   }
 }
 assert.equal(comboInputs.length,22)
 const combo=fixture('direct-source-combo-and-reward-cap',comboInputs);assert.equal(combo.at(-1).history.serial,22);assert.equal(combo.at(-1).history.combo,20);assert.equal(combo.at(-1).history.reward,26)
 const burstInputs=[],used=new Set();let burstClock=2.375
 for(let n=0;n<30&&burstInputs.length<8;n++,burstClock+=.01){for(const c of targetCars){const z=atlas.wrap(signals.lanePosition(c,burstClock));if(z<18||z>222||used.has(c.id))continue
   const p=sample(c.x,z,0,30,atlas.elevation(c.x,z)),r={p,clock:burstClock,previousX:p.x,previousZ:p.z+.25},f=tryFresh(r)
   if(f.destroyed===1&&f.bursts[0].id===c.id){burstInputs.push(r);used.add(c.id);break}
 }}
 for(const c of parked.parked.filter(p=>p.x>-85&&p.x<0&&p.z>0&&p.z<60)){
   if(burstInputs.length>=8)break
   for(let n=0;n<1500;n++){
     const x=c.x+(rng()-.5)*8,z=c.z+(rng()-.5)*9,a=(rng()-.5)*2*Math.PI,v=12,dx=Math.sin(a)*1.5,dz=-Math.cos(a)*1.5,p=sample(x,z,a,v,c.y)
     const r={p,clock:burstClock,previousX:x-dx,previousZ:z-dz},f=tryFresh(r)
     if(f.destroyed===1&&f.bursts[0].id===288+c.id){burstInputs.push(r);burstClock+=.01;break}
   }
 }
 assert(burstInputs.length>=7)
 const burstCap=fixture('direct-source-six-burst-fifo',burstInputs);assert.equal(burstCap.at(-1).history.destroyed,burstInputs.length);assert.equal(burstCap.at(-1).history.bursts.length,6)
 // Broadphase exact contact order from actual NPC coordinates, with direct
 // source geometry/vertical cutoffs and pass rewards. Use the actual lanes
 // only when the nearby ground and all candidate samples are in west6.
 function qualified(x,z){return [169,170,171,187,188,189].includes(blocks.chunkIndex(x,z))}
 const cases=[]
 for(let i=0;i<12000;i++){
   const time=.2+rng()*150,car=fleet[144+Math.floor(rng()*72)],z=atlas.wrap(signals.lanePosition(car,time));if(z<18||z>222)continue
   const x=car.x+(rng()-.5)*7.5,a=(rng()-.5)*2*Math.PI,v=rng()*60,alt=atlas.elevation(x,z)+(rng()-.5)*4,p=sample(x,z+(rng()-.5)*8,a,v,alt)
   if(!qualified(p.x,p.z)||p.z<17||p.z>223)continue
   const dx=Math.sin(a)*v*dt,dz=-Math.cos(a)*v*dt
   if(!qualified(p.x-dx,p.z-dz))continue
   cases.push({name:'direct-source-traffic-'+i,inputs:[{p,clock:time,previousX:p.x-dx,previousZ:p.z-dz}]})
 }
 for(const c of cases)fixture(c.name,c.inputs)
 const rows=traces.flatMap(t=>t.rows),events=rows.filter(r=>r.output.support.roadPulse!==r.input.support.roadPulse).length
 assert(rows.some(r=>r.history.bursts.some(b=>b.id>=288))&&rows.some(r=>r.history.bursts.some(b=>b.id<288))&&events>10)
 const oracle={pin,tree,registrySHA256:sha(bytes),lanes,windows,traces}
 await writeFile(oracleOut,JSON.stringify(oracle))
 console.log('CITY_TRAFFIC_ORACLE',JSON.stringify({laneSamples:lanes.length,windowSamples:windows.length,sourceTicks:traces.slice(0,5).reduce((n,t)=>n+t.rows.length,0),directSamples:traces.slice(5).reduce((n,t)=>n+t.rows.length,0),joltSamples:events,traces:traces.length}))
}finally{await rm(work,{recursive:true,force:true})}
