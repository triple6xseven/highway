// Run the unmodified pinned game in a disposable tree; the observers only read
// original callbacks/instance matrices. No test-only entities or heights.
import assert from 'node:assert/strict'
import {execFileSync as exec} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp, mkdir, writeFile, readFile, symlink, realpath, rm} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath, pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const added=[133,134,135,136,151,154,190],candidate=[133,134,135,136,151,154,169,170,171,187,188,189,190]
const [out,threeRoot]=process.argv.slice(2)
assert.equal(process.argv.length,4,'OUT_DIR THREE_PACKAGE_DIR');assert.equal(process.version,'v24.24.0')
assert.equal(process.platform+' '+process.arch+' '+process.versions.v8,'linux x64 13.6.233.17-node.66')
const git=(...args)=>exec('git',['-C',root,...args],{maxBuffer:48*1024*1024})
assert.equal(git('rev-parse',pin+':src').toString().trim(),tree)
const digest=x=>createHash('sha256').update(x).digest('hex')
const pack=x=>JSON.stringify(x)+'\n',sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const three=await realpath(resolve(threeRoot)),lock=JSON.parse(git('show',pin+':package-lock.json')).packages['node_modules/three']
assert.equal(JSON.parse(await readFile(join(three,'package.json'))).version,lock.version);assert.equal(lock.version,'0.187.0')
const work=await mkdtemp(join(tmpdir(),'helios-traffic-x36-'));await mkdir(out,{recursive:true})
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').toString().trim().split('\n').filter(x=>/\.(js|json)$/.test(x))
 git('archive','-o',join(work,'src.tar'),pin,...paths);exec('tar',['-xf',join(work,'src.tar'),'-C',work])
 await writeFile(join(work,'package.json'),'{"type":"module"}');await mkdir(join(work,'node_modules'));await symlink(three,join(work,'node_modules/three'),'dir')
 const load=n=>import(pathToFileURL(join(work,n)).href)
 const [T,sig,tr,park,atlas,blocks,drive,conds,mview,pview]=await Promise.all(['node_modules/three/build/three.module.js',
  ...['city/signals','city/traffic','city/parked','city/atlas','city/blocks','city/drive','conditions','city/traffic-view','city/meet-view'].map(n=>'src/'+n+'.js')].map(load))
 assert.equal(T.REVISION,'187')
 const {fleet,corridors}=sig.timetable(),owner=blocks.chunkIndex
 const registry={schema:1,sourceRevision:pin,sourceTree:tree,world:2160,period:sig.period,parkedWidth:park.parkedWidth,parkedLength:park.parkedLength,
  fleet,roads:[...corridors].map(([x,rows])=>({x,rows:rows.map(r=>({x:r.x,ids:r.cars.map(c=>c.id)}))})),
  parked:park.parked.map(({id,x,y,z,angle,side})=>({id,x,y,z,angle,side})),slots:park.slots.map(({m,cars})=>({x:m.x,z:m.z,ids:cars.map(c=>c.id)}))}
 assert.equal(digest(pack(registry)),'913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5')
 await writeFile(join(out,'registry.json'),pack(registry))
 const parkedScene=new T.Scene(),movingScene=new T.Scene(),reach={value:280}
 const updatePark=pview.buildMeets(parkedScene,new T.MeshBasicMaterial()),updateMoving=mview.makeCityTraffic(movingScene,{reach})
 let observing=false,current=null,mrows
 const original=tr.TrafficWindow.prototype.within
 tr.TrafficWindow.prototype.within=function(p,t,r,visit){
  if(!observing)return original.call(this,p,t,r,visit)
  return original.call(this,p,t,r,(car,...args)=>{assert.equal(current,null);current=car;try{visit(car,...args)}finally{current=null}})
 }
 for(const [kind,m] of movingScene.children.slice(0,2).entries()){
  const orig=m.setMatrixAt;m.setMatrixAt=function(i,matrix){orig.call(this,i,matrix);assert(observing&&current&&+current.truck===kind)
   const a=m.instanceMatrix.array;mrows[kind].push({id:current.id,words:Array.from(new Uint32Array(a.buffer,a.byteOffset+i*64,16))})}
 }
 const sparse=a=>Array.from(a,(v,id)=>({id,v})).filter(e=>e.v!==0)
 const samples=(dst)=>(c,at,gap,speed)=>dst.push({id:c.id,at,gap,speed,neg:Object.is(speed,-0),owner:owner(c.x,at)})
 const contacts=(p,t)=>{const a=[];tr.visitTraffic(p,t,16,samples(a));return a}
 const cstate=c=>({x:c.x,z:c.z,time:c.time,ids:c.cars.map(e=>e.id)})
 function view(id,kind,g,eco,extent){
  const {x,z}=g.player,time=g.trafficFlow.clock,c=new T.OrthographicCamera(-extent,extent,extent,-extent,.1,900)
  c.up.set(0,0,-1);c.position.set(x,450,z);c.lookAt(x,0,z);c.updateMatrixWorld(true)
  const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
  mrows=[[],[]];observing=true;try{updateMoving(g,f,eco,true)}finally{observing=false}
  const moving=mrows;updatePark(g,f,eco)
  const parked=parkedScene.children.map((m,color)=>Array.from({length:m.count},(_,i)=>{
   const a=m.instanceMatrix.array.subarray(i*16,i*16+16),matches=park.parked.filter(car=>car.color===color&&Math.fround(x+atlas.wrap(car.x-x))===a[12]&&Math.fround(car.y)===a[13]&&Math.fround(z+atlas.wrap(car.z-z))===a[14])
   assert.equal(matches.length,1);return {id:matches[0].id,words:Array.from(new Uint32Array(a.buffer,a.byteOffset,16))}
  }))
  return {id,kind,x,z,time,query:{reach:reach.value,eco,quiet:true,planes:f.planes.map(p=>({x:p.normal.x,y:p.normal.y,z:p.normal.z,c:p.constant}))},
   hidden:sparse(g.trafficFlow.hiddenUntil),parkedUntil:sparse(g.trafficFlow.parkedUntil),moving,parked}
 }
 const captureBody=p=>({support:{x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,v:p.v,vx:p.vx,azimuth:p.azimuth,airborne:p.airborne,loose:p.loose,
  kerbLift:p.kerbLift,heaveRate:p.dynamics.heaveRate,deflection:p.dynamics.deflection,strut:p.strut,strutRate:p.strutRate,pitchRate:p.pitchRate,
  rollRate:p.rollRate,roadPulse:p.roadPulse,roadKick:p.roadKick,roadSide:p.roadSide,roadSound:p.roadSound},invulnerable:p.invulnerable,
  tank:p.tank,empty:p.empty,closePasses:p.closePasses,yawRate:p.dynamics.yawRate})
 const captureHistory=h=>({clock:h.clock,combo:h.combo,until:h.until,reward:h.reward,serial:h.serial,destroyed:h.destroyed,
  last:Array.from(h.last,(v,id)=>({id,v})).filter(m=>m.v!==-100),hidden:sparse(h.hiddenUntil),parked:sparse(h.parkedUntil),
  bursts:h.bursts.map(b=>({...b,neg:Object.is(b.speed,-0)})),cache:cstate(h.contacts)})
 const tiles=[],views=[],probes=[],routes=[],stages=[]
 for(const id of added){
  const {x,z}=blocks.chunks[id],initialFleet=fleet.filter(c=>owner(c.x,atlas.wrap(sig.lanePosition(c,0)))===id).map(c=>c.id)
  const residentParked=park.parked.filter(c=>owner(c.x,c.z)===id).map(c=>c.id)
  const qs=[],outside=[],hits=[],parkedViews=[],movingViews=[]
  // Half-open tile boundaries and interior grid, zero/near-zero/reuse windows.
  for(const dx of [-60,-53,-44,0,44,53,59.999])for(const dz of [-60,-49,0,49,59.999]){
   const p={x:x+dx,z:z+dz},cache=new tr.TrafficContactWindow()
   assert.equal(owner(p.x,p.z),id)
   for(const time of [0,1/120,.4,.40000001,2.375,18.6,55.8,111.6]){
    const direct=contacts(p,time),got=[];cache.visit(p,time,samples(got));assert.deepEqual(got,direct)
    probes.push({id,x:p.x,z:p.z,time,reset:time===0,expected:got,cache:cstate(cache)})
    qs.push(...got.map(c=>c.id));outside.push(...got.filter(c=>!candidate.includes(c.owner)).map(c=>c.owner))
   }
  }
  // Controlled view queries are not drives. Use the genuine source game and
  // two immutable renderers, not fabricated traffic / hand-picked mesh IDs.
  const g=new drive.City(668,31,'sport');conds.setWeather(g,'clear')
  for(const [dx,dz] of [[0,0],[-59,-59],[59,-59],[-59,59],[59,59]]) {
   assert(g.travel('orbital',0,{x:x+dx,z:z+dz,azimuth:0}));assert.equal(owner(g.player.x,g.player.z),id)
   for(const [eco,half] of [[true,56],[false,195]])views.push(view(id,'controlled',g,eco,half))
  }
  const game=new drive.City(668,31,'sport');conds.setWeather(game,'clear')
  const start={x:x+(x===180?56:-56),z,azimuth:0};assert(game.travel('orbital',0,start))
  const stage=[];stages.push({id,rows:stage});const rows=[];const dt=1/120,raw={throttle:.55,brake:0,steer:0,handbrake:0,nitro:false}
  const update=game.trafficFlow.update
  game.trafficFlow.update=function(g,px,pz,step){
   assert.equal(step,dt);const p=g.player;assert.equal(owner(p.x,p.z),id);assert(!p.loose&&!p.airborne&&!p.ridge&&!p.prototype)
   const expected=contacts(p,this.clock),terrainOwners=sorted([owner(p.x,p.z),owner(px,pz),...expected.filter(c=>this.hiddenUntil[c.id]<=this.clock).map(c=>c.owner)])
   const input={x:p.x,z:p.z,time:this.clock,previousX:px,previousZ:pz,expected,terrainOwners}
   const before=captureBody(p);update.call(this,g,px,pz,step)
   stage.push({previousX:px,previousZ:pz,time:this.clock,terrainOwners,input:before,output:captureBody(p),history:captureHistory(this),
    signs:[p.roadKick,p.roadSide,p.rollRate,p.pitchRate,p.dynamics.heaveRate].map(v=>Object.is(v,-0))})
   rows.push({...input,cache:cstate(this.contacts),destroyed:this.destroyed,bursts:this.bursts.map(b=>b.id),hidden:sparse(this.hiddenUntil)})
  }
  for(let i=1;i<=240;i++){
   game.step(dt,raw);assert.equal(rows.length,i);if([1,60,120,180,240].includes(i))views.push(view(id,'source-drive',game,true,120))
  }
  routes.push({id,start,raw,dt,rows})
  for(const v of views.filter(v=>v.id===id)){parkedViews.push(...v.parked.flat().map(c=>c.id));movingViews.push(...v.moving.flat().map(c=>c.id))}
  for(const r of rows)for(const h of r.hidden)if(!hits.includes(h.id))hits.push(h.id)
  tiles.push({id,initialFleet,residentParked,probeContactIDs:sorted(qs),externalPhysicalOwners:sorted(outside),driveImpactIDs:hits,driveTerrainOwners:sorted(rows.flatMap(r=>r.terrainOwners)),visibleParkedIDs:sorted(parkedViews),visibleMovingIDs:sorted(movingViews)})
 }
 const fixture={pin,tree,added,candidate,tiles,probes,routes,views}
 const stageBytes=pack({pin,tree,stages});await writeFile(join(out,'stage.json'),stageBytes)
 const bytes=pack(fixture);const summary={pin,tree,added,candidate,fixtureSHA256:digest(bytes),stageSHA256:digest(stageBytes),probes:probes.length,contactSamples:probes.reduce((n,r)=>n+r.expected.length,0),
 rawTicks:routes.reduce((n,t)=>n+t.rows.length,0),rawContactSamples:routes.flatMap(t=>t.rows).reduce((n,r)=>n+r.expected.length,0),views:views.length,movingMatrixRows:views.flatMap(v=>v.moving.flat()).length,parkedMatrixRows:views.flatMap(v=>v.parked.flat()).length,tiles}
 await writeFile(join(out,'oracle.json'),bytes);await writeFile(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n')
 console.log(JSON.stringify({...summary,tiles:undefined}))
} finally {await rm(work,{recursive:true,force:true})}
