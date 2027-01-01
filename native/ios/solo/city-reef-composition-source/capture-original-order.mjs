// Actual original constructor + Three projectObject/render-list order at
// frozen genuine Stage source cameras. Controlled sparse presentation
// schedule, no physical replay and no actual GPU or native admission.
// The sparse schedule cannot certify live cached sphere/flow provenance.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
const [root,basePath,boundaryPath,glbPath,out]=process.argv.slice(2)
assert(root&&basePath&&boundaryPath&&glbPath&&out&&process.argv.length===7&&process.version==='v24.24.0'&&process.versions.v8==='13.6.233.17-node.66')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const sha=x=>createHash('sha256').update(x).digest('hex'),load=p=>import(pathToFileURL(resolve(root,p)).href)
const hashes={
 'node_modules/three/build/three.module.js':'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341',
 'node_modules/three/build/three.core.js':'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578',
 'node_modules/three/src/renderers/WebGLRenderer.js':'d0cee0351c6dab0d57e6de2ca2560378c69605ce3a85e6fb0f3912639e3c4c11',
 'node_modules/three/src/renderers/webgl/WebGLRenderLists.js':'3139dfcd01675333266c02d853a768913318f353e694de39545aa50747d2011a',
 'src/city/view.js':'f87b183e9da0231bc4ea34cda854399ab36fd0e8905f6fd4c75c397691c80620',
 'src/city/air.js':'40acf9c6a2b9cd34ff415e9428f16111c21d87f966b2014b853d906e2565b78e',
 'src/city/tide.js':'bebb1aad79f1aea4f6b4dbc32fbf60afedeb3de725acca163c8302bf471e3e5f',
 'src/city/garden.js':'ec134fa4b038e7c04bf00d8da08702a48eeaad9fbcb26030f46bac9945ea14cb',
 'src/city/reef-boundary.js':'e59c0facef49e22603639fc73425b6fd1acfb95329752f700d249e285a71fb24',
 'src/wraiths.js':'96c7f8f5ec0b7d60658d0a8852fdcbf01c8d25e89d32f074ac6b2a78caa27ab2',
 'src/fauna.js':'ef9e1c699340b46c1ae13c8df87e5fbb9ea4d15f41416dd4e07194fadf8ade69',
 'src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2'}
