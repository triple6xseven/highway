import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
const [root,regPath,out]=process.argv.slice(2);assert(root&&regPath&&out&&process.argv.length===5&&process.version==='v24.24.0'&&process.versions.v8==='13.6.233.17-node.66')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const sha=x=>createHash('sha256').update(x).digest('hex'),load=p=>import(pathToFileURL(resolve(root,p)).href)
for(const [path,digest] of Object.entries({
'src/city/blocks-view.js':'9a30f1e83b52a1b92f7f080adfb36b3062cfe2e40b53a61f65a6b12fa32ce931',
'src/city/ocean.js':'0b2955de35225331cb22346bd54e2b587c9317c6ce97961947b0238d9b483d5d',
'src/city/paving.js':'c3770d2665b8d207ad711841694759bce4375e0f164db9c2fd3c56b6e53ecba8',
'src/city/view.js':'f87b183e9da0231bc4ea34cda854399ab36fd0e8905f6fd4c75c397691c80620',
'src/city/meet-view.js':'ac06b8e3660815809f36c1c7027672a920f59301188ed15a15c964c3ace03e44',
'src/city/air.js':'40acf9c6a2b9cd34ff415e9428f16111c21d87f966b2014b853d906e2565b78e',
'src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2',
'node_modules/three/build/three.module.js':'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341',
'node_modules/three/build/three.core.js':'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578'}))assert.equal(sha(await readFile(join(root,path))),digest,path)
const regRaw=await readFile(regPath);assert.equal(sha(regRaw),'913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5')
const registry=JSON.parse(regRaw);assert.equal(registry.sourceRevision,pin);assert.equal(registry.sourceTree,tree)
const [T,drive,conditions,blocks,grid,walls,pass,mountModule,nitro,rides,mountain,visibility,air,meets,facade,parkedSource]=await Promise.all(['node_modules/three/build/three.module.js','src/city/drive.js','src/conditions.js','src/city/blocks.js','src/city/atlas.js','src/city/walls.js','src/city/pass-camera.js','src/drive-camera.js','src/nitro-view.js','src/city/test-rides.js','src/mountain-camera.js','src/visibility.js','src/city/air.js','src/city/meet-view.js','src/city/blocks-view.js','src/city/parked.js'].map(load))
const parked=parkedSource.parked,slots=parkedSource.slots,wrap=grid.wrap
assert.equal(T.REVISION,'187');assert.deepEqual(parked.map(({id,x,y,z,angle,side})=>({id,x,y,z,angle,side})),registry.parked);assert.deepEqual(slots.map(({m,cars})=>({x:m.x,z:m.z,ids:cars.map(c=>c.id)})),registry.slots)
const view=(await readFile(join(root,'src/city/view.js'))).toString(),start=view.indexOf('    const trail='),end=view.indexOf('    const offset=mountainChase',start);assert(start>=0&&end>start)
const cameraBlock=new Function('p','g','hero','w','h','dt','reset','newRide','yaw','base','boom','drive','roadRush','camera','target','T','angle','smooth','clamp','boomLength','elevation','wrap','stockRackLift','bike','heli','nitroView','chaseMountAllowed','cityChaseBearing',
 'const air=false,test=p.prototype,showFlight=false,body=null,fp=false,bonnet=false,close=false,fromSeat=false,reduced=true,comfort=0,portrait=w/h<1,chaseMount=null,look=null,flightPose=null;\n'+view.slice(start,end)+'\nreturn {yaw,base,boom,drive,roadRush,direction,bearing};')
