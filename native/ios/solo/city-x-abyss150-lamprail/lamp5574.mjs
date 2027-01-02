import fs from 'node:fs'; import path from 'node:path'; import {createHash} from 'node:crypto'; import {pathToFileURL} from 'node:url'; import assert from 'node:assert/strict'
const [pair,tapePath,archivePath,mode,out] = process.argv.slice(2)
const kind="lamp5574";assert(["coast20","brake40","press60","railAfterLamp62","boundary","third8514"].includes(mode))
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
const p=g.player,d=p.dynamics;assert.deepEqual(full(g),full(obs));witness.drainRouteWitness();const prefix=cfg.prefix,rows=[],commands=[],contact=[];let tick=0;const attempts=[]
// Observe the exact original knock entry and exit, never mutate the original site or game. The observer calls the unchanged implementation once with identical args.
const knock=obs.streets.knock
obs.streets.knock=function(site,at,vx,vz,local){
 const q=obs.player, prior=full(obs),f=Math.sin(q.azimuth),c=Math.cos(q.azimuth),reach=1.41+Math.min(.65,q.v/240),dx=atlas.wrap(site.x-q.x),dz=atlas.wrap(site.z-q.z)
 const candidates=sitePlan.contactsAt(q.x,q.z).map(x=>x.id),touched=footprints.streetTouches(site,dx,dz,f,c,reach)
 const hit=knock.call(this,site,at,vx,vz,local);if(local)attempts.push({tick:tick+1,id:site.id,touch:touched,accepted:hit})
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

const old={sourceRevision:tape.sourceRevision,sourceTree:tape.sourceTree,sourceNoTravel:true,sourceTapeSHA:H(fs.readFileSync(tapePath)),label:'abyss43-'+kind,ticks:tick,prefixTicks:prefix,tailTicks:rows.length,tailCommandSHA:H(JSON.stringify(commands)),contact:contact[0],preStep:edge.before,postStep:edge.after,rows:[...rows]};
const baseSHA=H(Buffer.from(JSON.stringify(old)+'\n'));assert.equal(baseSHA,'bc4c9099d76de70a36a8f13057b749a726a8686ebf9cc4fda7addd3bfc45950a');
const base=JSON.parse(read(archivePath,'2dba39472095a9c56163ab2e719727e7b2cc5539c1e958c4e2bba719803cab0e'));const admitted=new Set([...base.tiles.map(t=>t.id),43]);assert.equal(admitted.size,150);


const event=g.streets.active.get(cfg.id),start=rows.length;let firstMissing=null;
function more(c){
 const {before,after:q}=step(c);assert.equal(q.trafficDestroyed,3);
 const missing=q.footprint.filter(id=>!admitted.has(id));if(!firstMissing&&missing.length)firstMissing={tick,missing,footprint:q.footprint,owner:q.owner,prior:before};
 return q;
}
const raw=(g,b,s)=>({throttle:g,brake:b,steer:s,handbrake:0,nitro:false});
if(mode==="coast20"){for(let i=0;i<20;i++)more(raw(0,0,0));}
if(mode==="brake40"||mode==="boundary"){for(let i=0;i<40;i++)more(raw(0,.4,0));}
if(mode==="press60"||mode==="railAfterLamp62"||mode==="third8514"){for(let i=0;i<(mode==="press60"?60:mode==="railAfterLamp62"?62:105);i++)more(raw(.4,0,0));}
if(mode==="boundary"){
 for(let i=0;i<3000&&!firstMissing&&contact.length===1;i++){
   const h=Math.atan2(-130-p.x,15),delta=Math.atan2(Math.sin(h-p.azimuth),Math.cos(h-p.azimuth)),control=delta-.22*d.yawRate,goal=Math.abs(delta)>.3?5:8;
   more(raw(p.v<goal?.4:0,p.v>goal+.8?.4:0,Math.abs(control)>.035?Math.sign(control):0))
 }
}
const actual={coast20:[13874,21],brake40:[13894,41],press60:[13914,61],railAfterLamp62:[13916,64],boundary:[15101,101]}[mode]
if(mode!=="third8514"){assert.equal(tick,actual[0]);assert.equal(attempts.length,actual[1]);}else assert.equal(tick,13959);assert(attempts.every(a=>a.touch));
if(mode==="third8514"){assert.equal(g.streets.revision,3);assert.equal(g.streets.total,3);assert.equal(contact.length,3);assert.deepEqual([...g.streets.active.keys()],[5574,8515,8514]);assert.deepEqual(attempts.filter(x=>x.accepted).map(x=>[x.tick,x.id]),[[13854,5574],[13916,8515],[13959,8514]]);assert.deepEqual(contact.map(x=>x.geometry.candidates),[[5574,8514,8515],[5574,8514,8515],[5574,8514,8515]]);}else if(mode!=="railAfterLamp62"&&mode!=="third8514"){
 assert.equal(g.streets.revision,1);assert.equal(g.streets.total,1);assert.equal(contact.length,1);assert.deepEqual([...g.streets.active.values()],[event]);assert.deepEqual(attempts.filter(x=>x.accepted).map(x=>[x.tick,x.id]),[[13854,5574]]);
}else{
 assert.equal(g.streets.revision,2);assert.equal(g.streets.total,2);assert.equal(contact.length,2);assert.deepEqual([...g.streets.active.keys()],[5574,8515]);assert.deepEqual(attempts.filter(x=>x.accepted).map(x=>[x.tick,x.id]),[[13854,5574],[13916,8515]]);
}
if(mode==="boundary"){assert.equal(firstMissing.tick,15101);assert.deepEqual(firstMissing.missing,[25]);assert.deepEqual(firstMissing.footprint,[25,43]);assert.deepEqual(firstMissing.prior.footprint,[43]);}else assert.equal(firstMissing,null);
const terminal=full(g),extraRows=rows.slice(start),extraCommandSHA=H(JSON.stringify(extraRows.map(r=>r.command)));

if(mode==="third8514"){assert.equal(extraRows.length,105);assert.equal(H(JSON.stringify(extraRows.slice(0,62).map(r=>r.command))),"e033404e7927df8a19e0c8a48c47397473f52083afae2d6dd1dda4d91a9dec09");assert(extraRows.every(r=>JSON.stringify(r.command)===JSON.stringify(raw(.4,0,0))));}else assert.equal(extraCommandSHA,{coast20:"0a649048ad9406ef52120d50eed6ae74f20402d30a91c9aad6396966c43424a3",brake40:"ad2f5eb2fa81bdc5fe3f56bbafba01ad7b206b6431def1de97189d3048da0284",press60:"ddf4f8ba195212e63f44d39ae07d106d53c3fe388818e2a77bd7d9ee7cb939cf",railAfterLamp62:"e033404e7927df8a19e0c8a48c47397473f52083afae2d6dd1dda4d91a9dec09",boundary:"5751b7c2de387a6417d35520523421c492ec9fe01f8ee15c45c648a20f7ecbb8"}[mode]);
const rec=g.recoveryPoint(),recoveryOwner=blocks.chunkIndex(rec.x,rec.z),recoveryHalo=halo(rec),recoveryMissing=recoveryHalo.filter(id=>!admitted.has(id));
assert.deepEqual(rec,obs.recoveryPoint());
let recovered=null;
if(mode==="boundary"){assert.deepEqual(recoveryMissing,[25]);assert.deepEqual(recoveryHalo,[25,26,43,44]);}
else if(mode!=="railAfterLamp62"&&mode!=="third8514"){
 assert.equal(recoveryOwner,44);assert.deepEqual(recoveryHalo,[43,44,61,62]);assert.deepEqual(recoveryMissing,[]);
 for(const sim of [g,obs]){
  const before=full(sim),street=sim.streets,originalEvent=sim.streets.active.get(5574);
  assert(sim.travel(sim.lastStop,0,{...rec,vista:sim.lastVista}));assert.equal(sim.time,before.time);assert.equal(sim.player.s,before.s);assert.equal(sim.streets,street);assert.equal(sim.streets.revision,1);assert.equal(sim.streets.total,1);assert.equal(sim.streets.active.get(5574),originalEvent);assert.deepEqual(originalEvent,event);assert.equal(sim.player.v,0);assert.equal(sim.warps,1);
 }
 assert.deepEqual(full(g),full(obs));recovered=full(g);assert.equal(recovered.owner,44);assert.deepEqual(recovered.footprint,[43,44,61,62]);
}
const result={sourceRevision:tape.sourceRevision,sourceTree:tape.sourceTree,sourceNoTravel:true,sourceTapeSHA:H(fs.readFileSync(tapePath)),sourceArchive149SHA:H(fs.readFileSync(archivePath)),label:"abyss43-lamp5574-"+mode,ticks:tick,prefixTicks:prefix,tailTicks:rows.length,tailCommandSHA:H(JSON.stringify(commands)),contactReceiptSHA:baseSHA,contactTick:13854,extraTicks:extraRows.length,extraCommandSHA,attempts,otherContact:contact[1]??null,firstMissing,terminal,recovery:rec,recoveryOwner,recoveryHalo,recoveryMissing,recovered,rows};
if(mode==="third8514")result.thirdContact=contact[2];
const data=Buffer.from(JSON.stringify(result)+'\n');fs.writeFileSync(out,data,{flag:'wx'});
console.log(JSON.stringify({mode,ticks:tick,tailTicks:rows.length,extraTicks:extraRows.length,extraCommandSHA,attemptCount:attempts.length,accepted:attempts.filter(x=>x.accepted),firstMissing,terminal,recovery:rec,recoveryOwner,recoveryHalo,recoveryMissing,recovered,receiptSHA:H(data),bytes:data.length}));
