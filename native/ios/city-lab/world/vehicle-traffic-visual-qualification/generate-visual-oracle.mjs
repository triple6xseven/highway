// Actual original CPU Three traffic view writes, stable source ID observer.
// This does not start WebGL, patch original JS files or simulate a GPU.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,readFile,rm,mkdir,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert(process.argv.length===4,'usage: node generate-visual-oracle.mjs OUT THREE_PACKAGE_ROOT')
assert.equal(`${process.version} ${process.platform} ${process.arch} ${process.versions.v8}`,'v24.24.0 linux x64 13.6.233.17-node.66')
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse',pin+':src'),tree)
const lock=JSON.parse(git('show',pin+':package-lock.json')).packages['node_modules/three'],three=await realpath(resolve(process.argv[3])),pkg=JSON.parse(await readFile(join(three,'package.json'),'utf8'))
assert.equal(lock.version,'0.187.0');assert.equal(lock.integrity,'sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==');assert.equal(pkg.name,'three');assert.equal(pkg.version,lock.version)
const work=await mkdtemp(join(tmpdir(),'native-city-moving-view-pin-'))
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p)),tar=join(work,'src.tar');git('archive','-o',tar,pin,...paths);execFileSync('tar',['-xf',tar,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}');await mkdir(join(work,'node_modules'));await symlink(three,join(work,'node_modules/three'),'dir');await writeFile(join(work,'three-entry.mjs'),`export * from 'three'`)
 const T=await import(pathToFileURL(join(work,'three-entry.mjs')).href);assert.equal(T.REVISION,'187')
 const load=n=>import(pathToFileURL(join(work,'src',n+'.js')).href)
 const [drive,blocks,atlas,conditions,moving,traffic,parked]=await Promise.all(['city/drive','city/blocks','city/atlas','conditions','city/traffic-view','city/traffic','city/parked'].map(load))
 const visual=[170,171,188,189],physical=[169,170,171,187,188,189],dt=1/120
 const recipes=[{name:'wide',reach:400,eco:false,quiet:false,half:340},{name:'close',reach:85,eco:false,quiet:true,half:90},{name:'tight-eco',reach:260,eco:true,quiet:false,half:28}]
 let observing=null
 const originalWithin=traffic.TrafficWindow.prototype.within
 traffic.TrafficWindow.prototype.within=function(p,time,range,visit){
   if(!observing)return originalWithin.call(this,p,time,range,visit)
   assert.equal(observing.range,range)
   return originalWithin.call(this,p,time,range,(car,z,gap,speed)=>{
     assert.equal(observing.current,null)
     const x=p.x+atlas.wrap(car.x-p.x),dir=car.speed>0?-1:1,half=(car.truck?2.45:1.92)*.47,front=(car.truck?-3.72:-1.28)*dir,rear=(car.truck?4.01:1.29)*dir
     const center=blocks.chunkIndex(x,z),axleIDs=[[x-half,z+front],[x+half,z+front],[x-half,z+rear],[x+half,z+rear]].map(([a,b])=>blocks.chunkIndex(a,b))
     const row={id:car.id,truck:car.truck,x,z,gap,speed,cruiseSpeed:car.speed,forwardZ:-dir,paint:car.truck?4+car.id%2:car.id%4,braking:Math.abs(speed)<Math.abs(car.speed)*.94,hiddenUntil:observing.game.trafficFlow.hiddenUntil[car.id],center,axleIDs,frustum:null,words:null,batchRow:null,heights:null,centerY:null}
     observing.rows.push(row);observing.current=row
     try{visit(car,z,gap,speed)}finally{observing.current=null}
     if(row.words){const h=new Float64Array(4);atlas.axleHeights(x,z,half,front,rear,h);row.heights=Array.from(h);row.centerY=atlas.elevation(x,z)}
   })
 }
 function makeView(recipe){
   const scene=new T.Scene(),u={reach:{value:recipe.reach},pcFullEffects:{value:true}},update=moving.makeCityTraffic(scene,u),[sedan,truck,chips]=scene.children
   assert(sedan.isInstancedMesh&&truck.isInstancedMesh&&chips.isInstancedMesh)
   for(const [mesh,isTruck] of [[sedan,false],[truck,true]]){const save=mesh.setMatrixAt;mesh.setMatrixAt=function(i,m){save.call(this,i,m);assert(observing?.current&&observing.current.truck===isTruck);const row=observing.current;assert.equal(row.words,null);row.batchRow=i;row.words=Array.from(new Uint32Array(mesh.instanceMatrix.array.buffer,mesh.instanceMatrix.array.byteOffset+i*16*4,16))}}
   return (g)=>{
     // Controlled real Three CPU frustum. Not a claim of actual game
     // chase-camera or GPU presentation, but the original view consumes it.
     const {x,z}=g.player,camera=new T.OrthographicCamera(-recipe.half,recipe.half,recipe.half,-recipe.half,.1,800)
     camera.up.set(0,0,1);camera.position.set(x,500,z);camera.lookAt(x,0,z);camera.updateMatrixWorld(true)
     const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)),planes=f.planes.map(p=>({x:p.normal.x,y:p.normal.y,z:p.normal.z,c:p.constant}))
     const intersects=f.intersectsSphere;f.intersectsSphere=function(s){const hit=intersects.call(this,s);assert(observing.current);observing.current.frustum=hit;return hit}
     const query={reach:recipe.reach,eco:recipe.eco,quiet:recipe.quiet,planes},capture={game:g,rows:[],current:null,range:Math.min(recipe.reach*.84,recipe.eco?170:267)}
     assert.equal(observing,null);observing=capture;try{update(g,f,recipe.eco,recipe.quiet)}finally{observing=null}
     const time=g.trafficFlow.clock,hiddenParked=parked.parked.filter(c=>parked.parkedHidden(g.trafficFlow,c.id)).map(c=>c.id)
     const bursts=(recipe.quiet?[]:g.trafficFlow.bursts.filter(b=>time-b.at>=0&&time-b.at<=1.25)).map(b=>({...b,x:x+atlas.wrap(b.x-x),z:z+atlas.wrap(b.z-z),age:time-b.at,fragments:recipe.eco?5:10}))
     assert.equal(chips.count,bursts.reduce((n,b)=>n+b.fragments,0))
     for(const row of capture.rows){if(time<row.hiddenUntil){assert.equal(row.frustum,null);assert.equal(row.words,null)}else{assert.notEqual(row.frustum,null)}if(row.words)assert(row.frustum)}
     assert.equal(sedan.count,capture.rows.filter(r=>!r.truck&&r.words).length);assert.equal(truck.count,capture.rows.filter(r=>r.truck&&r.words).length)
     return {name:recipe.name,query,range:capture.range,rows:capture.rows,parkedHiddenIDs:hiddenParked,bursts,chipCount:chips.count,sedanCount:sedan.count,truckCount:truck.count}
   }
 }
 const cmd=(throttle=0,brake=0)=>({steer:0,throttle,brake,handbrake:0,nitro:false})
 function fresh(start){const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');if(start)assert(g.travel('orbital',0,{x:start[0],z:start[1],azimuth:start[2]}));return g}
 const state=(g,ticks)=>({ticks,time:g.time,warp:g.warps,x:g.player.x,z:g.player.z,owner:blocks.chunkIndex(g.player.x,g.player.z),destroyed:g.trafficFlow.destroyed})
 const visibleHistory=g=>({hidden:Array.from(g.trafficFlow.hiddenUntil).flatMap((t,id)=>t>g.time?[id]:[]),parked:parked.parked.filter(c=>parked.parkedHidden(g.trafficFlow,c.id)).map(c=>c.id),burst:g.trafficFlow.bursts.filter(b=>g.time-b.at>=0&&g.time-b.at<=1.25).map(b=>b.id)})
 const ledger=g=>{const f=g.trafficFlow;return {clock:f.clock,combo:f.combo,until:f.until,reward:f.reward,serial:f.serial,destroyed:f.destroyed,last:Array.from(f.last),hidden:Array.from(f.hiddenUntil),parked:Array.from(f.parkedUntil),bursts:f.bursts.map(b=>({...b})),contacts:{time:f.contacts.time,x:f.contacts.x,z:f.contacts.z,range:f.contacts.range,ids:f.contacts.cars.map(c=>c.id)}}}
 function trace(name,start,position,n,recoverAt,recipe){const g=fresh(position),twin=fresh(position),views=recipes.map(makeView),frames=[],commands=[],initial=state(g,0);let recover=null
   const sample=(ticks,phase)=>{const s=state(g,ticks),before=ledger(g);assert.deepEqual(s,state(twin,ticks));assert.deepEqual(before,ledger(twin));frames.push({phase,state:s,views:views.map(f=>f(g))});assert.deepEqual(ledger(g),before,'actual source visual observer altered traffic authority')}
   sample(0,'initial')
   for(let i=0;i<n;i++){
     if(i===recoverAt){sample(i,'beforeRecover');const before=state(g,i),spot=g.recoveryPoint();assert(spot);assert.deepEqual(spot,twin.recoveryPoint());for(const game of [g,twin]){const dest=game.recoveryPoint();assert(game.travel(game.lastStop,0,{...dest,vista:game.lastVista}));game.player.invulnerable=2};const after=state(g,i);assert.equal(after.time,before.time);assert.equal(after.ticks,before.ticks);assert.equal(after.warp,before.warp+1);recover={tick:i,before,after,point:{x:spot.x,z:spot.z,azimuth:spot.azimuth,s:spot.s??null}};sample(i,'afterRecover')}
     const prior=visibleHistory(g),raw=recipe(i);g.step(dt,raw);twin.step(dt,raw);const s=state(g,i+1);assert.deepEqual(s,state(twin,i+1));assert(!g.player.airborne&&!g.player.ridge&&physical.includes(s.owner));commands.push({command:raw,state:s})
     const now=visibleHistory(g);if((i+1)%60===0||i===recoverAt||JSON.stringify(now)!==JSON.stringify(prior)||i+1===n)sample(i+1,'tick')
   }
   assert(recoverAt==null||recover);return {name,start,initial,commands,frames,recover}
 }
 const traces=[trace('west-return','trafficWestReverse',[-85,112,-Math.PI/2],1500,307,i=>i<345?cmd(.55):cmd(0,.85)),trace('truck-patch','trafficWestTruck',[-85,105,-Math.PI/2],585,285,i=>i<285?cmd(.55):i<435?cmd(.45):cmd(0,.85)),trace('parked-hit','trafficParked',[-40,42,0],200,null,()=>cmd(.65)),trace('same-position-warp','orbital',null,30,0,()=>cmd(.45))]
 assert.equal(traces[0].recover.before.owner,169);assert.equal(traces[0].recover.after.owner,170);assert.equal(traces[1].recover.before.destroyed,1);assert.equal(traces[3].recover.before.x,traces[3].recover.after.x);assert.equal(traces[3].recover.before.z,traces[3].recover.after.z)
 const views=traces.flatMap(t=>t.frames.flatMap(f=>f.views)),rows=views.flatMap(v=>v.rows),poses=rows.filter(r=>r.words&&visual.includes(r.center)&&r.axleIDs.every(id=>visual.includes(id))),missingCenter=rows.filter(r=>!visual.includes(r.center)),missingAxle=rows.filter(r=>r.words&&visual.includes(r.center)&&r.axleIDs.some(id=>!visual.includes(id))),hidden=rows.filter(r=>r.frustum===null),culled=rows.filter(r=>r.frustum===false),capped=rows.filter(r=>r.frustum===true&&!r.words)
 assert(poses.length>100&&missingCenter.length>100&&missingAxle.length>0&&hidden.length>0&&culled.length>0);assert(views.some(v=>v.parkedHiddenIDs.length));assert(views.some(v=>v.chipCount>0));assert(traces[0].frames.some(f=>f.state.time>9&&f.views.some(v=>v.rows.some(r=>r.hiddenUntil>0&&f.state.time>=r.hiddenUntil&&r.frustum!==null))))
 const out={sourceRevision:pin,sourceTree:tree,three:lock.version,visualTileIDs:visual,traces};await writeFile(process.argv[2],JSON.stringify(out))
 console.log('CITY_TRAFFIC_VISUAL_SOURCE',JSON.stringify({ticks:traces.reduce((n,t)=>n+t.commands.length,0),frames:traces.reduce((n,t)=>n+t.frames.length,0),views:views.length,rows:rows.length,poses:poses.length,missingCenter:missingCenter.length,missingAxle:missingAxle.length,hidden:hidden.length,culled:culled.length,capped:capped.length,parkedHidden:views.filter(v=>v.parkedHiddenIDs.length).length,bursts:views.filter(v=>v.chipCount>0).length}))
}finally{await rm(work,{recursive:true,force:true})}
