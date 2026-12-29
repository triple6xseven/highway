// Source observer only. Actual original JS City.step, TrafficWindow callback,
// Three frustum and original instanceMatrix writes; no rendered proxy bodies.
import assert from 'node:assert/strict'
import {execFileSync as exec} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,mkdir,readFile,writeFile,symlink,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const [output,threeRoot,oraclePath,advancedPath]=process.argv.slice(2)
assert(process.argv.length===5||process.argv.length===6,'OUTPUT THREE_DIR EXACT_X38_ORACLE [ADVANCED_CAMERA_TAPE]')
assert.equal(process.version+' '+process.platform+' '+process.arch+' '+process.versions.v8,'v24.24.0 linux x64 13.6.233.17-node.66')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const sha=x=>createHash('sha256').update(x).digest('hex')
const git=(...args)=>exec('git',['-C',root,...args],{maxBuffer:48*1024*1024})
assert.equal(git('rev-parse',pin+':src').toString().trim(),tree)
const oracleBytes=await readFile(oraclePath)
assert.equal(sha(oracleBytes),'3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957')
const oracle=JSON.parse(oracleBytes),advancedBytes=advancedPath?await readFile(advancedPath):null,advanced=advancedBytes?JSON.parse(advancedBytes):null
if(advancedBytes)assert.equal(sha(advancedBytes),'de5b15a986dc0104a356ea6ec2f8eba835971ec870da1dc25aef3d2de76f96ff')
const lock=JSON.parse(git('show',pin+':package-lock.json')).packages['node_modules/three'],three=await realpath(resolve(threeRoot))
assert.equal(lock.version,'0.187.0');assert.equal(JSON.parse(await readFile(join(three,'package.json'))).version,lock.version)
const work=await mkdtemp(join(tmpdir(),'x41-traffic-source-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').toString().trim().split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths);exec('tar',['-xf',join(work,'src.tar'),'-C',work])
 await writeFile(join(work,'package.json'),'{"type":"module"}')
 await mkdir(join(work,'node_modules'));await symlink(three,join(work,'node_modules/three'),'dir')
 const load=n=>import(pathToFileURL(join(work,n)).href)
 const [T,drive,conds,tr,atlas,blocks,moving]=await Promise.all(['node_modules/three/build/three.module.js',
  ...['city/drive','conditions','city/traffic','city/atlas','city/blocks','city/traffic-view'].map(n=>'src/'+n+'.js')].map(load))
 assert.equal(T.REVISION,'187')
 let observing=null
 const within=tr.TrafficWindow.prototype.within
 tr.TrafficWindow.prototype.within=function(p,time,range,visit){
  if(!observing)return within.call(this,p,time,range,visit)
  assert.equal(range,observing.range)
  return within.call(this,p,time,range,(car,z,gap,speed)=>{
   const x=p.x+atlas.wrap(car.x-p.x),dir=car.speed>0?-1:1,half=(car.truck?2.45:1.92)*.47,front=(car.truck?-3.72:-1.28)*dir,rear=(car.truck?4.01:1.29)*dir
   const center=blocks.chunkIndex(x,z),owners=[[x-half,z+front],[x+half,z+front],[x-half,z+rear],[x+half,z+rear]].map(([a,b])=>blocks.chunkIndex(a,b))
   const row={id:car.id,truck:car.truck,paint:car.truck?4+car.id%2:car.id%4,braking:Math.abs(speed)<Math.abs(car.speed)*.94,
     x,z,center,owners,disposition:'hidden',words:null,centerY:null,axles:null}
   observing.rows.push(row);assert.equal(observing.current,null);observing.current=row
   try{visit(car,z,gap,speed)}finally{observing.current=null}
   if(row.words){
    assert.equal(row.disposition,'pose')
    const h=new Float64Array(4);atlas.axleHeights(x,z,half,front,rear,h)
    row.axles=Array.from(h);row.centerY=atlas.elevation(x,z)
   }
  })
 }
 const scene=new T.Scene(),u={reach:{value:300},pcFullEffects:{value:false}},update=moving.makeCityTraffic(scene,u),[sedan,truck,chips]=scene.children
 assert.equal(scene.children.length,3)
 for(const [kind,m] of [sedan,truck].entries()){
  const original=m.setMatrixAt;m.setMatrixAt=function(i,matrix){
   original.call(this,i,matrix);const row=observing.current
   assert.equal(+row.truck,kind);assert.equal(row.disposition,'capped');row.disposition='pose'
   row.words=Array.from(new Uint32Array(m.instanceMatrix.array.buffer,m.instanceMatrix.array.byteOffset+i*64,16))
   observing.batches[kind].push(row.id)
  }
 }
 const stats={queryCount:0,drawFrames:0,candidateRows:0,poseRows:0,hidden:0,culled:0,capped:0,chipFrames:0,chips:0,crossTilePoses:0}
 function capture(g,name,reach,eco,quiet,clip){
  const frustum=new T.Frustum().setFromProjectionMatrix(clip),original=frustum.intersectsSphere
  const capture={range:Math.min(reach*.84,eco?170:267),rows:[],current:null,batches:[[],[]]}
  frustum.intersectsSphere=function(sphere){
   const hit=original.call(this,sphere);assert(observing.current);observing.current.disposition=hit?'capped':'culled';return hit
  }
  u.reach.value=reach
  observing=capture;try{update(g,frustum,eco,quiet)}finally{observing=null}
  const owner=blocks.chunkIndex(g.player.x,g.player.z),rows=capture.rows
  assert.deepEqual(capture.batches[0],rows.filter(r=>r.words&&!r.truck).map(r=>r.id))
  assert.deepEqual(capture.batches[1],rows.filter(r=>r.words&&r.truck).map(r=>r.id))
  stats.queryCount++;stats.candidateRows+=rows.length;stats.poseRows+=sedan.count+truck.count
  stats.hidden+=rows.filter(r=>r.disposition==='hidden').length;stats.culled+=rows.filter(r=>r.disposition==='culled').length
  stats.capped+=rows.filter(r=>r.disposition==='capped').length
  stats.chipFrames+=+(chips.count>0);stats.chips+=chips.count
  stats.drawFrames+=+(chips.count===0)
  stats.crossTilePoses+=rows.filter(r=>r.words&&(r.center!==owner||r.owners.some(id=>id!==owner))).length
  return {name,query:{reach,eco,quiet,planes:frustum.planes.map(p=>({x:p.normal.x,y:p.normal.y,z:p.normal.z,c:p.constant}))},
    clip:clip.toArray(),rows,batches:capture.batches,chips:chips.count}
 }
 function overhead(g,name,reach,eco,quiet,half){
  const {x,z}=g.player,c=new T.OrthographicCamera(-half,half,half,-half,.1,900)
  c.up.set(0,0,-1);c.position.set(x,450,z);c.lookAt(x,0,z);c.updateMatrixWorld(true)
  return capture(g,name,reach,eco,quiet,new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
 }
 const sparse=a=>Array.from(a,(value,id)=>({id,value})).filter(m=>m.value!==0)
 const make=(x,z,azimuth)=>{const g=new drive.City(668,31,'sport');conds.setWeather(g,'clear');assert(g.travel('orbital',0,{x,z,azimuth}));return g}
 function sourceState(g,expected){
  const {x,z}=g.player
  assert.equal(x,expected.pose.body.x);assert.equal(z,expected.pose.body.z);assert.equal(g.time,expected.pose.time)
  assert.equal(g.trafficFlow.clock,expected.trafficHistory.clock);assert.equal(g.warps,expected.recoveryWarp)
  assert.deepEqual(sparse(g.trafficFlow.hiddenUntil),expected.trafficHistory.hiddenUntil)
  assert.deepEqual(sparse(g.trafficFlow.parkedUntil),expected.trafficHistory.parkedUntil)
  assert.equal(g.trafficFlow.destroyed,expected.trafficHistory.destroyed)
 }
 const traces=[]
 for(const t of oracle.traces.slice(0,2)){
  const g=make(t.initial.pose.body.x,t.initial.pose.body.z,t.initial.pose.body.azimuth)
  const rows=[]
  function sample(tick,state,command=null){
   sourceState(g,state)
   const {x,z}=g.player,views=[]
   // Exact source route always records an independent controlled camera
   // too. High reach/near/eco diagnostics do not claim a game chase FOV.
   views.push(overhead(g,'wide',464,false,false,280))
   if(tick%20===0)views.push(overhead(g,'tight',292,true,false,42))
   if(advanced){
    const trace=advanced.traces.find(a=>a.name===t.name),v=trace.rows.find(r=>r.tick===tick&&r.warp===g.warps)
    assert(v?.camera?.permitted && v.camera.glClip.length===16,'actual Chase source camera missing')
    assert.equal(v.state.x,x);assert.equal(v.state.z,z);assert.equal(v.time,g.time)
    const chase=capture(g,'chase',v.terrain.reach,true,advanced.profile.reduced,new T.Matrix4().fromArray(v.camera.glClip))
    assert.deepEqual(chase.query.planes.map(p=>[p.x,p.y,p.z,p.c]),v.camera.planes)
    views.push({...chase,material:v.material,width:v.width,height:v.height})
   }
   rows.push({tick,x,z,time:g.time,warp:g.warps,owner:blocks.chunkIndex(x,z),command,hidden:sparse(g.trafficFlow.hiddenUntil),views})
  }
  sample(0,t.initial)
  for(const [i,row] of t.rows.entries()){g.step(1/120,row.command);sample(i+1,row.expected,row.command)}
  traces.push({start:t.start,rows})
 }
 // Actual original legacy truck209 collision. No invented burst history;
 // same actual City.step test from qualified West. With quiet=false
 // original fragments are drawn and the candidate must not mint a frame.
 const g=make(-85,105,-Math.PI/2),rows=[]
 const raw={throttle:.55,brake:0,steer:0,handbrake:0,nitro:false}
 for(let i=0;i<=350;i++){
  if(i)g.step(1/120,raw)
  const {x,z}=g.player,time=g.time,views=[]
  if(i===0||i===284||i===285||i===286||i===350){
   views.push(overhead(g,'normal-impact',400,false,false,180))
   views.push(overhead(g,'quiet-impact',400,false,true,180))
  }
  rows.push({tick:i,x,z,time,warp:g.warps,owner:blocks.chunkIndex(x,z),command:i?raw:null,hidden:sparse(g.trafficFlow.hiddenUntil),views})
 }
 assert.equal(g.trafficFlow.destroyed,1);assert.equal(g.trafficFlow.bursts[0].id,209)
 assert(rows.some(r=>r.views.some(v=>v.chips===10)))
 traces.push({start:'trafficWestTruck',rows})
 assert.equal(traces[0].rows.length,601);assert.equal(traces[1].rows.length,601);assert(stats.poseRows>1000&&stats.hidden>0&&stats.chipFrames>0)
 const bytes=JSON.stringify({pin,tree,oracleSHA:sha(oracleBytes),advancedSHA:advancedBytes&&sha(advancedBytes),stats,traces})+'\n'
 await writeFile(output,bytes,{flag:'wx'})
 console.log('X41_TRAFFIC_SOURCE',sha(bytes),JSON.stringify(stats))
}finally{await rm(work,{recursive:true,force:true})}
