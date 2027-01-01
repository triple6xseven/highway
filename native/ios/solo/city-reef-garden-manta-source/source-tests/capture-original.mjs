import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const [root,observer,glbPath,framesPath,orderPath,out]=process.argv.slice(2)
const sha=b=>createHash('sha256').update(b).digest('hex')
const file=n=>path.resolve(root,n),load=n=>import(pathToFileURL(file(n)).href)
const [T,L,art,tide,atlas,ink,renderLists]=await Promise.all([load('node_modules/three/build/three.module.js'),load('node_modules/three/examples/jsm/loaders/GLTFLoader.js'),load('src/island-assets.js'),load('src/city/tide.js'),load('src/city/atlas.js'),load('src/city/ink.js'),load('node_modules/three/src/renderers/webgl/WebGLRenderLists.js')])
const observed=await import(pathToFileURL(path.resolve(observer,'src/city/garden.js')).href)
assert.equal(T.REVISION,'187');assert.equal(atlas.block,120)
const glb=fs.readFileSync(glbPath);assert.equal(sha(glb),'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
const islands=art.islandGeometry(await new L.GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,''))
const gen=ink.bakeStreetLight({}); // actual generator is invoked with actual owning uniforms below
function makeU(){return {abyss:{value:0},tideTime:{value:0},clock:{value:0},resolution:{value:new T.Vector2(986,455)},reach:{value:305.76},horizonRange:{value:660.04}}}
let u=makeU(),scene=new T.Scene(),observerScene=new T.Scene(),ou=makeU()
let bake=ink.bakeStreetLight(u),br
for(;;){const r=bake.next();if(r.done){br=r.value;break}}
const base=Buffer.from(u.cityInk.value.image.data)
assert.equal(sha(base),'9ca358007a06222b6d6d1a3042f94d54b0891b2420ce0ab94cf8b3cebc8dd227')
const stamps=[],obStamps=[]
const update=tide.makeTide(scene,u,islands,(...a)=>{stamps.push(a);br(...a)})
assert.equal(scene.children.length,1);const group=scene.children[0]
assert(group.isGroup&&group.children.length===9)
const gardens=group.children.slice(0,6),manta=group.children[6]
assert(gardens.every(x=>x.isInstancedMesh&&x.material===gardens[0].material&&x.instanceMatrix.count===130))
assert(manta.isInstancedMesh&&manta.geometry===islands.manta&&manta.instanceMatrix.count===7)
for(const m of [...gardens,manta]){
 assert(m.frustumCulled===false&&m.renderOrder===0&&m.material.side===T.DoubleSide&&!m.material.transparent&&m.material.depthWrite&&m.material.depthTest&&m.material.depthFunc===T.LessEqualDepth&&m.instanceMatrix.usage===T.DynamicDrawUsage)
}
assert(manta.material.vertexColors)
const observerPath=path.resolve(observer,'src/city/garden.js')
const sourcePath=file('src/city/garden.js'),sourceText=fs.readFileSync(sourcePath,'utf8')
assert.equal(sha(sourceText),'ec134fa4b038e7c04bf00d8da08702a48eeaad9fbcb26030f46bac9945ea14cb')
assert.equal(fs.readFileSync(observerPath,'utf8'),sourceText.replace('  return (cam,frustum,eco)=>{','  globalThis.__captureOriginalGardenGroups(groups)\n  return (cam,frustum,eco)=>{'))
let groups
globalThis.__captureOriginalGardenGroups=q=>{
 groups=q.map(g=>g?{chunk:[g.chunk.x,g.chunk.z],box:[...g.box.min.toArray(),...g.box.max.toArray()],plants:g.plants.map(p=>({...p}))}:null)
}
const observedUpdate=observed.makeGarden(observerScene,ou,(...a)=>obStamps.push(a))
delete globalThis.__captureOriginalGardenGroups
assert.equal(groups.length,324);assert.deepEqual(obStamps,stamps)
assert.equal(observerScene.children.length,6)
const after=Buffer.from(u.cityInk.value.image.data),changed=[]
for(let i=0;i<base.length;i++){assert(after[i]>=base[i]);if(after[i]>base[i])changed.push([i,after[i]])}
const brushDelta=Buffer.alloc(changed.length*5);changed.forEach(([i,v],n)=>{brushDelta.writeUInt32LE(i,n*5);brushDelta[n*5+4]=v})
const restored=Buffer.from(base);for(const [i,v]of changed)restored[i]=Math.max(restored[i],v);assert(restored.equals(after))
const brushArgs=Buffer.alloc(stamps.length*6*8);for(let n=0;n<stamps.length;n++){assert.equal(stamps[n].length,6);for(let j=0;j<6;j++)brushArgs.writeDoubleLE(stamps[n][j],n*48+j*8)}
// Immutable owner group+bed pack. Stable identity is ordered global bed index.
const key=p=>JSON.stringify([p.x,p.z,p.y,p.h,p.r,p.sn,p.cs,p.type])
const bedKeys=new Map(),bedRows=[],groupBytes=Buffer.alloc(324*64)
let groupCount=0
for(const [i,g]of groups.entries()){
 const at=i*64,start=bedRows.length
 groupBytes.writeUInt32LE(start,at);groupBytes.writeUInt32LE(g?.plants.length??0,at+4)
 groupBytes.writeUInt32LE(i,at+56)
 if(!g)continue
 groupCount++;assert.deepEqual(g.chunk,[i%18*120-1020,Math.floor(i/18)*120-1020])
 g.box.forEach((v,j)=>groupBytes.writeDoubleLE(v,at+8+8*j))
 for(const p of g.plants){
  assert(!bedKeys.has(key(p)));bedKeys.set(key(p),bedRows.length)
  bedRows.push({...p,owner:i})
 }
}
const bedBytes=Buffer.alloc(bedRows.length*64)
for(const [j,p]of bedRows.entries()){
 for(const [i,v]of [p.x,p.z,p.y,p.h,p.r,p.sn,p.cs].entries())bedBytes.writeDoubleLE(v,j*64+i*8)
 bedBytes.writeUInt32LE(p.type,j*64+56);bedBytes.writeUInt32LE(p.owner,j*64+60)
}
const meshChunks=[],meshMeta=[]
function meshPack(m,i){
 const g=m.geometry,p=g.attributes.position,q=i===6?g.attributes.color:g.attributes.tone,ix=g.index.array
 assert(ix instanceof Uint16Array&&q.count===p.count)
 const stride=i===6?20:16
 if(i===6){assert(q.normalized&&q.array instanceof Uint16Array&&q.itemSize===4)}
 else assert(!q.normalized&&q.array instanceof Uint8Array&&q.itemSize===4)
 const vb=Buffer.alloc(p.count*stride),ib=Buffer.alloc(ix.length*2)
 for(let row=0;row<p.count;row++){
  for(let j=0;j<3;j++)vb.writeFloatLE(p.array[row*3+j],row*stride+j*4)
  for(let j=0;j<4;j++)if(i===6)vb.writeUInt16LE(q.array[row*4+j],row*stride+12+j*2)
  else vb[row*stride+12+j]=q.array[row*4+j]
 }
 for(let j=0;j<ix.length;j++)ib.writeUInt16LE(ix[j],j*2)
 g.computeBoundingSphere()
 meshChunks.push(vb,ib)
 meshMeta.push({id:i,vertices:p.count,indices:ix.length,stride,vbytes:vb.length,ibytes:ib.length,vsha:sha(vb),isha:sha(ib),sphere:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius],renderOrder:0,material:i===6?'manta':'garden',normalizedColor:i===6})
}
;[...gardens,manta].forEach(meshPack)
const header=Buffer.alloc(64);header.write('HWGARM1\0',0,'binary');const total=64+groupBytes.length+bedBytes.length+meshChunks.reduce((n,x)=>n+x.length,0)+brushDelta.length
const brushOffset=64+groupBytes.length+bedBytes.length+meshChunks.reduce((n,x)=>n+x.length,0)
for(const [j,v]of [1,324,bedRows.length,7,64,64+groupBytes.length,64+groupBytes.length+bedBytes.length,brushOffset,changed.length,total].entries())header.writeUInt32LE(v,8+j*4)
const pack=Buffer.concat([header,groupBytes,bedBytes,...meshChunks,brushDelta]);assert.equal(pack.length,total)
fs.writeFileSync(path.join(out,'ReefGardenManta.assets.bin'),pack)
fs.writeFileSync(path.join(out,'garden-brush-args.f64le'),brushArgs)
for(const [name,m]of [['garden',gardens[0]],['manta',manta]])for(const [stage,text]of [['vert',m.material.vertexShader],['frag',m.material.fragmentShader]])fs.writeFileSync(path.join(out,name+'.'+stage+'.glsl'),text)
const rowBytes=m=>Buffer.from(m.instanceMatrix.array.buffer,m.instanceMatrix.array.byteOffset,m.count*64)
const sourceIds=m=>m.beds.slice(0,m.count).map(p=>{const id=bedKeys.get(key(p));assert(id!==undefined);return id})
const list=new renderLists.WebGLRenderList()
const input=JSON.parse(fs.readFileSync(framesPath));assert.equal(input.length,62)
const orderArtifact=fs.readFileSync(orderPath),orderMeta=JSON.parse(orderArtifact)
assert.equal(orderMeta.rows,62)
const orderMap=new Map(orderMeta.frames.map(f=>[f.route+':'+f.tick,f]))
const counts={real:0,synthetic:0,visibleTide:0,gardenRows:0,mantaRows:0,caps:0,gardenDraws:0,mantaDraws:0,maxGarden:0,maxManta:0,realOrderMatches:0,realOrderRows:0,repeatUnchanged:0,bedIdsCompared:0,sourceMatrixWords:0}
const rows=[];let maxPlaneResidual=0,maxSortResidual=0
function resetSourceCaches(){
 // Fresh route/fixture source presentation sequence. Source InstancedMesh
 // sphere and instance CPU arrays start empty, identical original constructor.
 // Rebuild actual scene from original without another brush texture, preserve source data.
}
function world(){
 const un=makeU(),sc=new T.Scene(),tick=tide.makeTide(sc,un,islands,()=>{})
 const g=sc.children[0],mesh=g.children.slice(0,6),ra=g.children[6]
 const on=makeU(),os=new T.Scene()
 globalThis.__captureOriginalGardenGroups=q=>{assert.equal(q.filter(Boolean).length,groupCount)}
 const ot=observed.makeGarden(os,on,()=>{});delete globalThis.__captureOriginalGardenGroups
 return {u:un,scene:sc,tick,group:g,gardens:mesh,manta:ra,ou:on,observedUpdate:ot,observerScene:os}
}
function frame(w,f,real,eco,depth,time,frustum,clip){
 const player={x:f.x,z:f.z},cam=new T.Vector3(...f.eye)
 w.u.abyss.value=depth;w.u.tideTime.value=time*.31
 w.tick({player,time},cam,frustum,eco,true)
 const visible=depth>.003
 assert.equal(w.group.visible,visible);if(visible){counts.visibleTide++;w.ou.abyss.value=depth;w.observedUpdate(cam,frustum,eco)}
 const gardenRows=[]
 let totalGarden=0
 for(let i=0;i<6;i++){
  const m=w.gardens[i],o=w.observerScene.children[i],n=visible?m.count:0
  if(visible){assert.equal(m.visible,n>0);assert.equal(o.count,n);assert.deepEqual(rowBytes(m),rowBytes(o));assert.deepEqual(sourceIds(m),sourceIds(o));assert.deepEqual(m.instanceMatrix.updateRanges,o.instanceMatrix.updateRanges)}
  assert(n<=130);totalGarden+=n;counts.gardenDraws+=n>0;counts.gardenRows+=n;counts.caps+=n===130
  if(visible){counts.bedIdsCompared+=n;counts.sourceMatrixWords+=16*n}
  const matrix=visible?rowBytes(m):Buffer.alloc(0)
  gardenRows.push({count:n,ids:visible?sourceIds(m):[],matrix:matrix.toString('base64'),ranges:visible?m.instanceMatrix.updateRanges.map(x=>({...x})):[]})
 }
 const n=visible?w.manta.count:0;assert(n<=(eco?4:7));counts.maxManta=Math.max(counts.maxManta,n);counts.mantaRows+=n;counts.mantaDraws+=n>0;counts.sourceMatrixWords+=n*16
 counts.maxGarden=Math.max(counts.maxGarden,totalGarden)
 if(visible)assert.equal(w.manta.visible,n>0)
 const mantaRow={count:n,matrix:visible?rowBytes(w.manta).toString('base64'):'',ranges:visible?w.manta.instanceMatrix.updateRanges.map(x=>({...x})):[]}
 for(const [i,v]of (visible?Array.from(w.manta.instanceMatrix.array.slice(0,n*16)):[]).entries())if(i%16===3){assert.equal(Math.floor(v),v);assert(v>=0&&v<7&&(!eco||v%2===0))}
 w.scene.updateMatrixWorld(true)
 list.init();const labels=new Map
 for(const [i,m]of [...w.gardens,w.manta].entries()){
  if(!visible||!m.visible||!m.count)continue
  if(m.boundingSphere===null)m.computeBoundingSphere()
  const worldCenter=m.boundingSphere.center.clone().applyMatrix4(m.matrixWorld)
  const z=new T.Vector4(worldCenter.x,worldCenter.y,worldCenter.z,1).applyMatrix4(clip).z
  list.push(m,m.geometry,m.material,0,z,null,{reversedDepth:false});labels.set(m,i===6?'gliders':'garden.'+i)
 }
 list.sort()
 const order=list.opaque.map(r=>({name:labels.get(r.object),z:r.z,sphere:[...r.object.boundingSphere.center.toArray(),r.object.boundingSphere.radius],count:r.object.count}))
 assert(!list.transparent.length)
 if(real){
  counts.real++
  const prior=orderMap.get(f.route+':'+f.tick);assert(prior)
  const rows=prior.opaque.filter(r=>r.layer.startsWith('garden.')||r.layer==='gliders')
  assert.deepEqual(order.map(r=>r.name),rows.map(r=>r.layer))
  for(let i=0;i<rows.length;i++){
   assert.equal(order[i].count,rows[i].count)
   maxSortResidual=Math.max(maxSortResidual,Math.abs(order[i].z-rows[i].z))
   assert(Math.abs(order[i].z-rows[i].z)<1e-8)
   assert(order[i].sphere.slice(0,3).every((v,j)=>Math.abs(v-rows[i].cachedSphereCenter[j])<1e-8))
  }
  counts.realOrderMatches++;counts.realOrderRows+=rows.length
 }else counts.synthetic++
 rows.push({real,route:f.route??null,tick:f.tick??null,label:f.label??null,x:f.x,z:f.z,eye:f.eye,planes:frustum.planes.map(p=>[...p.normal.toArray(),p.constant]),clip:f.clip,depth,time,tide:time*.31,eco,visible,gardens:gardenRows,manta:mantaRow,order})
 // Simulate only consumption of ranges for visible published active draws,
 // as exact source WebGL upload lifecycle; no actual GPU called.
 if(visible){
  for(const [i,m]of w.gardens.entries())if(m.visible){m.instanceMatrix.clearUpdateRanges();w.observerScene.children[i].instanceMatrix.clearUpdateRanges()}
  if(w.manta.visible)w.manta.instanceMatrix.clearUpdateRanges()
 }
 // Identical repeat after consumed ranges is exact source zero garden row
 // uploads, while Manta source rewrites active prefix each update.
 if(visible&&totalGarden>0&&counts.repeatUnchanged<8){
  w.tick({player,time},cam,frustum,eco,true);w.observedUpdate(cam,frustum,eco)
  for(const [i,m]of w.gardens.entries()){
   assert.equal(m.instanceMatrix.updateRanges.length,0);assert.equal(w.observerScene.children[i].instanceMatrix.updateRanges.length,0)
   assert.deepEqual(rowBytes(m),Buffer.from(gardenRows[i].matrix,'base64'))
  }
  counts.repeatUnchanged++
  if(w.manta.visible)w.manta.instanceMatrix.clearUpdateRanges()
 }
}
for(const route of [...new Set(input.map(r=>r.route))]){
 const w=world(),rs=input.filter(r=>r.route===route)
 let time=0,last=0
 for(const f of rs){
  for(let t=last;t<f.tick;t++)time+=1/120
  last=f.tick
  const depth=atlas.oceanDepth(f.x,f.z),clip=new T.Matrix4().fromArray(f.clip.flat()),frustum=new T.Frustum().setFromProjectionMatrix(clip)
  assert.equal(Math.fround(depth),Math.fround(f.palette[13]));assert.equal(Math.fround(time*.31),Math.fround(f.material[12][1]))
  for(const [i,p]of frustum.planes.entries())for(const [j,v]of [...p.normal.toArray(),p.constant].entries())maxPlaneResidual=Math.max(maxPlaneResidual,Math.abs(v-f.planes[i][j]))
  frame(w,f,true,true,depth,time,frustum,clip)
 }
}
// Compact independent original source controls: real coarse clipping, both
// qualities, seam and source cap, source .003 threshold. These are not a Stage.
const w=world()
for(const [x,z]of [[-280,-700],[-1,-381],[208,-466],[-264,-910],[278,1079],[294,-1083],[294,3239],[0,650]])for(const eco of [true,false])for(const yaw of [0,2.1,null]){
 const cam=new T.PerspectiveCamera(55,986/455,.11,1490)
 cam.position.set(x,yaw===null?350:7,z);cam.rotation.set(yaw===null?-Math.PI/2:-.12,-(yaw??0),.08,'YXZ');cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 const clip=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 const frustum=new T.Frustum().setFromProjectionMatrix(clip)
 const f={label:'seam/clip/cap',x,z,eye:cam.position.toArray(),clip:[0,1,2,3].map(i=>clip.elements.slice(i*4,i*4+4))}
 frame(w,f,false,eco,.91,42.31,frustum,clip)
}
for(const depth of [0,.003,.003001,.15,.64,1]){
 const cam=new T.PerspectiveCamera(55,986/455,.11,1490);cam.position.set(260,7,-730);cam.rotation.set(-.12,0,.08,'YXZ');cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 const clip=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),frustum=new T.Frustum().setFromProjectionMatrix(clip)
 frame(w,{label:'depth-threshold',x:260,z:-730,eye:cam.position.toArray(),clip:[0,1,2,3].map(i=>clip.elements.slice(i*4,i*4+4))},false,true,depth,32.1,frustum,clip)
}
// Target every original Manta pocket (including odd high-only IDs),
// exact original wrapped image and range/scale cutoffs. Component probes only.
const wildlife=await load('src/city/reef-wildlife.js')
function mantaProbe(label,x,z,time,eco,depth){
 const cam=new T.PerspectiveCamera(55,986/455,.11,1490);cam.position.set(x,7,z);cam.rotation.set(-.12,0,.08,'YXZ');cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 const clip=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),frustum=new T.Frustum().setFromProjectionMatrix(clip)
 frame(w,{label,x,z,eye:cam.position.toArray(),clip:[0,1,2,3].map(i=>clip.elements.slice(i*4,i*4+4))},false,eco,depth,time,frustum,clip)
}
const time=137.4,tideTime=time*.31
for(const [i,p]of wildlife.mantaPockets.entries()){
 const s=wildlife.reefSwim(p,tideTime,{})
 mantaProbe('manta-pocket-'+i,s.x,s.z,time,false,1)
 mantaProbe('manta-wrap-eco-'+i,s.x,s.z+2160,time,true,.64)
}
const s=wildlife.reefSwim(wildlife.mantaPockets[0],tideTime,{})
for(const r of [87.999,88,120,160,163,164])mantaProbe('manta-fade-'+r,s.x+r,s.z,time,false,1)
const ids=new Set
for(const f of rows){const b=Buffer.from(f.manta.matrix,'base64');for(let i=0;i<f.manta.count;i++){const id=b.readFloatLE(i*64+12);assert(!f.eco||id%2===0);ids.add(id)}}
assert.deepEqual([...ids].sort((a,b)=>a-b),[0,1,2,3,4,5,6])
assert(counts.real===62&&counts.synthetic===74&&counts.caps>0&&counts.mantaRows>0&&counts.repeatUnchanged>0)
const fixture=Buffer.from(JSON.stringify(rows)+'\n');fs.writeFileSync(path.join(out,'garden-manta-source-frames.json'),fixture)
const meta={sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',sourceTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',source:{garden:sha(sourceText),observedGarden:sha(fs.readFileSync(observerPath)),tide:sha(fs.readFileSync(file('src/city/tide.js'))),wildlife:sha(fs.readFileSync(file('src/city/reef-wildlife.js'))),atlas:sha(fs.readFileSync(file('src/city/atlas.js'))),blocks:sha(fs.readFileSync(file('src/city/blocks.js'))),window:sha(fs.readFileSync(file('src/city/window.js'))),glb:sha(glb),previousActualFrames:sha(fs.readFileSync(framesPath)),independentOrder:sha(orderArtifact)},pack:{bytes:total,groups:324,nonemptyGroups:groupCount,beds:bedRows.length,sha:sha(pack),groupSha:sha(groupBytes),bedSha:sha(bedBytes),brushOffset,meshMeta},brush:{stamps:stamps.length,argsSHA:sha(brushArgs),baseSHA:sha(base),afterGardenSHA:sha(after),changedBytes:changed.length,deltaSHA:sha(brushDelta),deltaBytes:brushDelta.length},counts,maxPlaneResidual,maxSortResidual,fixtureSHA:sha(fixture)}
fs.writeFileSync(path.join(out,'garden-manta-source.json'),JSON.stringify(meta,null,2)+'\n')
console.log('ORIGINAL_THREE_GARDEN_MANTA_PASS',JSON.stringify(meta))
