import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [repo,pair,baseArchive,nextArchive,out]=process.argv.slice(2);
assert(out && process.version==='v24.24.0');
const H=b=>createHash('sha256').update(b).digest('hex');
const pin=(p,h)=>{const b=fs.readFileSync(p);assert.equal(H(b),h,p);return b};
const original='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';
const base=JSON.parse(pin(baseArchive,'06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c'));
const next=JSON.parse(pin(nextArchive,'2dba39472095a9c56163ab2e719727e7b2cc5539c1e958c4e2bba719803cab0e'));
const oldIDs=new Set(base.tiles.map(x=>x.id)),newIDs=new Set(next.tiles.map(x=>x.id));
assert.deepEqual([...newIDs].filter(x=>!oldIDs.has(x)),[123,141]);
const caps=JSON.parse(pin(path.join(repo,'native/ios/solo/city-observed91/Observed91RouteCommands.generated.json'),'28b06f3473fb7e9acc4088b9eb0596d84cee666768e65c972ee63836e085fadd'));
const load=(side,n)=>import(pathToFileURL(path.resolve(pair,side,'src',n+'.js')).href);
for(const [side,h] of [['original','ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'],['observer','adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2']]){
 pin(path.join(pair,side,'src/city/walls.js'),h);pin(path.join(pair,side,'src/city/drive.js'),'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7');
}
const [O,V,co,cv,blocks,atlas,witness]=await Promise.all([load('original','city/drive'),load('observer','city/drive'),load('original','conditions'),load('observer','conditions'),load('original','city/blocks'),load('original','city/atlas'),load('observer','city/walls')]);
const sorted=v=>[...v].sort((a,b)=>a-b),halo=p=>sorted(new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz))))),ang=a=>Math.atan2(Math.sin(a),Math.cos(a));
function state(g){const p=g.player,d=p.dynamics;return {x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:blocks.chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:g.ground.structure?'solid':g.ground.ramp?'ramp':'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:atlas.street(p.x,p.z),district:atlas.districtName(p.x,p.z),zone:atlas.mapDistrict(p.x,p.z),v:p.v,loose:p.loose,ridge:!!p.ridge,bankRate:d.bankRate,endRate:d.endRate,warp:g.warps,time:g.time,footprint:halo(p),wall:{rollRate:p.rollRate,pitchRate:p.pitchRate,airV:p.airV,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}}
function play(label,mode,a,b,expected){
 const g=new O.City(668,31,'sport'),obs=new V.City(668,31,'sport');co.setWeather(g,'clear');cv.setWeather(obs,'clear');const p=g.player,d=p.dynamics,start=g.warps;
 const cap=caps.routes.find(c=>c.label===(mode==='glass'?'east-glassline':'north-spine'));assert.equal(cap.sha256,mode==='glass'?'5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b':'d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914');
 witness.drainRouteWitness();assert.deepEqual(state(g),state(obs));let tick=0,first={189:0},owners=[189],all=new Set(halo(p)),commands=[],rows=[],first147=null,first149=null,firstWet43=null;
 function step(c){commands.push(c);g.step(1/120,c);obs.step(1/120,c);tick++;const q=state(g);assert.deepEqual(q,state(obs));assert.deepEqual(witness.drainRouteWitness(),[]);assert(q.ground==='terrain'&&!q.airborne&&!q.reverse&&!q.ridge&&!q.loose&&!q.streetTotal&&!q.bankRate&&!q.endRate&&q.warp===start&&q.footprint.length<=4&&q.hits===0);
 if(owners.at(-1)!==q.owner){owners.push(q.owner);first[q.owner]=tick}
 for(const id of q.footprint)all.add(id);
 if(!first147&&q.footprint.some(id=>!oldIDs.has(id)))first147={tick,missing:q.footprint.filter(id=>!oldIDs.has(id)),footprint:q.footprint};
 if(!first149&&q.footprint.some(id=>!newIDs.has(id)))first149={tick,missing:q.footprint.filter(id=>!newIDs.has(id)),footprint:q.footprint};
 if(q.owner===43&&!firstWet43)firstWet43={tick,depth:atlas.oceanDepth(q.x,q.z),boundary:atlas.reefBoundary(q.x,q.z)};
 if(mode==='glass'&&[123,141].includes(q.owner))assert(atlas.oceanDepth(q.x,q.z)===0&&atlas.reefBoundary(q.x,q.z)>=182,'new dry scope');
 const {v,loose,ridge,bankRate,endRate,warp,time,footprint,...stageState}=q;rows.push({command:c,state:stageState,sourceFootprint:footprint});}
 const r=Buffer.from(cap.commands,'base64');outer:for(let i=0;i<r.length;i+=3){const v=r[i],count=r.readUInt16LE(i+1);for(let n=0;n<count;n++){if(mode==='glass'?p.x>=a&&p.z< -400&&p.z> -550:p.z<=a&&p.x>200&&p.x<280)break outer;step({throttle:Math.floor(v/3)%2*.4,brake:Math.floor(v/6)*.4,steer:v%3-1,handbrake:0,nitro:false});}}
 let end=false;for(let i=0;i<16000;i++){if(mode==='glass'?p.z>=-180:p.x<=-186){end=true;break}const delta=ang((mode==='glass'?Math.atan2(b-p.x,-15):Math.atan2(-15,-(b-p.z)))-p.azimuth),control=delta-.22*d.yawRate,speed=Math.abs(delta)>.3?6:12;step({throttle:p.v<speed?.4:0,brake:p.v>speed+.8?.4:0,steer:Math.abs(control)>.035?Math.sign(control):0,handbrake:0,nitro:false});}
 assert(end);const cmdSHA=H(JSON.stringify(commands));assert.equal(tick,expected.ticks);assert.equal(cmdSHA,expected.sha);
 const recovery=g.recoveryPoint(),recoveryOwner=blocks.chunkIndex(recovery.x,recovery.z),recoveryHalo=halo(recovery);assert.equal(recoveryOwner,expected.recover);const before=state(g),recoveryDelta=Math.hypot(recovery.x-p.x,recovery.z-p.z);
 for(const sim of [g,obs]){assert.deepEqual(sim.recoveryPoint(),recovery);assert(sim.travel(sim.lastStop,0,{...recovery,vista:sim.lastVista}));assert.equal(sim.time,before.time);assert.equal(sim.player.s,before.s);assert.equal(sim.warps,start+1);assert.equal(sim.player.v,0);assert.equal(blocks.chunkIndex(sim.player.x,sim.player.z),recoveryOwner)}
 assert.deepEqual(state(g),state(obs));const missing=sorted(new Set([...all].filter(id=>!oldIDs.has(id))));assert.deepEqual(missing,expected.newOwners);
 const originalProof={label,sourceRevision:original,sourceTree:tree,sourceNoTravel:true,ticks:tick,owners,first,footprint:sorted(all),first147,first149,firstWet43,commandSHA:cmdSHA,recovery,recoveryOwner,recoveryHalo,recoveryDelta,originalRecover:{timePreserved:true,mileagePreserved:true,oneIntentionalWarp:true},endWater:{depth:atlas.oceanDepth(before.x,before.z),boundary:atlas.reefBoundary(before.x,before.z)},contact:null,rows};
 if(label==='glassline-149'){assert.equal(first[123],19438);assert.equal(first[141],20635);assert.equal(first149,null);assert.equal(before.trafficDestroyed,0)}
 else if(label==='glassline-other-lane'){assert(first149&&first149.missing.some(id=>id===122||id===140))}
 else {assert(firstWet43&&firstWet43.depth===1&&originalProof.endWater.depth===1&&Math.abs(originalProof.endWater.boundary)<182);assert(first149&&first149.missing.includes(43))}
 const bytes=Buffer.from(JSON.stringify(originalProof)+'\n');assert.equal(H(bytes),expected.tapeSHA);fs.writeFileSync(path.join(out,label+'.json'),bytes,{flag:'wx'});const {rows:omit,...summary}=originalProof;console.log(JSON.stringify({...summary,sha256:H(bytes),bytes:bytes.length}));return summary;
}
fs.mkdirSync(out,{recursive:false});
play('glassline-149','glass',821,834,{ticks:21233,sha:'224bf80fda7f119636efd9fe128336653c9cac8301cf79909a147b974cd71cba',recover:141,newOwners:[123,141],tapeSHA:'0a60c33ee22023f374e1af18228da420b7585415c32fed9d9eec29e18dc142bf'});
play('glassline-other-lane','glass',710,726,{ticks:20122,sha:'50e2ee82336db27ad71f4570edb2e0cac9e4a3975b7ad21bc522a24364e8bff6',recover:141,newOwners:[122,123,140,141],tapeSHA:'d210c7e0eb7f61d64500c816709958094c06f4e8372f2a01f662175138bd922d'});
play('abyss43-wet-negative','up',-713,-727,{ticks:14071,sha:'5abc827f397c4976c0d4f51791e30a543eeb7ec37c52652a07e1d414578ddb03',recover:43,newOwners:[43],tapeSHA:'3a867d1670a5f93b1d7faf0c8990136250b4d7c49405368632ce5a040afce8d7'});
