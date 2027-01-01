import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [pair,oldPath,deltaPath,output,writeTape]=process.argv.slice(2);
const digest=b=>createHash('sha256').update(b).digest('hex');
function exact(p,pin){const b=fs.readFileSync(p);assert.equal(digest(b),pin,path.basename(p));return JSON.parse(b)}
const old=exact(oldPath,'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949');
const delta=exact(deltaPath,'ccc46bf1b66585772f8901f965f00a3c8b2ce7e9cd42cf40f0d90c604ba71e02');
const oldIDs=new Set(old.tiles.map(t=>t.id)),newIDs=new Set([...oldIDs,delta.tile.id]);
assert.equal(oldIDs.size,48);assert.equal(newIDs.size,49);assert(!oldIDs.has(152));assert(!newIDs.has(153));
const user={x:-114.92900347487631,z:8.8451478908576302,altitude:5.292413666999181};
const mod=(side,id)=>import(pathToFileURL(path.resolve(pair,side,'src',id+'.js')));
async function run(side,commands){
 const {City,floorAt}=await mod(side,'city/drive'),{setWeather}=await mod(side,'conditions');
 const {chunkIndex,chunks}=await mod(side,'city/blocks'),{districts,contactsAt}=await mod(side,'city/street-plan');
 const {angle,street,elevation}=await mod(side,'city/atlas');
 const {bodyWallCandidates,drainRouteWitness}=await mod(side,'city/walls');
 const observer=side==='observer'?drainRouteWitness:null;
 const floor=floorAt(user.x,user.z,user.altitude),tile=delta.tile,c=chunks[152];
 assert.equal(floor.y,user.altitude);assert.equal(floor.structure,null);assert.equal(floor.ramp,null);assert.equal(chunkIndex(user.x,user.z),170);
 const halo=p=>[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b);
 assert.deepEqual(halo(user),[151,152,169,170]);assert.deepEqual(halo(user).filter(id=>!oldIDs.has(id)),[152]);
 assert.equal(halo(user).filter(id=>!newIDs.has(id)).length,0);
 assert(halo({x:-2,z:-48}).includes(153)); assert(!halo({x:-2,z:-48}).every(id=>newIDs.has(id)));
 assert.deepEqual(c.solids.map(b=>b.serial),tile.staticOwned);assert.deepEqual(c.nearby,delta.staticRecords);
 assert.deepEqual(districts[152].map(b=>b.id),tile.streetOwned);
 for(const [i,r] of delta.streetRecords.entries())for(const [k,v] of Object.entries(districts[152][i]))assert.deepEqual(r[k],v);
 for(let j=0;j<6;j++)for(let i=0;i<6;i++)assert.deepEqual(contactsAt(-110+20*i,-110+20*j).map(x=>x.id),tile.contactBins[6*j+i]);
 for(let j=0;j<16;j++)for(let i=0;i<16;i++){
   const x=-120+(i+.5)*7.5,z=-120+(j+.5)*7.5;
   assert.deepEqual(bodyWallCandidates(x,z).map(b=>b.serial),(tile.wallRows[j]&(1<<i)) ? tile.staticNearby : []);
 }
 const h=Buffer.from(tile.heights,'base64');
 for(let j=0;j<41;j++)for(let i=0;i<41;i++)assert.equal(h.readFloatLE(4*(41*j+i)),elevation(-120+3*i,-120+3*j));
 assert.equal(floorAt(-54,-94,.4).structure,c.heliosPool);
 for(const post of c.nearby.slice(1))assert.equal(floorAt(post.x,post.z,post.top).structure,post);
 const tower=c.nearby[0];assert.equal(floorAt(tower.x,tower.z,tower.top).structure,tower);
 // No position injection. The controller produces ordinary digital commands; a second independent world replays commands only.
 const g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player;assert.deepEqual([p.x,p.z,p.s],[0,127,0]);
 const rows=[],stateHash=createHash('sha256'),seen=new Set();let first=null,center=null,closest=null,turn=false,peak=0; if(observer)observer();
 for(let tick=1;tick<=10000;tick++){
   let cmd;
   if(commands){if(tick>commands.length)break;cmd=commands[tick-1]}else{
     if(!turn&&p.x<=-116)turn=true;if(turn&&p.z<=-55)break;
     const heading=turn?Math.atan2(-115-p.x,15):Math.atan2(-15,p.z-120.8),err=angle(heading-p.azimuth),control=err-.22*p.dynamics.yawRate;
     const target=(!turn&&Math.abs(-116-p.x)<15)||Math.abs(err)>.3?7:16;
     cmd={throttle:p.v<target?.4:0,brake:p.v>target+.8?.4:0,steer:Math.abs(control)>.035?Math.sign(control):0,handbrake:0,nitro:false};
   }
   rows.push(cmd);g.step(1/120,cmd);
   const id=chunkIndex(p.x,p.z),needed=halo(p);for(const n of needed)seen.add(n);
   assert(needed.every(id=>newIDs.has(id)));peak=Math.max(peak,needed.length);
   assert(!p.airborne&&!p.ridge&&!p.loose&&!p.reverse&&!g.ground.structure&&!g.ground.ramp&&!g.warps&&!g.hits&&!g.trafficFlow.destroyed&&!g.streets.total);
   if(observer)assert.deepEqual(observer(),[]);
   if(!first&&!needed.every(k=>oldIDs.has(k)))first={tick,owner:id,needed,x:p.x,z:p.z};
   if(!center&&id===152)center={tick,x:p.x,z:p.z};
   const distance=Math.hypot(p.x-user.x,p.z-user.z);if(!closest||distance<closest.distance)closest={tick,x:p.x,z:p.z,distance};
   stateHash.update(JSON.stringify([id,needed,p.x,p.z,p.altitude,p.azimuth,p.v,p.s,p.mx,p.mz,p.dynamics.yawRate])+'\n');
 }
 assert.equal(rows.length,2522);assert.equal(first.tick,2057);assert.equal(first.owner,170);assert.deepEqual(first.needed,halo(user));
 assert.equal(center.tick,2122);assert.equal(peak,4);assert(closest.distance<.44);assert.deepEqual([...seen].filter(id=>!oldIDs.has(id)),[152]);
 const recover=g.recoveryPoint();assert.equal(chunkIndex(recover.x,recover.z),152);assert(halo(recover).every(id=>newIDs.has(id)));
 const result={ticks:rows.length,first,center,closest,end:[p.x,p.z,p.s],recoveryPoint:recover,peakFootprint:peak,sourceOwners:[...seen].sort((a,b)=>a-b),poseSHA256:stateHash.digest('hex'),commandsSHA256:digest(JSON.stringify(rows)),deviceTerrain:{y:floor.y,gx:floor.gx,gz:floor.gz,street:street(user.x,user.z)}};
 return {result,rows};
}
const a=await run('original',null),b=await run('observer',a.rows);
assert.deepEqual(a.result,b.result);
if(writeTape)fs.writeFileSync(writeTape,JSON.stringify(a.rows)+'\n',{flag:'wx'});
fs.writeFileSync(output,JSON.stringify(a.result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(a.result));
