import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';import assert from 'node:assert/strict';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=process.argv[2],pinned=process.argv[3],phaseGolden=process.argv[4],phaseManifest=process.argv[5];
const revision='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:40*1024*1024});
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(git('rev-parse',revision+':src').toString().trim(),tree);
const entries=['drive.js','curbs.js','atlas.js','blocks.js','grid.js','helios-pools.js'];
const files=Object.fromEntries(entries.map(n=>{
  const f='src/city/'+n,data=git('show',revision+':'+f);assert(data.equals(fs.readFileSync(path.join(pinned,f))));
  return [f,{gitBlob:git('rev-parse',revision+':'+f).toString().trim(),sha256:sha(data)}]
}));
const tracked=new Map(git('ls-tree','-r',revision,'src').toString().trim().split('\n').map(l=>{const [m,n]=l.split('\t');return [n.slice(4),m.split(' ')[2]]}).filter(([n])=>n.endsWith('.js')));
const g=createHash('sha256');
for(const n of [...tracked.keys()].sort()){
  const data=fs.readFileSync(path.join(pinned,'src',n));
  assert.equal(createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex'),tracked.get(n));
  g.update(n+'\t'+sha(data)+'\n');
}
const jsGraphSHA=g.digest('hex'),man=JSON.parse(fs.readFileSync(phaseManifest));
assert.equal(man.revision,revision);assert.equal(man.tree,tree);assert.equal(jsGraphSHA,man.jsGraphSHA);
const oldIDs=new Set(man.oldOwners);
const url=n=>pathToFileURL(path.resolve(pinned,'src/city',n)).href;
const {floorAt}=await import(url('drive.js'));
const {ramps,elevation,street,clamp}=await import(url('atlas.js'));
const {chunks,chunkIndex}=await import(url('blocks.js'));
const {WheelContact}=await import(url('curbs.js'));
const drive=fs.readFileSync(path.join(pinned,'src/city/drive.js'),'utf8');
assert.equal(drive.split('function groundLoad(p,r,ground){').length,2);
const exported=drive.replace('function groundLoad(p,r,ground){','export function groundLoad(p,r,ground){')
 .replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url('drive.js')).href+"'");
