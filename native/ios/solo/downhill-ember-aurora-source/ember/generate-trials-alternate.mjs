#!/usr/bin/env node
// Original game-only witness, no native output and no repository mutations.
// node generate-trials.mjs PINNED_ORIGINAL_REPO PINNED_GEOMETRY_DIRECTORY FRESH_OUTPUT_DIRECTORY
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const [repo,geometry,output]=process.argv.slice(2).map(p=>resolve(p));assert(repo&&geometry&&output);assert.equal(process.version,'v24.24.0');
const REV='2bb35b1ea71b80acae63d5effbf8e616adc08274',TREE='bdbde5d7dbbece7035d350a02891de8e59e17daf';
const H=b=>createHash('sha256').update(b).digest('hex');
const routeIndex=6,pulseSteer=-1,railPulse=100;
const geometryRaw=await readFile(join(geometry,'source-receipt.json'));assert.equal(H(geometryRaw),'be3558b4823420e2773cb088c35c8fcb1cb359eb6e7c79b491f7fe04d95b99f9');const sourceGeometry=JSON.parse(geometryRaw);assert.equal(sourceGeometry.sourceRevision,REV);assert.equal(sourceGeometry.sourceTree,TREE);assert.equal(sourceGeometry.route.index,routeIndex);
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse',REV+':src'),TREE);git('diff','--quiet',REV,'--','src');
assert.equal(git('ls-files','--others','--exclude-standard','--','src'),'');
const pins={};for(const file of ['drift.js','touge-run.js','touge-track.js','mountain-contract.js','conditions.js','physics/version.js','physics/session.js','physics/assists.js','physics/drift-score.js','physics/collision.js','physics/profiles.js','physics/vehicle.js','physics/tires.js','physics/suspension.js','physics/air-chassis.js','physics/endwise.js','physics/body-contact.js'])pins[file]=H(await readFile(join(repo,'src',file)));
const load=f=>import(pathToFileURL(join(repo,'src',f)).href);
const [{Drift},{startPass,activatePass,passCommand,stepPass,encodePass,passCheck,formatTime},{selectPass,tougeCourse},{stepSeconds,ruleset},{getSetup},{mountainRoute}]=await Promise.all([
 load('drift.js'),load('touge-run.js'),load('touge-track.js'),load('physics/version.js'),load('physics/profiles.js'),load('mountain-contract.js')]);
