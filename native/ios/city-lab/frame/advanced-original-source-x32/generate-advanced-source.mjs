// X32: replay the real pinned original City simulation and actual grounded
// reduced-motion exterior view blocks. No web app, renderer, audio or
// external source content is executed. No solver state is restored.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir,endianness} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {greenSnapshot} from '../../world/vehicle-green-start/tests/green-start-witnesses.mjs'
import {checkpointSnapshot,createRecoveryWitness} from '../../world/vehicle-checkpoint/tests/checkpoint-witnesses.mjs'
import {performRecover} from '../../world/vehicle-recover-transition/tests/recover-witnesses.mjs'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const hash=b=>createHash('sha256').update(b).digest('hex')
const canonicalSHA='02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7'
const [recoverPath,heightPath,output]=process.argv.slice(2)
assert(process.argv.length===5&&recoverPath&&heightPath&&output)
assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(endianness(),'LE')
assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66')
assert.equal(git('rev-parse',pin+':src'),tree)
const baseBytes=await readFile(recoverPath);assert.equal(baseBytes.length,66157197);assert.equal(hash(baseBytes),canonicalSHA)
const tape=JSON.parse(baseBytes);assert.equal(tape.sourceRevision,pin);assert.equal(tape.sourceTree,tree)
const heightBytes=await readFile(heightPath);assert.equal(heightBytes.length,2073600)
assert.equal(hash(heightBytes),'d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090')
const temp=await mkdtemp(join(tmpdir(),'x32-original-city-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(temp,'src.tar'),pin,...paths,'package.json','package-lock.json')
 execFileSync('tar',['-xf',join(temp,'src.tar'),'-C',temp])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(temp,'node_modules'),'dir')
 const lock=JSON.parse(await readFile(join(temp,'package-lock.json'))).packages['node_modules/three']
 assert.equal(lock.version,'0.187.0')
 assert.equal(lock.integrity,'sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==')
 assert.equal(hash(await readFile(join(modules,'three/build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341')
 assert.equal(hash(await readFile(join(modules,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 const load=p=>import(pathToFileURL(join(temp,p)).href)
 const names=['node_modules/three/build/three.module.js','src/city/drive.js','src/conditions.js','src/city/blocks.js','src/city/atlas.js','src/city/walls.js','src/city/ramp-walls.js','src/cars.js','src/steering-pose.js','src/city/takeoff-pose.js','src/tumble-presentation.js','src/city/pass-camera.js','src/drive-camera.js','src/nitro-view.js','src/city/test-rides.js','src/mountain-camera.js','src/visibility.js','src/city/surface-tiles.js','src/physics/burnout.js']
 const [T,drive,conditions,blocks,grid,walls,rampWalls,cars,steer,takeoff,suspension,pass,mountModule,nitro,rides,mountain,visibility,surface,burnout]=await Promise.all(names.map(load))
 assert.equal(T.REVISION,'187');assert.equal(grid.cityVersion,4)
 assert.equal(JSON.parse(await readFile(join(modules,'three/package.json'))).version,'0.187.0')
 assert(Buffer.from(grid.heights.buffer,grid.heights.byteOffset,grid.heights.byteLength).equals(heightBytes),'full original height lattice')
 const supportedOwners=[169,170,171,187,188,189],qualified=(x,z)=>supportedOwners.includes(blocks.chunkIndex(x,z))
 const sessionPath=join(root,'native/ios/city-lab/world/vehicle-session/tests/generate-session-oracle.mjs')
 const sessionText=await readFile(sessionPath,'utf8')
 const between=(text,start,end)=>{const a=text.indexOf(start),b=text.indexOf(end,a+start.length);assert(a>=0&&b>a,start);return text.slice(a,b)}
 // Verbatim original canonical test fixture starts and full snapshot
 // functions. Independent actual City replay must match ALL snapshot fields
 // at every tick and every before/after genuine Recover.
 const cityText=between(sessionText,' function city(start)',' const recovery=')
 const stock=new drive.City(668,31,'sport').setup
 const snapshotText=between(sessionText,' const state=',' const traces=[]')
 const {fresh,snapshot}=new Function('assert','drive','conditions','blocks','greenSnapshot','checkpointSnapshot','setup',
  'streetMode','trafficMode','greenMode','checkpointMode','recoverMode','westMode',
  cityText+snapshotText+'\nreturn {fresh,snapshot};')(assert,drive,conditions,blocks,greenSnapshot,checkpointSnapshot,stock,true,true,true,true,true,false)
 const recovery=createRecoveryWitness({drive,blocks,atlas:grid,rampWalls})
 assert.equal(stock.name,'ZXC mobile');assert.equal(stock.radius,.35);assert.equal(stock.cgHeight,.445)
 const view=await readFile(join(temp,'src/city/view.js'),'utf8'),lens=await readFile(join(temp,'src/lens.js'),'utf8'),main=await readFile(join(temp,'src/main.js'),'utf8')
 assert(main.includes('playing()?Math.min(.1,step):showroom?Math.min(.085,step):0'))
 for(const clause of ['rack.update(p,dt,reset,reduced,g.time,g.setup.radius)','hero.children[0].position.y=.347+p.strut','const roadPitch=cityBodyPitch(g,launch===ignoreLaunch?null:launch)','hero.userData.drive(rack.angle,rack.frontSpin,p.brake,p.roll,p.pitch,rack.rearSpin)','camera.near=fp||bonnet||g.cinematic ? .1 : .23','camera.far=915','camera.fov=lens.framedFov(camera.fov)','commitCityProjection(camera,w,h,devCameraActive?undefined:offset)'])assert(view.includes(clause),clause)
 const rideCut=between(view,'    const newRide=g!==last','    const fp=')
 // Extract exact state change lines (releaseReflection is a renderer-only
 // owner; leaving it inert has no camera/pose result in this proof).
 const cut=new Function('g','view','last','warp','previousView','releaseReflection',rideCut+'\nreturn {newRide,reset,last,warp,previousView};')
 const poseLines=between(view,'    hero.children[0].position.y=.347+p.strut','    hero.userData.shadow.visible')
 const runPose=new Function('g','p','hero','rack','reset','exterior','test','ignoreLaunch','cityTakeoffPose','cityBodyPitch','chassisPose',
  poseLines+'\nreturn {ignoreLaunch};')
 const cameraLines=between(view,'    const trail=','    const offset=mountainChase')
 const cameraBlock=new Function('p','g','hero','w','h','dt','reset','newRide','yaw','base','boom','drive','roadRush','camera','target','T','angle','smooth','clamp','boomLength','elevation','wrap','stockRackLift','bike','heli','nitroView','chaseMountAllowed','cityChaseBearing',
  'const air=false,test=p.prototype,showFlight=false,body=null,fp=false,bonnet=false,close=false,fromSeat=false,reduced=true,comfort=0,portrait=w/h<1,chaseMount=null,look=null,flightPose=null;\n'+cameraLines+'\nreturn {yaw,base,boom,drive,roadRush,direction,bearing};')
 const f=lens.match(/return wideActive\(\)\?updateWide\(\):lensFlags\.x\?fisheyeFov\(fov,lensFlags\.x\):fov/)?.[0]
 assert(f);const framed=new Function('fov','wideActive','lensFlags','updateWide','fisheyeFov',f)
 const scene=new T.Scene(),u={reach:{value:0},resolution:{value:new T.Vector2()}},groundDraw=surface.surfaceTiles(scene,new T.MeshBasicMaterial(),u,new T.MeshBasicMaterial())
 assert.equal(scene.children.length,8)
 const glToMetal=new T.Matrix4().set(1,0,0,0,0,1,0,0,0,0,.5,.5,0,0,0,1)
 const bits=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);return b.readUInt32LE()}
 const matrices=items=>items.map(a=>a.elements.slice())
 const plain=a=>JSON.parse(JSON.stringify(a))
 const traces=[],coverage={actualTicks:0,actualRecoveries:0,rows:0,poseRows:0,cameraRows:0,cameraRefused:0,blocked:0,westRows:0,
  outsideSixPatches:0,uniquePatches:0,reverseRows:0,variableSpins:0,zeroDt:0,resize:0,occlusion:0,reset:0,negativeZeroRecover:0,shapeCounts:{},bins:Array(8).fill(0)}
 const allPatches=new Set()
 const schedule=[1,3,2,5,4,6]
 for(const trace of tape.traces){
  const g=fresh(trace.start),twin=fresh(trace.start),hero=cars.makeCar(0xc2cbd8,'hero',31,{},true),rack=new steer.SteeringPose()
  hero.updateMatrixWorld(true)
  const mesh=hero.children[0].children[0],rims=hero.userData.wheels
  assert(!hero.userData.tallWing&&rims.length===4)
  const neutralBody=mesh.matrixWorld.clone().invert(),neutralWheel=rims.map(o=>o.matrix.clone().invert())
  const camera=new T.PerspectiveCamera(),target=new T.Vector3(),mount=new mountModule.DriveCamera(),mountainChase=pass.passChase(),nv=new nitro.NitroView(),vis=new visibility.Visibility({detail:{value:0}})
  let last=null,warp=-1,previousView='',ignoreLaunch=null,yaw=0,base=0,boom=9,driveState=0,roadRush=0,frameIndex=0,previousTick=0,previousWidth=0,previousHeight=0,scheduleIndex=0,nextTick=1
  const rows=[]
  function exact(e,tick){assert.deepEqual(plain(snapshot(g,tick)),e,trace.name+'/'+tick+' canonical source replay')}
  function capture(tick,phase,e,actionIndex=null){
   exact(e,tick)
   const p=g.player
   const dt=Math.min(.1,(tick-previousTick)/120);previousTick=tick
   // Fixed quality and actual resize/duplicate submission profile. No
   // fabricated camera orbit or overhead pose; every eye is stock Chase.
   const [w,h]=frameIndex%29<17?[896,414]:[414,896];frameIndex++
   const q=cut(g,'chase',last,warp,previousView,()=>{});({last,warp,previousView}=q)
   const reset=q.reset
   const row={tick,warp:g.warps,time:g.time,phase,actionIndex,dt,reset,width:w,height:h,supported:true,reason:null,
    state:{x:p.x,z:p.z,altitude:p.altitude,owner:blocks.chunkIndex(p.x,p.z),s:p.s,reverse:p.reverse,trafficDestroyed:g.trafficFlow.destroyed,streetHits:g.streets.total,wallHits:g.hits,
     invulnerable:p.invulnerable,ground:{kind:e.ground.kind,y:g.ground.y,gx:g.ground.gx,gz:g.ground.gz}}}
   coverage.rows++;if(dt===0)coverage.zeroDt++;if(reset)coverage.reset++;if(previousWidth&&(w!==previousWidth||h!==previousHeight))coverage.resize++;previousWidth=w;previousHeight=h
   if(!qualified(p.x,p.z)||p.airborne||p.airY||p.ridge||p.prototype||p.tumbleRoll||p.tumblePitch){
    row.supported=false;row.reason='outside-grounded-physical-scope';rows.push(row);return
   }
   assert(!takeoff.cityTakeoffPose(g),'unsupported takeoff pose')
   rack.update(p,dt,reset,true,g.time,stock.radius)
   assert.equal(rack.angle,p.dynamics.wheelAngle)
   ;({ignoreLaunch}=runPose(g,p,hero,rack,reset,true,p.prototype,ignoreLaunch,takeoff.cityTakeoffPose,takeoff.cityBodyPitch,suspension.chassisPose))
   hero.updateMatrixWorld(true)
   const poseMatrices=matrices([hero.matrixWorld,mesh.matrixWorld.clone().multiply(neutralBody),...rims.map((r,j)=>hero.matrixWorld.clone().multiply(r.matrix).multiply(neutralWheel[j]))])
   camera.near=.23;camera.far=915;camera.aspect=w/h
   const calls=[];let floor=null
   const ray=(p,sn,cs,y,rise,length,shelters)=>{
    const mx=p.x-sn*length*.5,mz=p.z+cs*length*.5,midpointTile=blocks.chunkIndex(mx,mz),nearby=blocks.solidsAt(mx,mz)
    const allowed=walls.boomLength(p,sn,cs,y,rise,length,shelters)
    const unsupported=nearby.filter(b=>!['tower','sceneProp','portal'].includes(b.kind)||b.tapeBeachShelter||b.copperStem||b.galleryLamp||b.orchidStem||b.area!==4).map(b=>b.serial)
    calls.push({ray:{x:p.x,z:p.z,sn,cs,y,rise,length},midpointTile,nearby:nearby.map(o=>o.serial),allowed,unsupported})
    return allowed
   }
   const elev=(x,z)=>{floor={x,z,y:grid.elevation(x,z)};return floor.y}
   const cameraState=cameraBlock(p,g,hero,w,h,dt,reset,q.newRide,yaw,base,boom,driveState,roadRush,camera,target,T,grid.angle,grid.smooth,grid.clamp,ray,elev,grid.wrap,mountain.stockRackLift,rides.bike,rides.heli,nv,null,null)
   ;({yaw,base,boom,drive:driveState,roadRush}=cameraState)
   const offset=mountainChase(g,camera,w,h,null,false,false,dt,0,0,reset,false,0,'chase',null);assert.equal(offset,undefined)
   mount.apply(camera,p,dt,false,reset,false,true,0)
   camera.fov=framed(camera.fov,()=>false,{x:0},()=>{throw Error('wrong wide lane')},()=>{throw Error('wrong fish lane')})
   pass.commitCityProjection(camera,w,h,offset);camera.updateMatrixWorld(true)
   assert.equal(camera.fov,w/h<1?64:53);assert(floor&&calls.length>=1&&calls.length<=2)
   row.pose={direction:cameraState.direction,bearing:cameraState.bearing,base,frontSpin:rack.frontSpin,rearSpin:rack.rearSpin,rack:rack.angle,braking:p.brake,matrices:poseMatrices}
   coverage.poseRows++;if(p.reverse)coverage.reverseRows++;if(Math.abs(rack.frontSpin-rack.rearSpin)>.02)coverage.variableSpins++;if(row.state.owner===169||row.state.owner===187)coverage.westRows++
   const projection=glToMetal.clone().multiply(camera.projectionMatrix),clip=projection.clone().multiply(camera.matrixWorldInverse)
   const glClip=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse),frustum=new T.Frustum().setFromProjectionMatrix(glClip)
   const permitted=calls.every(q=>supportedOwners.includes(q.midpointTile)&&!q.unsupported.length)
   // Full native visual height resource was sealed independently above. The
   // six-tile physical region does not restrict actual camera floor query.
   row.camera={permitted,reason:permitted?null:'outside-qualified-camera-solid-scope',eye:camera.position.toArray(),target:target.toArray(),
    view:camera.matrixWorldInverse.elements.slice(),projection:projection.elements.slice(),clip:clip.elements.slice(),glProjection:camera.projectionMatrix.elements.slice(),
    glClip:glClip.elements.slice(),planes:frustum.planes.map(p=>[...p.normal.toArray(),p.constant]),boom,fov:camera.fov,calls,terrainHeight:floor.y,floor}
   if(permitted)coverage.cameraRows++;else coverage.cameraRefused++
   if(calls.some(q=>q.allowed<q.ray.length))coverage.occlusion++
   for(const c of calls)for(const id of c.unsupported)coverage.shapeCounts[id]=(coverage.shapeCounts[id]??0)+1
   vis.update(dt,'eco',0);u.reach.value=vis.city;u.resolution.value.set(w,h)
   assert.equal(vis.city,305.76)
   const readRows=()=>scene.children.map(({geometry:geo})=>{
    const a=geo.attributes.tileOrigin.array,out=[]
    for(let i=0;i<geo.instanceCount;i++){
     const x=a[2*i],z=a[2*i+1],col=(grid.wrap(x)+1050)/60,r=(grid.wrap(z)+1050)/60,id=r*36+col
     assert(Number.isInteger(id)&&id>=0&&id<1296)
     out.push([id,18*Math.floor(r/2)+Math.floor(col/2),bits(x),bits(z)])
    }return out
   })
   groundDraw(p,frustum,camera.position);const bins=readRows()
   const fallback=new T.Frustum(...frustum.planes);fallback.intersectsBox=function(box){return T.Frustum.prototype.intersectsBox.call(this,box)}
   groundDraw(p,fallback,camera.position);assert.deepEqual(readRows(),bins,'original optimized/fallback terrain selection')
   assert.equal(new Set(bins.flat().map(x=>x[0])).size,bins.flat().length)
   for(const [bin,rs] of bins.entries())for(const item of rs){coverage.bins[bin]++;allPatches.add(item[0]);if(!supportedOwners.includes(item[1]))coverage.outsideSixPatches++}
   row.terrain={reach:vis.city,bins}
   exact(e,tick);rows.push(row)
  }
  exact(trace.initial,0);assert.deepEqual(plain(recovery.selection(g)),trace.initialRecovery,trace.name+' original initial recovery query');capture(0,'initial',trace.initial)
  function recoverAt(tick){
   for(const [index,action] of trace.recoveries.entries())if(action.tick===tick){
    exact(action.before,tick);capture(tick,'beforeRecover',action.before,index)
    const actual=performRecover(g,twin,tick,snapshot,recovery)
    assert.deepEqual(plain(actual),action,trace.name+'/'+tick+' real source Recover')
    if(Object.is(g.player.x,-0))coverage.negativeZeroRecover++
    coverage.actualRecoveries++;capture(tick,'afterRecover',action.after,index)
   }
  }
  recoverAt(0)
  for(const [i,row] of trace.rows.entries()){
   const tick=i+1
   g.step(1/120,row.command);twin.step(1/120,row.command)
   exact(row.expected,tick);coverage.actualTicks++
   const doRecover=trace.recoveries.some(a=>a.tick===tick)
   if(tick===nextTick||tick===trace.rows.length||doRecover){
    if(!doRecover){capture(tick,'step',row.expected);if(tick%11===0)capture(tick,'repeat',row.expected)}
    if(tick===nextTick){scheduleIndex++;nextTick=tick+schedule[scheduleIndex%schedule.length]}
   }
   recoverAt(tick)
  }
  if(trace.blocked){
   const b=trace.blocked,p=g.player,burn=burnout.lineLock(p,p.dynamics,g.surface,b.command)
   g.step(1/120,b.command)
   assert.equal(p.airborne,b.sourceAirborne);assert.equal(p.ridge,b.sourceRidge);assert.equal(g.streets.total,b.sourceStreetHits)
   assert.equal(b.burn,burn);if(b.reason==='ridge')assert(p.ridge);if(b.reason==='flight')assert(p.airborne);if(b.reason==='lineLock')assert(burn>0)
   rows.push({tick:b.tick,warp:g.warps,time:g.time,phase:'blocked',supported:false,reason:b.reason,command:b.command})
   coverage.blocked++
  }
  traces.push({name:trace.name,start:trace.start,rows})
 }
 coverage.uniquePatches=allPatches.size
 assert(coverage.actualTicks>8000&&coverage.actualRecoveries===13&&coverage.blocked===4&&coverage.westRows>0&&coverage.reverseRows>0&&coverage.variableSpins>0&&coverage.outsideSixPatches>0&&coverage.negativeZeroRecover===1)
 const sourceDigests=Object.fromEntries(await Promise.all([...names.slice(1),'src/city/view.js','src/lens.js','src/main.js'].map(async name=>[name,hash(await readFile(join(temp,name)))])))
 const out={pin,tree,profile:{node:process.version,v8:process.versions.v8,three:T.REVISION,quality:'eco',reduced:true,schedule},sourceDigest:canonicalSHA,heightSHA256:hash(heightBytes),sourceDigests,canonicalSnapshotScriptSHA256:hash(Buffer.from(sessionText)),traces,coverage}
 const bytes=Buffer.from(JSON.stringify(out));await writeFile(resolve(output),bytes,{flag:'wx'})
 console.log('CITY_X32_ORIGINAL_SOURCE_PASS',JSON.stringify({bytes:bytes.length,sha256:hash(bytes),coverage}))
} finally{await rm(temp,{recursive:true,force:true})}