const {groundLoad}=await import('data:text/javascript;base64,'+Buffer.from(exported).toString('base64'));
const phase=fs.readFileSync(phaseGolden);assert.equal(sha(phase),'eefae2f644b623a876cae189e23f4e93168b25571c1355b56865d30f96516879');
const oldRampIds=new Set(),words=[[0,0,0,0],[0x80000000,0x3e4ccccd,0x3dcccccd,0xbf000000],
[0x3e650000,0x3dcc0000,0x00800000,0x80000000],[0x80000000,0x80000000,0x80000000,0x80000000]];
const below4=4-Number.EPSILON*2,above4=4+Number.EPSILON*4;
const velocities=[[0,0],[below4,0],[4,0],[above4,0],[2.4,3.2],[3.2,-2.4],[2.82842712474619,2.82842712474619],
[0,20],[0,-20],[20,0],[-13.2,115.9],[200,200],[-200,-200],[0,4],[-0,-0]];
const rowBytes=224,b=Buffer.alloc(rowBytes*4096),fd=fs.openSync(here+'/golden.bin','w');let pos=0,n=0,clear=0,rampLoads=0,rampClears=0,terrainLoads=0,wheelClear=0,wheelOld=0,structureRamp=0,oldN=0,oldPool=0,selectedRows=0,actualRampRows=0,realRows=0,transitions=0,writeN=0,launchN=0,untouchedStructure=0;
function makePlayer(x,z,y,mx,mz,airborne){
  const v=Math.hypot(mx,mz);
  return {x,z,altitude:y,mx,mz,v,vx:.13,azimuth:.29,airborne,ridge:0,adrenaline:false,loose:0,kerbLift:0,
    strut:.005,strutRate:.03,roadPulse:5,roadKick:.1,roadSide:.03,roadSound:true,
    dynamics:{heaveRate:.03,deflection:.005,pitchRate:.7,rollRate:-.1}}
}
function installMemory(w,word,ready,quiet){
  new Uint32Array(w.patches.buffer).set(word);w.ready=ready;w.quiet=quiet
}
function snapshotBody(p){return JSON.stringify(p)}
function probe(x,z,a,prior,stage,rid,sid,ground,id,cat,mx,mz,airborne){
  const bodyY=ground.y+(airborne?.5:0),p=makePlayer(x,z,bodyY,mx,mz,airborne),v=Math.hypot(mx,mz),load={};
  const sourceRamp=ground.ramp?ramps.indexOf(ground.ramp):-1;
  assert.equal(sourceRamp,rid);
  if(sid>=0)assert(ground.structure);
  groundLoad(p,load,ground);
  assert(Number.isFinite(load.normalAccel)&&Number.isFinite(load.launch));
  const shouldClear=airborne||v<4||!!ground.structure&&!ground.ramp;
  const rampPlan=!shouldClear&&!!ground.ramp;
  let forward=0,back=0;
  if(shouldClear){clear++;assert.equal(load.normalAccel,0);assert.equal(load.launch,0);if(ground.ramp)rampClears++}
  else if(rampPlan){rampLoads++;assert.equal(load.launch,0);assert(load.normalAccel>=0)}
  else{terrainLoads++;const span=clamp(.104*v,4.5,9),dx=mx*span/v,dz=mz*span/v;forward=elevation(x+dx,z+dz);back=elevation(x-dx,z-dz)}
  if(load.launch!==0)launchN++;
  if(ground.ramp&&ground.structure)structureRamp++;
  const preWords=words[(n*13+cat)%words.length],preReady=n%3!==0,preQuiet=(n%21)*.058;
  const w=new WheelContact();installMemory(w,preWords,preReady,preQuiet);
  const oldBody=snapshotBody(p);
  let setupReads=0;const game={player:p,time:2.4,get setup(){setupReads++;return {wheelbase:2.705,track:1.75,frontWeight:.465}}};
  w.update(game,ground,1/120);
  const didClear=setupReads===0,expectedClear=!!(p.airborne||ground.structure||ground.ramp);
  assert.equal(didClear,expectedClear);
  const nextWords=[...new Uint32Array(w.patches.buffer)],afterReady=w.ready,afterQuiet=w.quiet;
  if(didClear){
    wheelClear++;assert.deepEqual(nextWords,preWords);assert.equal(afterReady,false);assert.equal(afterQuiet,0);assert.equal(snapshotBody(p),oldBody);
    if(ground.structure&&!ground.ramp)untouchedStructure++;
    // One source follow-up from the exact cleared Float32 history. No guessed
    // falling-edge shock. Landing itself is NOT simulated: this is independent
    // ordinary terrain input to WheelContact.update, as used after real owner.
    if(n%31===0){
      const roadX=0,roadZ=13;const land=floorAt(roadX,roadZ,50,{});
      if(!land.ramp&&!land.structure){
        const body=makePlayer(roadX,roadZ,land.y,mx,mz,false);
        const copy=new WheelContact();installMemory(copy,preWords,false,0);
        const g2={player:body,time:4.2,setup:{wheelbase:2.705,track:1.75,frontWeight:.465}};
        const before=snapshotBody(body);copy.update(g2,land,1/120);
        const old=JSON.parse(before);
        assert.equal(body.roadPulse,old.roadPulse);assert.equal(body.dynamics.heaveRate,old.dynamics.heaveRate);
        assert.equal(body.dynamics.deflection,old.dynamics.deflection);transitions++;
      }
    }
  }else{wheelOld++;if(nextWords.some((w,i)=>w!==preWords[i]))writeN++}
  const finalChanged=ground.y!==stage[0]||!Object.is(ground.gx,stage[1])||!Object.is(ground.gz,stage[2]);
  const finalPool=!!chunks[id].heliosPool&&ground.structure===chunks[id].heliosPool;
  const old=oldIDs.has(id);if(old)oldN++;if(old&&finalPool)oldPool++;
  const flags=Number(airborne)|Number(!!ground.structure)*2|Number(preReady)*4|Number(afterReady)*8|Number(didClear)*16|
     Number(shouldClear)*32|Number(rampPlan)*64|Number(!!ground.structure||!!ground.ramp)*128|Number(old)*256|Number(finalPool)*512|Number(finalChanged)*1024;
  for(const [i,num] of [x,z,a,...prior,...stage,ground.y,ground.gx,ground.gz,mx,mz,v,load.normalAccel,load.launch,bodyY,forward,back,preQuiet,afterQuiet].entries())b.writeDoubleLE(num,pos+8*i);
  for(const [i,word] of [...preWords,...nextWords].entries())b.writeUInt32LE(word,pos+176+4*i);
  b.writeUInt16LE(id,pos+208);b.writeInt16LE(sid,pos+210);b.writeInt16LE(rid,pos+212);b.writeInt16LE(sourceRamp,pos+214);b.writeUInt16LE(flags,pos+216);b.fill(0,pos+218,pos+224);
  pos+=rowBytes;if(pos===b.length){fs.writeSync(fd,b);pos=0}n++;
}
for(let off=0;off<phase.length;off+=80){
  const cat=phase[off+78];if(cat===1)continue;realRows++;
  const rid=phase.readInt16LE(off+76),sid=phase.readInt16LE(off+74),id=phase.readUInt16LE(off+72);
  // Retain every real simultaneous roof/ramp and every old finalizer probe.
  if(rid<0 && (realRows%7!==0) && cat!==5 && cat!==6)continue;
  if(rid>=0&&sid<0&&realRows%4!==0)continue;
  selectedRows++;
  if(rid>=0){oldRampIds.add(rid);actualRampRows++}
  const [x,z,a]=[0,8,16].map(k=>phase.readDoubleLE(off+k));
  const prior=[24,32,40].map(k=>phase.readDoubleLE(off+k)),stage=[48,56,64].map(k=>phase.readDoubleLE(off+k));
  const ground=floorAt(x,z,a,{});
  assert.equal(chunkIndex(x,z),id);assert.equal(ground.ramp?ramps.indexOf(ground.ramp):-1,rid);
  for(const [mx,mz] of velocities){probe(x,z,a,prior,stage,rid,sid,ground,id,cat,mx,mz,false)}
  for(const [mx,mz] of [[0,0],[0,20],[0,-20],[200,200]])probe(x,z,a,prior,stage,rid,sid,ground,id,cat,mx,mz,true);
}
if(pos)fs.writeSync(fd,b.subarray(0,pos));fs.closeSync(fd);
assert.equal(oldRampIds.size,7);assert(oldPool>0&&structureRamp>0&&rampLoads>0&&rampClears>0&&transitions>0&&wheelOld>0&&terrainLoads>0);
const receipt={revision,tree,jsFiles:tracked.size,jsGraphSHA,files,phaseGoldenSHA256:sha(phase),rows:n,realRows,selectedRows,actualRampRows,clear,rampLoads,rampClears,terrainLoads,wheelClear,wheelOld,structureRamp,oldN,oldPool,transitions,writeN,launchN,untouchedStructure,bytes:n*rowBytes,goldenSHA256:sha(fs.readFileSync(here+'/golden.bin'))};
fs.writeFileSync(here+'/receipt.json',JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt));
