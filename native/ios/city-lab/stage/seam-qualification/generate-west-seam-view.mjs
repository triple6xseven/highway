// Test-only original City view witness for the already qualified X19 raw
// source trajectories. No source pose is consumed by native simulation.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim(),sha=b=>createHash('sha256').update(b).digest('hex')
const [source,archivePath,output]=process.argv.slice(2);assert(source&&archivePath&&output&&process.argv.length===5);assert.equal(git('rev-parse',pin+':src'),tree)
const session=JSON.parse(await readFile(source)),archiveBytes=await readFile(archivePath),archive=JSON.parse(archiveBytes)
assert.equal(session.sourceRevision,pin);assert.equal(session.sourceTree,tree);assert.equal(sha(archiveBytes),'f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8')
assert.equal(session.trafficBoundary.tick,285);assert.equal(session.trafficBoundary.destroyed,1)
const work=await mkdtemp(join(tmpdir(),'source-west-seam-view-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 const tar=join(work,'src.tar');git('archive','-o',tar,pin,...paths,'package.json');execFileSync('tar',['-xf',tar,'-C',work])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 const [T,blocks,grid,walls,pass,drive,nitro,rides,mountain]=await Promise.all(['node_modules/three/build/three.module.js','src/city/blocks.js','src/city/atlas.js','src/city/walls.js','src/city/pass-camera.js','src/drive-camera.js','src/nitro-view.js','src/city/test-rides.js','src/mountain-camera.js'].map(load))
 assert.equal(T.REVISION,'187');const legacy=new Set([170,171,188,189]),qualified=new Set([169,170,171,187,188,189]);assert.deepEqual(archive.tiles.map(t=>t.id),[169,170,171,187,188,189])
 const view=await readFile(join(work,'src/city/view.js'),'utf8'),lens=await readFile(join(work,'src/lens.js'),'utf8'),world=await readFile(join(work,'src/world.js'),'utf8'),wallText=await readFile(join(work,'src/city/walls.js'),'utf8')
 for(const c of ['const comfort=reduced?0:1,portrait=w/h<1','camera.near=fp||bonnet||g.cinematic ? .1 : .23','camera.far=915','camera.fov=lens.framedFov(camera.fov)','commitCityProjection(camera,w,h,devCameraActive?undefined:offset)'])assert(view.includes(c));assert(world.includes('camera.aspect=aspect'))
 // Actual source bearing/base and mount blocks, exact pinned functions.
 // Each witness is an explicit reselected stock reduced Chase cut (dt=0),
 // not an invented continuation of camera history across a missing view.
 const begin=view.indexOf('    const trail=air?0:p.ridge?'),end=view.indexOf('    const cinema=chaseMount&&',begin);assert(begin>=0&&end>begin)
 const bearingLine=view.match(/const bearing=\(cinema\?chaseMount\.yaw:yaw\)[^\n]*/)?.[0];assert(bearingLine)
 const bearingBlock=new Function('p','g','dt','reset','yaw','base','T','angle','smooth','clamp',`const air=false,showFlight=false,body=null,fp=false,bonnet=false,comfort=0,flightPose=null,cinema=false,chaseMount=null,turn=0;\n${view.slice(begin,end)}\n${bearingLine}\nreturn {direction,bearing,base};`)
 const fovLine=view.match(/camera\.fov=\(fp\?64:portrait\?64:53\)[^\n]*/)?.[0];assert(fovLine)
 const start=view.indexOf('      const wing=!test&&hero.userData.tallWing'),stop=view.indexOf('\n    }\n    const offset=mountainChase',start);assert(start>=0&&stop>start)
 const mountBlock=new Function('p','g','hero','w','h','dt','reset','base','bearing','boom','camera','target','T','boomLength','elevation','wrap','smooth','stockRackLift','bike','heli',`const fp=false,bonnet=false,close=false,air=false,test=0,cinema=false,chaseMount=null,comfort=0,portrait=w/h<1,turn=0,tilt=0,drive=0,push=0,roadRush=0,hot=false,sn=Math.sin(bearing),cs=Math.cos(bearing);\n${fovLine}\n${view.slice(start,stop)}\nreturn {boom,squeezed,want,rise};`)
 const framed=new Function('fov','wideActive','lensFlags','updateWide','fisheyeFov','return '+lens.match(/return wideActive\(\)\?updateWide\(\):lensFlags\.x\?fisheyeFov\(fov,lensFlags\.x\):fov/)?.[0].slice(7))
 const transform=new T.Matrix4().set(1,0,0,0,0,1,0,0,0,0,.5,.5,0,0,0,1),traces=[],crossings=[],contacts=[]
 let nativeCameraCandidates=0,missingCamera=0,total=0
 function cameraSample(e,w,h){
   const b=e.pose.body,p={...b,grade:e.pose.grade,slip:e.pose.slip,roll:e.tyres.suspension.roll,airPitch:e.pose.airPitch,airY:0,ridge:0,prototype:0,reverse:e.pose.reverse,nitro:e.controls.assists.nitro},g={player:p,lookBack:false,cinematic:false,streets:{shelters:[]}}
   assert.equal(e.source.trafficDestroyed,0);assert.equal(e.source.trafficScored,0);assert(!b.airborne&&!e.source.airY&&!e.source.ridge&&!e.pose.tumbleRoll&&!e.pose.tumblePitch)
   const dt=0,reset=true,q=bearingBlock(p,g,dt,reset,0,0,T,grid.angle,grid.smooth,grid.clamp),c=new T.PerspectiveCamera(),target=new T.Vector3(),hero={userData:{tallWing:false}},driveCamera=new drive.DriveCamera(),mountainChase=pass.passChase(),nv=new nitro.NitroView(),calls=[];let floor=null
   c.near=.23;c.far=915;c.aspect=w/h
   const ray=(p,sn,cs,y,rise,length,shelters)=>{
     assert.deepEqual(shelters,[]);const mx=p.x-sn*length*.5,mz=p.z+cs*length*.5,midpointTile=blocks.chunkIndex(mx,mz),near=blocks.solidsAt(mx,mz)
     // Exact six source tiles only, no specialized/fractured shelter branch
     // hidden by the empty shelter test fixture.
     assert(qualified.has(midpointTile));assert(near.every(b=>['tower','sceneProp','portal'].includes(b.kind)&&!b.tapeBeachShelter&&!b.copperStem&&!b.galleryLamp&&!b.orchidStem&&b.area===4))
     const allowed=walls.boomLength(p,sn,cs,y,rise,length,shelters);calls.push({midpointTile,nearby:near.map(r=>r.serial),allowed});return allowed
   }
   const elev=(x,z)=>{floor={x,z,y:grid.elevation(x,z),tile:blocks.chunkIndex(x,z)};return floor.y}
   const r=mountBlock(p,g,hero,w,h,dt,reset,q.base,q.bearing,9,c,target,T,ray,elev,grid.wrap,grid.smooth,mountain.stockRackLift,rides.bike,rides.heli)
   assert.equal(nv.update(p.nitro,dt,false,reset),0)
   const offset=mountainChase(g,c,w,h,null,false,false,dt,0,0,reset,false,0,'chase',null);assert.equal(offset,undefined)
   driveCamera.apply(c,p,dt,false,reset,false,true,0);c.fov=framed(c.fov,()=>false,{x:0},()=>{throw Error('wide')},()=>{throw Error('fish')});pass.commitCityProjection(c,w,h,offset);c.updateMatrixWorld(true)
   assert.equal(c.fov,w/h<1?64:53);assert(floor&&qualified.has(floor.tile)&&calls.length===1+(r.squeezed>0?1:0))
   const permitted=calls.every(q=>legacy.has(q.midpointTile))&&legacy.has(floor.tile),projection=transform.clone().multiply(c.projectionMatrix)
   if(permitted)nativeCameraCandidates++;else missingCamera++;total++
   return {tick:e.ticks,width:w,height:h,bodyTile:blocks.chunkIndex(b.x,b.z),permitted,bearing:q.bearing,base:q.base,eye:c.position.toArray(),target:target.toArray(),fov:c.fov,boom:r.boom,squeezed:r.squeezed,terrainHeight:floor.y,calls,floorTile:floor.tile,clip:projection.clone().multiply(c.matrixWorldInverse).elements}
 }
 for(const t of session.traces.filter(t=>t.rows.length>1)){
   const states=[t.initial,...t.rows.map(r=>r.expected)],samples=new Set([0,t.rows.length]);let last=blocks.chunkIndex(t.initial.pose.body.x,t.initial.pose.body.z)
   for(let i=1;i<states.length;i++){
     const e=states[i],b=e.pose.body,row=t.rows[i-1],tile=blocks.chunkIndex(b.x,b.z);assert.equal(e.ticks,i);assert(qualified.has(tile))
     if(i%120===0)samples.add(i)
     if(tile!==last){crossings.push({name:t.name,tick:i,from:last,to:tile});for(let d=-2;d<=2;d++)if(i+d>=0&&i+d<states.length)samples.add(i+d)}
     for(const id of row.streetIDs){const o=archive.streetRecords.find(s=>s.id===id);assert(o);const obstacleTile=blocks.chunkIndex(o.x,o.z);contacts.push({name:t.name,tick:i,bodyTile:tile,id,kind:o.kind,obstacleTile,x:o.x,z:o.z});for(let d=-1;d<=1;d++)if(i+d>=0&&i+d<states.length)samples.add(i+d)}
     last=tile
   }
   const rows=[];for(const tick of [...samples].sort((a,b)=>a-b))for(const [w,h] of [[896,414],[414,896]])rows.push(cameraSample(states[tick],w,h))
   traces.push({name:t.name,rows})
 }
 assert.deepEqual(crossings.filter(c=>[169,187].includes(c.to)&&[170,188].includes(c.from)).map(c=>c.tick),[309,314,309])
 assert.deepEqual(crossings.filter(c=>[170,188].includes(c.to)&&[169,187].includes(c.from)).map(c=>c.tick),[1031,1254,1032])
 assert.deepEqual(contacts.filter(c=>[169,187].includes(c.obstacleTile)).map(c=>[c.tick,c.id,c.kind]),[[19,6031,'lamp'],[22,6097,'lamp'],[22,9974,'phone']]);assert(contacts.length===5&&nativeCameraCandidates>0&&missingCamera>0)
 await writeFile(output,JSON.stringify({pin,tree,archiveSHA:sha(archiveBytes),sourceDigests:{view:sha(view),lens:sha(lens),walls:sha(wallText)},traces,crossings,contacts,total,nativeCameraCandidates,missingCamera}))
 console.log('CITY_WEST_SEAM_SOURCE_VIEW',JSON.stringify({source:pin,crossings,contacts,total,nativeCameraCandidates,missingCamera}))
} finally {await rm(work,{recursive:true,force:true})}
