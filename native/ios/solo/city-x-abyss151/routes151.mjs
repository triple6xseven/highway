import fs from 'node:fs'; import path from 'node:path'; import {createHash} from 'node:crypto'; import {pathToFileURL} from 'node:url'; import assert from 'node:assert/strict'
const [pair,tapePath,boundaryPath,archivePath,out,kind]=process.argv.slice(2)
const cfgs={
 recover25:{legs:[["N",-208,-865],["E",-860,-122]],tick:18178,tailSHA:"78f823aab2063e1417c53989aab3a8f013d732bac2ab2c9eaf5c18d9b282e75a"},
 recover43:{legs:[["N",-212,-900]],tick:17154,tailSHA:"390bf801383aabaebc687a934fb4d058cfde2e2869026643938abbc752ded0f0"},
 pier7:{legs:[["N",-208,-880],["E",-875,-130]],tick:17996,tailSHA:"9b9c4e14180870086d8203fa378fbafc903ef754a5c6d0425867d65c84068f6b"},
 pot416:{legs:[["N",-215,-900]],tick:16431},
 west24:{legs:[["N",-212,-925]],tick:17528},
};const cfg=cfgs[kind];assert(cfg)
assert(out && process.version==='v24.24.0')
const H=b=>createHash('sha256').update(b).digest('hex'), read=(p,h)=>{const b=fs.readFileSync(p);assert.equal(H(b),h,p);return b},load=(side,n)=>import(pathToFileURL(path.resolve(pair,side,'src',n+'.js')).href),sort=s=>[...s].sort((a,b)=>a-b)
const tape=JSON.parse(read(tapePath,'3a867d1670a5f93b1d7faf0c8990136250b4d7c49405368632ce5a040afce8d7'));assert.equal(tape.sourceRevision,'9c9b6057e748332cb172de3b7a96a4158debb9c6')
const boundary=JSON.parse(read(boundaryPath,'49cf76a9af9fba3f8e4857305a6e841efed9521ae86b32dcc1ab2e21a81a3180'));assert.equal(boundary.ticks,16149);assert.equal(boundary.prefixTicks,14071);
const prefixRows=tape.rows.slice(0,boundary.prefixTicks).concat(boundary.rows);assert.equal(prefixRows.length,16149)
const admitted=new Set(JSON.parse(read(archivePath,'35a781f26c87aa82456e9329acabb083de2ffe86c22f8032c77a701d1a9b6e71')).tiles.map(t=>t.id));assert.equal(admitted.size,150);admitted.add(25);
for(const dir of ['original','observer']){for(const [file,h]of Object.entries({'city/drive.js':'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7','city/street.js':'cd0c0ca86c7649a76c95110b215c9a729083e9efe4e63c2d831c85718147c028','city/street-plan.js':'06df30b40a82d2f08d9084a3b43f8e17957fe4cc7f4f2794e6c1bb680d5b6180','city/street-footprints.js':'9b4ab9eea660f2ea1a90a7afd8cb02ca04e9dbc6abc79d0c5a8c75be1cc702e4'}))read(path.join(pair,dir,'src',file),h)}
for(const [side,h] of [['original','ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'],['observer','adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2']])read(path.join(pair,side,'src/city/walls.js'),h)
const [O,V,co,cv,blocks,atlas,witness,sitePlan,footprints]=await Promise.all([load('original','city/drive'),load('observer','city/drive'),load('original','conditions'),load('observer','conditions'),load('original','city/blocks'),load('original','city/atlas'),load('observer','city/walls'),load('observer','city/street-plan'),load('observer','city/street-footprints')])
const halo=p=>sort(new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz)))))
function full(g){const p=g.player,d=p.dynamics;return {x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:blocks.chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:g.ground.structure?'solid':g.ground.ramp?'ramp':'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:atlas.street(p.x,p.z),district:atlas.districtName(p.x,p.z),zone:atlas.mapDistrict(p.x,p.z),v:p.v,loose:p.loose,ridge:!!p.ridge,bankRate:d.bankRate,endRate:d.endRate,warp:g.warps,time:g.time,footprint:halo(p),wall:{rollRate:p.rollRate,pitchRate:p.pitchRate,airV:p.airV,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}}
function row(g,c){const {v,loose,ridge,bankRate,endRate,warp,time,footprint,...state}=full(g);return {command:c,state,sourceFootprint:footprint}}
const g=new O.City(668,31,'sport'),obs=new V.City(668,31,'sport');co.setWeather(g,'clear');cv.setWeather(obs,'clear')
const p=g.player,d=p.dynamics;assert.deepEqual(full(g),full(obs));witness.drainRouteWitness();const prefix=prefixRows.length,rows=[],commands=[],contact=[],wallContacts=[],owners=[],newFootprints=new Set;let tick=0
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
 const q=full(g);assert.deepEqual(q,full(obs));const trace=witness.drainRouteWitness();if(trace.length)wallContacts.push({tick,trace});
 assert(q.ground==='terrain'&&!q.airborne&&!q.reverse&&!q.ridge&&!q.loose&&!q.bankRate&&!q.endRate&&q.warp===0&&q.footprint.length<=4&&q.footprint.every(id=>admitted.has(id)))
 const r=row(g,c);if(tapeRow){assert.deepEqual(r,tapeRow);assert(q.streetTotal===+(tick>=16069)&&q.hits===0&&trace.length===0)}else{rows.push(r);commands.push(c);for(const id of q.footprint)newFootprints.add(id);if(owners.at(-1)!==q.owner)owners.push(q.owner)}
 return {before,after:q}
}
for(const r of prefixRows)step(r.command,r)
assert.equal(contact.length,1);assert.equal(contact[0].serial,723);assert.equal(contact[0].tick,16069);assert.deepEqual(full(g),boundary.terminal);
let edge
outer:for(let j=0;j<cfg.legs.length;j++){
 const [dir,lane,end]=cfg.legs[j];assert(dir==='N'||dir==='E');let reached=false;
 for(let i=0;i<8000;i++){
  const axis=dir==='E'?p.x:p.z;if(dir==='E'?axis>=end:axis<=end){reached=true;break}
  const h=dir==='E'?Math.atan2(15,-(lane-p.z)):Math.atan2(lane-p.x,15),delta=Math.atan2(Math.sin(h-p.azimuth),Math.cos(h-p.azimuth)),control=delta-.22*d.yawRate,speed=(j<cfg.legs.length-1&&Math.abs(axis-end)<15)||Math.abs(delta)>.3?5:8;
  const command={throttle:p.v<speed?.4:0,brake:p.v>speed+.8?.4:0,steer:Math.abs(control)>.035?Math.sign(control):0,handbrake:0,nitro:false}
  edge=step(command)
  if(g.streets.total>1||g.hits>0||wallContacts.length)break outer
 }
 assert(reached)
}
assert.equal(tick,cfg.tick);assert.equal(rows.length,tick-prefix);const tailSHA=H(JSON.stringify(commands));if(cfg.tailSHA)assert.equal(tailSHA,cfg.tailSHA);
const terminal=full(g),recovery=g.recoveryPoint(),recoveryOwner=blocks.chunkIndex(recovery.x,recovery.z),recoveryHalo=halo(recovery),missing=recoveryHalo.filter(id=>!admitted.has(id));assert.deepEqual(recovery,obs.recoveryPoint());let recovered=null;
if(kind.startsWith('recover')){
 assert.equal(contact.length,1);assert.equal(wallContacts.length,0);assert.equal(terminal.streetTotal,1);assert.equal(terminal.hits,0);assert.equal(recoveryOwner,kind==='recover25'?25:43);assert.deepEqual(missing,[]);
 for(const sim of [g,obs]){const before=full(sim),street=sim.streets;assert(sim.travel(sim.lastStop,0,{...recovery,vista:sim.lastVista}));assert.equal(sim.time,before.time);assert.equal(sim.player.s,before.s);assert.equal(sim.streets,street);assert.equal(sim.streets.revision,1);assert.equal(sim.streets.total,1);assert.equal(sim.player.v,0);assert.equal(sim.warps,1)}assert.deepEqual(full(g),full(obs));recovered=full(g)
}else if(kind==='west24'){assert.equal(contact.length,1);assert.equal(wallContacts.length,0);assert.deepEqual(missing,[24]);}
else if(kind==='pot416'){assert.equal(wallContacts.length,0);assert.equal(contact.length,2);assert.equal(contact[1].serial,416);assert.equal(contact[1].tick,tick);assert.equal(edge.before.streetTotal,1);assert.equal(edge.after.streetTotal,2);}
else if(kind==='pier7'){assert.equal(contact.length,1);assert.equal(wallContacts.length,1);assert.equal(wallContacts[0].tick,tick);assert.deepEqual(wallContacts[0].trace.map(r=>r.serial),[7]);assert.equal(edge.before.hits,0);assert.equal(edge.after.hits,1)}
const result={sourceRevision:tape.sourceRevision,sourceTree:tape.sourceTree,sourceNoTravel:true,sourceTapeSHA:H(fs.readFileSync(tapePath)),sourceBoundarySHA:H(fs.readFileSync(boundaryPath)),label:'abyss25-'+kind,ticks:tick,prefixTicks:prefix,tailTicks:rows.length,tailCommandSHA:tailSHA,owners,newFootprints:sort(newFootprints),contact,wallContacts,preStep:edge.before,terminal,recovery,recoveryOwner,recoveryHalo,recoveryMissing:missing,recovered,rows};
const raw=Buffer.from(JSON.stringify(result)+'\n');fs.writeFileSync(out,raw,{flag:'wx'});const {rows:omit,...receipt}=result;console.log(JSON.stringify({...receipt,receiptSHA:H(raw),byteCount:raw.length}));
