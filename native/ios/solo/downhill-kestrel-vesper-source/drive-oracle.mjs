// Frozen original source drive, not a reconstruction from native output.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [source,output,repo]=process.argv.slice(2,5).map(p=>resolve(p));
const scenario=process.argv[5]??"clean";assert(["clean","tight-rail","high-speed-no-flight","high-speed-conservative"].includes(scenario));
const index=Number(process.argv[6]); assert([9,10].includes(index));const name=index===9?"Kestrel":"Vesper"; const receiptBytes=await readFile(join(source,'source-receipt.json'));
assert.equal(createHash('sha256').update(await readFile(join(source,'centerline.bin'))).digest('hex'),JSON.parse(receiptBytes).tableSHA256);
const sourceReceipt=JSON.parse(receiptBytes);
assert.equal(sourceReceipt.sourceRevision,'2bb35b1ea71b80acae63d5effbf8e616adc08274');
assert.equal(sourceReceipt.sourceTree,'bdbde5d7dbbece7035d350a02891de8e59e17daf');
assert.equal(sourceReceipt.route.id,'ridge'+index);assert.equal(sourceReceipt.route.index,index);
const load=f=>import(pathToFileURL(join(repo,'src',f)).href);
const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{ruleset,stepSeconds},{getSetup},{tougeCourse}]=await Promise.all([
  load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('physics/profiles.js'),load('touge-track.js')]);
