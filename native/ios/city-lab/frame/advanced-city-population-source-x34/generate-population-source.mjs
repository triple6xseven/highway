// Actual original City source object population and Three CPU projectObject
// traversal. No WebGL allocation, texture pixels, synthetic camera or sound.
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
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim(),hash=b=>createHash('sha256').update(b).digest('hex')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const originalSHA='02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7',advancedSHA='af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e'
const [recoverPath,advancedPath,output,mutation='none']=process.argv.slice(2)
assert(recoverPath&&advancedPath&&output&&['none','no-frustum','drop-parked','no-skyline','no-palms','combined'].includes(mutation))
const combined=mutation==='combined'
assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(endianness(),'LE')
assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66');assert.equal(git('rev-parse',pin+':src'),tree)
const original=await readFile(recoverPath),advanced=await readFile(advancedPath)
assert.equal(original.length,66157197);assert.equal(hash(original),originalSHA)
assert.equal(advanced.length,14876247);assert.equal(hash(advanced),advancedSHA)
const tape=JSON.parse(original),poses=JSON.parse(advanced)
assert.equal(tape.sourceRevision,pin);assert.equal(poses.pin,pin)
// Canvas generation has no CPU readbacks feeding geometry/visibility. Supply
// a strictly enumerated write-only canvas boundary; texture bytes are NOT
// qualified. Unexpected API reads fail. Source shader, textures' declared
// dimensions, and every mesh producer still use their original constructors.
const canvasOps=['save','restore','translate','rotate','fillRect','strokeRect','resetTransform','beginPath','arc','ellipse','fill','fillText','rect','clip','transform','moveTo','lineTo','stroke','closePath']
const rasterCalls={canvases:0,drawCalls:0}
const gradient=()=>({addColorStop(){rasterCalls.drawCalls++}})
const canvas=()=>{rasterCalls.canvases++;const p=Object.fromEntries(canvasOps.map(name=>[name,()=>{rasterCalls.drawCalls++}]))
 p.createLinearGradient=gradient;p.createRadialGradient=gradient
 const allowedProperties=new Set(['fillStyle','strokeStyle','lineWidth','font','shadowColor','shadowBlur','textAlign','textBaseline'])
 const context=new Proxy(p,{get(target,name){assert(Object.hasOwn(target,name),'unexpected Canvas CPU read: '+String(name));return target[name]},set(target,name,value){assert(allowedProperties.has(name),'unexpected Canvas property: '+String(name));target[name]=value;return true}})
 return {width:0,height:0,getContext(kind){assert.equal(kind,'2d');return context}}}