assert.equal(stepSeconds,1/120);assert.equal(ruleset,'3.1.1.1.2.1.2-air2-zxc2-tune2-drive3-end2-support2-sport2-contact2-body2-crest2-pivot2-taxi2-rejoin2-catch3');
const stock=requireStock();
function requireStock(){return getSetup(31,null)}
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function makeGame(index,event) {
 selectPass(index);const g=new Drift(668,31);assert(startPass(g,event,1));
 const q=tougeCourse(1,index);assert(g.course===q);assert.equal(q.index,index);assert.equal(q.layout,1);assert.equal(q.id,'touge');assert.equal(mountainRoute(index).id,sourceGeometry.route.id);assert.equal(q.version,4);assert.equal(q.length,2400);assert.equal(q.halfWidth,6.4);
 assert.equal(g.surface.practice,false);assert.equal(g.surface.grip,1);assert.equal(g.surface.version,ruleset);assert.equal(g.handling,'sport');
 assert.deepEqual(g.setup,stock);assert.equal(g.pass.ticks,0);assert.equal(g.player.s,0);return g;
}
function command(g,tick,kind) {
 const p=g.player,s=p.s,v=Math.max(9,p.v),course=g.course,c=course.curvature(s+5),ahead=Math.max(Math.abs(c),Math.abs(course.curvature(s+15)),Math.abs(course.curvature(s+30)));
 const rate=(c*v*v-1.6*p.x-2.85*p.vx)/v,angle=rate*(g.setup.wheelbase/v+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip,rack=g.setup.lock*.86*(1-.91*v*v/(135+v*v)),target=Math.min(28,Math.sqrt(7.5/Math.max(.010,ahead)));
 let steer=s<87?0:clamp(angle/rack,-1,1),throttle=clamp(.12+.4*(target-p.v),0,1),brake=clamp(.3*(p.v-target-.5),0,.65),handbrake=0;
 if(kind==='drift'&&s>180&&s<2200&&tick%450<62&&Math.abs(p.x)<2.2&&p.v>14){steer=clamp(steer+Math.sign(c||1)*.8,-1,1);handbrake=.85;throttle=.8;brake=0}
 return {steer,throttle,brake,handbrake,nitro:false};
}
// Same physical capture fields as the original Violet practice drive oracle.
// Challenge additions are actual original judge/score/pass state, not PB quantities.
const assist=p=>({wheelAngle:p.dynamics.wheelAngle,steer:p.steer,boost:p.boost,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,tank:p.tank,empty:p.empty});
const drive=p=>{const d=p.dynamics;return {rpm:p.rpm,gear:p.gear,shift:p.shift,turbo:d.turbo,torque:d.torque,axleTorque:d.axleTorque,overrun:d.overrun}};
const suspension=p=>{const d=p.dynamics;return {roll:p.roll,rollRate:p.rollRate,pitch:p.pitch,pitchRate:p.pitchRate,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,airPitch:p.airPitch,deflection:d.deflection,heaveRate:d.heaveRate,touchSpeed:d.touchSpeed,airTime:d.airTime,flightAngle:d.flightAngle,flightRate:d.flightRate,bankRate:d.bankRate,endRate:d.endRate,wheelImpulse:d.wheelImpulse,preLanding:d.preLanding,landing:d.landing,gradeForce:d.gradeForce,support:d.support,frontLoad:d.frontLoad,rearLoad:d.rearLoad,transfer:d.transfer}};
const scrub=p=>{const d=p.dynamics;return {frontFlex:d.frontFlex,rearFlex:d.rearFlex,frontSlide:d.frontSlide,rearSlide:d.rearSlide}};
const force=p=>{const d=p.dynamics;return {front:{fx:d.frontFx,fy:d.frontFy,limit:d.frontLimit,slip:d.frontSlip,longSlip:d.frontLongSlip},rear:{fx:d.rearFx,fy:d.rearFy,limit:d.rearLimit,slip:d.rearSlip,longSlip:d.rearLongSlip},ax:d.ax,ay:d.ay}};
function capture(g){
 const p=g.player,d=p.dynamics,r=g.pass;
 return {ground:{vehicleID:p.variant,handling:g.handling,tick:r.ticks,motion:{v:p.v,vx:p.vx,x:p.x,s:p.s,yaw:p.yaw,heading:p.heading,slip:p.slip,longitudinal:d.longitudinal,lateral:d.lateral,frontWheel:d.frontWheel,rearWheel:d.rearWheel,yawRate:d.yawRate,recovering:!!d.recovering},assists:assist(p),drivetrain:drive(p),suspension:suspension(p),scrub:scrub(p),force:force(p)},
 history:{started:r.started,ticks:r.ticks,time:g.time,reverseHold:p.reverseHold??0,reverseSpeed:p.reverseSpeed??0,hits:g.hits,cooldown:g.cooldown,impactPeak:g.impactPeak,impact:p.impact,impactSpeed:p.impactSpeed,railGap:p.railGap??null},
 crest:{airborne:p.airborne,airY:p.airY,airV:p.airV,landings:p.landings},judge:{...g.judge},
 scoring:{chain:g.chain,comboTime:g.comboTime,grace:g.grace,entry:g.entry,links:g.links,direction:g.direction,multiplier:g.multiplier,drifting:g.drifting,points:g.points,score:g.score,bestChain:g.bestChain,switches:g.switches},
 pass:{event:r.event,direction:r.direction,ticks:r.ticks,started:r.started,finished:r.finished,invalid:r.invalid,lead:r.lead},
 observation:{station:p.s,hits:g.hits,rejoin:!!g.judge.rejoin,lockout:!!g.judge.lockout,curvature:g.curvature,alive:p.alive}};
}
await mkdir(output,{recursive:false});
const base={schema:1,sourceRevision:REV,sourceTree:TREE,sourceCommitTree:git('rev-parse',REV+'^{tree}'),ruleset,stepSeconds,pins,stockVehicle:31,geometrySHA256:H(geometryRaw),actualSourceTwin:true,productActivation:false};
const manifest={...base,generatorSHA256:H(await readFile(new URL(import.meta.url))),cases:[],negatives:null};
async function save(name,value){const bytes=Buffer.from(JSON.stringify(value)+'\n');await writeFile(join(output,name),bytes,{flag:'wx'});return {file:name,bytes:bytes.length,sha256:H(bytes)};}
async function probe(index,event,kind,pulse=0){
 const g=makeGame(index,event),twin=makeGame(index,event),initial=capture(g),steps=[];assert.deepEqual(initial,capture(twin));
 let pulseStart=null,firstHit=null,firstInvalid=null,air=0,maxSlip=0;const digest=createHash('sha256');
 for(let i=1;i<=43201&&!g.pass.finished;i++){
 const raw=command(g,i,kind);if(pulse){if(pulseStart===null&&g.player.s>=1190)pulseStart=i;if(pulseStart!==null&&i<pulseStart+pulse)raw.steer=pulseSteer;}
 assert(activatePass(g,raw));assert(activatePass(twin,raw));
 const consumed={...passCommand(g,{...raw})},consumedTwin={...passCommand(twin,{...raw})};assert.deepEqual(consumed,consumedTwin);
 g.step(stepSeconds,consumed);stepPass(g);twin.step(stepSeconds,consumedTwin);stepPass(twin);
 const expected=capture(g);assert.deepEqual(expected,capture(twin));assert.deepEqual(g.player,twin.player);
 assert.equal(expected.history.ticks,i);assert.equal(expected.pass.event,event);assert.equal(expected.ground.vehicleID,31);
 if(g.pass.invalid&&firstInvalid===null)firstInvalid=i;if(g.hits&&firstHit===null)firstHit=i;air+=!!g.player.airborne;maxSlip=Math.max(maxSlip,Math.abs(g.player.slip));
 digest.update(JSON.stringify([consumed.steer,consumed.throttle,consumed.brake,consumed.handbrake,consumed.nitro,g.player.s,g.player.x,g.player.v,g.player.slip,g.hits,g.score,g.bestChain,g.judge.rejoin,g.judge.lockout]));
 steps.push({rawCommand:raw,command:consumed,expected,world:g.course.point(g.player.s,g.player.x,{})});
 }
 assert(g.pass.finished&&!g.pass.invalid);assert.equal(air,0);
 const json=event==='attack'?encodePass(g,{paint:0,rim:0,stripe:false}):null;
 if(event==='attack')assert(json);
 const replay=json?passCheck(json,1,index).flush():null,penalized=g.pass.ticks+240*g.hits;
 if(json)assert.equal(replay,penalized);
 const id='route'+index+'-'+event+'-'+kind+(pulse?'-pulse'+pulse:'');
 const summary={id,index,event,kind,pulse,pulseSteer:pulse?pulseSteer:null,pulseStart,firstHit,firstInvalid,station:g.player.s,hits:g.hits,ticks:g.pass.ticks,finished:g.pass.finished,invalid:g.pass.invalid,air,maxSlip,score:g.score,bestChain:g.bestChain,penalizedTicks:penalized,timeLabel:formatTime(penalized),rawTimeLabel:formatTime(g.pass.ticks),sourceReplayTicks:replay,tapeSHA256:json?H(json):null,numericalTapeSHA256:digest.digest('hex')};
 const route={id:g.course.id,sourceMountainID:sourceGeometry.route.id,index,layout:g.course.layout,direction:g.course.direction,length:g.course.length,version:g.course.version,halfWidth:g.course.halfWidth};
 const artifact=await save(id+'.json',{...base,route,initial,steps,summary});
 let tape=null;if(json){const file=id+'.attack.json';const bytes=Buffer.from(json);await writeFile(join(output,file),bytes,{flag:'wx'});tape={file,bytes:bytes.length,sha256:H(bytes)}}
 manifest.cases.push({...summary,artifact,tape});console.log(JSON.stringify({...summary,artifact,tape}));
}
for(const index of [routeIndex]) {
 await probe(index,'attack','clean');await probe(index,'slide','drift');await probe(index,'attack','drift');
}
await probe(routeIndex,'attack','clean',railPulse);
assert.deepEqual(manifest.cases.map(x=>x.ticks),[11981, 12299, 12300, 12041]);assert.deepEqual(manifest.cases.map(x=>x.hits),[0, 0, 0, 1]);
// Original activation boundary: raw command triggers activation BEFORE quantization.
const start=makeGame(routeIndex,'attack'),activation=[];
for(const throttle of [0,.01,.010001]){
 const raw={steer:0,throttle,brake:0,handbrake:0,nitro:false},activated=activatePass(start,raw);let consumed=null;
 if(activated){consumed={...passCommand(start,raw)};start.step(stepSeconds,consumed);stepPass(start)}
 activation.push({raw,activated,consumed,expected:capture(start)});
}
assert(!activation[0].activated&&!activation[1].activated&&activation[2].activated);assert.equal(activation[2].consumed.throttle,3/255);
const timeout=makeGame(routeIndex,'attack'),waitCommand={steer:0,throttle:0,brake:1,handbrake:0,nitro:false},timeoutStates=[];
assert(activatePass(timeout,{...waitCommand,throttle:.010001}));
for(let i=1;i<=43201;i++){
 const c={...passCommand(timeout,i===1?{...waitCommand,throttle:.010001}:waitCommand)};timeout.step(stepSeconds,c);stepPass(timeout);
 if([1,43199,43200,43201].includes(i))timeoutStates.push({tick:i,expected:capture(timeout)});
}
assert.equal(timeoutStates.at(-2).expected.pass.invalid,false);assert.equal(timeoutStates.at(-1).expected.pass.invalid,true);assert.equal(timeout.pass.finished,false);assert.equal(encodePass(timeout,{paint:0,rim:0,stripe:false}),'');
// Source early-geometry mismatch: layout-1 legacy tape does not carry index.
// Check with original physical replay across every other selected route.
const crossRoute=[];
for(const i of [routeIndex]){
 const json=await readFile(join(output,'route'+i+'-attack-clean.attack.json'),'utf8');
 for(let other=0;other<8;other++)if(i!==other){const result=passCheck(json,1,other).flush();assert.equal(result,null);crossRoute.push({recordedIndex:i,replayedIndex:other,result});}
}
const reverse=passCheck(await readFile(join(output,'route'+routeIndex+'-attack-clean.attack.json'),'utf8'),-1,routeIndex).flush();assert.equal(reverse,null);
const negatives={activation,timeoutStates,crossRoute,reverse,timeLabels:[0,1,119,120,121,7199,7200,7201,43200,43440].map(ticks=>({ticks,display:formatTime(ticks)}))};
manifest.negatives=await save('source-boundaries.json',{...base,...negatives});
const receipt=await save('MANIFEST.json',manifest);console.log('ORIGINAL_TRIALS_MANIFEST',JSON.stringify(receipt));
