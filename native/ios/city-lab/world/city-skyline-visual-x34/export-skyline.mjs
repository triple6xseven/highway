// Actual original distantCity BoxGeometry/source placement/shader and ordered
// instance CPU replay. No WebGL canvas, new authored geometry, GPU or audio.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdir,mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir,endianness} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim(),sha=b=>createHash('sha256').update(b).digest('hex')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const [advancedPath,populationPath,dest,witnessPath]=process.argv.slice(2)
assert(advancedPath&&populationPath&&dest&&witnessPath&&process.argv.length===6)
assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(endianness(),'LE')
assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66');assert.equal(git('rev-parse',pin+':src'),tree)
const advanced=await readFile(advancedPath),population=await readFile(populationPath)
assert.equal(advanced.length,14876247);assert.equal(sha(advanced),'af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e')
assert.equal(population.length,4604954);assert.equal(sha(population),'250e873d1e493b7291a8199239247b5bf3897fcbbb5d181244f79a1472cd7ef2')
const oracle=JSON.parse(advanced),expected=JSON.parse(population);assert.equal(oracle.pin,pin);assert.equal(expected.pin,pin)
const temp=await mkdtemp(join(tmpdir(),'x34-skyline-source-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(temp,'source.tar'),pin,...paths,'package.json','package-lock.json')
 execFileSync('tar',['-xf',join(temp,'source.tar'),'-C',temp])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(temp,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(temp,p)).href)
 assert.equal(sha(await readFile(join(modules,'three/build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341')
 assert.equal(sha(await readFile(join(modules,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 const [T,blocks,grid,view,visibility]=await Promise.all(['node_modules/three/build/three.module.js','src/city/blocks.js','src/city/grid.js','src/city/blocks-view.js','src/visibility.js'].map(load))
 assert.equal(T.REVISION,'187');assert.equal(grid.size,2160);assert.equal(grid.block,120)
 const sourceFile=await readFile(join(temp,'src/city/blocks-view.js'))
 assert.equal(sha(sourceFile),'9a30f1e83b52a1b92f7f080adfb36b3062cfe2e40b53a61f65a6b12fa32ce931')
 assert.equal(sha(await readFile(join(temp,'src/city/blocks.js'))),'555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c')
 const uniform={detail:{value:0}},vis=new visibility.Visibility(uniform);vis.update(0,'eco',0)
 uniform.reach={value:vis.city};uniform.horizonRange={value:Math.min(680,vis.skyline)}
 assert.equal(uniform.reach.value,305.76);assert.equal(uniform.horizonRange.value,660.04)
 const scene=new T.Scene(),update=view.distantCity(scene,uniform);assert.equal(scene.children.length,1)
 const mesh=scene.children[0],g=mesh.geometry,mat=mesh.material
 assert.equal(mesh.renderOrder,3);assert.equal(mesh.frustumCulled,false);assert.equal(mat.side,T.FrontSide);assert.equal(mat.transparent,false);assert.equal(mat.depthTest,true);assert.equal(mat.depthWrite,true);assert.equal(mat.depthFunc,T.LessEqualDepth)
 const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
 const pos=bytes(g.attributes.position.array),normal=bytes(g.attributes.normal.array),idx=bytes(g.index.array)
 const stamps=expected.geometry['building.skyline'],matStamp=expected.materials['building.skyline']
 assert.equal(g.attributes.position.count,24);assert.equal(g.index.count,36)
 assert.equal(sha(pos),stamps.attributes.position.sha256);assert.equal(sha(normal),stamps.attributes.normal.sha256);assert.equal(sha(idx),stamps.indexSHA256)
 const vertex=Buffer.from(mat.vertexShader),fragment=Buffer.from(mat.fragmentShader)
 assert.equal(sha(vertex),matStamp.vertexSHA256);assert.equal(sha(fragment),matStamp.fragmentSHA256)
 const sources=blocks.obstacles.filter(b=>b.top>=5&&b.kind!=='keep'&&b.kind!=='portal'&&b.kind!=='sceneProp')
 assert.equal(sources.length,mesh.instanceMatrix.count);assert.equal(new Set(sources.map(b=>b.serial)).size,sources.length)
 const pack=Buffer.alloc(16+sources.length*52);pack.write('HWSK',0,'ascii');pack.writeUInt32LE(1,4);pack.writeUInt32LE(sources.length,8);pack.writeUInt32LE(52,12)
 const key=(...v)=>v.map(Math.fround).join(','),byKey=new Map()
 for(const [i,b] of sources.entries()){
  const o=16+i*52;pack.writeUInt32LE(b.serial,o);assert([b.x,b.y,b.z,b.w,b.h,b.d].every(Number.isFinite));assert(b.w>0&&b.h>0&&b.d>0)
  ;[b.x,b.y,b.z,b.w,b.h,b.d].forEach((v,j)=>pack.writeDoubleLE(v,o+4+j*8))
  const k=key(b.w*.997,b.h*.998,b.d*.997,b.x,b.y+b.h*.5,b.z);assert(!byKey.has(k));byKey.set(k,b.serial)
 }
 const observed=[],allIDs=new Set(),m4=new T.Matrix4(),frustum=new T.Frustum(),clip=new T.Matrix4(),eye=new T.Vector3(),wordView=new Uint32Array(mesh.instanceMatrix.array.buffer)
 function sample(input,sourceIDs,tag){
  eye.set(...input.eye);clip.fromArray(input.glClip);frustum.setFromProjectionMatrix(clip)
  const actualPlanes=frustum.planes.map(p=>[p.normal.x,p.normal.y,p.normal.z,p.constant]);assert.deepEqual(actualPlanes,input.planes)
  update(eye,frustum)
  const rows=[]
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m4);const a=m4.elements,o=i*16,k=key(a[0],a[5],a[10],a[12],a[13],a[14]),id=byKey.get(k);assert.notEqual(id,undefined)
   assert.deepEqual([a[1],a[2],a[3],a[4],a[6],a[7],a[8],a[9],a[11],a[15]],[0,0,0,0,0,0,0,0,0,1]);allIDs.add(id)
   rows.push([id,...[0,5,10,12,13,14].map(j=>wordView[o+j])])
  }
  assert.equal(mesh.visible,mesh.count>0);if(sourceIDs)assert.deepEqual(rows.map(r=>r[0]),sourceIDs,tag)
  observed.push({tag,eye:input.eye,planes:input.planes,glClip:input.glClip,rows})
 }
 let n=0
 for(const trace of oracle.traces)for(const r of trace.rows){
  if(!r.supported)continue
  const p=expected.rows[n++];assert.equal(p.trace,trace.name);assert.equal(p.tick,r.tick);assert.equal(p.warp,r.warp);assert.equal(p.phase,r.phase);assert.equal(p.actionIndex,r.actionIndex)
  sample(r.camera,p.distant,`${trace.name}:${r.tick}:${r.phase}:${r.actionIndex}`)
 }
 assert.equal(n,3080);assert.equal(n,expected.rows.length)
 const summary={frames:n,nonempty:observed.filter(v=>v.rows.length>0).length,instances:observed.reduce((n,r)=>n+r.rows.length,0),max:Math.max(...observed.map(r=>r.rows.length)),unique:allIDs.size,first:observed[0].rows.length}
 assert.deepEqual(summary,{frames:3080,nonempty:3078,instances:148903,max:75,unique:239,first:65})
 // Actual source function also passes transformed torus images and cell
 // rounding boundary controls using a genuine original source orientation.
 // Those are separately labelled synthetic camera-position controls, not
 // additional original gameplay frames.
 const original=oracle.traces[0].rows.find(r=>r.supported).camera,viewMatrix=new T.Matrix4().fromArray(original.view),projection=new T.Matrix4().fromArray(original.glProjection)
 for(const [dx,dz] of [[2160,0],[-2160,2160],[0,-2160],[30,30],[-30,-30],[1080,-1080]]){
  const v=viewMatrix.clone().multiply(new T.Matrix4().makeTranslation(-dx,0,-dz)),matrix=projection.clone().multiply(v)
  const f=new T.Frustum().setFromProjectionMatrix(matrix),control={eye:[original.eye[0]+dx,original.eye[1],original.eye[2]+dz],planes:f.planes.map(p=>[p.normal.x,p.normal.y,p.normal.z,p.constant]),glClip:matrix.elements}
  sample(control,null,`controlled-periodic:${dx}:${dz}`)
 }
 await mkdir(dest,{recursive:true});await mkdir(join(dest,'source'),{recursive:true})
 const assets={'SkylinePlacements.bin':pack,'SkylinePositions.bin':pos,'SkylineNormals.bin':normal,'SkylineIndices.bin':idx,'source/SkylineVertex.glsl':vertex,'source/SkylineFragment.glsl':fragment}
 for(const [name,data] of Object.entries(assets))await writeFile(join(dest,name),data,{flag:'wx'})
 const manifest={schema:1,pin,tree,three:187,sourceFiles:{blocksView:sha(sourceFile),blocks:sha(await readFile(join(temp,'src/city/blocks.js')))},count:sources.length,assetSHA256:Object.fromEntries(Object.entries(assets).map(([k,b])=>[k,{bytes:b.length,sha256:sha(b)}])),summary,reach:uniform.reach.value,horizon:uniform.horizonRange.value}
 await writeFile(join(dest,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'})
 await writeFile(witnessPath,JSON.stringify({pin,tree,manifest,rows:observed})+'\n',{flag:'wx'})
 console.log('CITY_SKYLINE_ORIGINAL_SOURCE_PASS',JSON.stringify(manifest));console.log('witness',sha(await readFile(witnessPath)))
} finally {await rm(temp,{recursive:true,force:true})}
