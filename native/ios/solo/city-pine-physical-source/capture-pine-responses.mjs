import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const [source,ledgerFile]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=fs.readFileSync(ledgerFile);assert.equal(sha(bytes),'a1eeae38dc5e066159a40123a7887d027a65bb3df1af3312c12bbeed12975753');
const ledger=JSON.parse(bytes);for(const [p,h]of Object.entries(ledger.sourcePins))assert.equal(sha(fs.readFileSync(path.join(source,p))),h);
const load=p=>import(pathToFileURL(path.resolve(source,p)).href);
const [atlas,blocks,plan,foot,street,drive]=await Promise.all(['src/city/atlas.js','src/city/blocks.js','src/city/street-plan.js','src/city/street-footprints.js','src/city/street.js','src/city/drive.js'].map(load));
const city=new drive.City(668,31,'sport');assert(city.streets instanceof street.StreetState);assert.equal(city.setup.mass,1345);
const DT=1/120,targetIDs=ledger.route.routeFacingVisualIDs;
const f64word=x=>{const b=Buffer.alloc(8);b.writeDoubleLE(x);return b.readBigUInt64LE().toString(16).padStart(16,'0')};
function body(o,a,along,side,speed=18){
 const f=Math.sin(a),c=Math.cos(a),dx=along*f+side*c,dz=-along*c+side*f;
 return {support:{x:atlas.wrap(o.x-dx),z:atlas.wrap(o.z-dz),altitude:o.y,mx:speed*f,mz:-speed*c,v:speed,vx:speed,azimuth:a,airborne:false,loose:0,kerbLift:0,heaveRate:.11,deflection:.012,strut:.018,strutRate:-.13,pitchRate:.08,rollRate:-.07,roadPulse:3,roadKick:.17,roadSide:-.23,roadSound:true},yawRate:.025,airY:0};
}
function touched(input){
 const p=input.support;if(p.v<1.6||input.airY>5.8)return [];
 const f=Math.sin(p.azimuth),c=Math.cos(p.azimuth),reach=1.41+Math.min(.65,p.v*DT*.5);
 return plan.contactsAt(p.x,p.z).filter(o=>{
  if(o.kind==='post')return false;
  const dx=atlas.wrap(o.x-p.x),dz=atlas.wrap(o.z-p.z),r=foot.streetQueryRange(o.kind);
  return Math.abs(dx)<=r&&Math.abs(dz)<=r&&p.altitude<=o.y+o.h&&p.altitude+1.1>=o.y&&foot.streetTouches(o,dx,dz,f,c,reach)
 });
}
function candidateIds(input){const p=input.support;return plan.contactsAt(p.x,p.z).map(o=>o.id)}
function cleanInput(input){return structuredClone(input)}
function originalTick(input,state,time){
 const b=input.support,p={...b,airY:input.airY,dynamics:{heaveRate:b.heaveRate,yawRate:input.yawRate}};
 const old=state.total;
 state.tick({player:p,setup:city.setup,time,events:{enabled:false}},DT);
 const support={...b,x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,v:p.v,vx:p.vx,azimuth:p.azimuth,heaveRate:p.dynamics.heaveRate,pitchRate:p.pitchRate,rollRate:p.rollRate,roadPulse:p.roadPulse,roadKick:p.roadKick,roadSide:p.roadSide,roadSound:p.roadSound};
 const hit=e=>e?{...e,vxBits:f64word(e.vx),vzBits:f64word(e.vz)}:null;
 const body={support,yawRate:p.dynamics.yawRate,airY:p.airY};
 const bits=Object.fromEntries(['mx','mz','v','vx','heaveRate','pitchRate','rollRate','roadKick','roadSide','strutRate'].map(k=>[k,f64word(support[k])]));
 bits.yawRate=f64word(body.yawRate);
 return {body,bodyBits:bits,history:{active:[...state.active.values()].map(hit),queue:state.queue.map(hit),total:state.total,revision:state.revision,audio:hit(state.audio),until:state.until},delta:state.total-old};
}
const singles=new Map(),unisolated=[],allAngles=[0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4];
let multiple=null;
for(const id of targetIDs){
 const o=plan.sites[id];let chosen=null,firstMulti=null;
 for(const a of allAngles){for(const along of [0,.5,-.5,1.1,-1.1])for(const side of [.6,-.6,0,.95,-.95,.35,-.35]){
  const trial=body(o,a,along,side,18),hit=touched(trial);
  if(hit.length===1&&hit[0].id===id&&!chosen)chosen=trial;
  if(hit.length>1&&hit.some(r=>r.id===id)&&hit.every(r=>r.kind==='pine')&&!firstMulti)firstMulti=trial;
  if(hit.length>1&&hit.every(r=>r.kind==='pine')&&(!multiple||hit.length>multiple.hits.length))multiple={input:trial,hits:hit.map(r=>r.id)};
 }}
 if(!chosen){assert(firstMulti,`target not reachable even pure fixture ${id}`);chosen=firstMulti;unisolated.push(id)}
 singles.set(id,chosen)
}
assert(multiple&&multiple.hits.length>=2);
const scenarios=[];
function scenario(label,steps){
 const state=new street.StreetState(),captured=[];
 for(const [input,time]of steps){
  const before=state.total,raw=touched(input);
  assert(raw.every(o=>o.kind==='pine'),`mixed non-pine fixture ${label}`);
  const result=originalTick(input,state,time);
  // Actual newly knocked pine order is source contacts order excluding
  // still-live hits; no alternate synthetic collider inserted.
  const ids=result.history.active.filter(h=>h.seq>before).map(h=>h.id);
  assert(ids.every(id=>raw.some(o=>o.id===id)));
  captured.push({input,owner:blocks.chunkIndex(input.support.x,input.support.z),orderedCandidates:candidateIds(input),touched:raw.map(o=>o.id),time,result});
 }
 scenarios.push({label,steps:captured})
}
for(const [id,p]of singles)scenario('route-facing-'+id,[[p,1]]);
scenario('ordered-multiple-'+multiple.hits.join('-'),[[multiple.input,1]]);
const firstID=targetIDs[0],base=singles.get(firstID),o=plan.sites[firstID];
const altered=(input,mutate)=>{const a=cleanInput(input);mutate(a);return a};
scenario('low-speed-below-1.6',[[altered(base,a=>{a.support.v=1.599999;a.support.vx=1.599999}),1]]);
scenario('above-tree-top',[[altered(base,a=>{a.support.altitude=Math.max(...plan.contactsAt(a.support.x,a.support.z).map(o=>o.y+o.h))+0.01}),1]]);
scenario('below-base',[[altered(base,a=>{a.support.altitude=Math.min(...plan.contactsAt(a.support.x,a.support.z).map(o=>o.y))-1.10001}),1]]);
scenario('airY-over-original-5.8',[[altered(base,a=>{a.airY=5.80001;a.support.airborne=true}),1]]);
scenario('live-rehit-and-exact-lifetime',[[base,1],[base,1+DT],[base,1+street.streetHitLifetime-1e-6],[base,1+street.streetHitLifetime+1e-6]]);
const high=altered(base,a=>{a.support.v=40;a.support.vx=39.75;a.support.mx=-.25;a.support.mz=-39.75});
if(touched(high).every(o=>o.kind==='pine'))scenario('high-speed-saturated-kick-and-negative-zero-rounding',[[high,1]]);
// Exact bin contains original pine but beyond 5 m or outside swept bumper.
// Do not use a fabricated obstacle or ignore overlapping other props.
let far=null,miss=null;
for(const id of targetIDs){const t=plan.sites[id];for(let dx=-6;dx<=6;dx+=.25)for(let dz=-6;dz<=6;dz+=.25){
 const test=body(t,0,0,0,18);test.support.x=atlas.wrap(t.x-dx);test.support.z=atlas.wrap(t.z-dz);
 if(!candidateIds(test).includes(id)||touched(test).length)continue;
 if(!far&&(Math.abs(dx)>5||Math.abs(dz)>5))far=test;
 if(!miss&&(Math.abs(dx)<=5&&Math.abs(dz)<=5))miss=test;
 if(far&&miss)break;
}if(far&&miss)break}
assert(far&&miss);
scenario('candidate-outside-query',[[far,1]]);
scenario('candidate-outside-swept-footprint',[[miss,1]]);
// Independent history stress with six actual source fixture body snapshots;
// not a travel route. Verify bounded queue and insertion-order ledger.
const stress=[...singles.values()].slice(0,6).map((b,i)=>[b,1+i*DT]);
scenario('source-history-order-and-queue-cap',stress);
let foreignContact=null;
const pineOwnerSet=new Set(ledger.owners.map(r=>r.owner));
for(const q of plan.sites){if(q.kind==='pine'||q.kind==='post'||!pineOwnerSet.has(blocks.chunkIndex(q.x,q.z)))continue;
 const trial=body(q,0,0,.4,18),hit=touched(trial),owner=blocks.chunkIndex(trial.support.x,trial.support.z);
 const foreign=hit.find(o=>o.kind!=='pine');if(pineOwnerSet.has(owner)&&foreign){
  const state=new street.StreetState(),result=originalTick(trial,state,1);assert(result.history.active.some(o=>o.id===foreign.id));
  foreignContact={input:trial,time:1,owner,orderedCandidates:candidateIds(trial),firstNonPine:foreign.id,kind:foreign.kind,originalResult:result};break;
 }}
assert(foreignContact);
const counts={scenarios:scenarios.length,steps:scenarios.reduce((n,x)=>n+x.steps.length,0),singleTargets:singles.size,unisolated,multiHits:multiple.hits,routeFacingTargets:targetIDs.length,hitSteps:scenarios.flatMap(s=>s.steps).filter(x=>x.result.delta>0).length};
const doc={schema:1,sourceRevision:ledger.sourceRevision,sourceTree:ledger.sourceTree,sourceLedgerSHA:sha(bytes),stockMass:city.setup.mass,dt:DT,sourceProof:'Actual original StreetState.tick, exact source contact bins. Synthetic isolated post-wheel contact fixtures: not continuous driving, floor support, or admission',counts,scenarios,foreignContact};
const data=Buffer.from(JSON.stringify(doc)+'\n');fs.writeFileSync('CityOriginalPineResponseWitness.generated.json',data);
console.log('PINE_ORIGINAL_RESPONSE_PASS',JSON.stringify({...counts,bytes:data.length,sha:sha(data)}));