globalThis.document={createElement(tag){assert.equal(tag,'canvas');return canvas()}}
// Keep exact CPU geometry on its original source allocation-failure path.
// This is not a GPU upload. No WebGL buffer is created; future prefetch is
// deliberately isolated from visible population (probed separately below).
const gl={canvas:{addEventListener(name){assert.equal(name,'webglcontextrestored')}},createVertexArray(){return null},createBuffer(){return null},deleteBuffer(){throw Error('unexpected GPU buffer')}}
const temp=await mkdtemp(join(tmpdir(),'x34-city-population-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(temp,'src.tar'),pin,...paths,'public/islands.glb','package.json','package-lock.json')
 execFileSync('tar',['-xf',join(temp,'src.tar'),'-C',temp])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(temp,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(temp,p)).href)
 assert.equal(hash(await readFile(join(modules,'three/build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341')
 assert.equal(hash(await readFile(join(modules,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 const [T,renderLists,loader,art,air,blocksView,nightlife,streetPlan,parked,meetView,keep,keepPlan,markers,relicView,relicPlan,skyrail,ferries,beacons,drive,conditions,blocks,grid,rampWalls,visibility,prop,paving,streetView,trafficView,cars,garage]=await Promise.all([
  'node_modules/three/build/three.module.js','node_modules/three/src/renderers/webgl/WebGLRenderLists.js','node_modules/three/examples/jsm/loaders/GLTFLoader.js',
  'src/island-assets.js','src/city/air.js','src/city/blocks-view.js','src/city/nightlife.js','src/city/street-plan.js','src/city/parked.js','src/city/meet-view.js',
  'src/city/keep.js','src/city/keep-plan.js','src/city/markers.js','src/city/relic-view.js','src/city/relics.js','src/city/skyrail.js','src/city/skyline-ferries.js','src/city/beacons.js',
  'src/city/drive.js','src/conditions.js','src/city/blocks.js','src/city/atlas.js','src/city/ramp-walls.js','src/visibility.js','src/city/prop-geometry.js','src/city/paving.js','src/city/street-view.js','src/city/traffic-view.js','src/cars.js','src/garage.js'].map(load))
 assert.equal(T.REVISION,'187');assert.equal(grid.cityVersion,4)
 const between=(text,start,end)=>{const a=text.indexOf(start),b=text.indexOf(end,a+start.length);assert(a>=0&&b>a,start);return text.slice(a,b)}
 const renderer=await readFile(join(modules,'three/src/renderers/WebGLRenderer.js'),'utf8'),listsText=await readFile(join(modules,'three/src/renderers/webgl/WebGLRenderLists.js'),'utf8')
 const projectionText=between(renderer,'\t\tfunction projectObject(','\t\tfunction renderScene(')
 const project=new Function('currentRenderList','_frustum','_frustumArray','_vector4','_projScreenMatrix','objects','currentRenderState',projectionText+'\nreturn projectObject;')
 const view=await readFile(join(temp,'src/city/view.js'),'utf8')
 for(const c of ['u.reach.value=visibility.city','u.horizonRange.value=Math.min(680,visibility.skyline)','blocks(p,eco,frustum,camera.position,busy,dt,reset,g,reduced)','keep(g,frustum,eco,reduced)','palms(g,frustum,eco,reduced)','shuttle(g,frustum)','ferries(g,camera.position,frustum,eco,reduced)','meets(g,frustum,eco)','relics(g,frustum,reduced)','markers(g,frustum,eco,reduced)'])assert(view.includes(c),c)
 const glb=await readFile(join(temp,'public/islands.glb'));assert.equal(hash(glb),'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
 const {palm}=art.islandGeometry(await new loader.GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,''))
 const stock=new drive.City(668,31,'sport').setup
 const snapScript=await readFile(join(root,'native/ios/city-lab/world/vehicle-session/tests/generate-session-oracle.mjs'),'utf8')
 const {fresh,snapshot}=new Function('assert','drive','conditions','blocks','greenSnapshot','checkpointSnapshot','setup','streetMode','trafficMode','greenMode','checkpointMode','recoverMode','westMode',
  between(snapScript,' function city(start)',' const recovery=')+between(snapScript,' const state=',' const traces=[]')+'\nreturn {fresh,snapshot};'
 )(assert,drive,conditions,blocks,greenSnapshot,checkpointSnapshot,stock,true,true,true,true,true,false)
 const recovery=createRecoveryWitness({drive,blocks,atlas:grid,rampWalls}),plain=x=>JSON.parse(JSON.stringify(x))
 const scene=new T.Scene();scene.fog=new T.Fog(0x26193f,1600,2000)
 const scalar=value=>({value}),vec3=()=>scalar(new T.Vector3()),vec4=()=>scalar(new T.Vector4())
 const u={clock:scalar(0),tideTime:scalar(0),groundTint:vec3(),abyss:scalar(0),submerged:scalar(0),magic:scalar(0),storm:vec4(),squall:vec4(),horizonColor:vec3(),carEye:vec3(),resolution:scalar(new T.Vector2()),detail:scalar(0),playerShadow:scalar(0),shadowRange:scalar(0),pcCarFinish:scalar(0),pcEffects:scalar(0),pcFullEffects:scalar(0),pcFoliage:scalar(0),pcDirectFx:scalar(0)}
 const sky=air.makeAtmosphere(scene,u),skyObject=scene.children[0];if(!combined)scene.clear() // exclude previously qualified sky in population-only mode
 const brush=()=>{};let facade,inner
 if(!combined){facade=blocksView.facadeMaterial(u,false,false);inner=blocksView.facadeMaterial(u,true,false)}
 const finish=gen=>{let step;do{step=gen.next()}while(!step.done);return step.value}
 const label=new Map(),owners={}
 function own(name,make,names){const offset=scene.children.length,update=make(),objects=scene.children.slice(offset);assert.equal(objects.length,names.length,name);owners[name]={update,objects};objects.forEach((m,i)=>label.set(m,names[i]));return update}
 // Original relative construction order for the selected owners. Terrain,
 // traffic, street props and sky are independently qualified by X33.
 if(combined)label.set(skyObject,'sky')
 const readGround=combined?own('ground',()=>paving.makeGround(scene,u,false),Array.from({length:8},(_,i)=>'terrain.'+i)):null
 const readMarkers=own('markers',()=>markers.makeMarkers(scene,u),['radar','seeds','seals','drift','slalom','pulse','choir','lyra'].flatMap(x=>[`marker.${x}.core`,`marker.${x}.aura`]))
 if(combined)facade=blocksView.facadeMaterial(u,false,false)
 const readKeep=own('keep',()=>finish(keep.makeKeep(scene,u,brush)),['keep.tower','keep.nave','keep.arch','keep.gate','keep.vault','keep.ecoSpire','keep.glow','keep.motes'])
 if(combined)inner=blocksView.facadeMaterial(u,true,false)
 const readBlocks=own('blocks',()=>finish(blocksView.makeBlocks(scene,u,brush,facade,inner,gl,new AbortController().signal)),['building.skyline',...blocks.chunks.map((_,i)=>`building.tile.${i}`),'building.glow'])
 const readTrees=own('trees',()=>finish(nightlife.makePalms(scene,u,palm,brush)),['tree.palm','tree.pine'])
 const streetNames=['shelter','phone','fountain','hedge','railing','timber','bench','bin','pot','kiosk','table','board','lamp','urn','cone','bollard','crates','signal','farLamp','glow']
 const readStreet=combined?own('street',()=>finish(streetView.makeStreetProps(scene,u,brush)),streetNames.map(x=>'street.'+x)):null
 const readTraffic=combined?own('traffic',()=>trafficView.makeCityTraffic(scene,u),['traffic.sedan','traffic.truck','traffic.chips']):null
 const readRail=own('rail',()=>skyrail.skyRail(scene,facade,prop.Geometry),['landmark.skyrail'])
 const readFerry=own('ferry',()=>ferries.makeSkylineFerries(scene,facade),['landmark.ferries'])
 const readParked=own('parked',()=>meetView.buildMeets(scene,facade),[0,1,2,3].map(i=>`parked.${i}`))
 const readRelics=own('relics',()=>relicView.makeRelics(scene),['landmark.relics'])
 const readBeacon=beacons.raceBeacon(scene,facade,prop.Geometry)
 const treeSiteIDs=Object.fromEntries(['palm','pine'].map(kind=>[kind,new Set(streetPlan.forest[kind].map(s=>s.id))]))
 const activeTreeHits=(g,kind)=>[...g.streets.active].filter(([id])=>treeSiteIDs[kind].has(id)).map(([id,e])=>({id,at:e.at,vx:e.vx,vz:e.vz})).sort((a,b)=>a.id-b.id)
 const town=new T.Group();town.add(...scene.children);scene.add(town);town.matrixAutoUpdate=town.matrixWorldAutoUpdate=false;scene.updateMatrixWorld(true)
 let hero,body,optic,wheel
 if(combined){const finish=garage.stockFinish(31),paint=finish.coat??garage.paints[finish.paint][1],rim=garage.rims[finish.rim][1];hero=cars.makeCar(paint,'hero',31,Object.assign(Object.create(u),{closeCarDetail:true}),true);hero.userData.customize(paint,false,rim,'',0);hero.updateMatrixWorld(true);hero.userData.shadow.visible=false;body=hero.children[0].children[0];optic=body.children.find(o=>o.geometry?.attributes.glazing);wheel=hero.children.find(o=>o.isInstancedMesh);label.set(body,'player.body');label.set(optic,'player.optics');label.set(wheel,'player.wheels');scene.add(hero)}
 const readBytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
 const geoInfo=m=>{const g=m.geometry;return {vertices:g.attributes.position.count,indices:g.index?.count??null,indexSHA256:g.index?hash(readBytes(g.index.array)):null,
  attributes:Object.fromEntries(Object.entries(g.attributes).filter(([k,a])=>!a.isInstancedBufferAttribute).map(([k,a])=>[k,{count:a.count,itemSize:a.itemSize,normalized:a.normalized,type:a.array.constructor.name,sha256:hash(readBytes(a.array))}]))}}
 const matInfo=m=>{const k=m.material;return {side:k.side,transparent:k.transparent,depthTest:k.depthTest,depthWrite:k.depthWrite,depthFunc:k.depthFunc,blending:k.blending,defines:k.defines??{},vertexSHA256:hash(Buffer.from(k.vertexShader??'')),fragmentSHA256:hash(Buffer.from(k.fragmentShader??''))}}
 const materials={facade:matInfo({material:facade}),inner:matInfo({material:inner})},identity=new Map([[facade,'facade'],[inner,'inner']]),geometry={}
 for(const [m,id] of label){geometry[id]=geoInfo(m);if(!identity.has(m.material)){identity.set(m.material,id);materials[id]=matInfo(m)}}
 const materialName=m=>{const id=identity.get(m.material);assert(id,'unregistered material');return id}
 const chunks=blocks.chunks.map((c,id)=>({id,x:c.x,z:c.z,solidIDs:c.solids.map(b=>b.serial),kinds:[...new Set(c.solids.map(b=>b.kind))].sort()}))
 const skyline=blocks.obstacles.filter(b=>b.top>=5&&b.kind!=='keep'&&b.kind!=='portal'&&b.kind!=='sceneProp')
 const encode=n=>Math.fround(n),key=(...a)=>a.map(encode).join(',')
 const mapUnique=(arr,fn)=>{const out=new Map;for(const x of arr){const k=fn(x);assert(!out.has(k),'source ID key collision: '+k);out.set(k,x)}return out}
 // Skyline geometry uses original canonical translation and scale, wrapped
 // by the original shader, unlike the already-wrapped detailed tile mesh.
 const skyIDs=mapUnique(skyline,b=>key(b.x,b.y+b.h*.5,b.z,b.w*.997,b.h*.998,b.d*.997))
 const camera=new T.PerspectiveCamera(),clip=new T.Matrix4(),frustum=new T.Frustum(),vec=new T.Vector4(),m4=new T.Matrix4()
 let admittedHorizon=null,admittedReach=null,predictionChecks=0
 const renderList=renderLists.WebGLRenderLists().get(scene,0),rows=[],combinedRows=[],stats={},allTiles=new Set(),allSkyline=new Set(),allPalms=new Set(),allPines=new Set(),allParked=new Set(),allKeep=new Set(),allRelics=new Set(),allMarkers=new Set()
 const siteKeys=(rows,p,withY=false)=>mapUnique(rows,s=>withY?key(p.x+grid.wrap(s.x-p.x),s.y,p.z+grid.wrap(s.z-p.z)):key(p.x+grid.wrap(s.x-p.x),p.z+grid.wrap(s.z-p.z)))
 const getRows=(m,callback)=>{const r=[];for(let i=0;i<m.count;i++){m.getMatrixAt(i,m4);r.push(callback(m4.elements,i))}return r}
 const instanceHash=m=>hash(readBytes(m.instanceMatrix.array.subarray(0,m.count*16)))
 const bucket=(name,ids,triangles)=>{const stat=stats[name]??={frames:0,instances:0,triangles:0,maxInstances:0,unique:new Set()};if(ids.length)stat.frames++;stat.instances+=ids.length;stat.triangles+=triangles;stat.maxInstances=Math.max(stat.maxInstances,ids.length);ids.forEach(x=>stat.unique.add(x))}
 const pointIds=(m,map,p,withY=false)=>getRows(m,(a)=>{const k=withY?key(a[12],a[13],a[14]):key(a[12],a[14]);const site=map.get(k);assert(site,'no original site for '+k);return site.id??site.index})
 for(const [index,trace] of tape.traces.entries()){
  const source=poses.traces[index];assert.equal(source.name,trace.name)
  const g=fresh(trace.start),twin=fresh(trace.start),vis=new visibility.Visibility({detail:scalar(0)});let tick=0
  u.clock.value=0
  for(const sample of source.rows){
   if(!sample.supported)continue
   while(tick<sample.tick){const row=trace.rows[tick++];g.step(1/120,row.command);twin.step(1/120,row.command);assert.deepEqual(plain(snapshot(g,tick)),row.expected)}
   if(sample.phase==='afterRecover')assert.deepEqual(plain(performRecover(g,twin,tick,snapshot,recovery)),trace.recoveries[sample.actionIndex])
   assert.equal(g.time,sample.time);assert.equal(g.warps,sample.warp);const p=g.player;assert(p.x===sample.state.x&&p.z===sample.state.z)
   camera.position.fromArray(sample.camera.eye);camera.matrixWorldInverse.fromArray(sample.camera.view);camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.projectionMatrix.fromArray(sample.camera.glProjection);clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);assert.deepEqual(clip.elements,sample.camera.glClip)
   frustum.setFromProjectionMatrix(clip)
   if(mutation==='no-frustum')for(const plane of frustum.planes)plane.set(new T.Vector3(1,0,0),1e8)
   vis.update(sample.dt,'eco',0);assert.equal(vis.city,sample.terrain.reach);u.reach.value=vis.city;u.horizonRange.value=Math.min(680,vis.skyline);admittedHorizon??=u.horizonRange.value;admittedReach??=u.reach.value;assert.equal(u.horizonRange.value,admittedHorizon);assert.equal(u.reach.value,admittedReach);u.clock.value+=sample.dt;u.tideTime.value=g.time*.31;u.resolution.value.set(sample.width,sample.height)
   sky(p,camera,true)
   // Warm-up prediction disabled by busy=true; CPU selection has no GPU
   // allocation. A second original source call checks prediction eligibility
   // never changes visible tile identities/draw ranges for sampled views.
   readBlocks(p,true,frustum,camera.position,true,sample.dt,sample.reset,g,true)
   const tiles=()=>owners.blocks.objects.slice(1,-1).flatMap((m,i)=>m.visible?[[i,m.material===inner?'inner':'facade',m.geometry.drawRange.start,m.geometry.drawRange.count,m.position.x,m.position.z]]:[])
   const detailed=tiles();assert(detailed.every(row=>row[3]>0&&row[2]>=0&&row[2]+row[3]<=geometry[`building.tile.${row[0]}`].indices))
   if(rows.length%97===0){readBlocks(p,true,frustum,camera.position,false,sample.dt,sample.reset,g,true);assert.deepEqual(tiles(),detailed,'original cold/predicted tile selection discrepancy');predictionChecks++}
   for(const [id] of detailed)allTiles.add(id)
   const sm=owners.blocks.objects[0];if(mutation==='no-skyline')sm.visible=false
   const distant=sm.visible?getRows(sm,a=>{const b=skyIDs.get(key(a[12],a[13],a[14],a[0],a[5],a[10]));assert(b,'unmatched distant source solid');return b.serial}):[];distant.forEach(id=>allSkyline.add(id));assert.equal(new Set(distant).size,distant.length)
   readKeep(g,frustum,true,true);readTrees(g,frustum,true,true);if(combined){readGround(p,frustum,camera.position);readStreet(g,camera,frustum,true,true,false);readTraffic(g,frustum,true,true);hero.userData.drive(sample.pose.rack,sample.pose.frontSpin,p.brake,p.roll,p.pitch,sample.pose.rearSpin);hero.matrixWorld.fromArray(sample.pose.matrices[0]);body.matrixWorld.fromArray(sample.pose.matrices[1]);optic.matrixWorld.copy(body.matrixWorld);wheel.matrixWorld.copy(hero.matrixWorld)}readRail(g,frustum);readFerry(g,camera.position,frustum,true,true);readParked(g,frustum,true);readRelics(g,frustum,true);readMarkers(g,frustum,true,true);readBeacon(g)
   if(mutation==='drop-parked')for(const m of owners.parked.objects)m.visible=false
   if(mutation==='no-palms')owners.trees.objects[0].visible=false
   for(const m of town.children)if(m.visible&&m.matrixWorldAutoUpdate)m.updateMatrixWorld()
   renderList.init();project(renderList,frustum,null,vec,clip,{update:o=>o.geometry},{pushLight(){throw Error('unexpected source light')}})(scene,camera,0,true);renderList.finish();renderList.sort(null,null)
   const ordered=[...renderList.opaque,...renderList.transparent].map(item=>{const id=label.get(item.object);assert(id,'unqualified dynamic race beacon');return [id,materialName(item.object)]})
   if(combined){const readList=list=>list.map(i=>[label.get(i.object),materialName(i.object),i.groupOrder,i.renderOrder,i.z]);combinedRows.push({trace:trace.name,tick,warp:g.warps,phase:sample.phase,actionIndex:sample.actionIndex,opaque:readList(renderList.opaque),transparent:readList(renderList.transparent)})}
   const actual=new Set(ordered.map(x=>x[0]));assert.equal(actual.size,ordered.length,'duplicate render-list object')
   for(const [id] of detailed)assert(actual.has(`building.tile.${id}`),'actual detail tile omitted by Three')
   assert.equal(actual.has('building.skyline'),distant.length>0)
   const typed={}
   const add=(m,ids,all)=>{const name=label.get(m);assert.equal(actual.has(name),m.visible&&ids.length>0,name);if(m.visible){assert.equal(m.count,ids.length);assert.equal(new Set(ids).size,ids.length,name+' duplicate site');ids.forEach(x=>all?.add(x));typed[name]={ids,matrixSHA256:instanceHash(m)}}bucket(name,m.visible?ids:[],m.visible?ids.length*(geometry[name].indices??geometry[name].vertices)/3:0)}
   for(const [i,m] of owners.trees.objects.entries()){const kind=i?'pine':'palm',list=streetPlan.forest[kind];add(m,m.visible?pointIds(m,siteKeys(list,p),p):[],i?allPines:allPalms)}
   for(const [i,m] of owners.parked.objects.entries())add(m,m.visible?pointIds(m,siteKeys(parked.parked.filter(x=>x.color===i),p,true),p,true):[],allParked)
   for(const m of owners.keep.objects.filter(m=>m.isInstancedMesh))add(m,m.visible?m.placements.slice(0,m.count).map(s=>{const matches=keepPlan.keep.map((a,i)=>[a,i]).filter(([a])=>a.x===s.x&&a.z===s.z&&a.model===s.model&&a.turn===s.turn&&a.scale===s.scale);assert.equal(matches.length,1);return matches[0][1]}):[],allKeep)
   for(const m of owners.markers.objects.filter(m=>label.get(m).endsWith('.core'))){const kind=label.get(m).split('.')[1],sites=grid.gates.filter(s=>grid.category(s.event)===kind).map(s=>({...s,y:grid.elevation(s.x,s.z)}));add(m,m.visible?pointIds(m,siteKeys(sites,p,true),p,true):[],allMarkers)}
   for(const m of owners.relics.objects)add(m,m.visible?pointIds(m,siteKeys(relicPlan.relics,p),p):[],allRelics)
   // The train row index is batch-local rather than a persistent world ID;
   // preserve exact matrix prefix hash and actual row count, don't invent IDs.
   const moving=[];for(const name of ['rail','ferry'])for(const m of owners[name].objects){const id=label.get(m);assert.equal(actual.has(id),m.visible&&m.count>0);if(m.visible)moving.push({id,count:m.count,matrixSHA256:instanceHash(m)});bucket(id,m.visible?Array.from({length:m.count},(_,i)=>i):[],m.visible?m.count*(geometry[id].indices??geometry[id].vertices)/3:0)}
   bucket('building.detail',detailed.map(x=>x[0]),detailed.reduce((n,r)=>n+r[3]/3,0));bucket('building.skyline',distant,distant.length*12)
   const glows=owners.blocks.objects.at(-1),points=actual.has('building.glow')?glows.geometry.drawRange.count:0
   const palmHits=activeTreeHits(g,'palm'),pineHits=activeTreeHits(g,'pine'),parkedHidden=parked.parked.filter(site=>parked.parkedHidden(g.trafficFlow,site.id)).map(site=>site.id)
   assert([...palmHits,...pineHits].every(e=>[e.id,e.at,e.vx,e.vz].every(Number.isFinite)))
   rows.push({trace:trace.name,tick,warp:g.warps,phase:sample.phase,actionIndex:sample.actionIndex,time:g.time,trafficClock:g.trafficFlow.clock,palmHits,pineHits,parkedHidden,detailed,distant,instances:typed,moving,glowPoints:points,ordered})
  }
  console.log('CITY_X34_TRACE',trace.name,rows.length)
 }
 assert.equal(rows.length,3080)
 const summarize=stats=>Object.fromEntries(Object.entries(stats).map(([k,s])=>[k,{frames:s.frames,instances:s.instances,triangles:s.triangles,maxInstances:s.maxInstances,unique:s.unique.size}]))
 const coverage={frames:rows.length,predictionChecks,counts:summarize(stats),ids:{detail:[...allTiles].sort((a,b)=>a-b),skyline:[...allSkyline].sort((a,b)=>a-b),palms:[...allPalms].sort((a,b)=>a-b),pines:[...allPines].sort((a,b)=>a-b),parked:[...allParked].sort((a,b)=>a-b),keep:[...allKeep].sort((a,b)=>a-b),relics:[...allRelics].sort((a,b)=>a-b),markers:[...allMarkers].sort((a,b)=>a-b)}}
 assert(coverage.ids.detail.length>0&&coverage.ids.skyline.length>0&&coverage.ids.palms.length>0,'missing actual city population lane')
 const sourceDigests=Object.fromEntries(await Promise.all(['src/city/view.js','src/city/blocks-view.js','src/city/blocks.js','src/city/tile-window.js','src/draw-window.js','src/city/nightlife.js','src/city/street-plan.js','src/island-assets.js','src/city/keep.js','src/city/keep-plan.js','src/city/parked.js','src/city/meet-view.js','src/city/markers.js','src/city/relic-view.js','src/city/skyrail.js','src/city/skyline-ferries.js','src/city/beacons.js','src/visibility.js'].map(async name=>[name,hash(await readFile(join(temp,name)))])))
 const out={pin,tree,originalSHA,advancedSHA,sourceDigests,threeSource:{renderer:hash(Buffer.from(renderer)),lists:hash(Buffer.from(listsText))},glbSHA:hash(glb),profile:{eco:true,reduced:true,sourceReach:admittedReach,horizonRange:admittedHorizon,rasterCalls},geometry,materials,chunks,coverage,rows}
 const bytes=Buffer.from(JSON.stringify(combined?{pin,tree,originalSHA,advancedSHA,sourceDigests,threeSource:out.threeSource,profile:out.profile,rows:combinedRows}:out));await writeFile(resolve(output),bytes,{flag:'wx'});console.log('CITY_X34_POPULATION_PASS',JSON.stringify({bytes:bytes.length,sha256:hash(bytes),counts:coverage.counts,unique:Object.fromEntries(Object.entries(coverage.ids).map(([k,v])=>[k,v.length]))}))
} finally {delete globalThis.document;await rm(temp,{recursive:true,force:true})}
