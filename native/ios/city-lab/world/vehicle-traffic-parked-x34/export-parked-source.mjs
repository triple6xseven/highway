// Real source constructors / buildMeets updater, not substitute parked meshes.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,mkdir,symlink,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';
assert.equal(`${process.version} ${process.platform} ${process.arch} ${process.versions.v8}`,'v24.24.0 linux x64 13.6.233.17-node.66');
const [recoverPath,advancedPath,trafficPath,componentPath,registryPath,packOut,witnessOut,shaderRoot]=process.argv.slice(2);
assert.equal(process.argv.length,10,'recover tape, advanced source, traffic tape, traffic component, traffic registry, pack output, witness output, new shader directory');
const git=(...args)=>execFileSync('git',['-C',root,...args],{maxBuffer:48*1024*1024}),sha=x=>createHash('sha256').update(x).digest('hex');
assert.equal(git('rev-parse',pin+':src').toString().trim(),tree);
const [recoverBytes,advancedBytes,trafficBytes,componentBytes,registryBytes]=await Promise.all([recoverPath,advancedPath,trafficPath,componentPath,registryPath].map(p=>readFile(p)));
assert.equal(sha(recoverBytes),'02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7');assert.equal(sha(advancedBytes),'af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e');assert.equal(sha(trafficBytes),'89a5a27000d55ed32570e2de880e89102016fcc0bee93dcafdc796aa472d81d0');assert.equal(sha(componentBytes),'22fa81be425aeb14a56ccc1684f1ac155374138a91ad8a2fd21d28b2c04b73e1');assert.equal(sha(registryBytes),'913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5');
const recover=JSON.parse(recoverBytes),advanced=JSON.parse(advancedBytes),traffic=JSON.parse(trafficBytes),component=JSON.parse(componentBytes),registry=JSON.parse(registryBytes);
for(const o of [recover,traffic,registry]){assert.equal(o.sourceRevision,pin);assert.equal(o.sourceTree,tree)}
assert.equal(advanced.pin,pin);assert.equal(advanced.tree,tree);assert.equal(advanced.sourceDigest,sha(recoverBytes));
const three=await realpath(resolve(process.env.HIGHWAY_THREE??join(root,'node_modules/three'))),lock=JSON.parse(git('show',pin+':package-lock.json')).packages['node_modules/three'];assert.equal(JSON.parse(await readFile(join(three,'package.json'))).version,lock.version);assert.equal(lock.version,'0.187.0');
const work=await mkdtemp(join(tmpdir(),'x34-original-parked-'));
const chunks=[],raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength),u8=n=>Buffer.from([n]),u16=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b};
try {
 execFileSync('tar',['-x','-C',work],{input:git('archive',pin,'src','package.json','package-lock.json'),maxBuffer:48*1024*1024});await mkdir(join(work,'node_modules'));await symlink(three,join(work,'node_modules/three'),'dir');
 const load=n=>import(pathToFileURL(join(work,n)).href),T=await load('node_modules/three/build/three.module.js'),{buildMeets}=await load('src/city/meet-view.js'),{facadeMaterial}=await load('src/city/blocks-view.js'),{wrap}=await load('src/city/atlas.js'),{parked,slots,parkedHidden}=await load('src/city/parked.js');assert.equal(T.REVISION,'187');
 assert.deepEqual(parked.map(({id,x,y,z,angle,side})=>({id,x,y,z,angle,side})),registry.parked);assert.deepEqual(slots.map(({m,cars})=>({x:m.x,z:m.z,ids:cars.map(c=>c.id)})),registry.slots);assert.equal(parked.length,63);assert.equal(slots.length,10);
 const uniforms={},material=facadeMaterial(uniforms,false,false),scene=new T.Scene(),update=buildMeets(scene,material),batches=scene.children;
 assert.equal(batches.length,4);assert(batches.every(m=>m.isInstancedMesh&&m.material===material&&m.instanceMatrix.count===63&&!m.frustumCulled));assert.equal(material.side,T.DoubleSide);assert.equal(material.depthFunc,T.LessEqualDepth);assert.equal(material.depthWrite,true);assert.equal(material.depthTest,true);assert.equal(material.transparent,false);assert.deepEqual(material.defines,{});
 const vertexSHA=sha(material.vertexShader),fragmentSHA=sha(material.fragmentShader);
 chunks.push(Buffer.from('HCPARK01'),Buffer.from(pin,'hex'),Buffer.from(tree,'hex'),Buffer.from(vertexSHA,'hex'),Buffer.from(fragmentSHA,'hex'),u8(4),u8(63));
 const matrix=new T.Matrix4(),staticRows=parked.map(c=>{matrix.makeRotationY(c.angle+(c.side<0?Math.PI:0));const a=new Float32Array(matrix.elements);const words=Array.from(new Uint32Array(a.buffer));chunks.push(u8(c.color),raw(a.subarray(0,12)));return {id:c.id,color:c.color,words:words.slice(0,12)}});
 const models=[];
 for(const [color,m] of batches.entries()) {
  const g=m.geometry;g.computeBoundingBox();const p=g.attributes.position,t=g.attributes.tint,ix=g.index;assert(p.array instanceof Float32Array&&t.array instanceof Uint8Array&&ix.array instanceof Uint16Array);assert.equal(p.count,t.count);assert.equal(ix.count,p.count/4*6);assert.equal(g.drawRange.start,0);assert.equal(g.drawRange.count,ix.count);assert.equal(m.renderOrder,0);assert.equal(m.instanceMatrix.usage,T.DynamicDrawUsage);
  const bytes=Buffer.alloc(p.count*16),modes=Array(8).fill(0);for(let i=0;i<p.count;i++){raw(p.array.subarray(i*3,i*3+3)).copy(bytes,i*16);raw(t.array.subarray(i*4,i*4+4)).copy(bytes,i*16+12);modes[t.array[i*4+3]]++;assert([0,2,7].includes(t.array[i*4+3]));}
  for(let i=0;i<p.count/4;i++)assert.deepEqual(Array.from(ix.array.slice(i*6,i*6+6)),[i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3]);
  chunks.push(u8(color),u16(p.count),u16(ix.count),bytes,raw(ix.array));models.push({color,vertices:p.count,indices:ix.count,modes,positionsSHA:sha(raw(p.array)),tintsSHA:sha(raw(t.array)),verticesSHA:sha(bytes),indicesSHA:sha(raw(ix.array)),bounds:[...g.boundingBox.min.toArray(),...g.boundingBox.max.toArray()]});
 }
 const pack=Buffer.concat(chunks),cases=[];let totalRows=0,hiddenCases=0,wrapCases=0,nonempty=0;const covered=new Set();
 function observe(label,state,glClip,eco,trace=null,phase=null,actionIndex=null) {
   const time=state.trafficHistory.clock,player=state.pose.body,parkedUntil=new Float64Array(63);for(const h of state.trafficHistory.parkedUntil??[])parkedUntil[h.id]=h.value;
   const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().fromArray(glClip));const planes=frustum.planes.map(p=>({x:p.normal.x,y:p.normal.y,z:p.normal.z,c:p.constant}));
   // Actual stock source update and actual Three's Float32 InstancedMesh
   // matrices. Recover stable IDs via unique actual pose/color slot, not
   // source row index. Source batch order retained after hide/wrap/recull.
   update({player,trafficFlow:{clock:time,parkedUntil}},frustum,eco);
   const actual=batches.map((m,color)=>Array.from({length:m.count},(_,i)=>{
     const a=m.instanceMatrix.array.subarray(i*16,i*16+16),ids=parked.filter(c=>c.color===color&&Math.fround(player.x+wrap(c.x-player.x))===a[12]&&Math.fround(c.y)===a[13]&&Math.fround(player.z+wrap(c.z-player.z))===a[14]);assert.equal(ids.length,1);const c=ids[0];assert(!parkedHidden({clock:time,parkedUntil},c.id));covered.add(c.id);
     if(Math.abs(a[12]-c.x)>1000||Math.abs(a[14]-c.z)>1000)wrapCases++;
     return {id:c.id,words:Array.from(new Uint32Array(a.buffer,a.byteOffset,16))};
   }));
   const hidden=Array.from(parkedUntil).flatMap((t,id)=>t!==0&&t>time?[id]:[]);if(hidden.length)hiddenCases++;
   for(const g of actual)totalRows+=g.length;if(actual.some(g=>g.length))nonempty++;
   cases.push({label,trace,phase,actionIndex,tick:state.ticks,warp:state.recoveryWarp??0,clock:time,x:player.x,z:player.z,eco,glClip,planes,hidden,parkedUntil:Array.from(parkedUntil).flatMap((t,id)=>t!==0?[{id,value:t}]:[]),batches:actual});
 }
 // X32 actual physical source states + actual original perspective cameras;
 // exact matching tick/warp even when Recover changes only same clock.
 for(const [i,t] of recover.traces.entries()){
  const ref=advanced.traces[i];assert.equal(ref.name,t.name);const byKey=new Map([t.initial,...t.rows.map(r=>r.expected),...t.recoveries.flatMap(a=>[a.before,a.after])].map(s=>[s.ticks+':'+s.recoveryWarp,s]));
  for(const [sourceIndex,row] of ref.rows.entries()){if(!row.supported||!row.camera?.permitted)continue;const state=byKey.get(row.tick+':'+row.warp);assert(state);assert.equal(state.pose.body.x,row.state.x);assert.equal(state.pose.body.z,row.state.z);assert.equal(state.trafficHistory.clock,row.time);observe('chase',state,row.camera.glClip,true,t.name,row.phase,row.actionIndex);Object.assign(cases.at(-1),{sourceIndex,width:row.width,height:row.height});}
 }
 function overhead(x,z,y=0,half=195){const c=new T.OrthographicCamera(-half,half,half,-half,.1,900);c.position.set(x,y+450,z);c.up.set(0,0,-1);c.lookAt(x,y,z);c.updateMatrixWorld(true);return new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).elements;}
 // Real original raw City trajectories with actual parked impacts. These
 // overhead views are controlled source probes, not playable Chase proof.
 const impactNames=['traffic-parked321','traffic-parked320-bollard11294'];
 const {City}=await load('src/city/drive.js'),{setWeather}=await load('src/conditions.js');
 const impactStarts=[{x:-40,z:42,azimuth:0},{x:-48.124472039297025,z:11.959459872832916,azimuth:-3.0090679829596056}];
 for(const [i,name] of impactNames.entries()){
  const t=traffic.traces.find(x=>x.name===name);assert(t);const g=new City(668,31,'sport');setWeather(g,'clear');assert(g.travel('orbital',0,impactStarts[i]));
  function actualImpact(s){assert.equal(g.player.x,s.pose.body.x);assert.equal(g.player.z,s.pose.body.z);assert.equal(g.time,s.pose.time);assert.equal(g.trafficFlow.clock,s.trafficHistory.clock);assert.deepEqual(Array.from(g.trafficFlow.parkedUntil).flatMap((value,id)=>value===0?[]:[{id,value}]),s.trafficHistory.parkedUntil);observe('impact',{...s,recoveryWarp:g.warps},overhead(g.player.x,g.player.z),true,t.name,'step',null);}
  actualImpact(t.initial);for(const row of t.rows){g.step(1/120,row.command);actualImpact(row.expected);}
 }
 // Independent source-wide controlled geometry / toroidal / group-range /
 // clock-expiry witnesses. Never minted as real native session receipts.
 function probe(label,x,z,clock=0,marks=[],low=true,half=195){observe(label,{ticks:0,recoveryWarp:0,pose:{body:{x,z}},trafficHistory:{clock,parkedUntil:marks}},overhead(x,z,0,half),low);}
 for(const [i,s] of slots.entries())for(const low of [true,false])for(const shift of [0,2160,-2160]){
  probe('slot'+i,s.m.x+shift,s.m.z-shift,0,[],low);
  const edge=(low?86:135)+42;for(const dx of [edge-.000001,edge,edge+.000001])probe('slot-distance'+i,s.m.x+dx+shift,s.m.z-shift,0,[],low,360);
  for(const delta of [-1e-10,0,1e-10]){const d=edge+delta;probe('slot-diagonal'+i,s.m.x+d*2.80520209421524/4+shift,s.m.z+d*2.851462994781877/4-shift,0,[],low,360);}
 }
 const componentTrace=component.traces.find(t=>t.name==='direct-original-parked-lifetime');assert(componentTrace);for(const row of componentTrace.rows){const x=row.input.support.x,z=row.input.support.z;assert(Number.isFinite(x)&&Number.isFinite(z));probe('actual-component-lifetime',x,z,row.history.clock,row.history.parkedUntil);}
 const car=parked[33];for(const clock of [0,7-1e-8,7,7+1e-8]){probe('exact-hide-boundary',car.x,car.z,clock,[{id:33,value:7}],true);}
 assert.equal(covered.size,63);assert(hiddenCases>0&&wrapCases>0&&nonempty>0);
 const witness={pin,tree,three:T.REVISION,rawSHA:sha(recoverBytes),advancedSHA:sha(advancedBytes),trafficSHA:sha(trafficBytes),componentSHA:sha(componentBytes),registrySHA:sha(registryBytes),packSHA:sha(pack),packBytes:pack.length,vertexSHA,fragmentSHA,flags:{side:material.side,depthFunc:material.depthFunc,depthWrite:material.depthWrite,depthTest:material.depthTest,transparent:material.transparent,renderOrder:batches[0].renderOrder},models,staticRows,stats:{cases:cases.length,totalRows,hiddenCases,wrapCases,nonempty,covered:covered.size},cases};
 await mkdir(shaderRoot);await writeFile(join(shaderRoot,'original.vert.glsl'),material.vertexShader);await writeFile(join(shaderRoot,'original.frag.glsl'),material.fragmentShader);await writeFile(packOut,pack);await writeFile(witnessOut,JSON.stringify(witness));
 console.log('X34_PARKED_SOURCE',JSON.stringify({packSHA:witness.packSHA,packBytes:pack.length,vertexSHA,fragmentSHA,models:models.map(m=>[m.color,m.vertices,m.indices,m.modes]),stats:witness.stats,trafficSHA:witness.trafficSHA,componentSHA:witness.componentSHA}));
} finally {await rm(work,{recursive:true,force:true});}
