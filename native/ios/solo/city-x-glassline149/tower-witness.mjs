import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto';
const [pair,baseline,archive,out]=process.argv.slice(2);
assert.equal(process.version,'v24.24.0');
const sha=x=>createHash('sha256').update(x).digest('hex');
const readPinned=(f,h)=>{const b=fs.readFileSync(f);assert.equal(sha(b),h,f);return b};
const basePin='0a60c33ee22023f374e1af18228da420b7585415c32fed9d9eec29e18dc142bf';
const archivePin='2dba39472095a9c56163ab2e719727e7b2cc5539c1e958c4e2bba719803cab0e';
const base=JSON.parse(readPinned(baseline,basePin));
const allowed=new Set(JSON.parse(readPinned(archive,archivePin)).tiles.map(t=>t.id));
const modules=['city/drive','city/walls','city/atlas','city/blocks','conditions'];
async function makeSide(side,wallsSHA){const src=path.resolve(pair,side,'src');readPinned(path.join(src,'city/walls.js'),wallsSHA);readPinned(path.join(src,'city/drive.js'),'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7');const [drive,walls,atlas,blocks,conditions]=await Promise.all(modules.map(p=>import(pathToFileURL(path.join(src,p+'.js')).href)));const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');return {g,walls,atlas,blocks}}
const sides=()=>Promise.all([makeSide('original','ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'),makeSide('observer','adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2')]);
function readState({g,atlas,blocks}){const p=g.player,d=p.dynamics;const footprint=[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b);
return {x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:blocks.chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:g.ground.structure?'solid':g.ground.ramp?'ramp':'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:atlas.street(p.x,p.z),district:atlas.districtName(p.x,p.z),zone:atlas.mapDistrict(p.x,p.z),v:p.v,loose:p.loose,ridge:!!p.ridge,bankRate:d.bankRate,endRate:d.endRate,warp:g.warps,time:g.time,footprint,wall:{rollRate:p.rollRate,pitchRate:p.pitchRate,airV:p.airV,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}}
const compact=(command,q)=>{const {v,loose,ridge,bankRate,endRate,warp,time,footprint,...state}=q;return {command,state,sourceFootprint:footprint}};

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
for (const spec of [
  {target:297,owner:123,x:808.7488939389586,z:-326.55033305846155,prefix:19520,end:19791,depth:0.037605503838307186},
  {target:350,owner:141,x:806.0619880156592,z:-208.1111324741505,prefix:20720,end:21008,depth:0.06034711036548046}
]) {
  const [orig,obs]=await sides();obs.walls.drainRouteWitness();assert.deepEqual(readState(orig),readState(obs));let tick=0,pressureRows=[],rows=[],previousState=readState(orig);
  function step(c) {
    tick++;orig.g.step(1/120,c);obs.g.step(1/120,c);const q=readState(orig);assert.deepEqual(q,readState(obs));assert(q.ground==='terrain'&&!q.airborne&&!q.reverse&&!q.ridge&&!q.loose&&q.streetTotal===0&&q.trafficDestroyed===0&&q.warp===0&&q.bankRate===0&&q.endRate===0&&q.footprint.every(t=>allowed.has(t)));
    const row=compact(c,q),w=obs.walls.drainRouteWitness();if(tick<spec.end){assert.equal(q.hits,0);assert.deepEqual(w,[])}else{assert.equal(w.length,1);const hit=w[0];assert.equal(hit.kind,'strike');assert.equal(hit.serial,spec.target);assert.equal(hit.nx,1);assert.equal(hit.nz,0);assert.equal(hit.depth,spec.depth);assert.equal(q.owner,spec.owner);assert.deepEqual(q.footprint,[spec.owner]);const candidates=orig.walls.bodyWallCandidates(hit.x,hit.z).map(x=>x.serial);
      assert(candidates.includes(spec.target));pressureRows.push({tick,pressure:w,candidates,pre:previousState,post:q});
    }
    if(tick<=spec.prefix)assert.deepEqual(row,base.rows[tick-1]);else rows.push(row);
    previousState=q;
  }
  for(const row of base.rows.slice(0,spec.prefix))step(row.command);
  while(tick<spec.end) {const p=orig.g.player,delta=wrap(Math.atan2(spec.x-p.x,-(spec.z-p.z))-p.azimuth),control=delta-.22*p.dynamics.yawRate,speed=Math.abs(delta)>.3?6:9;step({throttle:p.v<speed?.4:0,brake:p.v>speed+.8?.4:0,steer:Math.abs(control)>.035?Math.sign(control):0,handbrake:0,nitro:false});}
  assert.equal(pressureRows.length,1);assert(rows.length===spec.end-spec.prefix);
  const rec=orig.g.recoveryPoint();assert.deepEqual(rec,obs.g.recoveryPoint());const payload={schema:'city149-tower-atomic-negative-v1',sourceRevision:base.sourceRevision,sourceTree:base.sourceTree,sourceNoTravel:true,archiveSHA:archivePin,baseTapeSHA:basePin,prefixTicks:spec.prefix,lastTick:tick, target:spec.target,owner:spec.owner,pressureRows,recovery:rec,rows};const bytes=Buffer.from(JSON.stringify(payload)+'\n');fs.writeFileSync(path.join(out,'glassline-tower'+spec.target+'.json'),bytes,{flag:'wx'});
  console.log(JSON.stringify({spec,sha:sha(bytes),bytes:bytes.length,pressure:pressureRows[0],recovery:rec}));
}