assert.equal(ruleset,'3.1.1.1.2.1.2-air2-zxc2-tune2-drive3-end2-support2-sport2-contact2-body2-crest2-pivot2-taxi2-rejoin2-catch3');
assert.equal(stepSeconds,1/120);
const course=tougeCourse(1,index);
assert.deepEqual([course.index,course.direction,course.layout,course.version,course.length,course.halfWidth,course.banked,course.divided],[index,1,2,4,2400,6.4,false,false]);
function makeGame(){const g=new Drift(668,31);assert(startPass(g,'practice',1,{index,preset:'sport'}));setWeather(g,'clear');assert.deepEqual(g.setup,getSetup(31,null));assert.equal(g.surface.grip,1);assert.equal(g.handling,'sport');assert.equal(g.pass.ticks,0);return g;}
const assist=p=>({wheelAngle:p.dynamics.wheelAngle,steer:p.steer,boost:p.boost,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,tank:p.tank,empty:p.empty});
const drive=p=>{const d=p.dynamics;return {rpm:p.rpm,gear:p.gear,shift:p.shift,turbo:d.turbo,torque:d.torque,axleTorque:d.axleTorque,overrun:d.overrun}};
const suspension=p=>{const d=p.dynamics;return {roll:p.roll,rollRate:p.rollRate,pitch:p.pitch,pitchRate:p.pitchRate,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,airPitch:p.airPitch,deflection:d.deflection,heaveRate:d.heaveRate,touchSpeed:d.touchSpeed,airTime:d.airTime,flightAngle:d.flightAngle,flightRate:d.flightRate,bankRate:d.bankRate,endRate:d.endRate,wheelImpulse:d.wheelImpulse,preLanding:d.preLanding,landing:d.landing,gradeForce:d.gradeForce,support:d.support,frontLoad:d.frontLoad,rearLoad:d.rearLoad,transfer:d.transfer}};
const scrub=p=>{const d=p.dynamics;return {frontFlex:d.frontFlex,rearFlex:d.rearFlex,frontSlide:d.frontSlide,rearSlide:d.rearSlide}};
const force=p=>{const d=p.dynamics;return {front:{fx:d.frontFx,fy:d.frontFy,limit:d.frontLimit,slip:d.frontSlip,longSlip:d.frontLongSlip},rear:{fx:d.rearFx,fy:d.rearFy,limit:d.rearLimit,slip:d.rearSlip,longSlip:d.rearLongSlip},ax:d.ax,ay:d.ay}};
function capture(g){const p=g.player,d=p.dynamics,pass=g.pass;return {ground:{vehicleID:p.variant,handling:g.handling,tick:pass.ticks,motion:{v:p.v,vx:p.vx,x:p.x,s:p.s,yaw:p.yaw,heading:p.heading,slip:p.slip,longitudinal:d.longitudinal,lateral:d.lateral,frontWheel:d.frontWheel,rearWheel:d.rearWheel,yawRate:d.yawRate,recovering:!!d.recovering},assists:assist(p),drivetrain:drive(p),suspension:suspension(p),scrub:scrub(p),force:force(p)},history:{started:pass.started,ticks:pass.ticks,time:g.time,reverseHold:p.reverseHold??0,reverseSpeed:p.reverseSpeed??0,hits:g.hits,cooldown:g.cooldown,impactPeak:g.impactPeak,impact:p.impact,impactSpeed:p.impactSpeed,railGap:p.railGap??null},crest:{airborne:p.airborne,airY:p.airY,airV:p.airV,landings:p.landings}}}
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function command(g,n){const p=g.player,s=p.s,v=Math.max(9,p.v),c=course.curvature(s+5),ahead=Math.max(Math.abs(c),Math.abs(course.curvature(s+15)),Math.abs(course.curvature(s+30)));const rate=(c*v*v-1.6*p.x-2.85*p.vx)/v,angle=rate*(g.setup.wheelbase/v+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip,rack=g.setup.lock*.86*(1-.91*v*v/(135+v*v));const conservative=scenario==="high-speed-conservative",high=scenario==="high-speed-no-flight"||conservative,target=Math.min(conservative?40:high?48:28,Math.sqrt((conservative?15:high?22:7.5)/Math.max(.010,ahead)));return {steer:s<(index===9?64:84)?0:clamp(angle/rack,-1,1),throttle:clamp(.12+.4*(target-p.v),0,1),brake:clamp(.3*(p.v-target-.5),0,.65),handbrake:0,nitro:high&&Math.abs(c)<.005&&p.v<target&&Math.abs(p.x)<2}}
const g=makeGame(),twin=makeGame(),initial=capture(g),steps=[];let takeoffs=0,landings=0,rolled=0,endOver=0,contactTicks=0,wasAir=false,firstSeam=null,pulseStart=null,firstFlight=null,firstHit=null,maxSpeed=0,maxLocalCrestDemand=0,firstRail=null;
for(let n=0;n<30000;n++){
  const cmd=command(g,n);
  if(scenario==="tight-rail"){if(pulseStart===null&&g.player.s>=1940)pulseStart=n;if(pulseStart!==null&&n<pulseStart+200)cmd.steer=-1;}
  const before=capture(g);assert(activatePass(g,cmd));assert(activatePass(twin,cmd));
  g.step(stepSeconds,passCommand(g,cmd));stepPass(g);twin.step(stepSeconds,passCommand(twin,cmd));stepPass(twin);
  const expected=capture(g);assert.deepEqual(expected,capture(twin));assert.deepEqual(g.player,twin.player);assert.deepEqual(g.judge,twin.judge);assert.equal(g.score,twin.score);
  assert.equal(expected.history.ticks,before.history.ticks+1);assert.equal(expected.history.time,before.history.time+stepSeconds);
  assert.equal(expected.ground.vehicleID,31);assert.equal(g.course.index,index);
  if(expected.crest.airborne&&!wasAir){takeoffs++;firstFlight??={tick:expected.history.ticks,station:expected.ground.motion.s}}if(!expected.crest.airborne&&wasAir)landings++;wasAir=expected.crest.airborne;if(expected.ground.suspension.tumbleRoll!==0)rolled++;if(expected.ground.suspension.tumblePitch!==0)endOver++;if(expected.history.railGap===0)contactTicks++;if(expected.history.hits)firstHit??=expected.history.ticks;maxSpeed=Math.max(maxSpeed,expected.ground.motion.v);maxLocalCrestDemand=Math.max(maxLocalCrestDemand,-course.vertical(before.ground.motion.s)*expected.ground.motion.v**2);if(expected.history.railGap===0)firstRail??={tick:expected.history.ticks,station:expected.ground.motion.s,previousX:before.ground.motion.x,afterX:expected.ground.motion.x,previousYaw:before.ground.motion.yaw,afterYaw:expected.ground.motion.yaw,previousGap:before.history.railGap,impact:expected.history.impact};
  if(firstSeam===null&&expected.ground.motion.s>=2400)firstSeam={tick:expected.history.ticks,station:expected.ground.motion.s};
  steps.push({command:cmd,expected,world:course.point(g.player.s,g.player.x,{})});
  if(g.player.s>=2500)break;
}
assert(g.player.s>=2500,'actual source did not complete the extended road: '+JSON.stringify({station:g.player.s,speed:g.player.v,hits:g.hits,ticks:g.pass.ticks,x:g.player.x,yaw:g.player.yaw,takeoffs,landings}));assert(firstSeam);assert.equal(takeoffs,landings);assert.equal(g.pass.event,'practice');assert.equal(g.pass.finished,false);if(scenario==='high-speed-no-flight'||scenario==='high-speed-conservative'){assert.equal(takeoffs,0);assert.equal(rolled,0);assert.equal(endOver,0);assert(maxSpeed>(scenario==="high-speed-conservative"?38:46));assert(g.hits>0)}else{assert.equal(takeoffs,0);assert.equal(rolled,0);assert.equal(endOver,0);if(scenario==='tight-rail')assert(g.hits>0);else assert.equal(g.hits,0)}
const result={schema:1,sourceRevision:sourceReceipt.sourceRevision,sourceTree:sourceReceipt.sourceTree,ruleset,route:{id:'ridge'+index,index,layout:2,direction:1},initial,steps,summary:{scenario,ticks:g.pass.ticks,station:g.player.s,hits:g.hits,takeoffs,landings,rolled,endOver,contactTicks,firstFlight,firstHit,firstRail,pulseStart,maxSpeed,firstSeam,flightEnvelope:{minSourceVertical:Math.min(...Array.from({length:4801},(_,i)=>course.vertical(i*.5))),maxObservedSpeed:maxSpeed,maxLocalDepartureVerticalTimesObservedPostStepSpeedSquared:maxLocalCrestDemand,minRequiredSpeed:Math.sqrt(1.08*9.81/(-Math.min(...Array.from({length:4801},(_,i)=>course.vertical(i*.5))))),actualAirborne:false},actualSourceTwin:true,productActivation:false}};
const bytes=Buffer.from(JSON.stringify(result)+'\n');await writeFile(output,bytes,{flag:'wx'});
console.log(name.toUpperCase()+'_ORIGINAL_FULL_DRIVE_PASS',JSON.stringify({...result.summary,sha256:createHash('sha256').update(bytes).digest('hex')}));
