// Actual Three r187 lazy InstancedMesh sphere and opaque WebGLRenderLists.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,mkdir,symlink,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';
const [source,population,out]=process.argv.slice(2);assert.equal(process.argv.length,5);
const sha=x=>createHash('sha256').update(x).digest('hex'),git=(...args)=>execFileSync('git',['-C',root,...args],{maxBuffer:48*1024*1024});assert.equal(git('rev-parse',pin+':src').toString().trim(),tree);
const p=await readFile(source),q=await readFile(population);assert.equal(sha(p),'0e423276cc219e2c0ce69660b169c060e0b772244326c93187ae7b41aee09964');assert.equal(sha(q),'250e873d1e493b7291a8199239247b5bf3897fcbbb5d181244f79a1472cd7ef2');const cases=JSON.parse(p).cases.filter(c=>c.label==='chase'),ref=JSON.parse(q).rows;assert.equal(cases.length,3080);assert.equal(ref.length,cases.length);
const three=await realpath(resolve(process.env.HIGHWAY_THREE??join(root,'node_modules/three'))),work=await mkdtemp(join(tmpdir(),'x34-parked-first-visible-'));
try {
 execFileSync('tar',['-x','-C',work],{input:git('archive',pin,'src','package.json','package-lock.json'),maxBuffer:48*1024*1024});await mkdir(join(work,'node_modules'));await symlink(three,join(work,'node_modules/three'),'dir');
 const load=n=>import(pathToFileURL(join(work,n)).href),T=await load('node_modules/three/build/three.module.js'),{buildMeets}=await load('src/city/meet-view.js'),{facadeMaterial}=await load('src/city/blocks-view.js'),{WebGLRenderLists}=await load('node_modules/three/src/renderers/webgl/WebGLRenderLists.js');assert.equal(T.REVISION,'187');
 const scene=new T.Scene(),material=facadeMaterial({},false,false),update=buildMeets(scene,material),objects=scene.children,lists=new WebGLRenderLists(),camera=new T.Camera();scene.updateMatrixWorld(true);assert(objects.every(o=>o.boundingSphere===null&&o.matrixWorld.equals(new T.Matrix4())));
 const seed=[],rows=[],orders=new Set(),floatWords=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);let drawn=0,allCenters=0;
 for(const [index,c] of cases.entries()){
  const until=new Float64Array(63);for(const r of c.parkedUntil)until[r.id]=r.value;
  const clip=new T.Matrix4().fromArray(c.glClip),frustum=new T.Frustum().setFromProjectionMatrix(clip);update({player:{x:c.x,z:c.z},trafficFlow:{clock:c.clock,parkedUntil:until}},frustum,c.eco);
  const list=lists.get(scene,0);list.init();const depths=[];
  for(const [k,o] of objects.entries()){
   assert.equal(o.count,c.batches[k].length);const content=o.instanceMatrix.array.subarray(0,o.count*16),hash=sha(floatWords(content));
   assert.equal(hash,sha(Buffer.from(new Uint32Array(c.batches[k].flatMap(x=>x.words)).buffer)));
   if(!o.visible)continue;
   if(o.boundingSphere===null){o.computeBoundingSphere();assert.equal(index,0,'different first-visible source requires new seed proof');seed.push({color:k,ids:c.batches[k].map(r=>r.id),matrixSHA:hash,center:o.boundingSphere.center.toArray(),radius:o.boundingSphere.radius});}
   assert(o.boundingSphere!==null);assert.deepEqual(o.boundingSphere.center.toArray(),seed[k].center);allCenters++;
   // Literal original WebGLRenderer sort key: Vector4, world matrix then
   // projection-screen matrix, no perspective divide. Three's own list
   // comparator chooses material/order/variant/projected z and stable id.
   const z=new T.Vector4().copy(o.boundingSphere.center).applyMatrix4(o.matrixWorld).applyMatrix4(clip).z;depths.push({color:k,z});list.push(o,o.geometry,o.material,0,z,null,camera);
  }
  list.sort();const order=list.opaque.map(r=>objects.indexOf(r.object));list.finish();assert.deepEqual(order,ref[index].ordered.filter(r=>r[0].startsWith('parked.')).map(r=>Number(r[0].slice(7))));orders.add(order.join(','));drawn+=order.length;
  rows.push({trace:c.trace,tick:c.tick,warp:c.warp,phase:c.phase,actionIndex:c.actionIndex,depths,order});
 }
 assert.equal(seed.length,4);assert.deepEqual(seed.map(x=>x.ids),[[31],[28,32],[29,33],[30]]);const initial=cases[0];assert.equal(initial.tick,0);assert.equal(initial.warp,0);assert.equal(initial.clock,0);assert.equal(initial.trace,'recover-orbital-stopped');
 const result={pin,tree,sourceSHA:sha(p),populationSHA:sha(q),initial:{x:initial.x,z:initial.z,glClip:initial.glClip,trace:initial.trace},seed,rows,stats:{frames:rows.length,orders:orders.size,drawn,allCenters}};await writeFile(out,JSON.stringify(result));console.log('X34_PARKED_ORDER_SOURCE',JSON.stringify({seed:result.seed,initial:result.initial,stats:result.stats,sha256:sha(JSON.stringify(result))}));
} finally {await rm(work,{recursive:true,force:true});}
