// Original Three makeRelics + original City/RelicHunt collection loop.
// Real game-step collection controls and explicit synthetic camera rows.
import assert from 'node:assert/strict'
import {execFileSync as exec} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,symlink,realpath,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'
assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66');assert.equal(process.arch,'x64');assert.equal(process.platform,'linux')
const q=fileURLToPath(new URL('.',import.meta.url)),root=fileURLToPath(new URL('../../../../../',import.meta.url)),[modules,out]=process.argv.slice(2).map(p=>resolve(p));assert.equal(process.argv.length,4,'NODE_MODULES FRESH_OUTPUT')
const sha=b=>createHash('sha256').update(b).digest('hex'),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>exec('git',['-C',root,...args],{maxBuffer:48*1024*1024});assert.equal(git('rev-parse',pin+':src').toString().trim(),tree)
const assetRaw=await readFile(join(q,'../helios-product-skyrail-relic-x42/AssetPack.v1.json'));assert.equal(sha(assetRaw),'8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3');const assets=JSON.parse(assetRaw)
const work=await mkdtemp(join(tmpdir(),'x44-relic-source-'))
try{
 git('archive','-o',join(work,'src.tar'),pin,'src','package.json','package-lock.json');exec('tar',['-xf',join(work,'src.tar'),'-C',work]);await symlink(await realpath(modules),join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 assert.equal(sha(await readFile(join(modules,'three/build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341');assert.equal(sha(await readFile(join(modules,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 const [T,{makeRelics},{relics,RelicHunt},{wrap,size},{City}]=await Promise.all(['node_modules/three/build/three.module.js','src/city/relic-view.js','src/city/relics.js','src/city/atlas.js','src/city/drive.js'].map(load));assert.equal(T.REVISION,'187');assert.equal(size,2160);assert.deepEqual(relics,assets.relics)
 const scene=new T.Scene(),render=makeRelics(scene),mesh=scene.children[0];assert(mesh.isInstancedMesh);assert.equal(mesh.instanceMatrix.count,70);assert.equal(mesh.geometry.index,null)
 const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
 for(const [k,a] of Object.entries(assets.relic.attributes))assert.equal(sha(bytes(mesh.geometry.attributes[k].array)),a.sha256)
 assert(mesh.material.isMeshBasicMaterial&&mesh.material.vertexColors&&mesh.material.side===T.FrontSide&&mesh.material.depthWrite&&mesh.material.depthTest&&!mesh.material.transparent)
 assert.equal(sha(T.ShaderLib.basic.vertexShader),assets.shaders.relic.vertexSHA);assert.equal(sha(T.ShaderLib.basic.fragmentShader),assets.shaders.relic.fragmentSHA)
 const store=bits=>{const m=new Map(bits?[['highway.reflex.r2',bits]]:[]);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
 const foundOf=g=>g.hunt?[...g.hunt.found].sort((a,b)=>a-b):null
 const clip=new T.Matrix4(),frustum=new T.Frustum(),cam=new T.PerspectiveCamera(88,896/414,.1,1000),rows=[]
 function observe(id,g,reduced,r,heading=0,kind='camera-control',extra={}){
  const p=g.player,centerX=p.x+wrap(r.x-p.x),centerZ=p.z+wrap(r.z-p.z)
  // Controlled view only: source camera looking at actual relic position.
  // This is not a painted/faked mesh or a new native physics start.
  cam.position.set(p.x+Math.sin(heading)*8,r.y+4.4,p.z+Math.cos(heading)*8);cam.lookAt(centerX,r.y+1.24,centerZ);cam.updateMatrixWorld();clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);frustum.setFromProjectionMatrix(clip)
  render(g,frustum,reduced)
  const m=mesh.instanceMatrix.array.subarray(0,mesh.count*16),ids=[]
  const byPos=new Map(relics.map(r=>[`${Math.fround(p.x+wrap(r.x-p.x))},${Math.fround(p.z+wrap(r.z-p.z))}`,r.id]))
  for(let i=0;i<mesh.count;i++){const key=`${m[i*16+12]},${m[i*16+14]}`;assert(byPos.has(key));ids.push(byPos.get(key))}
  assert.deepEqual(ids,[...ids].sort((a,b)=>a-b));assert.equal(mesh.visible,mesh.count>0)
  const found=foundOf(g),left=g.hunt?.left??null
  const v={id,kind,reduced,x:p.x,z:p.z,time:g.time,prototype:!!p.prototype,found,left,eye:cam.position.toArray(),view:cam.matrixWorldInverse.toArray(),projection:cam.projectionMatrix.toArray(),planes:frustum.planes.map(p=>[...p.normal.toArray(),p.constant]),relic:{ids,count:mesh.count,matrixSHA256:sha(bytes(m)),matrix:bytes(m).toString('base64')},...extra}
  rows.push(v);return v
 }
 // All 70 IDs, stock reduced/animated, four exact visibility distances
 // including inclusive zero-scale outer boundary, camera rotation, world
 // wrap, very late simulation clocks. Actual source selector only.
 const hunt=new RelicHunt(store()),allIDs=new Set
 for(const r of relics)for(const reduced of [true,false])for(const [gap,clock,h] of [[0,0,Math.PI/4],[25,2.4,Math.PI*.75],[140,600.125,Math.PI*1.25],[150,3599.8,Math.PI*1.75],[150.01,3599.8,0]]){
  const p={x:wrap(r.x+gap),z:r.z,prototype:0};const obs=observe(`registry/${r.id}/${reduced?'reduced':'animated'}/${gap}`,{player:p,time:clock,hunt},reduced,r,h)
  if(gap<=150)assert(obs.relic.ids.includes(r.id),'source intended ID missing');else assert(!obs.relic.ids.includes(r.id),'source >150m visible')
  if(gap===150){const a=Buffer.from(obs.relic.matrix,'base64'),i=obs.relic.ids.indexOf(r.id)*64;for(let j=0;j<12;j++)assert(a.readFloatLE(i+4*j)===0,'zero scale boundary')}
  obs.relic.ids.forEach(id=>allIDs.add(id))
 }
 assert.equal(allIDs.size,70)
 // Source collection through original unmodified City physics and hunt loop,
 // same short approach used by existing source tests/city-relic-progress.test.js.
 // Observe actual before/after model state with explicitly controlled camera.
 const pickup=[]
 for(const id of [50,60,68]){
  const r=relics[id],g=new City(1,0,'sport',null,{},null,null,null,store());assert(g.travel('orbital',0,{x:r.x,z:r.z+20,azimuth:0}));assert(!g.hunt.found.has(id));const initialHits=g.hits
  const a=observe(`pickup/${id}/start`,g,true,r,0,'actual-city-pickup',{tick:0,target:id,hits:g.hits});assert(a.relic.ids.includes(id))
  let tick=0,last=null
  while(tick<600&&!g.hunt.found.has(id)){
   last={player:{...g.player},time:g.time,hunt:{left:g.hunt.left,found:new Set(g.hunt.found)},hits:g.hits}
   g.step(1/120,{throttle:.67});tick++
  }
  assert(g.hunt.found.has(id));assert.equal(g.hits,initialHits);assert(last&&!last.hunt.found.has(id))
  const before=observe(`pickup/${id}/before`,last,true,r,Math.PI/4,'actual-city-pickup',{tick:tick-1,target:id,hits:last.hits})
  const after=observe(`pickup/${id}/after`,g,true,r,Math.PI/4,'actual-city-pickup',{tick,target:id,hits:g.hits})
  assert(before.relic.ids.includes(id)&&!after.relic.ids.includes(id));pickup.push({id,tick,start:a.relic.ids,before:before.relic.ids,after:after.relic.ids,found:after.found})
 }
 // Controlled genuine source Hunt.tick method (not a native physics claim):
 // reject grounded jump and wrong-height pickup, accept real airborne pickup,
 // hide prototype and complete hunts, source unknown hunt is inactive (native
 // must instead refuse to create a runtime receipt).
 const r=relics[22],jump=new RelicHunt(store()),p={x:r.x,z:r.z,altitude:r.y,airborne:false,prototype:0}
 jump.tick(p);assert(!jump.found.has(r.id));observe('jump/grounded',{player:p,time:11,hunt:jump},false,r,0,'original-hunt-control')
 jump.tick({...p,airborne:true,altitude:r.y+2.46});assert(!jump.found.has(r.id));observe('jump/wrong-height',{player:p,time:11,hunt:jump},false,r,0,'original-hunt-control')
 jump.tick({...p,airborne:true});assert(jump.found.has(r.id));observe('jump/collected',{player:p,time:11,hunt:jump},false,r,0,'original-hunt-control')
 observe('prototype/hidden',{player:{...p,prototype:1},time:11,hunt},false,r,0,'original-hunt-control')
 const complete=new RelicHunt(store('1'.repeat(70)));assert.equal(complete.left,0);observe('complete/hidden',{player:p,time:11,hunt:complete},true,r,0,'original-hunt-control')
 const unknown=observe('unknown/hidden',{player:p,time:11,hunt:null},true,r,0,'original-hunt-control');assert.equal(unknown.relic.count,0)
 // Exact Node reference Double sin/cos words for extension over the whole
 // source clock envelope; dense quadrants and deterministic random points.
 // Originals are Node Math functions, no synthetic expected math.
 const samples=new Set([0,128,128+Number.EPSILON*128,8192,-8192,127.9999]);let seed=0x9e3779b9
 for(let n=0;n<16384;n++){seed=(Math.imul(seed,1664525)+1013904223)|0;samples.add((seed>>>0)/0x100000000*16384-8192)}
 for(let n=-5215;n<=5215;n+=7){const a=n*Math.PI/2;if(Math.abs(a)<=8192){samples.add(a);samples.add(a+Math.abs(a)*Number.EPSILON);samples.add(a-Math.abs(a)*Number.EPSILON)}}
 const trig=Buffer.alloc(samples.size*24);let i=0;for(const a of samples){trig.writeDoubleLE(a,i);trig.writeDoubleLE(Math.sin(a),i+8);trig.writeDoubleLE(Math.cos(a),i+16);i+=24}
 const raw=Buffer.from(JSON.stringify({schema:1,pin,tree,three:'187',rows,pickup})+'\n'),gz=gzipSync(raw,{level:9,mtime:0}),tgz=gzipSync(trig,{level:9,mtime:0});await mkdir(out,{recursive:true});await writeFile(join(out,'RelicControl.v1.json.gz'),gz,{flag:'wx'});await writeFile(join(out,'RelicSpinOracle.v1.bin.gz'),tgz,{flag:'wx'})
 console.log('X44_SOURCE_RELICS',{rows:rows.length,instances:rows.reduce((s,v)=>s+v.relic.count,0),ids:[...allIDs].length,pickup,rawBytes:raw.length,rawSHA:sha(raw),gzipSHA:sha(gz),trigSamples:samples.size,trigRawSHA:sha(trig),trigGzipSHA:sha(tgz)})
}finally{await rm(work,{recursive:true,force:true})}
