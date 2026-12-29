// Actual original City dynamic SkyRail and relic instances. No GPU or new geometry.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath,mkdir} from 'node:fs/promises'
import {tmpdir,endianness} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {gunzipSync,gzipSync} from 'node:zlib'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const hash=b=>createHash('sha256').update(b).digest('hex')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const tapeSHA='3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957'
const dynamicSHA='9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7'
const [tapePath,outPath]=process.argv.slice(2);assert(tapePath&&outPath&&process.argv.length===4)
assert.equal(process.platform+' '+process.arch+' '+process.versions.v8,'linux x64 13.6.233.17-node.66');assert.equal(process.version,'v24.24.0');assert.equal(endianness(),'LE')
assert.equal(git('rev-parse',pin+':src'),tree)
const tapeBytes=await readFile(tapePath);assert.equal(hash(tapeBytes),tapeSHA);const tape=JSON.parse(tapeBytes)
const dynBytes=gunzipSync(await readFile(new URL('../helios-product-visual-admission-x41/SourceDynamic.v1.json.gz',import.meta.url)))
assert.equal(hash(dynBytes),dynamicSHA);const dyn=JSON.parse(dynBytes)
assert.equal(dyn.pin,pin);assert.equal(dyn.rows.length,1202)
const temp=await mkdtemp(join(tmpdir(),'x42-skyrail-original-')),out=resolve(outPath);await mkdir(out)
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const floats=a=>({count:a.length,bytes:bytes(a).toString('base64'),sha256:hash(bytes(a))})
const save=async(name,value)=>{const wire=Buffer.from(JSON.stringify(value)+'\n');await writeFile(join(out,name),wire,{flag:'wx'});console.log(name,wire.length,hash(wire));return wire}
try{
 git('archive','-o',join(temp,'src.tar'),pin,'src','package.json','package-lock.json')
 execFileSync('tar',['-xf',join(temp,'src.tar'),'-C',temp])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(temp,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(temp,p)).href)
 assert.equal(hash(await readFile(join(modules,'three/build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341')
 assert.equal(hash(await readFile(join(modules,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 // The two actual mesh constructors and facade material, not facsimiles.
 const [T,skyrail,relicView,relicPlan,grid,prop,blocksView,drive,conditions]=await Promise.all([
 'node_modules/three/build/three.module.js','src/city/skyrail.js','src/city/relic-view.js','src/city/relics.js','src/city/atlas.js','src/city/prop-geometry.js','src/city/blocks-view.js','src/city/drive.js','src/conditions.js'].map(load))
 assert.equal(T.REVISION,'187');assert.equal(grid.size,2160)
 const scalar=value=>({value}),vec3=()=>scalar(new T.Vector3()),vec4=()=>scalar(new T.Vector4())
 const u={clock:scalar(0),tideTime:scalar(0),groundTint:vec3(),abyss:scalar(0),submerged:scalar(0),magic:scalar(0),storm:vec4(),squall:vec4(),horizonColor:vec3(),carEye:vec3(),resolution:scalar(new T.Vector2()),detail:scalar(0),playerShadow:scalar(0),shadowRange:scalar(0),pcCarFinish:scalar(0),pcEffects:scalar(0),pcFullEffects:scalar(0),pcFoliage:scalar(0),pcDirectFx:scalar(0),reach:scalar(305.76)}
 const scene=new T.Scene(),facade=blocksView.facadeMaterial(u,false,false)
 const readRail=skyrail.skyRail(scene,facade,prop.Geometry),rail=scene.children[0]
 const readRelic=relicView.makeRelics(scene),relic=scene.children[1]
 assert.equal(scene.children.length,2);assert(rail.isInstancedMesh&&relic.isInstancedMesh)
 function mesh(m,id){
  const g=m.geometry
  return {id,capacity:m.instanceMatrix.count,vertexCount:g.attributes.position.count,
    attributes:Object.fromEntries(Object.entries(g.attributes).map(([name,a])=>[name,{itemSize:a.itemSize,normalized:a.normalized,type:a.array.constructor.name,...floats(a.array)}])),
    indices:g.index?{type:g.index.array.constructor.name,...floats(g.index.array)}:null,
    vertexRange:{start:g.drawRange.start,count:Number.isFinite(g.drawRange.count)?g.drawRange.count:g.attributes.position.count},
    groups:g.groups}
 }
 const sourceFiles=['src/city/skyrail.js','src/city/relic-view.js','src/city/relics.js','src/city/prop-geometry.js','src/city/blocks-view.js','src/city/view.js','src/city/atlas.js']
 const sourceDigests=Object.fromEntries(await Promise.all(sourceFiles.map(async name=>[name,hash(await readFile(join(temp,name)))])))
 rail.geometry.computeBoundingSphere();const radius=rail.geometry.boundingSphere.radius+rail.geometry.boundingSphere.center.length()+.025
 const assets={schema:1,pin,tree,three:T.REVISION,sourceDigests,rail:mesh(rail,'landmark.skyrail'),relic:mesh(relic,'landmark.relics'),railSphereRadius:radius,
  // Source line records and relic ids/positions, not native invented scenery.
  lines:skyrail.lines,relics:relicPlan.relics,shaders:{rail:{material:'facadeMaterial(false,false)',side:facade.side,defines:facade.defines,vertexSHA:hash(facade.vertexShader),fragmentSHA:hash(facade.fragmentShader)},relic:{material:'MeshBasicMaterial(vertexColors:true)',side:relic.material.side,vertexSHA:hash(T.ShaderLib.basic.vertexShader),fragmentSHA:hash(T.ShaderLib.basic.fragmentShader)}}}
 await save('AssetPack.v1.json',assets)
 await writeFile(join(out,'SkyRailVertex.glsl.gz'),gzipSync(Buffer.from(facade.vertexShader),{level:9,mtime:0}),{flag:'wx'});await writeFile(join(out,'SkyRailFragment.glsl.gz'),gzipSync(Buffer.from(facade.fragmentShader),{level:9,mtime:0}),{flag:'wx'})
 await writeFile(join(out,'RelicVertex.glsl.gz'),gzipSync(Buffer.from(T.ShaderLib.basic.vertexShader),{level:9,mtime:0}),{flag:'wx'});await writeFile(join(out,'RelicFragment.glsl.gz'),gzipSync(Buffer.from(T.ShaderLib.basic.fragmentShader),{level:9,mtime:0}),{flag:'wx'})
 const frustum=new T.Frustum(),clip=new T.Matrix4(),rows=[],seenRelicIDs=new Set
 function expectedRelicIDs(g,m){
   const p=g.player,rMap=new Map(relicPlan.relics.map(r=>[`${Math.fround(p.x+grid.wrap(r.x-p.x))},${Math.fround(p.z+grid.wrap(r.z-p.z))}`,r.id]))
   return Array.from({length:m.count},(_,i)=>{const a=m.instanceMatrix.array,k=`${a[i*16+12]},${a[i*16+14]}`;assert(rMap.has(k),'source relic ID missing');return rMap.get(k)})
 }
 let railFrames=0,railCount=0,relicFrames=0,relicCount=0
 const starts={helios134:{x:-116,z:-180,azimuth:0},helios135:{x:4,z:-180,azimuth:0}}
 for(const trace of tape.traces.slice(0,2)){
  const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');assert(g.travel('orbital',0,starts[trace.name]))
  assert.equal(g.time,0);assert.equal(g.warps,1)
  for(const view of dyn.rows.filter(r=>r.trace===trace.name)){
   if(view.tick>0)g.step(1/120,trace.rows[view.tick-1].command)
   assert.equal(g.player.x,view.state.x);assert.equal(g.player.z,view.state.z);assert.equal(g.time,view.time);assert.equal(g.trafficFlow.clock,view.population.trafficClock);assert.equal(g.warps,view.warp)
   assert.equal(view.terrain.reach,305.76);u.reach.value=view.terrain.reach;u.clock.value+=view.dt
   clip.fromArray(view.camera.glClip);frustum.setFromProjectionMatrix(clip)
   readRail(g,frustum);readRelic(g,frustum,true)
   const matrix=m=>m.instanceMatrix.array.subarray(0,m.count*16)
   const railWords=matrix(rail),relWords=matrix(relic),colors=rail.instanceColor.array.subarray(0,rail.count*3)
   const oldRail=view.population.moving.find(v=>v.id==='landmark.skyrail'),oldRelic=view.population.instances['landmark.relics']
   assert.equal(rail.count,oldRail?.count??0);if(rail.count)assert.equal(hash(bytes(railWords)),oldRail.matrixSHA256)
   assert.equal(relic.count,oldRelic?.ids.length??0);const relicIDs=expectedRelicIDs(g,relic)
   if(relic.count){assert.equal(hash(bytes(relWords)),oldRelic.matrixSHA256);assert.deepEqual(relicIDs,oldRelic.ids)}
   if(rail.count){railFrames++;railCount+=rail.count}if(relic.count){relicFrames++;relicCount+=relic.count}
   relicIDs.forEach(v=>seenRelicIDs.add(v))
   rows.push({trace:trace.name,tick:view.tick,warp:g.warps,time:g.time,trafficClock:g.trafficFlow.clock,
     x:g.player.x,z:g.player.z,reach:u.reach.value,planes:view.camera.planes,
     rail:{count:rail.count,matrixSHA256:hash(bytes(railWords)),matrix:floats(railWords).bytes,color:floats(colors).bytes},
     // This is an observed ORIGINAL hunt state, never native collection authority.
     relic:{count:relic.count,ids:relicIDs,matrix:floats(relWords).bytes,matrixSHA256:hash(bytes(relWords)),found:[...g.hunt.found].sort((a,b)=>a-b),left:g.hunt.left}})
  }
 }
 assert.equal(rows.length,1202);assert.equal(railFrames,727);assert.equal(railCount,2360);assert.equal(relicFrames,687);assert.equal(relicCount,687)
 const result=Buffer.from(JSON.stringify({schema:1,pin,tree,tapeSHA,dynamicSHA,rows})+'\n')
 const compressed=gzipSync(result,{level:9,mtime:0});await writeFile(join(out,'SourceInstances.v1.json.gz'),compressed,{flag:'wx'})
 console.log('X42_SOURCE_CAPTURE',JSON.stringify({views:rows.length,railFrames,railCount,relicFrames,relicCount,relicIDs:[...seenRelicIDs].sort((a,b)=>a-b),uncompressed:result.length,rawSHA:hash(result),gzSHA:hash(compressed),assetSHA:hash(await readFile(join(out,'AssetPack.v1.json'))),railVertices:assets.rail.vertexCount,railIndices:assets.rail.indices.count,relicVertices:assets.relic.vertexCount,relicRegistry:assets.relics.length,radius,shaders:assets.shaders}))

 // Separate explicit synthetic VIEW controls on the unchanged original
 // skyRail() constructor. Prove the vertical branch and torus translations
 // without presenting any unqualified region as native gameplay.
 const controls=[],cam=new T.PerspectiveCamera(88,896/414,.1,1000),controlLines=new Set()
 const positions=[[1050,120],[-1050,-360],[720,1050],[720,-1050],[-720,1050],[-720,-1050],[720,-660],[-720,60]]
 const colorsByLine=new Map(skyrail.lines.map((l,i)=>{const c=new T.Color().setHex(l.ink,T.LinearSRGBColorSpace);return [[c.r,c.g,c.b].map(Math.fround).join(','),i]}))
 for(const [x,z] of positions)for(const t of [0,5.25,19,64.5])for(let n=0;n<8;n++){
   const h=n*Math.PI/4
   cam.position.set(x+Math.sin(h)*60,47,z+Math.cos(h)*60)
   cam.lookAt(x,21,z);cam.updateMatrixWorld()
   clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   frustum.setFromProjectionMatrix(clip)
   // Deliberately different g.time tests source traffic clock preference.
   readRail({player:{x,z},time:t+901,trafficFlow:{clock:t}},frustum)
   const m=rail.instanceMatrix.array.subarray(0,rail.count*16),c=rail.instanceColor.array.subarray(0,rail.count*3)
   for(let i=0;i<rail.count;i++){const key=Array.from(c.subarray(i*3,i*3+3)).join(',');assert(colorsByLine.has(key));controlLines.add(colorsByLine.get(key))}
   controls.push({x,z,trafficClock:t,reach:u.reach.value,planes:frustum.planes.map(p=>[p.normal.x,p.normal.y,p.normal.z,p.constant]),rail:{count:rail.count,matrix:floats(m).bytes,matrixSHA256:hash(bytes(m)),color:floats(c).bytes}})
 }
 assert.deepEqual([...controlLines].sort((a,b)=>a-b),[0,1,2,3])
 const controlWire=Buffer.from(JSON.stringify({schema:1,pin,tree,synthetic:true,controls})+'\n')
 const controlGzip=gzipSync(controlWire,{level:9,mtime:0});await writeFile(join(out,'ControlSelection.v1.json.gz'),controlGzip,{flag:'wx'})
 console.log('ControlSelection.v1.json.gz',controlWire.length,hash(controlWire),'gzip',hash(controlGzip))
}finally{await rm(temp,{recursive:true,force:true})}
