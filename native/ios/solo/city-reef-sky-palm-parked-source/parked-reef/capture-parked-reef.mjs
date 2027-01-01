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
const material=facade.facadeMaterial({},false,false),scene=new T.Scene(),update=meets.buildMeets(scene,material),batches=scene.children
assert.equal(batches.length,4);assert(batches.every(m=>m.isInstancedMesh&&m.material===material&&m.instanceMatrix.count===63&&!m.frustumCulled));assert.equal(material.side,T.DoubleSide);assert.equal(material.depthFunc,T.LessEqualDepth);assert.equal(material.depthWrite,true);assert.equal(material.depthTest,true);assert.equal(material.transparent,false);assert.deepEqual(material.defines,{});
const vertexSHA=sha(material.vertexShader),fragmentSHA=sha(material.fragmentShader);assert.equal(vertexSHA,'94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db');assert.equal(fragmentSHA,'a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7')
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength),u8=n=>Buffer.from([n]),u16=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b}
const chunks=[Buffer.from('HCPARK01'),Buffer.from(pin,'hex'),Buffer.from(tree,'hex'),Buffer.from(vertexSHA,'hex'),Buffer.from(fragmentSHA,'hex'),u8(4),u8(63)],matrix=new T.Matrix4(),models=[]
for(const c of parked){matrix.makeRotationY(c.angle+(c.side<0?Math.PI:0));const a=new Float32Array(matrix.elements);chunks.push(u8(c.color),raw(a.subarray(0,12)))}
for(const [color,m] of batches.entries()){
 const g=m.geometry;g.computeBoundingBox();const p=g.attributes.position,t=g.attributes.tint,ix=g.index;assert(p.array instanceof Float32Array&&t.array instanceof Uint8Array&&ix.array instanceof Uint16Array);assert.equal(p.count,t.count);assert.equal(ix.count,p.count/4*6)
 const bytes=Buffer.alloc(p.count*16),modes=Array(8).fill(0);for(let i=0;i<p.count;i++){raw(p.array.subarray(i*3,i*3+3)).copy(bytes,i*16);raw(t.array.subarray(i*4,i*4+4)).copy(bytes,i*16+12);modes[t.array[i*4+3]]++;assert([0,2,7].includes(t.array[i*4+3]))}
 chunks.push(u8(color),u16(p.count),u16(ix.count),bytes,raw(ix.array));models.push({color,vertices:p.count,indices:ix.count,modes,verticesSHA:sha(bytes),indicesSHA:sha(raw(ix.array))})
}
const pack=Buffer.concat(chunks);assert.equal(sha(pack),'8a177794423acdd734d37be4207833069ba61d934d49fde99b09d0dfa59123e2')
const atmosScene=new T.Scene(),u={}
for(const [key,value]of Object.entries({clock:0,tideTime:0,flow:0,abyss:0,magic:0,submerged:0,groundTint:new T.Vector3(),horizonColor:new T.Vector3(),storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0)}))u[key]={value}
const sky=air.makeAtmosphere(atmosScene,u),vis=new visibility.Visibility({detail:{value:0}});vis.update(0,'eco',0);assert.equal(vis.city,305.76);assert.equal(vis.skyline,660.04)
const stateRows=[],allIDs=new Set(),depthIDs=new Set(),w=986,h=455
// Exact *original* supported City.travel controlled source placements into actual
// west reef shoreline, then real step. No native Stage or delivery permit.
// Starts sample dry, below threshold, taper, full depth in the same slot lane.
for(const x of [-359,-356,-355,-352,-347,-340,-332,-323,-300]){
 for(const z of [-419,-414]){
  const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');assert.equal(g.setup.name,'ZXC mobile')
  if(!g.travel('orbital',0,{x,z,azimuth:-Math.PI/2}))continue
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
   update(g,frustum,true)
   const rows=batches.map((m,color)=>Array.from({length:m.count},(_,i)=>{const a=m.instanceMatrix.array.subarray(i*16,i*16+16),ids=parked.filter(c=>c.color===color&&Math.fround(p.x+wrap(c.x-p.x))===a[12]&&Math.fround(c.y)===a[13]&&Math.fround(p.z+wrap(c.z-p.z))===a[14]);assert.equal(ids.length,1);const c=ids[0];assert(!parkedSource.parkedHidden(g.trafficFlow,c.id));allIDs.add(c.id);if(u.abyss.value>.01)depthIDs.add(c.id);return {id:c.id,words:Array.from(new Uint32Array(a.buffer,a.byteOffset,16))}}))
   if(!rows.some(g=>g.length))continue
   const palette=[...u.zenith.value.toArray(),...u.haze.value.toArray(),...u.accent.value.toArray(),...u.groundTint.value.toArray(),u.submerged.value,u.abyss.value,u.twilight.value,u.magic.value].map(Math.fround)
   const m=Array.from({length:16},()=>[0,0,0,0]);m[0]=[...camera.position.toArray().map(Math.fround),0];m[1]=[...palette.slice(0,3),0];m[2]=[...palette.slice(3,6),0];m[3]=[...palette.slice(6,9),0];m[12]=[g.time,g.time*.31,palette[12],palette[13]].map(Math.fround);m[13]=[vis.city,vis.skyline,palette[14],0].map(Math.fround);m[14]=[0,0,0,38]
   stateRows.push({label:`source-${x}-${z}-${tick}`,tick,time:g.time,owner:blocks.chunkIndex(p.x,p.z),x:p.x,z:p.z,width:w,height:h,eye:camera.position.toArray(),view:camera.matrixWorldInverse.elements.slice(),projection:camera.projectionMatrix.elements.slice(),glClip:glClip.elements.slice(),palette,material:m,planes:frustum.planes.map(p=>[...p.normal.toArray(),p.constant]),parkedUntil:Array.from(g.trafficFlow.parkedUntil),batches:rows})
  }
 }
}
assert(stateRows.some(a=>a.material[12][3]===0)&&stateRows.some(a=>a.material[12][3]>0&&a.material[12][3]<=.01)&&stateRows.some(a=>a.material[12][3]>.01&&a.material[12][3]<1)&&stateRows.some(a=>a.material[12][3]===1)&&depthIDs.size>0)
const receipt={sourceRevision:pin,sourceTree:tree,sourceOnly:true,controlledOriginalTravel:true,actualNativeStage:false,actualMetal:false,models,packSHA:sha(pack),vertexSHA,fragmentSHA,stats:{rows:stateRows.length,active:stateRows.filter(a=>a.material[12][3]>.01).length,parkedIDs:[...allIDs],activeParkedIDs:[...depthIDs]},states:stateRows}
await mkdir(out);await writeFile(join(out,'source.json'),JSON.stringify(receipt));await writeFile(join(out,'ParkedTraffic.native.bin'),pack);await writeFile(join(out,'original.vert.glsl'),material.vertexShader);await writeFile(join(out,'original.frag.glsl'),material.fragmentShader)
console.log('ORIGINAL_PARKED_REEF_SOURCE_PASS',JSON.stringify(receipt.stats),sha(await readFile(join(out,'source.json'))))
