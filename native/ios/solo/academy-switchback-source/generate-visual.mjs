import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {islandGeometry} from './source/src/island-assets.js'
import {coastline} from './source/src/coast.js'
import {makeDistricts,routeAtmosphere} from './source/src/districts.js'
import {makeRamps} from './source/src/ramps.js'
import {makePrisms} from './source/src/prisms.js'
import {makeArcadeCity} from './source/src/arcade-city.js'
import {makeAbbey} from './source/src/abbey.js'
import {makeFauna} from './source/src/fauna.js'
import {makeWraiths} from './source/src/wraiths.js'
import {makeHorizon} from './source/src/horizon.js'
import {surface} from './source/src/surface.js'
import {asphalt} from './source/src/asphalt.js'
import {Visibility} from './source/src/visibility.js'
import {headingAt,curvatureAt,courseLength,driftRibbon} from './source/src/drift-track.js'
import {Drift} from './source/src/drift.js'
import {configureDrive} from './source/src/physics/session.js'
import {startLesson} from './source/src/academy.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const sourceSHA='2bb35b1ea71b80acae63d5effbf8e616adc08274',sourceTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const wasmBytes=readFileSync('source/public/road.wasm'),glb=readFileSync('source/public/islands.glb')
assert.equal(T.REVISION,'187');assert.equal(sha(wasmBytes),'1ef5fc2ff6a38338f9a5c6ee72b4b24797cc0dd8bfc7c0fef1edce669b683c5f')
assert.equal(sha(glb),'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
assert.equal(createHash('sha512').update(readFileSync('three-0.187.0.tgz')).digest('base64'),'Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==')
const wasm=new WebAssembly.Module(wasmBytes)
const parsed=await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'')
const island=islandGeometry(parsed)
const src=surface(new T.Scene(),new WebAssembly.Instance(wasm).exports,asphalt()),u=src.u,visibility=new Visibility(u)
const worldTexture=u.rough.value
let cityOffset=0,lifeOffset=0,abbeyOffset=0
function at(offset,roadside){const sample=(d,x,out)=>src.at(d-offset(),x+(roadside?Math.sign(x)*u.wide.value*7.6:0),out);sample.depth=d=>Math.abs(d-offset());sample.yaw=d=>src.at.yaw(d-offset());return sample}
const sample=at(()=>cityOffset,false),roadside=at(()=>cityOffset,true),life=at(()=>lifeOffset,false),lifeRoadside=at(()=>lifeOffset,true),abbey=at(()=>abbeyOffset,true)
const scenes={},objects=[]
const sources=[
 ['coast',['palm','lamp','gate','bridge','marker','manta','chevron','motes'],s=>coastline(s,island,{u,at:roadside,visibility})],
 ['district',['palm','portal','cliff','falls','wave','tower','billboard','bubble'],s=>makeDistricts(s,u,roadside,island.palm,visibility)],
 ['ramp',['fixed','truck'],s=>makeRamps(s,src.at,visibility)],
 ['prism',['collectible'],s=>makePrisms(s,u,src.at)],
 ['viaduct',['deck','shuttle','light','sign'],s=>makeArcadeCity(s,u,sample,visibility)],
 ['abbey',['nave','tower','arch'],s=>makeAbbey(s,u,abbey)],
 ['fauna',['whale','shoal'],s=>makeFauna(s,u,life)],
 ['wraith',['near','far','dust'],s=>makeWraiths(s,u,lifeRoadside)],
 ['horizon',['ridge0','ridge1','sky','sun','sea'],s=>makeHorizon(s,u)]
]
for(const [group,ids,make] of sources){const s=new T.Scene(),update=make(s),meshes=[];s.traverse(o=>{if(o.geometry)meshes.push(o)});assert.equal(meshes.length,ids.length,group);for(const [i,m] of meshes.entries())objects.push({id:group+'.'+ids[i],object:m});scenes[group]=update}
assert(!existsSync('generated'));mkdirSync('generated');mkdirSync('generated/meshes');mkdirSync('generated/shaders')
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength),align=n=>(n+3)&~3,type=a=>({Float32Array:'f32',Uint16Array:'u16',Uint32Array:'u32',Int16Array:'i16',Uint8Array:'u8'})[a.constructor.name]
function dumpShaders(id,m){if(m.isShaderMaterial){writeFileSync(`generated/shaders/${id}.vert.glsl`,m.vertexShader);writeFileSync(`generated/shaders/${id}.frag.glsl`,m.fragmentShader)}}
function meshDescriptor(object){
 const g=object.geometry,n=g.attributes.position.count;assert(n>=3&&n<32768&&!Object.keys(g.morphAttributes).length&&g.groups.length<=6)
 const pieces=[],attrs=[],instances=[];let offset=16
 function stream(name,a){assert(type(a.array)&&a.itemSize>=1&&a.itemSize<=4&&!a.isInterleavedBufferAttribute&&a.array.length===a.count*a.itemSize);assert(a.count===n||name==='index');offset=align(offset);const bytes=raw(a.array),r={name,storage:type(a.array),components:a.itemSize,count:a.count,normalized:a.normalized,offset,length:bytes.length};pieces.push([offset,bytes]);offset+=bytes.length;return r}
 for(const name of Object.keys(g.attributes).sort()){const a=g.attributes[name];if(a.isInstancedBufferAttribute){assert.equal(a.count,object.instanceMatrix.count);instances.push({name,components:a.itemSize,storage:type(a.array),normalized:a.normalized,count:a.count})}else attrs.push(stream(name,a))}
 let index=null;if(g.index){assert(g.index.array instanceof Uint16Array||g.index.array instanceof Uint32Array);assert(g.index.itemSize===1&&!g.index.normalized&&g.index.count%3===0&&Array.from(g.index.array).every(x=>x<n));index=stream('index',g.index)}
 const bytes=Buffer.alloc(align(offset));bytes.write('HWSGEO1',0,'ascii');bytes.writeUInt32LE(bytes.length,8);for(const [at,b] of pieces)b.copy(bytes,at)
 const m=object.material,material={kind:m.type,side:m.side,transparent:m.transparent,depthWrite:m.depthWrite,depthTest:m.depthTest,blending:m.blending,blendSrc:m.blendSrc,blendDst:m.blendDst,vertexColors:m.vertexColors,color:m.color?.toArray()??null,vertexShader:m.isShaderMaterial?sha(m.vertexShader):null,fragmentShader:m.isShaderMaterial?sha(m.fragmentShader):null}
 return {bytes,row:{vertexCount:n,kind:object.isPoints?'points':'triangles',attributeStreams:attrs,index,instanceStreams:instances,instanceCapacity:object.instanceMatrix?.count??0,material,groups:g.groups.map(({start,count,materialIndex})=>({start,count,materialIndex})),renderOrder:object.renderOrder,matrix:object.matrix.toArray(),sha256:sha(bytes),bytes:bytes.length}}
}
const rows=[],unique=new Set();for(const {id,object} of objects){const {bytes,row}=meshDescriptor(object);if(!unique.has(row.sha256)){unique.add(row.sha256);writeFileSync(`generated/meshes/${row.sha256}.bin`,bytes,{flag:'wx'})}rows.push({id,...row});dumpShaders(id,object.material)}
// Original Highway catalog separate from the five sky/sea meshes. Its exact old pin must survive.
const old=JSON.stringify({format:'HighwaySoloScenery',version:1,sourceTree,threeRevision:187,meshes:rows.filter(r=>!r.id.startsWith('horizon.'))})
assert.equal(sha(old),'1e9fe178597a72dc82d046f57a721522a4a5f2aaf443b12127ec4561ca954d39');writeFileSync('generated/scenery.json',old)
const horizonDoc=JSON.stringify({format:'SwitchbackOriginalHorizon',version:1,sourceTree,threeRevision:187,meshes:rows.filter(r=>r.id.startsWith('horizon.'))});writeFileSync('generated/horizon.json',horizonDoc)
const roadScene=new T.Scene(),road=surface(roadScene,new WebAssembly.Instance(wasm).exports,worldTexture),roadMesh=roadScene.children[0]
dumpShaders('road',roadMesh.material)
writeFileSync('generated/asphalt.rgba8',raw(worldTexture.image.data));assert.equal(worldTexture.image.data.length,512*512*4)
const indexBytes=raw(roadMesh.geometry.index.array);writeFileSync('generated/road-indices.bin',indexBytes)
const stationBytes=raw(roadMesh.geometry.attributes.station.array);writeFileSync('generated/road-stations.bin',stationBytes)
const cases=[-1680.125,-32.25,0,.125,31.999,32,32.001,96,120,244,349,510,647,703,826,885,984,1130,1180,1285,1345,1460,1604,1679.999,1680,1680.001,3360.125,123456.75,1e9]
const ribbons=[],roadCases=[];let probes=0
for(const station of cases)for(const rear of [false,true]){
 road.update(station,54,true,false,rear,null)
 const data=roadMesh.geometry.attributes.position.data.array
 assert.equal(data.length,241*14*5)
 const geometry=Buffer.from(raw(data));ribbons.push(geometry)
 // Source direct geometry and exposed surface API independent from any intended native implementation.
 const samples=[];for(const d of [-500,-448,-32,-31.75,-1.125,0,.125,2.5,17.5,92.75,211.123,428.125,448,500])for(const x of [-31,-9.6,-8.4,-1.9,0,1.9,8.4,9.6,31]){
   const point=road.at(d,x,new T.Vector3()).toArray();samples.push({d,x,point,yaw:road.at.yaw(d)});probes++
 }
 assert.equal(road.at.yaw(0),0)
 roadCases.push({station,rear,heading:headingAt(station),curvature:curvatureAt(station),samples,sha256:sha(geometry)})
}
writeFileSync('generated/road-ribbons.bin',Buffer.concat(ribbons));writeFileSync('generated/road-fixtures.json',JSON.stringify({rows:241,columns:14,routeLength:courseLength,roadCases}))
const sceneFrames=[];let totalInstances=0,active=new Set()
function frame(f){
 const {station,seed,reverse,eco,reduced,clock,flow,detail,factor,start}=f
 visibility.factor=factor;visibility.detail=detail;visibility.road=284+144*factor;visibility.abbey=visibility.road*.78
 Object.assign(u.roadRange,{value:visibility.road});u.clock.value=clock;u.flow.value=flow;u.aspect.value=2;u.detail.value=detail;u.run.value=station%4096;u.distanceM.value=station%960
 src.update(station,seed,true,false,reverse,null)
 cityOffset=reverse?visibility.road:0;lifeOffset=reverse?(eco?127:157):0;abbeyOffset=reverse?visibility.abbey:0
 const stage=[false,true,'crown'][start],a=routeAtmosphere(station,stage,{})
 const race=new Drift(seed,31);configureDrive(race,'sport');assert(startLesson(race,6));assert(!race.course);assert.equal(race.ramps.length,0)
 // Visual input only: sample already-authoritative station, no fake physical result or collision/lesson result.
 race.player.s=station;race.player.airY=0;race.player.nitro=0
 const p=race.player,cityPlayer={...p,s:station-cityOffset},lifePlayer={...p,s:station-lifeOffset},abbeyPlayer={...p,s:station-abbeyOffset}
 scenes.coast(cityPlayer.s,seed,false,eco,stage);scenes.district(cityPlayer,stage,false,eco)
 scenes.viaduct(cityPlayer,false,eco,reduced);scenes.abbey(abbeyPlayer,a.magic,eco,false,visibility.abbey)
 scenes.fauna(lifePlayer,Math.max(0,a.sea-a.magic),eco,false);scenes.wraith(lifePlayer,a.magic,eco,false)
 scenes.ramp(race,false,a.sea,reverse);scenes.prism(race,false)
 const rgb=[.968-.834*a.sea,.429-.218*a.sea,.63-.136*a.sea].map((v,i)=>v+( [.025,.205,.322][i]-v)*a.magic)
 u.submerged.value=a.sea;u.magic.value=a.magic;u.horizonColor.value.set(...rgb);u.dusk.value=.5-.5*Math.cos(station*.00264)
 // Freeze camera as an explicit visual input for horizon ownership, not a purported complete world-camera replay.
 const camera=new T.PerspectiveCamera(54,2,.1,520);camera.position.set(-1.9,3.1,7.6*(reverse?-1:1));camera.rotation.set(0,reverse?Math.PI:0,0,'YXZ');camera.setViewOffset(1280,640,0,(.5-.399)*640,1280,640)
 u.horizon.value=1-.399;u.scale.value=2;u.sun.value=.5+(-.22*headingAt(station)+.082*Math.sin(station*.0047)+.043*Math.sin(station*.0012))/2
 scenes.horizon(camera,station,false)
 const batches=[],points=[],horizon=[]
 for(const {id,object:o} of objects){
    if(id.startsWith('horizon.')){o.updateMatrix();horizon.push({id,visible:o.visible,matrix:o.matrix.toArray(),drawRange:{start:o.geometry.drawRange.start,count:Number.isFinite(o.geometry.drawRange.count)?o.geometry.drawRange.count:null}});continue}
    if(o.isPoints){points.push({id,visible:o.visible,count:o.visible?(Number.isFinite(o.geometry.drawRange.count)?o.geometry.drawRange.count:o.geometry.attributes.position.count):0});continue}
    assert(o.isInstancedMesh)
    const rows=[];if(o.visible)for(let i=0;i<o.count;i++){const board=o.geometry.attributes.board,opacity=o.geometry.attributes.hwOpacity,matrix=Array.from(o.instanceMatrix.array.subarray(i*16,i*16+16));assert(matrix.every(Number.isFinite));rows.push({matrix,opacity:opacity?.getX(i)??1,board:board?Array.from(board.array.subarray(i*4,i*4+4)):[0,0,0,0]});totalInstances++}
    if(rows.length)active.add(id);batches.push({id,rows})
 }
 for(const id of ['coast.gate','coast.bridge','ramp.fixed','ramp.truck','prism.collectible','viaduct.deck','viaduct.shuttle','viaduct.light','viaduct.sign'])assert.equal(batches.find(b=>b.id===id).rows.length,0,id)
 sceneFrames.push({frame:f,atmosphere:{district:[false,true,'crown'].indexOf(a.stage),sea:a.sea,magic:a.magic},roadUniforms:{circuit:u.circuit.value,wide:u.wide.value,passRoad:u.passRoad.value,lapPosition:u.lapPosition.value,direction:u.direction.value,distanceM:u.distanceM.value,run:u.run.value,horizonColor:rgb,dusk:u.dusk.value,sun:u.sun.value},batches,points,horizon,visualSun:scenes.horizon.sunDirection().toArray()})
}
for(const [station,seed] of [[0,0],[96,668],[120,31],[244,54],[469.5,963],[510,0xffffffff],[647,1],[690,721],[885,31],[1260,963],[1640,2],[1680,2],[1680.125,2],[2100,31],[2520,963],[3360.125,1]])for(const reverse of [false,true])for(const [detail,factor,start] of [[0,.08,0],[1,.69,1],[3,1,2]])frame({station,seed,reverse,eco:detail===0,reduced:detail===0,clock:station/38+detail,flow:detail===3?.6:0,detail,factor,start})
writeFileSync('generated/scene-fixtures.json',JSON.stringify(sceneFrames))
const files=['scenery.json','horizon.json','asphalt.rgba8','road-indices.bin','road-stations.bin','road-ribbons.bin','road-fixtures.json','scene-fixtures.json']
const summary={sourceSHA,sourceTree,threeRevision:T.REVISION,profile:'real Drift, no course, no arcade, explicit read-only visual frame inputs; camera fixture explicit not full world/GPU proof',roadRibbons:roadCases.length,roadComponents:roadCases.length*241*14*5,roadSampleProbes:probes,indexCorners:indexBytes.length/2,meshRows:rows.length,uniqueMeshes:unique.size,sceneFrames:sceneFrames.length,sceneInstances:totalInstances,activePools:Array.from(active).sort(),files:Object.fromEntries(files.map(x=>[x,sha(readFileSync('generated/'+x))])),sourceHashes:Object.fromEntries(['world.js','drift-track.js','surface.js','asphalt.js','coast.js','districts.js','abbey.js','fauna.js','wraiths.js','horizon.js','sea-window.js','arcade-city.js','ramps.js','prisms.js','visibility.js'].map(x=>[x,sha(readFileSync('source/src/'+x))]))}
writeFileSync('generated/MANIFEST.json',JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary,null,2))
