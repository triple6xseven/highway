import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const [source,ledgerFile,archiveFile]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex');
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

const archiveBytes=fs.readFileSync(archiveFile);assert.equal(sha(archiveBytes),'868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1');
const archive=JSON.parse(archiveBytes),owners=new Set(archive.tiles.map(t=>t.id)),by=new Map(archive.streetRecords.map(r=>[r.id,r]));
const targets=[{label:'old-heavy-palm',id:6559,allowed:true},{label:'old-pot',id:archive.streetRecords.find(o=>o.kind==='pot').id,allowed:true},
 {label:'old-signal',id:archive.streetRecords.find(o=>o.kind==='signal').id,allowed:true},
 {label:'previously-qualified-cone',id:1907,allowed:true},{label:'still-guarded-south-cone',id:4101,allowed:false},{label:'still-guarded-south-timber',id:10333,allowed:false}];
const controls=[];
for(const t of targets){
 assert(by.has(t.id),`selected current source id ${t.id}`);const o=plan.sites[t.id];let chosen=null;
 for(const a of [0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4])for(const along of [0,.5,-.5,1.1,-1.1])for(const side of [.6,-.6,0,.95,-.95,.35,-.35]){
  const trial=body(o,a,along,side,18),hit=touched(trial),owner=blocks.chunkIndex(trial.support.x,trial.support.z);
  if(!chosen&&owners.has(owner)&&hit.length===1&&hit[0].id===t.id)chosen=trial
 }
 assert(chosen,`actual source single current control ${t.id}`);const actual=originalTick(chosen,new street.StreetState(),1);
 assert.equal(actual.delta,1);controls.push({...t,step:{input:chosen,owner:blocks.chunkIndex(chosen.support.x,chosen.support.z),orderedCandidates:candidateIds(chosen),touched:[t.id],time:1,result:actual}});
}
const doc={schema:1,sourceRevision:ledger.sourceRevision,sourceTree:ledger.sourceTree,sourceLedgerSHA:sha(bytes),stockMass:city.setup.mass,dt:DT,sourceProof:'Actual original current selected134 contact-kernel fixture; no changed scope or physical move',controls};
const data=Buffer.from(JSON.stringify(doc)+'\n');fs.writeFileSync('CityPriorStreetResponseControl.generated.json',data);
console.log('PINE_EXISTING_SOURCE_CONTROL_CAPTURE_PASS',JSON.stringify({cases:controls.map(x=>[x.label,x.id,x.step.owner,x.allowed]),bytes:data.length,sha:sha(data)}));
