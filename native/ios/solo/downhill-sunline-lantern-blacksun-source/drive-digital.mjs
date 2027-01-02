// Frozen original source drive, not a reconstruction from native output.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [source,output]=process.argv.slice(2,4).map(p=>resolve(p));
const scenario=process.argv[4]??"clean";assert(["clean","tight-rail","high-speed"].includes(scenario));
const index=Number(process.argv[5]),routeSpecs={11:{slug:'sunline',width:8.9,cap:28,high:47,pulse:200},12:{slug:'lantern-rest',width:6.4,cap:28,high:44,pulse:155},13:{slug:'black-sun',width:5.3,cap:26,high:40,pulse:120}},spec=routeSpecs[index];assert(spec)
const probe=process.argv.includes('--probe');
assert.equal(process.version,'v24.24.0')
const receiptBytes=await readFile(join(source,'source-receipt.json'));
assert.equal(createHash('sha256').update(await readFile(join(source,'centerline.bin'))).digest('hex'),JSON.parse(receiptBytes).tableSHA256);
const sourceReceipt=JSON.parse(receiptBytes);
assert.equal(sourceReceipt.sourceRevision,'2bb35b1ea71b80acae63d5effbf8e616adc08274');
assert.equal(sourceReceipt.sourceTree,'bdbde5d7dbbece7035d350a02891de8e59e17daf');
assert.equal(sourceReceipt.route.id,'ridge'+index);assert.equal(sourceReceipt.route.index,index);
const receiptPins={11:'3834a54ba99e9837404de69695a69787dcbfce1c0359113cba4ca47cafc0370b',12:'42547eb80baea10fe8bc037479f3897ff3f81c83a89742a7c766e4666d5cd78e',13:'593a9402dbfc28632aa951ec48f01d3cfe202ed2f88b1660015f7039f057362d'};assert.equal(createHash('sha256').update(receiptBytes).digest('hex'),receiptPins[index]);
const load=f=>import(pathToFileURL(join(source,'source','src',f)).href);
const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{ruleset,stepSeconds},{getSetup},{tougeCourse}]=await Promise.all([
  load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('physics/profiles.js'),load('touge-track.js')]);