for(const [n,h] of Object.entries(hashes))assert.equal(sha(await readFile(join(root,n))),h,n)
const baseBytes=await readFile(basePath),wallBytes=await readFile(boundaryPath),glb=await readFile(glbPath)
assert.equal(sha(baseBytes),'d8b524c9788a8a687212f88040977a1916a7eacde11131224106bf3acda0e332')
assert.equal(sha(wallBytes),'8b5af4bced180dc004a789ca0e2239bae2741f3e9df19cf1a380a118fcd87fc3')
assert.equal(sha(glb),'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
const base=JSON.parse(baseBytes),walls=JSON.parse(wallBytes),key=s=>s.route+':'+s.tick,rows=new Map()
assert.equal(base.length,46);assert.equal(walls.length,62)
for(const f of base)rows.set(key(f),f)
let overlap=0
for(const f of walls){if(rows.has(key(f))){const old=rows.get(key(f));for(const p of ['x','z','tick','owner','width','height','eye','view','projection','clip','palette','material','planes','entries'])assert.deepEqual(old[p],f[p],key(f)+' '+p);overlap++}rows.set(key(f),f)}
const [T,renderLists,loader,art,air,tide,bound,grid,street,traffic,blocksView]=await Promise.all([
 'node_modules/three/build/three.module.js','node_modules/three/src/renderers/webgl/WebGLRenderLists.js','node_modules/three/examples/jsm/loaders/GLTFLoader.js',
 'src/island-assets.js','src/city/air.js','src/city/tide.js','src/city/reef-boundary.js','src/city/atlas.js','src/city/street-view.js','src/city/traffic-view.js','src/city/blocks-view.js'].map(load))
assert.equal(T.REVISION,'187')
const islands=art.islandGeometry(await new loader.GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,''))
const renderer=(await readFile(join(root,'node_modules/three/src/renderers/WebGLRenderer.js'))).toString()
const p0=renderer.indexOf('\t\tfunction projectObject('),p1=renderer.indexOf('\t\tfunction renderScene(',p0)
assert(p0>=0&&p1>p0)
const project=new Function('currentRenderList','_frustum','_frustumArray','_vector4','_projScreenMatrix','objects','currentRenderState',renderer.slice(p0,p1)+'\nreturn projectObject;')
const view=(await readFile(join(root,'src/city/view.js'))).toString()
for(const x of ['const props=yield* makeStreetProps(scene,u,brush)','const tide=makeTide(scene,u,islands,brush)','const boundary=makeReefBoundary(scene,u)','const traffic=makeCityTraffic(scene,u)','town.add(...scene.children)','u.tideTime.value=g.time*(reduced ? .31 : 1)','tide(g,camera.position,frustum,eco,reduced)','boundary(p)'])assert(view.includes(x),x)
const routeOrder=['north-spine','east-glassline','west-lateral','west-bridge'],rs=[],sortVariants=new Set(),meta=[]
const countOf=o=>o.isInstancedMesh?o.count:(Number.isFinite(o.geometry.drawRange.count)?o.geometry.drawRange.count:o.geometry.index?.count??o.geometry.attributes.position.count)
const scalar=value=>({value}),vec3=()=>scalar(new T.Vector3()),vec4=()=>scalar(new T.Vector4())
const finish=g=>{let step;do{step=g.next()}while(!step.done);return step.value}
for(const route of routeOrder){
 const selected=[...rows.values()].filter(r=>r.route===route).sort((a,b)=>a.tick-b.tick)
 const scene=new T.Scene(),u={clock:scalar(0),tideTime:scalar(0),groundTint:vec3(),abyss:scalar(0),submerged:scalar(0),magic:scalar(0),storm:vec4(),squall:vec4(),horizonColor:vec3(),carEye:vec3(),resolution:scalar(new T.Vector2(986,455)),detail:scalar(0),flow:scalar(0),pcFoliage:scalar(0),pcEffects:scalar(0),pcFullEffects:scalar(0)}
 const label=new Map(),skyUpdate=air.makeAtmosphere(scene,u);assert.equal(scene.children.length,3)
 const [sky,snow,shoal]=scene.children;assert(shoal.isGroup&&shoal.children.length===5)
 label.set(sky,'sky');label.set(snow,'air');shoal.children.forEach((o,i)=>label.set(o,['wraith.near','wraith.far','wraith.dust','whale','shoal'][i]))
 // Original street and traffic anchor constructors in exact source order.
 // No raster/uploader state; they are hidden from this reef-only list.
 const brush=()=>{},facade=blocksView.facadeMaterial(u,false,false)
 let before=scene.children.length;finish(street.makeStreetProps(scene,u,brush));const streets=scene.children.slice(before);assert(streets.length>0)
 for(const o of streets)o.visible=false
 before=scene.children.length;const tideUpdate=tide.makeTide(scene,u,islands,brush),tideGroup=scene.children[before]
 assert.equal(scene.children.length,before+1);assert(tideGroup.isGroup&&tideGroup.children.length===9)
 tideGroup.children.forEach((o,i)=>label.set(o,i<6?'garden.'+i:i===6?'gliders':i===7?'plankton':'shafts'))
 before=scene.children.length;const boundaryUpdate=bound.makeReefBoundary(scene,u),wall=scene.children[before];assert.equal(scene.children.length,before+1);label.set(wall,'wall')
 before=scene.children.length;traffic.makeCityTraffic(scene,u);const traffics=scene.children.slice(before);assert(traffics.length===3);for(const o of traffics)o.visible=false
 const streetOpaqueM=streets.filter(o=>!o.material.transparent).map(o=>o.material.id)
 const gardenM=tideGroup.children[0].material.id,rayM=tideGroup.children[6].material.id,trafficOpaqueM=traffics.filter(o=>!o.material.transparent).map(o=>o.material.id)
 assert(streetOpaqueM.length&&trafficOpaqueM.length&&Math.max(...streetOpaqueM)<gardenM&&gardenM<rayM&&rayM<Math.min(...trafficOpaqueM))
 // The original town wrapper and nested default-order groups.
 const town=new T.Group();town.add(...scene.children);scene.add(town);town.matrixAutoUpdate=town.matrixWorldAutoUpdate=false;scene.updateMatrixWorld(true)
 const materialFacts=[sky,snow,...shoal.children,...tideGroup.children,wall].map(o=>({layer:label.get(o),order:o.renderOrder,objectType:o.type,transparent:o.material.transparent,depthWrite:o.material.depthWrite,depthTest:o.material.depthTest,depthFunc:o.material.depthFunc,side:o.material.side,forceSinglePass:o.material.forceSinglePass,blend:o.material.blending,src:o.material.blendSrc,dst:o.material.blendDst,srcA:o.material.blendSrcAlpha,dstA:o.material.blendDstAlpha,materialID:o.material.id,objectID:o.id}))
 for(const o of [shoal,tideGroup,town])assert.equal(o.renderOrder,0)
 assert(materialFacts.every(o=>o.depthTest&&o.depthFunc===T.LessEqualDepth))
 const order=x=>materialFacts.find(o=>o.layer===x)
 assert(order('sky').order===90&&!order('sky').transparent&&!order('sky').depthWrite)
 assert(order('wall').order===8&&order('wall').transparent&&!order('wall').depthWrite)
 assert(order('plankton').order===12&&order('plankton').transparent&&!order('plankton').depthWrite)
 for(const name of ['wraith.far','whale','shoal'])assert(order(name).order===-5&&order(name).transparent)
 assert(order('whale').depthWrite&&order('shoal').depthWrite&&!order('wraith.far').depthWrite)
 assert(order('wraith.near').order===-4&&!order('wraith.near').depthWrite)
 assert(order('wraith.dust').order===-2&&!order('wraith.dust').depthWrite)
 for(let i=0;i<6;i++)assert(order('garden.'+i).order===0&&!order('garden.'+i).transparent&&order('garden.'+i).depthWrite)
 assert(order('gliders').order===0&&!order('gliders').transparent&&order('gliders').depthWrite)
 meta.push({route,streetOpaqueM,gardenM,rayM,trafficOpaqueM,facadeMaterial:facade.id,materialFacts,controlledFlow:0,groupOrder:0})
 const rendererList=renderLists.WebGLRenderLists().get(scene,0),camera=new T.PerspectiveCamera(53,986/455,.23,915),vec=new T.Vector4(),frustum=new T.Frustum()
 let sourceTime=0,previousTick=0,cachedFirst=0,cachedReused=0;const cached=new Map()
 for(const f of selected){
  for(let t=previousTick;t<f.tick;t++)sourceTime+=1/120
  previousTick=f.tick
  assert(f.sourceOnly&&f.width===986&&f.height===455&&f.palette.length===16&&f.material.length===16)
  const p={x:f.x,z:f.z,airY:0,nitro:0},depth=grid.oceanDepth(p.x,p.z)
  assert.equal(Math.fround(depth),Math.fround(f.palette[13]),key(f)+' exact source p13')
  assert.equal(Math.fround(sourceTime*.31),Math.fround(f.material[12][1]),key(f)+' exact source tide clock')
  camera.position.fromArray(f.eye);camera.matrixWorldInverse.fromArray(f.view.flat());camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.projectionMatrix.fromArray(f.projection.flat())
  const clip=new T.Matrix4().fromArray(f.clip.flat());frustum.setFromProjectionMatrix(clip)
  u.clock.value=sourceTime;u.tideTime.value=sourceTime*.31;u.reach.value=305.76;u.horizonRange.value=660.04
  skyUpdate(p,camera,true);assert.equal(u.abyss.value,depth)
  tideUpdate({player:p,time:sourceTime},camera.position,frustum,true,true)
  boundaryUpdate(p)
  assert.equal(shoal.visible,depth>.002);assert.equal(tideGroup.visible,depth>.003)
  assert.equal(wall.visible,Math.abs(grid.reefBoundary(p.x,p.z))<182)
  if('boundaryVisible' in f)assert.equal(wall.visible,f.boundaryVisible)
  for(const o of town.children)if(o.visible&&o.matrixWorldAutoUpdate)o.updateMatrixWorld()
  rendererList.init();project(rendererList,frustum,null,vec,clip,{update:o=>o.geometry},{pushLight(){throw Error('unexpected source light')}})(scene,camera,0,true);rendererList.finish();rendererList.sort(null,null)
  const item=i=>({layer:label.get(i.object),group:i.groupOrder,order:i.renderOrder,z:Number.isFinite(i.z)?i.z:null,objectID:i.id,materialID:i.material.id,materialVariant:i.materialVariant,count:countOf(i.object),cachedSphereCenter:i.object.boundingSphere?.center.toArray()??i.geometry.boundingSphere?.center.toArray()??null})
  const opaque=rendererList.opaque.map(item),transparent=rendererList.transparent.map(item)
  assert(opaque.every(o=>o.layer&&o.group===0)&&transparent.every(o=>o.layer&&o.group===0))
  assert.equal(rendererList.transmissive.length,0)
  assert.equal(opaque.at(-1)?.layer,'sky')
  assert.equal(transparent.some(o=>o.layer==='wall'),wall.visible)
  assert.equal(transparent.some(o=>o.layer==='plankton'),tideGroup.visible)
  assert(!transparent.some(o=>o.layer==='shafts')) // stock Eco source exact absence
  assert.equal(transparent.some(o=>o.layer==='wraith.dust'),shoal.visible)
  if(shoal.visible)assert.equal(transparent.find(o=>o.layer==='wraith.dust').count,87)
  if(tideGroup.visible)assert.equal(transparent.find(o=>o.layer==='plankton').count,118)
  const g=opaque.filter(o=>o.layer.startsWith('garden.'))
  assert(g.every(o=>o.materialID===gardenM&&o.materialVariant===2))
  for(let j=1;j<g.length;j++){const a=g[j-1],b=g[j];assert(a.z<b.z||a.z===b.z&&a.objectID<b.objectID,'actual Three same material garden opaque z/id order')}
  // Simulated source renderer cache policy on this explicit sparse schedule.
  for(const item of [...opaque,...transparent]){
    if(item.materialVariant!==2)continue
    assert(item.cachedSphereCenter&&item.cachedSphereCenter.every(Number.isFinite))
    if(cached.has(item.objectID)){assert.deepEqual(item.cachedSphereCenter,cached.get(item.objectID),'original first-active cached sphere unchanged');cachedReused++}
    else{cached.set(item.objectID,item.cachedSphereCenter);cachedFirst++}
  }
  const tied=transparent.filter(o=>o.order===-5);if(tied.length>1)sortVariants.add(tied.map(o=>o.layer).join('→'))
  for(let j=1;j<tied.length;j++){
    const a=tied[j-1],b=tied[j]
    assert(a.z>b.z||a.z===b.z&&a.objectID<b.objectID,'actual Three same-order reverse depth ordering')
  }
  rs.push({route,tick:f.tick,owner:f.owner,depth,wall:wall.visible,shoal:shoal.visible,tide:tideGroup.visible,opaque,transparent,controlled:true,sourceCamera:true,actualLiveSortProvenance:false})
 }
 meta.at(-1).cachedFirst=cachedFirst;meta.at(-1).cachedReused=cachedReused
}
const receipt={sourceRevision:pin,sourceTree:tree,sourceBytes:{base:sha(baseBytes),boundary:sha(wallBytes),glb:sha(glb)},hashes,overlap,rows:rs.length,control:'original constructors under sparse exact Stage camera schedule, flow=0; cached sphere centers are not live sort authority',materialFacts:meta,sortVariants:[...sortVariants],frames:rs}
assert(rs.length>=62&&rs.length<=108&&sortVariants.size>0)
await writeFile(out,JSON.stringify(receipt),{flag:'wx'})
console.log('REEF_ORIGINAL_ORDER_CONTROL_PASS',JSON.stringify({rows:rs.length,overlap,sortVariants:[...sortVariants],activeShoal:rs.filter(r=>r.shoal).length,activeTide:rs.filter(r=>r.tide).length,wall:rs.filter(r=>r.wall).length,sourceOnly:true,sha:sha(await readFile(out))}))
