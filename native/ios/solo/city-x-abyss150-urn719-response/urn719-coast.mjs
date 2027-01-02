import fs from 'node:fs'; import path from 'node:path'; import {createHash} from 'node:crypto'; import {pathToFileURL} from 'node:url'; import assert from 'node:assert/strict'
const [pair,tapePath,out] = process.argv.slice(2)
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
const p=g.player,d=p.dynamics;assert.deepEqual(full(g),full(obs));witness.drainRouteWitness();const prefix=13380,rows=[],commands=[],contact=[];let tick=0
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
for(let i=0;i<800;i++){
 const h=Math.atan2(-15,-(-734-p.z)),delta=Math.atan2(Math.sin(h-p.azimuth),Math.cos(h-p.azimuth)),control=delta-.22*d.yawRate, speed=Math.abs(delta)>.3?6:8;
 const command={throttle:p.v<speed?.4:0,brake:p.v>speed+.8?.4:0,steer:Math.abs(control)>.035?Math.sign(control):0,handbrake:0,nitro:false}
 edge=step(command)
 if(g.streets.total>0)break
 assert(p.x>-161)
}
assert.equal(tick,13764);assert.equal(rows.length,384);assert.equal(H(JSON.stringify(commands)),'b517d07cfdcee21f78d2edf8c593ce93daada6286370f606a615c9e4b7301b36')
assert.equal(edge.before.streetTotal,0);assert.equal(edge.after.streetTotal,1);assert.deepEqual(edge.after.streetActive,[719]);assert.equal(edge.after.owner,43);assert.equal(contact.length,1);assert.equal(contact[0].serial,719);assert.equal(contact[0].tick,tick);assert(contact[0].geometry.touch)

const strike={sourceRevision:tape.sourceRevision,sourceTree:tape.sourceTree,sourceNoTravel:true,sourceTapeSHA:H(fs.readFileSync(tapePath)),label:'abyss43-urn719',ticks:tick,prefixTicks:prefix,tailTicks:rows.length,tailCommandSHA:H(JSON.stringify(commands)),contact:contact[0],preStep:edge.before,postStep:edge.after,rows:[...rows]}
const strikeReceiptSHA=H(Buffer.from(JSON.stringify(strike)+'\n'));assert.equal(strikeReceiptSHA,'b6e6c81887d13ff45d928b7de885f00c02e1ff00a1476fd614f00da41c6908c9');
const event=g.streets.active.get(719),startState=full(g),startIndex=rows.length,neutral={throttle:0,brake:0,steer:0,handbrake:0,nitro:false};
const checkpoints=[];
for(let i=1;i<=240;i++){
 const v=step(neutral);
 assert.equal(g.streets.total,1);assert.equal(g.streets.revision,1);assert.deepEqual([...g.streets.active.values()],[event]);assert.equal(contact.length,1);assert.equal(v.after.trafficDestroyed,startState.trafficDestroyed);assert.equal(v.after.owner,43);assert.equal(atlas.oceanDepth(v.after.x,v.after.z),1);assert(v.after.v>=0&&Number.isFinite(v.after.v))
 if([1,60,120,180,240].includes(i))checkpoints.push({tick,...full(g)});
}
const terminal=full(g),coastRows=rows.slice(startIndex);assert.equal(tick,14004);assert.equal(coastRows.length,240);
const rec=g.recoveryPoint(),recoveryOwner=blocks.chunkIndex(rec.x,rec.z),recoveryHalo=halo(rec);
assert.deepEqual(rec,obs.recoveryPoint()); assert.equal(recoveryOwner,44); assert.deepEqual(recoveryHalo,[43,44,61,62]);
const before=full(g),beforeEvents=g.streets, beforeActive=[...g.streets.active.values()];
for(const a of [g,obs]){
 const origStreetOwner=a.streets;
 assert(a.travel(a.lastStop,0,{...rec,vista:a.lastVista}));
 assert.equal(a.time,before.time);assert.equal(a.player.s,before.s);assert.equal(a.player.v,0); assert.equal(a.warps,before.warp+1);assert.equal(blocks.chunkIndex(a.player.x,a.player.z),44);
 assert.equal(a.streets,origStreetOwner); assert.equal(a.streets.total,1);assert.equal(a.streets.revision,1);assert.deepEqual([...a.streets.active.values()],beforeActive);
}
assert.equal(g.streets,beforeEvents);assert.deepEqual(full(g),full(obs));const recovered=full(g);assert.equal(recovered.x,rec.x);assert.equal(recovered.z,rec.z);assert.equal(recovered.a,rec.azimuth);assert.equal(recovered.v,0);assert.equal(recovered.time,terminal.time);assert.equal(recovered.s,terminal.s);assert.equal(recovered.warp,1);
const result={sourceRevision:tape.sourceRevision,sourceTree:tape.sourceTree,sourceNoTravel:true,sourceTapeSHA:H(fs.readFileSync(tapePath)),label:'abyss43-urn719-coast',ticks:tick,prefixTicks:prefix,tailTicks:rows.length,contactTick:13764,coastTicks:240,strikeReceiptSHA,tailCommandSHA:H(JSON.stringify(commands)),coastCommandSHA:H(JSON.stringify(coastRows.map(r=>r.command))),contact:contact[0],preStep:edge.before,postStep:edge.after,checkpoints,terminal,recovery:rec,recoveryOwner,recoveryHalo,recovered,sourceRecoverPreservesClockMileage:true,sourceRecoverPreservesStreetOwner:true,sourceRecoverRetainsSingleContact:true,rows}
const raw=Buffer.from(JSON.stringify(result)+'\n');assert.equal(H(raw),'709455f25801e20c008e4edd6d37a336e844741d2e07b8ac228fba3f73473ada');fs.writeFileSync(out,raw,{flag:'wx'})
const {rows:omit,checkpoints:cuts,...receipt}=result;console.log(JSON.stringify({...receipt,receiptSHA:H(raw),byteCount:raw.length,checkpoints:cuts.map(q=>({tick:q.tick,x:q.x,z:q.z,v:q.v,hitCount:q.streetTotal,owner:q.owner}))}))
