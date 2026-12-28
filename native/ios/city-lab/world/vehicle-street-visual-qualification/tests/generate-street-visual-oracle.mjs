// Actual source renderer CPU row capture from untouched pinned street-view,
// street-plan, Three r187 geometry and real Camera/Frustum. No WebGL/audio.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert.equal(git('rev-parse',pin+':src'),tree)
const output=process.argv[2];assert(output&&process.argv.length===3)
const work=await mkdtemp(join(tmpdir(),'city-street-visual-pin-'))
const sha=b=>createHash('sha256').update(b).digest('hex')
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths,'package.json');execFileSync('tar',['-xf',archive,'-C',work])
 await symlink(await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules')),join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 const [T,plan,blocks,street,view,drive,conditions,footprints]=await Promise.all(['node_modules/three/build/three.module.js','src/city/street-plan.js','src/city/blocks.js','src/city/street.js','src/city/street-view.js','src/city/drive.js','src/conditions.js','src/city/street-footprints.js'].map(load))
 assert.equal(T.REVISION,'187')
 const sourcePaths=['street-view.js','street-plan.js','street-models.js','prop-geometry.js','street.js','street-footprints.js','signals.js','nightlife.js','glow-window.js']
 const sourceDigests=Object.fromEntries(await Promise.all(sourcePaths.map(async p=>[p,sha(await readFile(join(work,'src/city',p)))])))
 const tiles=[170,171,188,189],owned=plan.sites.filter(o=>tiles.includes(blocks.chunkIndex(o.x,o.z))),props=owned.filter(o=>plan.streetKinds.includes(o.kind))
 assert.equal(plan.sites.length,11310);assert.equal(owned.length,157);assert.equal(props.length,140)
 const fixture=JSON.parse(await readFile(fileURLToPath(new URL('../../fixtures/HeliosOrbitalTiles.json',import.meta.url))))
 assert.equal(fixture.sourceRevision,pin);assert.equal(fixture.streetRecords.length,159)
 assert.deepEqual(fixture.tiles.flatMap(t=>t.streetOwned).sort((a,b)=>a-b),owned.map(o=>o.id))
 // Canonical source fields directly from actual catalogue, not Swift or the
 // physical fixture. JSON archive normalizes -0 to +0, nothing else.
 const data=[]
 const word=n=>{const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(n));data.push(b)}
 const number=n=>{const b=Buffer.alloc(8);b.writeDoubleLE(n===0?0:n);data.push(b)}
 const string=s=>{const b=Buffer.from(s);word(b.length);data.push(b)}
 const opt=x=>{data.push(Buffer.from([x===undefined?0:1]));if(x!==undefined)number(Number(x))}
 for(const o of owned){word(o.id);word(blocks.chunkIndex(o.x,o.z));string(o.kind);string(o.sound)
   for(const v of [o.x,o.y,o.z,o.w,o.d,o.h,o.mass,o.sn,o.cs,footprints.streetQueryRange(o.kind)])number(v)
   for(const k of ['yaw','radius','gx','gz','zone','seed','delay','across'])opt(o[k])
 }
 const digest=sha(Buffer.concat(data));console.log('AUTHORED_STREET_CATALOGUE',digest)
 const uniforms={reach:{value:305.76}},scene=new T.Scene(),generator=view.makeStreetProps(scene,uniforms,()=>{})
 let step=generator.next();while(!step.done)step=generator.next();const draw=step.value
 const names=[...plan.streetKinds,'farLamp'],meshes=scene.children.filter(o=>o.isInstancedMesh)
 assert.equal(meshes.length,names.length);const glows=scene.children.find(o=>o.isPoints);assert(glows)
 const glowSites=plan.sites.filter(o=>o.kind==='lamp'||o.kind==='kiosk'),glowIndices=new Map(glowSites.map((o,i)=>[o.id,i]))
 assert.equal(glowSites.length,glows.geometry.getAttribute('position').count)
 const bits=a=>Array.from(new Uint32Array(Float32Array.from(a).buffer))
 const typedDigest=a=>sha(Buffer.from(a.buffer,a.byteOffset,a.byteLength))
 const geometry=meshes.map((m,i)=>({kind:names[i],vertexCount:m.geometry.getAttribute('position').count,indexCount:m.geometry.index.count,
   position:typedDigest(m.geometry.getAttribute('position').array),hinge:typedDigest(m.geometry.getAttribute('hinge').array),tint:typedDigest(m.geometry.getAttribute('tint').array),index:typedDigest(m.geometry.index.array)}))
 const camera=new T.PerspectiveCamera(72,896/414,.08,660.04),frustum=new T.Frustum(),clip=new T.Matrix4()
 const lookup=(o)=>{
   let result=null
   for(const [i,m] of meshes.entries())for(let j=0;j<m.count;j++){
     const matrix=m.instanceMatrix.array.subarray(j*16,j*16+16),id=Math.round(matrix[7]/.039)
     if(id!==o.id)continue;assert(!result,'duplicate actual source row');assert.equal(names[i]==='farLamp'?'lamp':names[i],o.kind)
     result={batch:names[i],matrix:bits(matrix),palette:bits(m.instanceColor.array.subarray(j*3,j*3+3)),event:bits(m.geometry.getAttribute('event').array.subarray(j*4,j*4+4))}
   }return result
 }
 const point=(o)=>{const i=glowIndices.get(o.id);if(i===undefined)return null;const p=glows.geometry.getAttribute('position'),t=glows.geometry.getAttribute('tint'),e=glows.geometry.getAttribute('extent');return {position:bits(p.array.subarray(i*3,i*3+3)),tint:Array.from(t.array.subarray(i*3,i*3+3)),extent:bits([e.array[i]])[0]}}
 const dt=1/120,template=new drive.City(668,31,'sport');conditions.setWeather(template,'clear');assert.equal(template.setup.mass,1345)
 const body=(o,v=12)=>({support:{x:o.x,z:o.z,altitude:o.y,mx:-.5,mz:-12.25,v,vx:0,azimuth:0,airborne:false,loose:0,kerbLift:0,
   heaveRate:0,deflection:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false},yawRate:0,airY:0})
 const player=(input)=>({...template.player,...input.support,airY:input.airY,dynamics:{...template.player.dynamics,heaveRate:input.support.heaveRate,deflection:input.support.deflection,yawRate:input.yawRate}})
 const sourceHit=(hit)=>hit?{id:hit.id,seq:hit.seq,at:hit.at,vx:hit.vx,vz:hit.vz,sound:hit.sound}:null
 const samples=[]
 function observe(o,game,time,trafficClock,reduced,eco=true,dx=2,dz=12,reach=305.76,carOverride=null){
   const eye={x:o.x+dx,y:o.y+5,z:o.z+dz},car=carOverride??game.player
   camera.position.set(eye.x,eye.y,eye.z);camera.lookAt(o.x+Math.round(dx/2160)*2160,o.y+o.h*.5,o.z+Math.round(dz/2160)*2160);camera.updateMatrixWorld(true)
   clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(clip)
   uniforms.reach.value=reach
   draw({...game,time,trafficFlow:{clock:trafficClock},player:car},camera,frustum,eco,reduced,false)
   const hit=game.streets.active.get(o.id),row=lookup(o),glow=point(o),age=hit?time-hit.at:99
   return {id:o.id,kind:o.kind,tile:blocks.chunkIndex(o.x,o.z),time,trafficClock,eye,reach,eco,reduced,
     body:{x:car.x,z:car.z,altitude:car.altitude},hit:sourceHit(hit),collision:!!hit&&age>=0&&age<street.streetHitLifetime,row,glow}
 }
 // Actual source pristine row for every placement. Some original props
 // are camera-near faded; orient a real camera and require actual draw.
 for(const o of props){const g={player:player(body(o,0)),streets:new street.StreetState(),setup:template.setup,time:0};g.player.mx=0;g.player.mz=0
   const r=observe(o,g,0,0,true);assert(r.row,`pristine source row missing ${o.id}`);samples.push(r)
   if(o.kind==='lamp')for(const [dx,dz,eco] of [[2,65,true],[2,65,false],[2,90,false]]){
     const far=observe(o,g,0,0,true,eco,dx,dz);assert(far.row);samples.push(far)
   }
   if(o.kind==='signal')for(const n of [0,5,10,13,16,19,37.2]){const r=observe(o,g,0,n,true);assert(r.row);samples.push(r)}
 }
 // Toroidal row translation: actual world repeats, site and collision
 // identity stay fixed. Source frame camera uses the nearest periodic image.
 for(const o of props.filter(o=>['lamp','table','pot'].includes(o.kind)).slice(0,9)){
   const g={player:player(body(o,0)),streets:new street.StreetState(),setup:template.setup,time:0}
   const r=observe(o,g,0,0,true,true,2162,12);assert(r.row);samples.push(r)
 }
 // Exact near-car fade with real source view, including never erase near
 // bumper and source <.001 suppression before lifetime fade.
 for(const o of props.filter(o=>['lamp','table','pot'].includes(o.kind)).slice(0,12))for(const dz of [2,8,24]){
   const g={player:player(body(o,0)),streets:new street.StreetState(),setup:template.setup,time:0}
   samples.push(observe(o,g,0,0,true,true,0,-12,305.76,{x:o.x,z:o.z+dz,altitude:o.y+1}))
 }
 // Genuine StreetState.tick contacts, shared real source history at actual
 // authored site. Native host uses real StreetResponseKernel for identical
 // input and stationary later ticks; no manufactured damage event.
 const traces=[]
 const kinds=[...new Set(props.map(o=>o.kind))]
 for(const kind of kinds){const o=props.find(o=>o.kind===kind),s=new street.StreetState(),first=body(o),rows=[]
   for(const time of [0,.5,1.739999,1.74,2.1,2.65,2.650001,15.999,16,16.28,16.559999,16.56,16.579999,16.58,17.1]){
     const input=time===0?first:body(o,0);if(time!==0){input.support.mx=0;input.support.mz=0}
     const g={player:player(input),streets:s,setup:template.setup,time};s.tick(g,dt);if(time===0)assert(s.active.has(o.id),`actual contact missing ${o.id}`)
     const normal=observe(o,g,time,time,false),reduced=observe(o,g,time,time,true)
     rows.push({input,normal,reduced})
   }
   assert(rows[0].normal.row&&!rows[0].reduced.row);assert(!rows[6].normal.row)
   assert(rows[8].normal.row&&rows[8].reduced.row&&rows[8].normal.row.event[3]===0)
   assert(rows[11].normal.collision&&rows[11].normal.row.event[3]!==0&&!rows[13].normal.collision)
   traces.push({kind,id:o.id,rows})
 }
 // Actual live drive, untouched twin and raw stock controls. Source
 // projection observation must not change actual player/history.
 const live=[]
 const routes=[['streetBoundary',[-108,32,.7],6033,120,.4,.08],['streetSignal',[16.42,112.68,0],11252,160,.65,0],['streetTable',[13.5,100,0],45,130,.65,0],['streetRailing',[-86.23050416018813,110.9,0],9817,150,.65,0],['streetFountain',[-60,185,0],9993,140,.65,0]]
 for(const [start,[x,z,azimuth],id,count,throttle,steer] of routes){const g=new drive.City(668,31,'sport'),twin=new drive.City(668,31,'sport');for(const t of [g,twin]){conditions.setWeather(t,'clear');assert(t.travel('orbital',0,{x,z,azimuth}))}
   const rows=[],o=plan.sites[id],command={steer,throttle,brake:0,handbrake:0,nitro:false}
   for(let i=0;i<count;i++){g.step(dt,command);twin.step(dt,command);assert.deepEqual(g.player,twin.player);assert.deepEqual(g.streets.active,twin.streets.active)
     const sample=observe(o,g,g.time,g.trafficFlow.clock,true);assert.deepEqual(g.player,twin.player);assert.deepEqual(g.streets.active,twin.streets.active)
     rows.push({command,sample});if(g.player.airborne||g.player.airY!==0||g.player.ridge)break
   }
   assert(rows.some(r=>r.sample.hit));live.push({start,rows})
 }
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,sourceDigests,digest,owned:owned.map(o=>({id:o.id,kind:o.kind,tile:blocks.chunkIndex(o.x,o.z)})),geometry,samples,traces,live}))
 console.log('CITY_STREET_VISUAL_ORIGINAL',JSON.stringify({sourceDigests,digest,owned:owned.length,props:props.length,geometry:geometry.map(({kind,vertexCount,indexCount})=>[kind,vertexCount,indexCount]),pristine:samples.length,actualContactTraces:traces.length,contactRows:traces.reduce((n,t)=>n+t.rows.length,0),liveTicks:live.reduce((n,t)=>n+t.rows.length,0)}))
}finally{await rm(work,{recursive:true,force:true})}
