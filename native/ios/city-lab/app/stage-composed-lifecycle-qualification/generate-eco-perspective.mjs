// X31 narrow Eco/quiet one-frame original City perspective capture. Exact X30 source
// corpus initial native pose, not the broad orthographic camera from that tape.
// Controlled perspective, not original game Chase or GPU/pixel equivalence.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,mkdir,symlink,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const sha=d=>createHash('sha256').update(d).digest('hex')
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
assert.equal(process.platform+' '+process.arch+' '+process.version+' '+process.versions.v8,'linux x64 v24.24.0 13.6.233.17-node.66')
const [corpus,threeDir,output]=process.argv.slice(2);assert(corpus&&threeDir&&output&&process.argv.length===5)
const raw=await readFile(corpus);assert.equal(sha(raw),'6e003d43ce970f87fef0b0a42cef0b5c6d0131a0b18298bfbed2d6a4ee9dec33')
const source=JSON.parse(raw);assert.equal(source.pin,pin);assert.equal(source.tree,tree)
const original=source.draws.find(d=>d.name==='same-position-warp').frames[0]
assert.equal(original.phase,'initial');assert.equal(original.state.ticks,0)
const dir=await mkdtemp(join(tmpdir(),'x31-stage-eco-original-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(dir,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
 const three=await realpath(threeDir);assert.equal(JSON.parse(await readFile(join(three,'package.json'),'utf8')).version,'0.187.0')
 await mkdir(join(dir,'node_modules')); await symlink(three,join(dir,'node_modules/three'),'dir')
 const load=p=>import(pathToFileURL(join(dir,p)).href)
 const [T,grid,surface,blocks,plan,street,drive,conditions,moving,traffic]=await Promise.all(['node_modules/three/build/three.module.js','src/city/grid.js','src/city/surface-tiles.js','src/city/blocks.js','src/city/street-plan.js','src/city/street-view.js','src/city/drive.js','src/conditions.js','src/city/traffic-view.js','src/city/traffic.js'].map(load))
 assert.equal(T.REVISION,'187')
 const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear')
 const state={ticks:0,time:g.time,warp:g.warps,x:g.player.x,z:g.player.z,owner:blocks.chunkIndex(g.player.x,g.player.z),destroyed:g.trafficFlow.destroyed}
 assert.deepEqual(state,original.state)
 const {x,z}=g.player,width=852,height=393,reach=305.76,eco=true,reduced=true,quiet=true
 // Actual Three finite centered perspective; same source model and actual
 // physical pose. Altitude chosen for visible terrain, traffic and street
 // elements. This controlled view is explicitly not gameplay Chase.
 const camera=new T.PerspectiveCamera(75,width/height,.1,800)
 camera.up.set(0,0,1);camera.position.set(x,140,z);camera.lookAt(x,0,z);camera.updateMatrixWorld(true)
 const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const frustum=new T.Frustum().setFromProjectionMatrix(clip)
 const planes=frustum.planes.map(p=>[...p.normal.toArray(),p.constant])
 const bits=a=>Array.from(new Uint32Array(Float32Array.from(a).buffer))
 const u={reach:{value:reach},resolution:{value:new T.Vector2(width,height)},pcFullEffects:{value:false}}
 const terrainScene=new T.Scene(),renderTerrain=surface.surfaceTiles(terrainScene,new T.MeshBasicMaterial(),u,new T.MeshBasicMaterial())
 renderTerrain({x,z},frustum,camera.position)
 const bins=terrainScene.children.map(({geometry:d})=>Array.from({length:d.instanceCount},(_,i)=>{
   const a=d.attributes.tileOrigin.array,wx=a[2*i],wz=a[2*i+1],column=(grid.wrap(wx)+1050)/60,row=(grid.wrap(wz)+1050)/60
   return [row*36+column,Math.floor(row/2)*18+Math.floor(column/2),...bits([wx,wz])]
 }))
 const owned=new Set(plan.sites.filter(o=>[170,171,188,189].includes(blocks.chunkIndex(o.x,o.z))&&plan.streetKinds.includes(o.kind)).map(o=>o.id));assert.equal(owned.size,140)
 const streetScene=new T.Scene(),generator=street.makeStreetProps(streetScene,u,()=>{})
 let step=generator.next();while(!step.done)step=generator.next();const drawStreet=step.value
 const names=[...plan.streetKinds,'farLamp'],meshes=streetScene.children.filter(o=>o.isInstancedMesh)
 drawStreet(g,camera,frustum,eco,reduced,false)
 const streetRows=[]
 for(const [b,m] of meshes.entries())for(let j=0;j<m.count;j++){
   const mat=m.instanceMatrix.array.subarray(j*16,j*16+16),id=Math.round(mat[7]/.039)
   if(!owned.has(id))continue
   streetRows.push({id,batch:names[b],matrix:bits(mat),palette:bits(m.instanceColor.array.subarray(j*3,j*3+3)),event:bits(m.geometry.getAttribute('event').array.subarray(j*4,j*4+4))})
 }
 const trafficScene=new T.Scene(),drawTraffic=moving.makeCityTraffic(trafficScene,u),[sedan,truck]=trafficScene.children
 let current=null
 const trafficRows=[],originalWithin=traffic.TrafficWindow.prototype.within
 traffic.TrafficWindow.prototype.within=function(p,time,range,visit){
   assert.equal(range,170)
   return originalWithin.call(this,p,time,range,(car,...args)=>{
     current={id:car.id,truck:car.truck,words:null};trafficRows.push(current)
     try{visit(car,...args)}finally{current=null}
   })
 }
 for(const [mesh,isTruck] of [[sedan,false],[truck,true]]) {
   const save=mesh.setMatrixAt
   mesh.setMatrixAt=function(i,m){
     save.call(this,i,m);assert.equal(current.truck,isTruck);assert.equal(current.words,null)
     current.words=Array.from(new Uint32Array(mesh.instanceMatrix.array.buffer,mesh.instanceMatrix.array.byteOffset+i*16*4,16))
   }
 }
 try { drawTraffic(g,frustum,eco,quiet) } finally {traffic.TrafficWindow.prototype.within=originalWithin}
 const sedanN=trafficRows.filter(r=>!r.truck&&r.words!==null).length,truckN=trafficRows.filter(r=>r.truck&&r.words!==null).length
 assert.equal(sedanN,sedan.count);assert.equal(truckN,truck.count)
 assert(sedanN>0&&truckN>0&&bins.flat().length>0&&streetRows.length>0)
 const body={pin,tree,corpusSHA256:sha(raw),start:'orbital',state,eye:camera.position.toArray(),planes,
      clip:clip.toArray(),view:camera.matrixWorldInverse.toArray(),projection:camera.projectionMatrix.toArray(),
      width,height,reach,eco,reduced,quiet,bins,streetRows,trafficRows}
 const bytes=Buffer.from(JSON.stringify(body)+'\n');await writeFile(resolve(output),bytes,{flag:'wx'})
 console.log('X31_ACTUAL_ECO_PERSPECTIVE_SOURCE',JSON.stringify({sha256:sha(bytes),bytes:bytes.length,terrain:bins.flat().length,
   street:streetRows.length,streetBatches:[...new Set(streetRows.map(r=>r.batch))],sedan:sedanN,truck:truckN,trafficCandidates:trafficRows.length}))
}finally{await rm(dir,{recursive:true,force:true})}
