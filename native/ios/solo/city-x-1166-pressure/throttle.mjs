import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto';
const [repo, pair, out, baseline] = process.argv.slice(2);
if (!pair) throw Error('usage: node city1166-throttle-witness.mjs REPO ORIGINAL_OBSERVER_PAIR [NEW_TAIL_JSON] [EXISTING_PINNED_TAPE_JSON]');
const sha=x=>createHash('sha256').update(x).digest('hex');
const readPinned=(f,h)=>{const b=fs.readFileSync(f);assert.equal(sha(b),h,f);return b};
const cbytes=readPinned(path.join(repo,'native/ios/solo/city-observed137/frozen-source/west-other-stem-contact.capsule.json'),'1e3531d767c91b235af54d3586fbaf7453ee4f12cdca3080a73bd83562d188df');
const cap=JSON.parse(cbytes), tapeSHA='f2f46e40f17c6d63b31276d18fa3aae3200db88f9185b9246d3d85e4df89984f';
assert.equal(cap.tapeSHA,tapeSHA);assert.equal(cap.sourceRevision,'9c9b6057e748332cb172de3b7a96a4158debb9c6');
const base=baseline?JSON.parse(readPinned(baseline,tapeSHA)):null;
const modules=['city/drive','city/walls','city/atlas','city/blocks','conditions'];
async function makeSide(side,wallsSHA){const src=path.resolve(pair,side,'src');readPinned(path.join(src,'city/walls.js'),wallsSHA);readPinned(path.join(src,'city/drive.js'),'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7');const [drive,walls,atlas,blocks,conditions]=await Promise.all(modules.map(p=>import(pathToFileURL(path.join(src,p+'.js')).href)));const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');return {g,walls,atlas,blocks}}
const [orig,obs]=await Promise.all([makeSide('original','ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'),makeSide('observer','adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2')]);
function readState({g,atlas,blocks}){const p=g.player,d=p.dynamics;const footprint=[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b);
return {x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:blocks.chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:g.ground.structure?'solid':g.ground.ramp?'ramp':'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:atlas.street(p.x,p.z),district:atlas.districtName(p.x,p.z),zone:atlas.mapDistrict(p.x,p.z),v:p.v,loose:p.loose,ridge:!!p.ridge,bankRate:d.bankRate,endRate:d.endRate,warp:g.warps,time:g.time,footprint,wall:{rollRate:p.rollRate,pitchRate:p.pitchRate,airV:p.airV,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}}
const compact=(command,q)=>{const {v,loose,ridge,bankRate,endRate,warp,time,footprint,...state}=q;return {command,state,sourceFootprint:footprint}};
let tick=0,hits=0;const rows=[],pressureRows=[];obs.walls.drainRouteWitness();assert.deepEqual(readState(orig),readState(obs));const originalWarp=orig.g.warps;
function advance(command){tick++;orig.g.step(1/120,command);obs.g.step(1/120,command);const q=readState(orig);assert.deepEqual(q,readState(obs));
if(tick===11563)assert.deepEqual(q,cap.meta.contact.pre);const strikes=obs.walls.drainRouteWitness();
if(tick===11564){assert.deepEqual(strikes,cap.meta.contact.pressure);const {x,z}=strikes[0];assert.deepEqual(orig.walls.bodyWallCandidates(x,z).map(b=>b.serial),[1166,1167]);assert.deepEqual(q,cap.meta.contact.post);assert.deepEqual(orig.g.recoveryPoint(),cap.meta.recovery);hits++}else if(tick<=cap.meta.ticks)assert.deepEqual(strikes,[]);
if (tick>=cap.meta.ticks) {
  assert(strikes.length<=1,"multiple pressure events");
  for (const strike of strikes) {
    assert.equal(strike.kind,"strike");assert.equal(strike.serial,1166);
    assert(Number.isFinite(strike.nx)&&Number.isFinite(strike.nz)&&Number.isFinite(strike.depth)&&strike.depth>0);
    assert.deepEqual(orig.walls.bodyWallCandidates(strike.x,strike.z).map(x=>x.serial),[1166,1167]);
    pressureRows.push({tick,pressure:strikes,exactCandidates:[1166,1167]});
  }
}
const row=compact(command,q);if(base&&tick<=cap.meta.ticks)assert.deepEqual(row,base.rows[tick-1]);if(tick>cap.meta.ticks){assert.equal(q.hits,1);assert.equal(q.owner,111);assert.deepEqual(q.footprint,[111]);assert.equal(q.ground,'terrain');assert.equal(q.warp,originalWarp);assert.equal(q.bankRate,0);assert.equal(q.endRate,0);assert.equal(q.airborne,false);rows.push(row)}}
const runs=Buffer.from(cap.commands,'base64');assert.equal(runs.length,3*cap.runs);
for(let j=0;j<runs.length;j+=3){const q=runs[j];assert(q<=11);const c={throttle:Math.floor(q/3)%2*.4,brake:Math.floor(q/6)*.4,steer:q%3-1,handbrake:0,nitro:false};const n=runs.readUInt16LE(j+1);assert(n>0);for(let i=0;i<n;i++)advance(c)}
assert.equal(tick,11564);assert.equal(hits,1);const throttle={throttle:0.4,brake:0,steer:0,handbrake:0,nitro:false};for(let i=0;i<32;i++)advance(throttle);
assert.equal(tick,11596);assert.equal(rows.length,32);assert.deepEqual(pressureRows.map(v=>v.tick),[11564,11587,11589,11590,11591,11592,11593,11594,11595,11596]);const recovery=orig.g.recoveryPoint();assert.deepEqual(recovery,cap.meta.recovery);assert.deepEqual(obs.g.recoveryPoint(),recovery);const end=readState(orig);assert.deepEqual([end.x,end.z,end.v],[-646.8719386140845,-282.16306574395287,0.00273325546677335]);
const payload={schema:'city147-orchid1166-throttle32-v1',sourceRevision:cap.sourceRevision,sourceTree:cap.meta.sourceTree,sourceNoTravel:true,baselineTapeSHA256:tapeSHA,firstTick:11565,lastTick:tick,additionalContacts:pressureRows.length-1,pressureRows,recovery,recoveryOwner:111,rows};const bytes=Buffer.from(JSON.stringify(payload)+'\n');
if(out)fs.writeFileSync(out,bytes,{flag:'wx'});console.log(JSON.stringify({rows:rows.length,bytes:bytes.length,sha256:sha(bytes),end:[end.x,end.z,end.v],recovery,pressureTicks:pressureRows.map(p=>p.tick),hits:end.hits,baselineRowParity:!!base}));
