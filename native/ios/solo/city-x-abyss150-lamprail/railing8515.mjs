import fs from 'node:fs'; import path from 'node:path'; import {createHash} from 'node:crypto'; import {pathToFileURL} from 'node:url'; import assert from 'node:assert/strict'
const [pair,tapePath,out,kind] = process.argv.slice(2)
const configs={
  urn723:{id:723,prefix:14071,legs:[["W",-726.5,-211.8],["N",-217.8,-830]],tick:16069,tail:1998,commandSHA:"28d436f9997deff302ddf2aaaad039105cf52f68ae90f377788365819db260be",candidates:[723]},
  lamp5574:{id:5574,prefix:13380,legs:[["N",-133.7,-817]],tick:13854,tail:474,commandSHA:"65013d961c7bc1e0de80ebb596d2118e0102693e6dacb04f4c1371dd4d4d7638",candidates:[5574,8514,8515]},
  railing8515:{id:8515,prefix:13380,legs:[["N",-136,-817]],tick:13913,tail:533,commandSHA:"f130a31e055d25a2b3aa62817f1d4a178c540400040121c5e6d187b9fb0e556f",candidates:[5574,8514,8515]}
}
const cfg=configs[kind];assert(cfg)
assert(out && process.version==='v24.24.0')
const H=b=>createHash('sha256').update(b).digest('hex'), read=(p,h)=>{const b=fs.readFileSync(p);assert.equal(H(b),h,p);return b},load=(side,n)=>import(pathToFileURL(path.resolve(pair,side,'src',n+'.js')).href),sort=s=>[...s].sort((a,b)=>a-b)
const tape=JSON.parse(read(tapePath,'3a867d1670a5f93b1d7faf0c8990136250b4d7c49405368632ce5a040afce8d7'));assert.equal(tape.sourceRevision,'9c9b6057e748332cb172de3b7a96a4158debb9c6')
for(const dir of ['original','observer']){for(const [file,h]of Object.entries({'city/drive.js':'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7','city/street.js':'cd0c0ca86c7649a76c95110b215c9a729083e9efe4e63c2d831c85718147c028','city/street-plan.js':'06df30b40a82d2f08d9084a3b43f8e17957fe4cc7f4f2794e6c1bb680d5b6180','city/street-footprints.js':'9b4ab9eea660f2ea1a90a7afd8cb02ca04e9dbc6abc79d0c5a8c75be1cc702e4'}))read(path.join(pair,dir,'src',file),h)}
for(const [side,h] of [['original','ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'],['observer','adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2']])read(path.join(pair,side,'src/city/walls.js'),h)
const [O,V,co,cv,blocks,atlas,witness,sitePlan,footprints]=await Promise.all([load('original','city/drive'),load('observer','city/drive'),load('original','conditions'),load('observer','conditions'),load('original','city/blocks'),load('original','city/atlas'),load('observer','city/walls'),load('observer','city/street-plan'),load('observer','city/street-footprints')])
const halo=p=>sort(new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz)))))
function full(g){const p=g.player,d=p.dynamics;return {x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:blocks.chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:g.ground.structure?'solid':g.ground.ramp?'ramp':'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:atlas.street(p.x,p.z),district:atlas.districtName(p.x,p.z),zone:atlas.mapDistrict(p.x,p.z),v:p.v,loose:p.loose,ridge:!!p.ridge,bankRate:d.bankRate,endRate:d.endRate,warp:g.warps,time:g.time,footprint:halo(p),wall:{rollRate:p.rollRate,pitchRate:p.pitchRate,airV:p.airV,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}}
function row(g,c){const {v,loose,ridge,bankRate,endRate,warp,time,footprint,...state}=full(g);return {command:c,state,sourceFootprint:footprint}}
const g=new O.City(668,31,'sport'),obs=new V.City(668,31,'sport');co.setWeather(g,'clear');cv.setWeather(obs,'clear')
const p=g.player,d=p.dynamics;assert.deepEqual(full(g),full(obs));witness.drainRouteWitness();const prefix=cfg.prefix,rows=[],commands=[],contact=[];let tick=0
// Observe the exact original knock entry and exit, never mutate the original site or game. The observer calls the unchanged implementation once with identical args.
const knock=obs.streets.knock
obs.streets.knock=function(site,at,vx,vz,local){
 const q=obs.player, prior=full(obs),f=Math.sin(q.azimuth),c=Math.cos(q.azimuth),reach=1.41+Math.min(.65,q.v/240),dx=atlas.wrap(site.x-q.x),dz=atlas.wrap(site.z-q.z)
 const candidates=sitePlan.contactsAt(q.x,q.z).map(x=>x.id),touched=footprints.streetTouches(site,dx,dz,f,c,reach)
 const hit=knock.call(this,site,at,vx,vz,local)
 if(hit&&local)contact.push({tick:tick+1,serial:site.id,site,preKnock:prior,event:this.active.get(site.id),geometry:{dx,dz,f,c,reach,queryRange:footprints.streetQueryRange(site.kind),touch:touched,candidates}})
 return hit
}
function step(c,tapeRow=null){
 const before=full(g);g.step(1/120,c);obs.step(1/120,c);tick++
 const q=full(g);assert.deepEqual(q,full(obs));assert.deepEqual(witness.drainRouteWitness(),[])
 assert(q.ground==='terrain'&&!q.airborne&&!q.reverse&&!q.ridge&&!q.loose&&!q.bankRate&&!q.endRate&&q.warp===0&&q.hits===0&&q.footprint.length<=4)
 const r=row(g,c);if(tapeRow){assert.deepEqual(r,tapeRow);assert(q.streetTotal===0)}else{rows.push(r);commands.push(c)}
 return {before,after:q}
}
for(let i=0;i<prefix;i++)step(tape.rows[i].command,tape.rows[i])
let edge
outer:for(let j=0;j<cfg.legs.length;j++){
 const [dir,lane,end]=cfg.legs[j];assert(dir==='W'||dir==='N');let reached=false;
 for(let i=0;i<8000;i++){
  const axis=dir==='W'?p.x:p.z;if(axis<=end){reached=true;break}
  const h=dir==='W'?Math.atan2(-15,-(lane-p.z)):Math.atan2(lane-p.x,15),delta=Math.atan2(Math.sin(h-p.azimuth),Math.cos(h-p.azimuth)),control=delta-.22*d.yawRate,speed=(j<cfg.legs.length-1&&Math.abs(axis-end)<15)||Math.abs(delta)>.3?5:8;
  const command={throttle:p.v<speed?.4:0,brake:p.v>speed+.8?.4:0,steer:Math.abs(control)>.035?Math.sign(control):0,handbrake:0,nitro:false}
  edge=step(command)
  if(g.streets.total>0)break outer
 }
 assert(reached)
}
assert.equal(tick,cfg.tick);assert.equal(rows.length,cfg.tail);assert.equal(H(JSON.stringify(commands)),cfg.commandSHA)
assert.equal(edge.before.streetTotal,0);assert.equal(edge.after.streetTotal,1);assert.deepEqual(edge.after.streetActive,[cfg.id]);assert.equal(edge.after.owner,43);assert.equal(contact.length,1);assert.equal(contact[0].serial,cfg.id);assert.equal(contact[0].tick,tick);assert(contact[0].geometry.touch);assert.deepEqual(contact[0].geometry.candidates,cfg.candidates)
const raw=Buffer.from(JSON.stringify({sourceRevision:tape.sourceRevision,sourceTree:tape.sourceTree,sourceNoTravel:true,sourceTapeSHA:H(fs.readFileSync(tapePath)),label:'abyss43-'+kind,ticks:tick,prefixTicks:prefix,tailTicks:rows.length,tailCommandSHA:H(JSON.stringify(commands)),contact:contact[0],preStep:edge.before,postStep:edge.after,rows})+'\n');
const pinned={urn723:'034c6ed6d4599d4d5be3941c6e8f8ce524e6a2ed9598b71d510dba363aaaf21a',lamp5574:'bc4c9099d76de70a36a8f13057b749a726a8686ebf9cc4fda7addd3bfc45950a',railing8515:'5669775df5f84517df721eadd1c60698a45566c07ba0497b681f690c56162d48'}[kind];assert.equal(H(raw),pinned);
const strikeJSON=JSON.parse(raw),site=contact[0].site,startState=full(g),startIndex=rows.length;
const [_pair,_tape,_out,_kind,mode='target',goalX='-205',goalZ='-795',steps='490']=process.argv.slice(2);
const [gx,gz,n]=[Number(goalX),Number(goalZ),Number(steps)];
const archive=JSON.parse(read(process.argv[10],'35a781f26c87aa82456e9329acabb083de2ffe86c22f8032c77a701d1a9b6e71'));
const owners=new Set(archive.tiles.map(t=>t.id));
assert.equal(owners.size,150);
const neighbors=sitePlan.contactsAt(contact[0].preKnock.x,contact[0].preKnock.z).map(o=>{const q=contact[0].preKnock,f=Math.sin(q.a),c=Math.cos(q.a),reach=1.41+Math.min(.65,q.v/240),dx=atlas.wrap(o.x-q.x),dz=atlas.wrap(o.z-q.z),r=footprints.streetQueryRange(o.kind);return {site:o,dx,dz,range:Math.abs(dx)<=r&&Math.abs(dz)<=r,altitude:q.y<=o.y+o.h&&q.y+1.1>=o.y,touches:footprints.streetTouches(o,dx,dz,f,c,reach)}});
const checkpoints=[];const ev=g.streets.active.get(cfg.id);
for(let i=1;i<=n;i++){
 let c={throttle:0,brake:0,steer:0,handbrake:0,nitro:false};
 if(mode==='target'){const h=Math.atan2(gx-p.x,-(gz-p.z)),delta=Math.atan2(Math.sin(h-p.azimuth),Math.cos(h-p.azimuth)),control=delta-.22*d.yawRate,speed=Math.abs(delta)>.3?5:8;c={throttle:p.v<speed?.4:0,brake:p.v>speed+.8?.4:0,steer:Math.abs(control)>.035?Math.sign(control):0,handbrake:0,nitro:false}}
 if(mode==='brake')c.brake=p.v>1.5?.4:0;
 const v=step(c);
 if(g.streets.total===2){
 assert.equal(tick,14004);assert.equal(i,91);assert.equal(contact.length,2);assert.equal(contact[1].serial,8514);assert.deepEqual(contact[1].geometry.candidates,[5574,8514,8515]);assert.deepEqual(v.before.streetActive,[8515]);assert.deepEqual(v.after.streetActive,[8515,8514]);assert(v.after.footprint.every(id=>owners.has(id)));assert.equal(v.after.trafficDestroyed,startState.trafficDestroyed);
 const result={sourceRevision:tape.sourceRevision,sourceTree:tape.sourceTree,sourceNoTravel:true,sourceTapeSHA:H(fs.readFileSync(tapePath)),sourceArchiveSHA:'35a781f26c87aa82456e9329acabb083de2ffe86c22f8032c77a701d1a9b6e71',label:'abyss43-railing8514-after8515',ticks:tick,prefixTicks:prefix,tailTicks:rows.length,contactTick:cfg.tick,continuationTicks:i,strikeReceiptSHA:pinned,tailCommandSHA:H(JSON.stringify(commands)),continuationCommandSHA:H(JSON.stringify(commands.slice(startIndex))),continuationRowsSHA:H(JSON.stringify(rows.slice(startIndex))),control:{mode,gx,gz,n:i},contact:contact[0],followupContact:contact[1],preStep:edge.before,postStep:edge.after,followupPreStep:v.before,followupPostStep:v.after,rows};
 assert.equal(result.continuationRowsSHA,'a5c53129320175b45885f7d86022e40e33bd3761164f6a51d4ec8690405f8789');assert.equal(result.continuationCommandSHA,'5835b0582c45a6d8a501137b3ea0ebfeea74a7021cf0f759361b46f6a266e66b');const output=Buffer.from(JSON.stringify(result)+'\n');fs.writeFileSync(out,output,{flag:'wx'});console.log(JSON.stringify({receiptSHA:H(output),byteCount:output.length,ticks:tick,tailTicks:rows.length,continuationCommandSHA:result.continuationCommandSHA,continuationRowsSHA:result.continuationRowsSHA,followupContact:contact[1]}));process.exit(0);
 }
 assert.equal(g.streets.total,1);assert.equal(g.streets.revision,1);assert.deepEqual([...g.streets.active.values()],[ev]);assert.equal(contact.length,1);assert.equal(v.after.trafficDestroyed,startState.trafficDestroyed);assert(v.after.footprint.every(id=>owners.has(id)));assert.equal(v.after.owner,43);assert.equal(atlas.oceanDepth(v.after.x,v.after.z),1);assert(v.after.v>=0&&Number.isFinite(v.after.v));
 if([1,60,120,180,240,360,n].includes(i))checkpoints.push({tick,...full(g)});
}
const terminal=full(g),returnRows=rows.slice(startIndex),rec=g.recoveryPoint(),recoveryOwner=blocks.chunkIndex(rec.x,rec.z),recoveryHalo=halo(rec);
assert.deepEqual(rec,obs.recoveryPoint());console.log(JSON.stringify({terminal,rec,recoveryOwner,recoveryHalo}));assert(owners.has(recoveryOwner));assert(recoveryHalo.every(id=>owners.has(id)));
const before=full(g),beforeEvents=g.streets,beforeActive=[...g.streets.active.values()];
for(const a of [g,obs]){const origStreetOwner=a.streets;assert(a.travel(a.lastStop,0,{...rec,vista:a.lastVista}));assert.equal(a.time,before.time);assert.equal(a.player.s,before.s);assert.equal(a.player.v,0);assert.equal(a.warps,before.warp+1);assert.equal(blocks.chunkIndex(a.player.x,a.player.z),recoveryOwner);assert.equal(a.streets,origStreetOwner);assert.equal(a.streets.total,1);assert.equal(a.streets.revision,1);assert.deepEqual([...a.streets.active.values()],beforeActive)}
assert.equal(g.streets,beforeEvents);assert.deepEqual(full(g),full(obs));const recovered=full(g);assert.equal(recovered.x,rec.x);assert.equal(recovered.z,rec.z);assert.equal(recovered.a,rec.azimuth);assert.equal(recovered.v,0);assert.equal(recovered.time,terminal.time);assert.equal(recovered.s,terminal.s);assert.equal(recovered.warp,1);
const result={sourceRevision:tape.sourceRevision,sourceTree:tape.sourceTree,sourceNoTravel:true,sourceTapeSHA:H(fs.readFileSync(tapePath)),sourceArchiveSHA:'35a781f26c87aa82456e9329acabb083de2ffe86c22f8032c77a701d1a9b6e71',label:'abyss43-'+kind+'-continuation',ticks:tick,prefixTicks:prefix,tailTicks:rows.length,contactTick:cfg.tick,continuationTicks:steps*1,strikeReceiptSHA:pinned,tailCommandSHA:H(JSON.stringify(commands)),continuationCommandSHA:H(JSON.stringify(returnRows.map(r=>r.command))),continuationRowsSHA:H(JSON.stringify(returnRows)),control:{mode,gx,gz,n},contact:contact[0],orderedCandidates:neighbors,preStep:edge.before,postStep:edge.after,checkpoints,terminal,recovery:rec,recoveryOwner,recoveryHalo,recovered,sourceRecoverPreservesClockMileage:true,sourceRecoverPreservesStreetOwner:true,sourceRecoverRetainsSingleContact:true,rows};
const output=Buffer.from(JSON.stringify(result)+'\n');fs.writeFileSync(out,output,{flag:'wx'});const {rows:omit,checkpoints:cuts,...receipt}=result;console.log(JSON.stringify({...receipt,receiptSHA:H(output),byteCount:output.length,checkpoints:cuts.map(q=>({tick:q.tick,x:q.x,z:q.z,v:q.v,hitCount:q.streetTotal,owner:q.owner}))}));