assert.equal(ruleset,'3.1.1.1.2.1.2-air2-zxc2-tune2-drive3-end2-support2-sport2-contact2-body2-crest2-pivot2-taxi2-rejoin2-catch3');
assert.equal(stepSeconds,1/120);
const course=tougeCourse(1,index);
assert.deepEqual([course.index,course.direction,course.layout,course.version,course.length,course.halfWidth,course.banked,course.divided],[index,1,2,4,2400,spec.width,false,false]);
function makeGame(){const g=new Drift(668,31);assert(startPass(g,'practice',1,{index,preset:'sport'}));setWeather(g,'clear');assert.deepEqual(g.setup,getSetup(31,null));assert.equal(g.surface.grip,1);assert.equal(g.handling,'sport');assert.equal(g.pass.ticks,0);return g;}
const assist=p=>({wheelAngle:p.dynamics.wheelAngle,steer:p.steer,boost:p.boost,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,tank:p.tank,empty:p.empty});
const drive=p=>{const d=p.dynamics;return {rpm:p.rpm,gear:p.gear,shift:p.shift,turbo:d.turbo,torque:d.torque,axleTorque:d.axleTorque,overrun:d.overrun}};
const suspension=p=>{const d=p.dynamics;return {roll:p.roll,rollRate:p.rollRate,pitch:p.pitch,pitchRate:p.pitchRate,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,airPitch:p.airPitch,deflection:d.deflection,heaveRate:d.heaveRate,touchSpeed:d.touchSpeed,airTime:d.airTime,flightAngle:d.flightAngle,flightRate:d.flightRate,bankRate:d.bankRate,endRate:d.endRate,wheelImpulse:d.wheelImpulse,preLanding:d.preLanding,landing:d.landing,gradeForce:d.gradeForce,support:d.support,frontLoad:d.frontLoad,rearLoad:d.rearLoad,transfer:d.transfer}};
const scrub=p=>{const d=p.dynamics;return {frontFlex:d.frontFlex,rearFlex:d.rearFlex,frontSlide:d.frontSlide,rearSlide:d.rearSlide}};
const force=p=>{const d=p.dynamics;return {front:{fx:d.frontFx,fy:d.frontFy,limit:d.frontLimit,slip:d.frontSlip,longSlip:d.frontLongSlip},rear:{fx:d.rearFx,fy:d.rearFy,limit:d.rearLimit,slip:d.rearSlip,longSlip:d.rearLongSlip},ax:d.ax,ay:d.ay}};
function capture(g){const p=g.player,d=p.dynamics,pass=g.pass;return {ground:{vehicleID:p.variant,handling:g.handling,tick:pass.ticks,motion:{v:p.v,vx:p.vx,x:p.x,s:p.s,yaw:p.yaw,heading:p.heading,slip:p.slip,longitudinal:d.longitudinal,lateral:d.lateral,frontWheel:d.frontWheel,rearWheel:d.rearWheel,yawRate:d.yawRate,recovering:!!d.recovering},assists:assist(p),drivetrain:drive(p),suspension:suspension(p),scrub:scrub(p),force:force(p)},history:{started:pass.started,ticks:pass.ticks,time:g.time,reverseHold:p.reverseHold??0,reverseSpeed:p.reverseSpeed??0,hits:g.hits,cooldown:g.cooldown,impactPeak:g.impactPeak,impact:p.impact,impactSpeed:p.impactSpeed,railGap:p.railGap??null},crest:{airborne:p.airborne,airY:p.airY,airV:p.airV,landings:p.landings}}}
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
// These are binary held-key commands, not analog steering/pedal injection.
let steerDebt=0,gasDebt=0,brakeDebt=0;
function command(g,n){
 const p=g.player,s=p.s,v=Math.max(9,p.v),c=course.curvature(s+5),ahead=Math.max(Math.abs(c),Math.abs(course.curvature(s+15)),Math.abs(course.curvature(s+30)));
 const rate=(c*v*v-1.6*p.x-2.85*p.vx)/v,angle=rate*(g.setup.wheelbase/v+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip,rack=g.setup.lock*.86*(1-.91*v*v/(135+v*v));
 const high=scenario==="high-speed",target=Math.min(high?spec.high:spec.cap,Math.sqrt((high?15:7.5)/Math.max(.010,ahead)));
 steerDebt+=clamp(angle/rack,-1,1);const steer=steerDebt>.5?1:steerDebt<-.5?-1:0;steerDebt-=steer;
 const thrott=clamp(.12+.4*(target-p.v),0,1),brak=clamp(.3*(p.v-target-.5),0,.65);
 gasDebt+=thrott;brakeDebt+=brak;const brake=brakeDebt>=.5?1:0;let throttle=gasDebt>=.5?1:0;if(brake)throttle=0;
 gasDebt-=throttle;brakeDebt-=brake;gasDebt=clamp(gasDebt,-1,1);brakeDebt=clamp(brakeDebt,-1,1);
 return {steer,throttle,brake,handbrake:0,nitro:high&&!brake&&Math.abs(c)<.005&&p.v<target&&Math.abs(p.x)<2};
}
const g=makeGame(),twin=makeGame(),initial=capture(g),steps=[];let takeoffs=0,landings=0,rolled=0,endOver=0,contactTicks=0,wasAir=false,firstSeam=null,pulseStart=null,firstFlight=null,firstHit=null,maxSpeed=0,maxLocalCrestDemand=0,firstRail=null,commandsSHA=createHash("sha256"),commands=[];
for(let n=0;n<30000;n++){
  const cmd=command(g,n);
  if(scenario==="tight-rail"){if(pulseStart===null&&g.player.s>=1940)pulseStart=n;if(pulseStart!==null&&n<pulseStart+spec.pulse){cmd.steer=-1;steerDebt=0;}}
  assert([-1,0,1].includes(cmd.steer)&&[0,1].includes(cmd.throttle)&&[0,1].includes(cmd.brake)&&!(cmd.throttle&&cmd.brake)&&cmd.handbrake===0&&typeof cmd.nitro==='boolean');const before=capture(g);const packed=[127+127*cmd.steer,255*cmd.throttle,255*cmd.brake,0,cmd.nitro?1:0];commandsSHA.update(Buffer.from(packed));commands.push(...packed);assert(activatePass(g,cmd));assert(activatePass(twin,cmd));
  g.step(stepSeconds,passCommand(g,cmd));stepPass(g);twin.step(stepSeconds,passCommand(twin,cmd));stepPass(twin);
  const expected=capture(g);assert.deepEqual(expected,capture(twin));assert.deepEqual(g.player,twin.player);assert.deepEqual(g.judge,twin.judge);assert.equal(g.score,twin.score);
  assert.equal(expected.history.ticks,before.history.ticks+1);assert.equal(expected.history.time,before.history.time+stepSeconds);
  assert.equal(expected.ground.vehicleID,31);assert.equal(g.course.index,index);
  if(expected.crest.airborne&&!wasAir){takeoffs++;firstFlight??={tick:expected.history.ticks,station:expected.ground.motion.s}}if(!expected.crest.airborne&&wasAir)landings++;wasAir=expected.crest.airborne;if(expected.ground.suspension.tumbleRoll!==0)rolled++;if(expected.ground.suspension.tumblePitch!==0)endOver++;if(expected.history.railGap===0)contactTicks++;if(expected.history.hits)firstHit??=expected.history.ticks;maxSpeed=Math.max(maxSpeed,expected.ground.motion.v);maxLocalCrestDemand=Math.max(maxLocalCrestDemand,-course.vertical(before.ground.motion.s)*expected.ground.motion.v**2);if(expected.history.railGap===0)firstRail??={tick:expected.history.ticks,station:expected.ground.motion.s,previousX:before.ground.motion.x,afterX:expected.ground.motion.x,previousYaw:before.ground.motion.yaw,afterYaw:expected.ground.motion.yaw,previousGap:before.history.railGap,impact:expected.history.impact};
  if(firstSeam===null&&expected.ground.motion.s>=2400)firstSeam={tick:expected.history.ticks,station:expected.ground.motion.s};
  if(!probe)steps.push({command:cmd,expected,world:course.point(g.player.s,g.player.x,{})});
  if(g.player.s>=2500)break;
}
const observed={scenario,index,ticks:g.pass.ticks,station:g.player.s,hits:g.hits,takeoffs,landings,rolled,endOver,contactTicks,firstFlight,firstHit,firstRail,maxSpeed,firstSeam,pulseStart,maxLocalCrestDemand,commandsSHA256:commandsSHA.digest('hex')};console.log('ORIGINAL_DIGITAL_OBSERVED',JSON.stringify(observed));
if(probe)process.exit(0);
// Frozen from independent calibration of the exact original fixed-step source before tape generation.
const expectedPlan={"11":{"clean":[11025,10589,0,0,null,"09331bd658d5121c4bfb2d918e66fb11f259e27ee003282105aa5fb8bdf12576"],"tight-rail":[11062,10626,1,98,8705,"370677c6edd70d1ac0d1322ed004e94b5ee0188d71b9add9aa8514f0a64af3f7"],"high-speed":[7923,7614,0,0,null,"e89c041bae962b1c161da337870036c21905772c59e06cf021c3fee7d03fd302"]},"12":{"clean":[11014,10579,0,0,null,"59c741c3f86f726473ad3e8f394f977b2aad0d1ad1b926cec2e31c9936b34686"],"tight-rail":[11029,10594,1,36,8695,"badaab4589327c818746bbd8415175cf9f652a8248d5cb6358e4e8ab2cd2aea6"],"high-speed":[7929,7620,2,57,3578,"e860bcc8af9b5cbc2a801d1526b01922a0b5ab2ebd293b7acd8532dae37da29a"]},"13":{"clean":[11740,11283,0,0,null,"0a96bc874fb828910149ef2c85a61d0bc2b78f43577b8f8e97dadf2dbf55b3c6"],"tight-rail":[11752,11295,1,30,9266,"4fd0e94b961f0a1dae082f4aa7990d35781ca1c924cc6d19e569f471dd77572f"],"high-speed":[8109,7801,4,449,1817,"88b22402df1bcd7a8ba170632e8312447fdbe7c644b382c384a765c01b0e59b5"]}};assert.deepEqual([observed.ticks,observed.firstSeam.tick,observed.hits,observed.contactTicks,observed.firstHit,observed.commandsSHA256],expectedPlan[index][scenario]);
assert(g.player.s>=2500,'actual source did not complete extended road');assert(firstSeam);assert.equal(g.pass.event,'practice');assert.equal(g.pass.finished,false);
assert.equal(takeoffs,0);assert.equal(landings,0);assert.equal(rolled,0);assert.equal(endOver,0);
if(scenario==='high-speed')assert(maxSpeed>spec.cap+8);
if(scenario==='tight-rail')assert(g.hits>0);
if(scenario==='clean')assert.equal(g.hits,0);
const result={schema:1,sourceRevision:sourceReceipt.sourceRevision,sourceTree:sourceReceipt.sourceTree,ruleset,route:{id:'ridge'+index,index,layout:2,direction:1},initial,steps,summary:{...observed,controlKind:"digital-held-keys",flightEnvelope:{minSourceVertical:Math.min(...Array.from({length:4801},(_,i)=>course.vertical(i*.5))),maxObservedSpeed:maxSpeed,minRequiredSpeed:Math.sqrt(1.08*9.81/(-Math.min(...Array.from({length:4801},(_,i)=>course.vertical(i*.5))))),actualAirborne:takeoffs>0},actualSourceTwin:true,productActivation:false}};
const bytes=Buffer.from(JSON.stringify(result)+'\n');await writeFile(output,bytes,{flag:'wx'});const commandBytes=Buffer.from(commands);assert.equal(createHash('sha256').update(commandBytes).digest('hex'),observed.commandsSHA256);await writeFile(output.replace(/\.json$/,'-commands.bin'),commandBytes,{flag:'wx'});
console.log(spec.slug.toUpperCase()+'_ORIGINAL_DIGITAL_FULL_DRIVE_PASS',JSON.stringify({...result.summary,sha256:createHash('sha256').update(bytes).digest('hex')}));
