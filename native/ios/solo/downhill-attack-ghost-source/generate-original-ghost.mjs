#!/usr/bin/env node
// Original source only, no native output and no repository mutations.
// node generate-original-ghost.mjs PINNED_REPO ORIGINAL_TRIAL_FIXTURES FRESH_OUTPUT_JSON
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const [repo,fixtures,output]=process.argv.slice(2).map(p=>resolve(p));assert(repo&&fixtures&&output);
const REV='2bb35b1ea71b80acae63d5effbf8e616adc08274',TREE='bdbde5d7dbbece7035d350a02891de8e59e17daf';
const H=b=>createHash('sha256').update(b).digest('hex');
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse',REV+':src'),TREE);git('diff','--quiet',REV,'--','src');assert.equal(git('ls-files','--others','--exclude-standard','--','src'),'');
const pins={},source={};for(const file of ['drift.js','touge-run.js','touge-ui.js','touge-track.js','main.js','world.js','visibility.js','steering-pose.js','visual-grace.js','online-pause.js','leader-car.js','paint.js','drive-readouts.js','surface.js']){
 source[file]=(await readFile(join(repo,'src',file))).toString();pins[file]=H(source[file]);
}
const load=f=>import(pathToFileURL(join(repo,'src',f)).href);
const [{Drift},{startPass,activatePass,passCommand,stepPass,decodePass,passCheck,tougeKey,formatTime},{selectPass,mountainRibbon},{stepSeconds,ruleset},{SteeringPose},{damageFlicker},{ghostCoverage},{paintOf}]=await Promise.all([
 load('drift.js'),load('touge-run.js'),load('touge-track.js'),load('physics/version.js'),load('steering-pose.js'),load('visual-grace.js'),load('online-pause.js'),load('paint.js')]);