const [nightlife,plan,{GLTFLoader}]=await Promise.all(['src/city/nightlife.js','src/city/street-plan.js','node_modules/three/examples/jsm/loaders/GLTFLoader.js'].map(load))
const glb=await readFile(process.env.HWY_PALM_GLB);assert.equal(sha(glb),'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
const asset=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'')
let geom;asset.scene.traverse(o=>{if(o.isMesh&&o.name==='Palm')geom=o.geometry});assert(geom);assert.equal(geom.attributes.position.count,3356);assert.equal(geom.index.count,5034)
const catalogue=plan.forest.palm.map(o=>{const {id,x,y,z,angle,scale,h}=o,owner=blocks.chunkIndex(x,z),collider=plan.sites[id];assert(plan.districts[owner].includes(collider));assert.equal(collider.kind,'palm');assert.equal(collider.sound,'wood');assert.equal(h,10*scale);return{id,owner,x,y,z,angle,scale,h}})
assert.equal(catalogue.length,76);assert.deepEqual(catalogue.map(x=>x.id),Array.from({length:76},(_,i)=>6538+i))
const fixture=Buffer.from(JSON.stringify({schema:1,cityVersion:grid.cityVersion,sourceRevision:pin,sourceTree:tree,world:grid.size,sourceGeometrySHA256:sha(glb),palms:catalogue})+'\n')
assert.equal(sha(fixture),'795192447cbd9afaa1459f9f7afc8c7c92dea34a9fa2d0e8f347ce4243bd0b1a')
const palmsScene=new T.Scene(),uPalm={reach:{value:292+172*.08},pcFoliage:{value:0}},finish=g=>{let step;do{step=g.next()}while(!step.done);return step.value}
const update=finish(nightlife.makePalms(palmsScene,uPalm,geom,()=>{})),[palms,pines]=palmsScene.children
assert(palms.isInstancedMesh&&pines.isInstancedMesh);assert(palms.geometry===geom);assert.equal(palms.instanceMatrix.count,48);assert.equal(pines.instanceMatrix.count,210)
assert.equal(palms.material.side,T.DoubleSide);assert.equal(palms.material.transparent,false);assert.equal(palms.material.depthWrite,true);assert.equal(palms.material.depthTest,true)
const vertexSHA=sha(palms.material.vertexShader),fragmentSHA=sha(palms.material.fragmentShader)
const atmosScene=new T.Scene(),u={}
for(const [key,value]of Object.entries({clock:0,tideTime:0,flow:0,abyss:0,magic:0,submerged:0,groundTint:new T.Vector3(),horizonColor:new T.Vector3(),storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0)}))u[key]={value}
const sky=air.makeAtmosphere(atmosScene,u),vis=new visibility.Visibility({detail:{value:0}});vis.update(0,'eco',0);assert.equal(vis.city,305.76);assert.equal(vis.skyline,660.04)
const stateRows=[],allIDs=new Set(),depthIDs=new Set(),w=986,h=455
// Exact *original* supported City.travel controlled source placements into actual
// west reef shoreline, then real step. No native Stage or delivery permit.
// Starts sample dry, below threshold, taper, full depth in the same slot lane.
for(const x of [-114,-108,-101]){
 for(const z of [-284,-285.3,-286.5,-290,-296,-303,-304]){
  const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');assert.equal(g.setup.name,'ZXC mobile')
  if(!g.travel('orbital',0,{x,z,azimuth:Math.PI}))continue
  if(g.player.x!==x||g.player.z!==z)continue // no hidden reposition
  const camera=new T.PerspectiveCamera(),target=new T.Vector3(),mount=new mountModule.DriveCamera(),mountainChase=pass.passChase(),nv=new nitro.NitroView(),hero={userData:{tallWing:false}}
  let cameraState={yaw:0,base:0,boom:9,drive:0,roadRush:0}
  for(let tick=0;tick<=24;tick++){
   if(tick>0)g.step(1/120,{throttle:0,brake:0,steer:0,handbrake:false,nitro:false,donut:false})
   const p=g.player;assert(!p.ridge&&!p.airborne&&!p.prototype)
   camera.near=.23;camera.far=915;camera.aspect=w/h
   cameraState=cameraBlock(p,g,hero,w,h,tick?1/120:0,tick===0,tick===0,cameraState.yaw,cameraState.base,cameraState.boom,cameraState.drive,cameraState.roadRush,camera,target,T,grid.angle,grid.smooth,grid.clamp,walls.boomLength,grid.elevation,grid.wrap,mountain.stockRackLift,rides.bike,rides.heli,nv,null,null)
   const off=mountainChase(g,camera,w,h,null,false,false,tick?1/120:0,0,0,tick===0,false,0,'chase',null);assert.equal(off,undefined)
   mount.apply(camera,p,tick?1/120:0,false,tick===0,false,true,0);pass.commitCityProjection(camera,w,h,off);camera.updateMatrixWorld(true);assert.equal(camera.fov,53)
   u.clock.value=g.time;u.tideTime.value=g.time*.31;u.reach.value=vis.city;u.horizonRange.value=Math.min(680,vis.skyline);sky(p,camera,true)
   assert.equal(u.abyss.value,grid.oceanDepth(p.x,p.z))
   if(tick!==0&&tick!==24)continue
   const glClip=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse),frustum=new T.Frustum().setFromProjectionMatrix(glClip)
   update(g,frustum,true,true)
   const byPose=new Map(catalogue.map(o=>[`${Math.fround(p.x+grid.wrap(o.x-p.x))},${Math.fround(p.z+grid.wrap(o.z-p.z))}`,o.id]))
   const rows=[]
   assert.equal(palms.visible,palms.count>0);assert(palms.count<=31)
   for(let i=0;i<palms.count;i++){const a=palms.instanceMatrix.array.subarray(i*16,i*16+16),id=byPose.get(`${a[12]},${a[14]}`);assert(id!==undefined);allIDs.add(id);if(u.abyss.value>.01)depthIDs.add(id);rows.push({id,words:Array.from(new Uint32Array(a.buffer,a.byteOffset,16))})}
   if(!rows.length)continue
   const palette=[...u.zenith.value.toArray(),...u.haze.value.toArray(),...u.accent.value.toArray(),...u.groundTint.value.toArray(),u.submerged.value,u.abyss.value,u.twilight.value,u.magic.value].map(Math.fround)
   const m=Array.from({length:16},()=>[0,0,0,0]);m[0]=[...camera.position.toArray().map(Math.fround),0];m[1]=[...palette.slice(0,3),0];m[2]=[...palette.slice(3,6),0];m[3]=[...palette.slice(6,9),0];m[12]=[g.time,g.time*.31,palette[12],palette[13]].map(Math.fround);m[13]=[vis.city,vis.skyline,palette[14],0].map(Math.fround);m[14]=[0,0,0,38]
   stateRows.push({label:`source-${x}-${z}-${tick}`,tick,time:g.time,owner:blocks.chunkIndex(p.x,p.z),x:p.x,z:p.z,width:w,height:h,eye:camera.position.toArray(),view:camera.matrixWorldInverse.elements.slice(),projection:camera.projectionMatrix.elements.slice(),glClip:glClip.elements.slice(),palette,material:m,planes:frustum.planes.map(p=>[...p.normal.toArray(),p.constant]),hits:Array.from(g.streets.active.entries()).map(([id,e])=>({id,at:e.at,vx:e.vx,vz:e.vz})),rows,pineCount:pines.count})
  }
 }
}
assert(stateRows.some(a=>a.material[12][3]===0)&&stateRows.some(a=>a.material[12][3]>0&&a.material[12][3]<=.01)&&stateRows.some(a=>a.material[12][3]>.01&&a.material[12][3]<1)&&depthIDs.size>0)
const receipt={sourceRevision:pin,sourceTree:tree,sourceOnly:true,controlledOriginalTravel:true,actualNativeStage:false,actualMetal:false,fixtureSHA:sha(fixture),vertexSHA,fragmentSHA,stats:{rows:stateRows.length,active:stateRows.filter(a=>a.material[12][3]>.01).length,sourcePalmIDs:[...allIDs],activePalmIDs:[...depthIDs]},states:stateRows}
await mkdir(out);await writeFile(join(out,'source.json'),JSON.stringify(receipt));await writeFile(join(out,'PalmCityPlacements.json'),fixture);await writeFile(join(out,'original.vert.glsl'),palms.material.vertexShader);await writeFile(join(out,'original.frag.glsl'),palms.material.fragmentShader)
console.log('ORIGINAL_PALM_REEF_SOURCE_PASS',JSON.stringify(receipt.stats),sha(await readFile(join(out,'source.json'))))
