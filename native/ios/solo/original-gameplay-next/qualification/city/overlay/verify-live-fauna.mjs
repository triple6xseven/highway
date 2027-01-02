// Independent actual original Three r187 replay over every genuine captured
// native SOURCE callback, with render-list cache initialized only at actual
// native draw points. This verifies skipped history and explicit camera
// reopen; no SourceOnly sparse history is called an actual live sort proof.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [source,results,out]=process.argv.slice(2).map(p=>path.resolve(p));const sha=b=>createHash('sha256').update(b).digest('hex'),file=p=>path.join(source,p),load=p=>import(pathToFileURL(file(p)));
const pins={'src/fauna.js':'ef9e1c699340b46c1ae13c8df87e5fbb9ea4d15f41416dd4e07194fadf8ade69','src/wraiths.js':'96c7f8f5ec0b7d60658d0a8852fdcbf01c8d25e89d32f074ac6b2a78caa27ab2','src/city/air.js':'40acf9c6a2b9cd34ff415e9428f16111c21d87f966b2014b853d906e2565b78e','src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2','node_modules/three/build/three.core.js':'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578'};
for(const [n,h]of Object.entries(pins))assert.equal(sha(fs.readFileSync(file(n))),h,n);assert.equal(process.version,'v24.24.0');const [T,F,W,A]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/fauna.js'),load('src/wraiths.js'),load('src/city/atlas.js')]);assert.equal(T.REVISION,'187');
const receipt=JSON.parse(fs.readFileSync(path.join(results,'ACTUAL-AGGREGATE-RECEIPT.json')));assert(receipt.actualApple&&!receipt.productActivated&&!receipt.physicalIPhone);assert.equal(receipt.routes.length,10);
let callbackCount=0,drawCount=0,checkedWords=0,zeroResidues=0,maximumResidual=0,phaseCuts=0,liveVariants=new Set();const routeReceipts=[];
function compareRows(native,original,count,label){const a=Buffer.from(native,'base64'),b=Buffer.from(original.instanceMatrix.array.buffer,original.instanceMatrix.array.byteOffset,count*16*4);assert.equal(a.length,count*64,label);assert.equal(b.length,a.length);for(let i=0;i<a.length;i+=4){checkedWords++;if(a.readUInt32LE(i)===b.readUInt32LE(i))continue;const x=a.readFloatLE(i),y=b.readFloatLE(i),r=Math.abs(x-y);assert(Math.abs(x)<1e-15&&Math.abs(y)<1e-15&&r<=1e-15,`${label} nonzero original row mismatch ${i/4}: ${x} / ${y}`);zeroResidues++;maximumResidual=Math.max(maximumResidual,r)}}
for(const rr of receipt.routes){
 const bytes=fs.readFileSync(path.join(results,rr.route+'-source-callbacks.json'));assert.equal(sha(bytes),rr.callbackSHA);const rows=JSON.parse(bytes);assert.equal(rows.length,rr.sourceCallbacks);
 const scene=new T.Group(),clock={value:0},u={clock,flow:{value:0},resolution:{value:new T.Vector2(986,455)}},at=(d,x,to)=>to.set(x*1.52,5,-d),medusae=W.makeWraiths(scene,u,at,true),flock=F.makeFauna(scene,u,at,true);assert.equal(scene.children.length,5);const [near,far,dust,whale,shoal]=scene.children;assert(far.id<whale.id&&whale.id<shoal.id);
 let lastTime=0,scatter=0,dt=0,inner=false,prior=null,seen=0,draw=0,reopen=0;
 for(const row of rows){
  const {tick,index,continuity,tideTime,x,z,nitro,airY,flow}=row;assert(Number.isFinite(tideTime)&&flow===0&&airY>=0&&nitro>=0&&nitro<=1,'actual source body/audio state');const depth=A.oceanDepth(x,z),outer=depth>.002;assert.equal(Math.fround(depth),Math.fround(row.depth));assert.equal(outer,row.depth>.002);assert.equal(depth*.88>.05,row.depth*.88>.05);assert.equal(depth>.003,row.depth>.003);
  if(prior){assert(tick>=prior.tick&&tideTime>=prior.tideTime);if(prior.continuity===continuity)assert.equal(index,prior.index+1,'actual no skipped source interval in native witness');else{assert.equal(index,0);assert.equal(tick,prior.tick);assert.equal(tideTime,prior.tideTime);reopen++;phaseCuts++}}
  else{assert.equal(index,0);assert.equal(tick,0);assert.equal(tideTime,0)}
  scene.visible=outer;clock.value=tideTime;
  if(outer){
   dt=Math.min(.1,Math.max(0,tideTime-lastTime));if(tideTime<lastTime||tideTime-lastTime>.5)scatter=0;lastTime=tideTime;inner=depth*.88>.05;if(!inner)scatter=0;else{const action=Math.min(1,nitro+.56*airY);scatter=T.MathUtils.damp(scatter,action,action>scatter?6:1.75,dt)}
   const diver={s:175+A.reefCenter-A.wrap(z+A.reefCenter),x:A.wrap(x),nitro,airY};scene.position.set(x-A.wrap(x),0,z);medusae(diver,depth,true,false);flock(diver,depth*.88,true,false);
  }
  assert.equal(row.lastTime,lastTime,'actual original lastTime');assert.equal(row.dt,dt,'actual original dt');assert.equal(row.inner,inner,'actual original inner gate');assert.equal(row.scatter,scatter,'actual original live scatter via every callback');
  if(row.draw){
   draw++;drawCount++;const tr=row.trace;assert(tr);const clip=new T.Matrix4().fromArray(row.clip.flat());const keys=[];
   const count=(mesh)=>outer&&mesh.visible ? mesh.count:0;
   for(const [name,mesh]of [['far',far],['whale',whale],['shoal',shoal]])if(count(mesh)>0){if(!mesh.boundingSphere)mesh.computeBoundingSphere();const center=mesh.boundingSphere.center.clone().add(scene.position);const z=new T.Vector4(center.x,center.y,center.z,1).applyMatrix4(clip).z;keys.push({name,z,id:mesh.id})}
   keys.sort((a,b)=>a.z===b.z?a.id-b.id:b.z-a.z);const order=keys.map(x=>x.name);assert.deepEqual(tr.minusFiveOrder,order,`${rr.route}:${tick} actual original -5 order`);if(order.length>1)liveVariants.add(order.join('→'));
   for(const [name,mesh]of [['far',far],['whale',whale],['shoal',shoal]]){assert.equal(tr[name+'Count'],count(mesh),`${rr.route}:${tick} ${name} count`);compareRows(tr[name+'Words'],mesh,count(mesh),rr.route+':'+tick+':'+name)}
  }
  prior=row;seen++;callbackCount++;
 }
 assert.equal(seen,rows.length);routeReceipts.push({route:rr.route,callbacks:seen,draws:draw,explicitReopens:reopen});
}
assert(phaseCuts>=4&&liveVariants.size>=3);const proof={schema:1,sourceGraph:receipt.sourceGraph,sourcePins:pins,callbackCount,drawCount,checkedWords,zeroCancellationResidues:zeroResidues,maximumZeroResidual:maximumResidual,explicitReopens:phaseCuts,variants:[...liveVariants].sort(),routes:routeReceipts,actualNativeSourceCallbacks:true,originalThreeR187:true,actualLiveSourceHistoryAndOrder:true,physicalIPhone:false,productActivation:false};fs.writeFileSync(out,JSON.stringify(proof,null,2)+'\n',{flag:'wx'});console.log('AGGREGATE_LIVE_ORIGINAL_FAUNA_PASS',JSON.stringify(proof));