assert.equal(stepSeconds,1/120);
const priorBytes=await readFile(join(fixtures,'MANIFEST.json'));assert.equal(H(priorBytes),'80ee91b720725f9234c69cd9b5d845c72bde610d29b574888132fd775f094786');
const prior=JSON.parse(priorBytes);assert.equal(prior.sourceRevision,REV);
const loadFixture=async id=>{const c=prior.cases.find(x=>x.id===id);assert(c?.tape);const bytes=await readFile(join(fixtures,c.tape.file));assert.equal(H(bytes),c.tape.sha256);return {case:c,json:bytes.toString()}};
const priorState=async c=>{const bytes=await readFile(join(fixtures,c.artifact.file));assert.equal(H(bytes),c.artifact.sha256);return JSON.parse(bytes)};
const copyCommand=(bytes,i)=>({steer:(bytes[i*5]-127)/127,throttle:bytes[i*5+1]/255,brake:bytes[i*5+2]/255,handbrake:bytes[i*5+3]/255,nitro:!!bytes[i*5+4]});
const tapeBytes=json=>Buffer.from(JSON.parse(json).inputs,'base64');
const raw=(g)=>{const p=g.player,d=p.dynamics,j=g.judge;return {s:p.s,x:p.x,v:p.v,vx:p.vx,yaw:p.yaw,heading:p.heading,slip:p.slip,roll:p.roll,pitch:p.pitch,airY:p.airY,airPitch:p.airPitch,airV:p.airV,airborne:p.airborne,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,deflection:d.deflection,wheelAngle:d.wheelAngle,frontWheel:d.frontWheel,rearWheel:d.rearWheel,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,alive:p.alive,gear:p.gear,rpm:p.rpm,hits:g.hits,cooldown:g.cooldown,impact:p.impact,score:g.score,bestChain:g.bestChain,lockout:j.lockout,rejoin:j.rejoin,curvature:g.curvature,recovering:!!d.recovering}};
const priorRaw=e=>{const q=e.ground,m=q.motion,s=q.suspension,a=q.assists,h=e.history,c=e.crest;return {s:m.s,x:m.x,v:m.v,vx:m.vx,yaw:m.yaw,heading:m.heading,slip:m.slip,roll:s.roll,pitch:s.pitch,airY:c.airY,airPitch:s.airPitch,airV:c.airV,airborne:c.airborne,tumbleRoll:s.tumbleRoll,tumblePitch:s.tumblePitch,deflection:s.deflection,wheelAngle:a.wheelAngle,frontWheel:m.frontWheel,rearWheel:m.rearWheel,brake:a.brake,handbrake:a.handbrake,nitro:a.nitro,alive:e.observation.alive,gear:q.drivetrain.gear,rpm:q.drivetrain.rpm,hits:h.hits,cooldown:h.cooldown,impact:h.impact,score:e.scoring.score,bestChain:e.scoring.bestChain,lockout:e.judge.lockout,rejoin:e.judge.rejoin,curvature:e.observation.curvature,recovering:m.recovering}};
const exact=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
function newRace(index,event='attack',ticket=null){selectPass(index);const g=new Drift(668,31);assert(startPass(g,event,1,{},ticket));return g;}
function move(g,c){assert(activatePass(g,c));g.step(stepSeconds,passCommand(g,{...c}));stepPass(g);}
// Execute the exact original pure presentation code (not a rewritten model).
// Minimal vector/mesh sinks capture model commands; they do not simulate GPU.
const opacityCode=source['visibility.js'].slice(source['visibility.js'].indexOf('export function opacityAt('),source['visibility.js'].indexOf('export function put(')).replace('export function','function');
const opacityAt=Function(opacityCode+'\nreturn opacityAt;')();
const world=source['world.js'];
const poseCode=world.slice(world.indexOf('  function pose(model,car,s,steering,low=0,high=1){'),world.indexOf('  const mount=new DriveCamera()'));assert(poseCode.startsWith('  function pose'));
const slotCode=world.slice(world.indexOf('      const car=driver.remote'),world.indexOf('      crests.draw(scene,1+i,slot.display'));
assert(slotCode.startsWith('      const car=driver.remote'));assert(slotCode.includes('if(!overlap&&!behind&&!damageFlicker(car,reduced))'));
const shadowCode=world.match(/      if\(echo\|\|driver\?\.away\)close\.userData\.shadow\.visible=false/)[0];
const noJetCode=world.match(/      const noJet=echo[^\n]+/)[0];
const slotDraw=Function('driver','slot','dt','resetRack','reduced','race','s','p','u','studio','arcade','fp','echo','opacityAt','visibility','bots','i','damageFlicker','ghostCoverage','pose',slotCode+'\n'+shadowCode+'\n'+noJetCode+'\nreturn {depth,dx,overlap,detail,noJet:!!noJet};');
const mkVector=()=>({x:0,y:0,z:0,set(x,y,z){this.x=x;this.y=y;this.z=z;return this},sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this}});
const vec=v=>[v.x,v.y,v.z];
function model(){
 const m={visible:false,position:mkVector(),children:[{position:{y:0}}],rotation:{set(...args){this.values=args}},userData:{coverage:{set(x,y){this.x=x;this.y=y}},shadow:{visible:false},drive(...args){m.drive=args}}};return m;
}
function renderer(cadence,reduced=false){
 // Actual mountainRibbon.at math depends only on source course/station;
 // dummy one-column template is never drawn or used for geometry.
 const ribbon=mountainRibbon(new Float32Array(5),1,1,true,false);
 const slot={rack:new SteeringPose(),model:model()},bots=[model()];
 const visibility={traffic:298,factor:.69};let first=true,frames=0;
 function draw(g,dt,back=false,traffic=298){
  const driver=g.ghost;if(!driver)return null;const p=g.player,s=p.s;
  visibility.traffic=traffic;
  const u={direction:{value:back?-1:1},shadowRange:{value:116}};
  ribbon.select(s,g.course,back);
  const pose=Function('facingBehind','visibility','opacityAt','at','tmp','u','paintedDeck','otherDeck','otherPlane','orbitalOrientation','chassisPose',poseCode+'\nreturn pose;')(back,visibility,opacityAt,ribbon.at,mkVector(),u,null,{}, {},()=>{throw Error('banked presentation outside fixture')},()=>{throw Error('tumble body outside fixture')});
  const decision=slotDraw(driver,slot,dt,first,reduced,g,s,p,u,false,false,false,true,opacityAt,visibility,bots,0,damageFlicker,ghostCoverage,pose);
  first=false;frames++;
  const m=slot.model,r=slot.rack;
  return {...decision,visible:m.visible,farVisible:bots[0].visible,shadow:m.userData.shadow.visible,
   coverage:m.visible?[m.userData.coverage.x,m.userData.coverage.y]:null,position:m.visible?vec(m.position):null,
   rotation:m.visible?m.rotation.values:null,childY:m.visible?m.children[0].position.y:null,
   drive:m.visible?m.drive:null,rack:{angle:r.angle,rate:r.rate,frontSpin:r.frontSpin,rearSpin:r.rearSpin,time:r.time}};
 }
 return {draw,cadence,get frames(){return frames}};
}
const cases=[];
async function probe(index,ghostID,localID,delay=0){
 const target=await loadFixture(ghostID),local=await loadFixture(localID),expected=await priorState(target.case);
 const job=passCheck(target.json,1,index);const best=job.flush();assert.equal(best,target.case.penalizedTicks);assert(job.replay);
 const g=newRace(index,'attack',job.replay),control=newRace(index);assert(g.ghost&&g.pass.target);assert(g.ghost.remote===g.pass.target.game.player);
 assert.equal(g.ghost.friend.nick,'Best run');assert.equal(g.ghost.rules.length,0);assert(!g.match);
 const ghostGame=g.pass.target.game,ghostBytes=tapeBytes(target.json),localBytes=tapeBytes(local.json);
 assert.equal(ghostBytes.length,5*target.case.ticks);assert.equal(localBytes.length,5*local.case.ticks);
 exact(raw(ghostGame),priorRaw(expected.initial));
 const r120=renderer(120),r60=renderer(60),r30=renderer(30);
 const start={ghost:raw(ghostGame),local:raw(g),view120:r120.draw(g,0),view60:r60.draw(g,0),view30:r30.draw(g,0)};
 assert(!start.view120.visible&&start.view120.overlap);
 for(const throttle of [0,.01]){assert(!activatePass(g,{throttle,nitro:false}));stepPass(g);assert.equal(g.pass.ticks,0)}
 assert.deepEqual(raw(ghostGame),start.ghost);
 const dig=createHash('sha256'),poses=[];let tick=0,sourceEqual=0,simultaneousFrameChecks=0,postTargetFrames=0,hidden120=0,shown120=0,overlap120=0,maxLead=-Infinity,minLead=Infinity,previousVisibility=null,hitBefore=0,localHitBefore=0,view60=null,view30=null;
 const expectedTick=n=>n===0?expected.initial:expected.steps[n-1].expected;
 while(!g.pass.finished){
  tick++;assert(tick<=local.case.ticks+delay+1);
  // Optional true accepted brake-only delay after a raw activating input.
  // This is an ordinary local-input scenario, not a forged target.
  let command=tick<=delay?{steer:0,throttle:tick===1?.010001:0,brake:1,handbrake:0,nitro:false}:copyCommand(localBytes,tick-delay-1);
  move(g,command);move(control,command);
  assert.deepEqual(g.player,control.player);assert.deepEqual(g.judge,control.judge);assert.equal(g.score,control.score);assert.equal(g.hits,control.hits);assert.equal(g.pass.ticks,control.pass.ticks);
  assert.equal(g.pass.finished,control.pass.finished);assert.equal(g.pass.invalid,control.pass.invalid);assert(g.ghost&&g.pass.target);
  const consumed=Math.min(tick,target.case.ticks);exact(raw(ghostGame),priorRaw(expectedTick(consumed)));sourceEqual++;
  assert.equal(g.pass.lead,g.player.s-ghostGame.player.s);assert(g.ghost.remote===ghostGame.player);
  if(tick>target.case.ticks)postTargetFrames++;maxLead=Math.max(maxLead,g.pass.lead);minLead=Math.min(minLead,g.pass.lead);
  const view120=r120.draw(g,1/120);
  if(tick%2===0){view60=r60.draw(g,1/60);assert.equal(view120.visible,view60.visible);exact(view120.position,view60.position);exact(view120.rotation,view60.rotation);simultaneousFrameChecks++}else view60=null;
  if(tick%4===0){view30=r30.draw(g,1/30);assert.equal(view120.visible,view30.visible);exact(view120.position,view30.position);exact(view120.rotation,view30.rotation);simultaneousFrameChecks++}else view30=null;
  assert(!view120.farVisible&&!view120.shadow&&view120.noJet);
  hidden120+=!view120.visible;shown120+=view120.visible;overlap120+=view120.overlap;
  const row={tick,consumed,lead:g.pass.lead,ghost:raw(ghostGame),local:raw(g),view120,view60,view30};
  dig.update(JSON.stringify(row)+'\n');
  if(tick<=12||tick%120===0||Math.abs(tick-target.case.ticks)<=3||g.pass.finished||view120.visible!==previousVisibility||ghostGame.hits!==hitBefore||g.hits!==localHitBefore)poses.push(row);
  previousVisibility=view120.visible;hitBefore=ghostGame.hits;localHitBefore=g.hits;
 }
 if(!delay){assert.equal(tick,local.case.ticks);assert(!g.pass.invalid)}
 const end=raw(ghostGame),endLocal=raw(g),endLead=g.pass.lead,endTick=g.pass.ticks;
 // Repeated presentation and stray stepPass calls after local finish cannot
 // advance target or local tick; actual app stops invoking physics at result.
 const extra=r120.draw(g,0);stepPass(g);stepPass(g);exact(raw(ghostGame),end);exact(raw(g),endLocal);assert.equal(g.pass.ticks,endTick);assert.equal(g.pass.lead,endLead);
 const retry=newRace(index,'attack',job.replay);assert(retry.ghost&&retry.pass.target.game!==ghostGame);exact(raw(retry.pass.target.game),start.ghost);
 move(retry,copyCommand(localBytes,0));exact(raw(retry.pass.target.game),priorRaw(expectedTick(1)));exact(raw(ghostGame),end);
 const result={index,ghostID,localID,delay,recordSHA256:target.case.tape.sha256,localSHA256:local.case.tape.sha256,verifiedBestTicks:best,verifiedBestLabel:formatTime(best),targetRawTicks:target.case.ticks,targetRawLabel:formatTime(target.case.ticks),targetHits:target.case.hits,localTicks:tick,sourceEqual,simultaneousFrameChecks,postTargetFrames,hidden120,shown120,overlap120,minLead,maxLead,endLead,endGhostTicks:Math.min(tick,target.case.ticks),endGhost:end,endLocal,retryIndependent:true,start,postLocalFinishRender:extra,poses,fullSequenceSHA256:dig.digest('hex')};
 cases.push(result);console.log(JSON.stringify({...result,start:undefined,poses:poses.length,endGhost:undefined,endLocal:undefined,postLocalFinishRender:undefined}));
}
for(let index=0;index<5;index++)await probe(index,'route'+index+'-attack-clean','route'+index+'-attack-drift');
await probe(4,'route4-attack-clean-pulse65','route4-attack-drift');
await probe(4,'route4-attack-clean-pulse100','route4-attack-clean');
// Scoped admission/verification and invalid source cases from the actual JS.
const a=await loadFixture('route0-attack-clean'),b=await loadFixture('route4-attack-clean');
let steps=0;const actualStep=Drift.prototype.step;Drift.prototype.step=function(...args){steps++;return actualStep.apply(this,args)};
let admission;
try{
 const job=passCheck(a.json,1,0);assert.equal(job.flush(),a.case.penalizedTicks);const proof=job.replay;
 const other=passCheck(b.json,1,4);assert.equal(other.flush(),b.case.penalizedTicks);
 steps=0;const valid=newRace(0,'attack',proof);assert(valid.ghost);assert.equal(steps,0);
 const wrongRoute=newRace(1,'attack',proof),wrongObjective=newRace(0,'slide',proof),fake=newRace(0,'attack',{});
 selectPass(0);const uphill=new Drift(668,31);assert(startPass(uphill,'attack',-1,{},proof));
 for(const q of [wrongRoute,wrongObjective,fake,uphill])assert(!q.ghost&&!q.pass.target);
 assert.equal(steps,0);
 let yielded=0,active=true;const cancelled=passCheck(a.json+' ',1,0);
 // Freeze only the verifier's optional wall-budget during this negative
 // (exact original 512-tick cap remains). No physical clock is mocked.
 const perf=Object.getOwnPropertyDescriptor(globalThis,'performance');let canceledTime;
 try{Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>0}});canceledTime=await cancelled.read(()=>active,async()=>{if(++yielded===2)active=false});}
 finally{Object.defineProperty(globalThis,'performance',perf)}
 assert.equal(canceledTime,null);assert.equal(cancelled.replay,null);const cancelSteps=steps;assert.equal(cancelSteps,512);
 const cancelRace=newRace(0,'attack',cancelled.replay);assert(!cancelRace.ghost);
 const badJSON=JSON.stringify({...JSON.parse(a.json),hits:1});const bad=passCheck(badJSON,1,0);assert.equal(bad.flush(),null);assert.equal(bad.replay,null);
 const foreignString=newRace(4,'attack',a.json);assert(!foreignString.ghost);
 // Fault-injection only: an admitted replay diverges at its final step.
 const broken=newRace(0,'attack',proof);const t=broken.pass.target;
 broken.pass.started=true;broken.pass.ticks=t.ticks-1;t.game.step=()=>{};t.game.player.s=0;stepPass(broken);
 assert(!broken.ghost&&!broken.pass.target&&broken.pass.lead===null);
 admission={valid,wrongRoute,wrongObjective,fake,uphill,cancelRace,foreignString,broken};admission={valid:!!valid.ghost,launchPhysicsSteps:0,wrongRoute:!!wrongRoute.ghost,wrongObjective:!!wrongObjective.ghost,fakeTicket:!!fake.ghost,wrongDirection:!!uphill.ghost,canceled:!!cancelRace.ghost,cancelSteps,canceledTime,malformedHitsAccepted:bad.replay!==null,foreignString:!!foreignString.ghost,syntheticFinalDivergenceDiscards:!broken.ghost&&broken.pass.lead===null,legacyStorageKeys:Array.from({length:5},(_,i)=>tougeKey('attack',1,i))};
}finally{Drift.prototype.step=actualStep}
// Synthetic boundary geometry only, not presented as a driven pose. Execute
// real source slot/pose with exact thresholds on a valid fresh ghost object.
const ticket=passCheck(a.json,1,0);assert.equal(ticket.flush(),a.case.penalizedTicks);
const g=newRace(0,'attack',ticket.replay);const p=g.player,q=g.ghost.remote;
const boundaries=[];
for(const [id,d,x,y,back,traffic,alive] of [
 ['same',0,0,0,false,298,true],['overlap-depth-inside',4.399999,0,0,false,298,true],['overlap-depth-edge',4.4,0,0,false,298,true],
 ['overlap-lane-inside',0,1.899999,0,false,298,true],['overlap-lane-edge',0,1.9,0,false,298,true],
 ['overlap-air-inside',0,0,1.199999,false,298,true],['overlap-air-edge',0,0,1.2,false,298,true],
 ['behind-edge',-15,0,0,false,298,true],['behind-out',-15.000001,0,0,false,298,true],
 ['rear-flip-edge',15,0,0,true,298,true],['rear-flip-out',15.000001,0,0,true,298,true],
 ['range-fade',250,0,0,false,298,true],['range-edge',298,0,0,false,298,true],['range-past',299,0,0,false,298,true],
 ['dead',10,0,0,false,298,false]
]){
 Object.assign(q,{s:p.s+d,x:p.x+x,airY:p.airY+y,alive});const view=renderer(120).draw(g,0,back,traffic);
 boundaries.push({id,d,x,y,back,traffic,alive,view});
}
const result={schema:1,sourceRevision:REV,sourceTree:TREE,ruleset,originalTrialManifestSHA256:H(priorBytes),generatorSHA256:H(await readFile(new URL(import.meta.url))),pins,sourceFragmentsSHA256:{opacity:H(opacityCode),pose:H(poseCode),slot:H(slotCode),shadow:H(shadowCode),noJet:H(noJetCode)},notes:['Actual JS game, tape verification, ghost execution, rack and mountainRibbon placement.','World draw source function bodies executed with value-capturing vector/mesh sinks; no WebGL, GPU, actual camera, alpha raster or live phone proof.','Pose samples subset; every tick independently compared to frozen original prior trial fields, with digest over all output rows.','Visibility boundary and final divergence cases deliberately synthetic, not driven states.'],admission,boundaries,cases};
const bytes=Buffer.from(JSON.stringify(result)+'\n');await writeFile(output,bytes,{flag:'wx'});
console.log('ORIGINAL_GHOST_ORACLE',JSON.stringify({file:output,bytes:bytes.length,sha256:H(bytes),runs:cases.length,sourceTicks:cases.reduce((a,b)=>a+b.sourceEqual,0),visualSharedFrames:cases.reduce((a,b)=>a+b.simultaneousFrameChecks,0),samples:cases.reduce((a,b)=>a+b.poses.length,0),admission,boundaryCount:boundaries.length}));
