// Frozen original source drive, not a reconstruction from native output.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [source,output]=process.argv.slice(2,4).map(p=>resolve(p));
const scenario=process.argv[4]??"clean";assert(["clean","tight-rail","high-speed-grounded","high-speed-ramp-air"].includes(scenario));
const index=16,spec={slug:'bassline-highway',width:12.4,cap:27,high:47,pulse:260};
const probe=process.argv.includes('--probe');
assert.equal(process.version,'v24.24.0')
const receiptBytes=await readFile(join(source,'source-receipt.json'));
assert.equal(createHash('sha256').update(await readFile(join(source,'centerline.bin'))).digest('hex'),JSON.parse(receiptBytes).tableSHA256);
const sourceReceipt=JSON.parse(receiptBytes);
assert.equal(sourceReceipt.sourceRevision,'2bb35b1ea71b80acae63d5effbf8e616adc08274');
assert.equal(sourceReceipt.sourceTree,'bdbde5d7dbbece7035d350a02891de8e59e17daf');
assert.equal(sourceReceipt.route.id,'ridge'+index);assert.equal(sourceReceipt.route.index,index);
const receiptPin='9fcdd69f6194661b20687984bf3376c7ddd57ffeba63f0fb2aec13c4d3a59a9d';assert.equal(createHash('sha256').update(receiptBytes).digest('hex'),receiptPin);
const rampBytes=await readFile(join(source,'ramp-oracle.json'));assert.equal(createHash('sha256').update(rampBytes).digest('hex'),'da0545b24c697d131a36d0fcfd6eed1c5387cede8237d0ae36bcfd0ca0a8ac89');const rampOracle=JSON.parse(rampBytes);
const load=f=>import(pathToFileURL(join(source,'source','src',f)).href);
const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{ruleset,stepSeconds},{getSetup},{tougeCourse}]=await Promise.all([
  load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('physics/profiles.js'),load('touge-track.js')]);
assert.equal(ruleset,'3.1.1.1.2.1.2-air2-zxc2-tune2-drive3-end2-support2-sport2-contact2-body2-crest2-pivot2-taxi2-rejoin2-catch3');
assert.equal(stepSeconds,1/120);
const course=tougeCourse(1,index);
assert.deepEqual([course.index,course.direction,course.layout,course.version,course.length,course.halfWidth,course.banked,course.divided],[index,1,2,4,2400,spec.width,false,false]);
function makeGame(){const g=new Drift(668,31);assert(startPass(g,'practice',1,{index,preset:'sport'}));setWeather(g,'clear');assert.deepEqual(g.setup,getSetup(31,null));assert.equal(g.surface.grip,1);assert.equal(g.handling,'sport');assert.equal(g.pass.ticks,0);assert.deepEqual(g.ramps,[]);return g;}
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
 const high=scenario.startsWith("high-speed"),phase=((s%2400)+2400)%2400,slowRamp=scenario==="high-speed-grounded"&&rampOracle.sourceRampRows.some(([center,radius])=>phase>=center-radius-115&&phase<=center+radius+35);
 const target=Math.min(high?spec.high:spec.cap,Math.sqrt((high?15:7.5)/Math.max(.010,ahead)),slowRamp?25.5:Infinity);
 steerDebt+=clamp(angle/rack,-1,1);const steer=steerDebt>.5?1:steerDebt<-.5?-1:0;steerDebt-=steer;
 const thrott=clamp(.12+.4*(target-p.v),0,1),brak=clamp(.3*(p.v-target-.5),0,.65);
 gasDebt+=thrott;brakeDebt+=brak;const brake=brakeDebt>=.5?1:0;let throttle=gasDebt>=.5?1:0;if(brake)throttle=0;
 gasDebt-=throttle;brakeDebt-=brake;gasDebt=clamp(gasDebt,-1,1);brakeDebt=clamp(brakeDebt,-1,1);
 return {steer,throttle,brake,handbrake:0,nitro:high&&!slowRamp&&!brake&&Math.abs(c)<.005&&p.v<target&&Math.abs(p.x)<2};
}
const g=makeGame(),twin=makeGame(),initial=capture(g),steps=[],events=[],flightIntervals=[];
let preRail=null,preRailCalls=0,flight=null,maxAirY=0,maxRoll=0,maxPitch=0;
const originalGuardrail=g.guardrail;
g.guardrail=function(...args){
  assert(this===g);preRailCalls++;
  const p=this.player,d=p.dynamics;
  preRail={fromX:args[0],s:p.s,x:p.x,v:p.v,vx:p.vx,yaw:p.yaw,heading:p.heading,slip:p.slip,airborne:p.airborne,airY:p.airY,airV:p.airV,airPitch:p.airPitch,airTime:d.airTime,landings:p.landings,support:d.support,frontLoad:d.frontLoad,rearLoad:d.rearLoad,heaveRate:d.heaveRate,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,flightAngle:d.flightAngle,flightRate:d.flightRate,bankRate:d.bankRate,wheelImpulse:d.wheelImpulse,preLanding:d.preLanding,touchSpeed:d.touchSpeed,slope:this.surface.slope,vertical:this.surface.vertical};
  return Reflect.apply(originalGuardrail,this,args)
};let takeoffs=0,landings=0,rolled=0,endOver=0,contactTicks=0,wasAir=false,firstSeam=null,pulseStart=null,firstFlight=null,firstHit=null,maxSpeed=0,maxLocalCrestDemand=0,firstRail=null,commandsSHA=createHash("sha256"),commands=[];
for(let n=0;n<30000;n++){
  const cmd=command(g,n);
  if(scenario==="tight-rail"){if(pulseStart===null&&g.player.s>=1940)pulseStart=n;if(pulseStart!==null&&n<pulseStart+spec.pulse){cmd.steer=-1;steerDebt=0;}}
  assert([-1,0,1].includes(cmd.steer)&&[0,1].includes(cmd.throttle)&&[0,1].includes(cmd.brake)&&!(cmd.throttle&&cmd.brake)&&cmd.handbrake===0&&typeof cmd.nitro==='boolean');const before=capture(g);const packed=[127+127*cmd.steer,255*cmd.throttle,255*cmd.brake,0,cmd.nitro?1:0];commandsSHA.update(Buffer.from(packed));commands.push(...packed);assert(activatePass(g,cmd));assert(activatePass(twin,cmd));
  preRail=null;preRailCalls=0;
  g.step(stepSeconds,passCommand(g,cmd));stepPass(g);twin.step(stepSeconds,passCommand(twin,cmd));stepPass(twin);
  assert(preRail&&preRailCalls===1);assert.deepEqual(g.ramps,[]);assert.deepEqual(twin.ramps,[]);
  assert.equal(preRail.slope,course.grade(before.ground.motion.s));assert.equal(preRail.vertical,course.vertical(before.ground.motion.s));
  assert.equal(preRail.fromX,before.ground.motion.x);
  const expected=capture(g);assert.deepEqual(expected,capture(twin));assert.deepEqual(g.player,twin.player);assert.deepEqual(g.judge,twin.judge);assert.equal(g.score,twin.score);
  assert.equal(expected.history.ticks,before.history.ticks+1);assert.equal(expected.history.time,before.history.time+stepSeconds);
  assert.equal(expected.ground.vehicleID,31);assert.equal(g.course.index,index);
  const tick=expected.history.ticks,departureStation=before.ground.motion.s,arrival=expected.ground.motion.s;
  const departure={station:departureStation,grade:preRail.slope,vertical:preRail.vertical,postWheelPreRailSpeed:preRail.v,support:preRail.support,normalAcceleration:preRail.vertical*preRail.v*preRail.v};
  const ramp=rampOracle.sourceRampRows.find(([center,radius])=>Math.abs(departureStation-center)<radius);
  if(expected.crest.airborne&&!wasAir){
    assert(preRail.airborne && preRail.v>19 && preRail.vertical*preRail.v*preRail.v<-1.08*9.81 && preRail.support<.3 && ramp,'actual original ramp lift predicate');
    takeoffs++;firstFlight??={tick,station:arrival};
    const event={kind:'takeoff',tick,rampCenter:ramp[0],departure,arrival,preRail,before,after:expected};
    events.push(event);flight={takeoffTick:tick,takeoffStation:arrival,rampCenter:ramp[0],peakAirY:expected.crest.airY,airTicks:0};
  }
  if(expected.crest.airborne){assert(flight);flight.airTicks++;flight.peakAirY=Math.max(flight.peakAirY,expected.crest.airY)}
  if(!expected.crest.airborne&&wasAir){assert(flight&&!preRail.airborne);assert.equal(expected.crest.airY,0);assert.equal(expected.crest.airV,0);
    landings++;const event={kind:'touchdown',tick,rampCenter:flight.rampCenter,departure,arrival,preRail,before,after:expected};
    events.push(event);flightIntervals.push({...flight,landingTick:tick,landingStation:arrival,landingPreLoad:preRail.preLanding,landingTouchSpeed:preRail.touchSpeed,landingCounter:expected.crest.landings});flight=null
  }wasAir=expected.crest.airborne;
  maxAirY=Math.max(maxAirY,expected.crest.airY);maxRoll=Math.max(maxRoll,Math.abs(expected.ground.suspension.tumbleRoll));maxPitch=Math.max(maxPitch,Math.abs(expected.ground.suspension.tumblePitch));if(expected.ground.suspension.tumbleRoll!==0)rolled++;if(expected.ground.suspension.tumblePitch!==0)endOver++;if(expected.history.railGap===0)contactTicks++;if(expected.history.hits)firstHit??=expected.history.ticks;maxSpeed=Math.max(maxSpeed,expected.ground.motion.v);maxLocalCrestDemand=Math.max(maxLocalCrestDemand,-preRail.vertical*preRail.v**2);if(expected.history.railGap===0)firstRail??={tick:expected.history.ticks,station:expected.ground.motion.s,previousX:before.ground.motion.x,afterX:expected.ground.motion.x,previousYaw:before.ground.motion.yaw,afterYaw:expected.ground.motion.yaw,previousGap:before.history.railGap,impact:expected.history.impact};
  if(firstSeam===null&&expected.ground.motion.s>=2400)firstSeam={tick:expected.history.ticks,station:expected.ground.motion.s};
  if(!probe)steps.push({command:cmd,expected,preRail,departure,world:course.point(g.player.s,g.player.x,{})});
  if(g.player.s>=2500)break;
}
const observed={scenario,index,ticks:g.pass.ticks,station:g.player.s,hits:g.hits,takeoffs,landings,sourceLandingCounter:g.player.landings,rolled,endOver,contactTicks,firstFlight,firstHit,firstRail,maxSpeed,firstSeam,pulseStart,maxLocalCrestDemand,maxAirY,maxRoll,maxPitch,flightIntervals,commandsSHA256:commandsSHA.digest('hex')};console.log('BASSLINE_ORIGINAL_DIGITAL_OBSERVED',JSON.stringify(observed));
if(probe)process.exit(0);
// Exact independent original-source calibration frozen before full tape generation.
const expectedPlan={"clean":[11159,10717,0,0,null,0,0,0,[],[],"2930d3e287e135989dde9d65566c737e9f580586e76e6b32f1ee3a66a8fabb85"],"tight-rail":[11253,10811,1,1,8888,0,0,0,[],[],"010a5789e9e973fce8bbb1a72126deb3f09af6f1abcd466613950d4d59864c7b"],"high-speed-grounded":[8476,8167,0,0,null,0,0,0,[],[],"a00f87324c368e9ee714bf8b3b56975e9e1167de9cf0f94170a072e16597b551"],"high-speed-ramp-air":[7912,7603,0,0,null,2,2,2,[2532,4673],[2633,4768],"71c04a425f5efc0be1abf97c18a72a0ff4d8a9c237a414098c0b175b53a371fc"]};assert.deepEqual([observed.ticks,observed.firstSeam.tick,observed.hits,observed.contactTicks,observed.firstHit,observed.takeoffs,observed.landings,observed.sourceLandingCounter,observed.flightIntervals.map(x=>x.takeoffTick),observed.flightIntervals.map(x=>x.landingTick),observed.commandsSHA256],expectedPlan[scenario]);
assert(g.player.s>=2500,'actual source did not complete extended road');assert(firstSeam);assert.equal(g.pass.event,'practice');assert.equal(g.pass.finished,false);assert.equal(g.player.airborne,false);assert.equal(takeoffs,landings);
if(scenario!=="high-speed-ramp-air"){assert.equal(takeoffs,0);assert.equal(landings,0);assert.equal(rolled,0);assert.equal(endOver,0);}
else {assert(takeoffs>0 && events.length===2*takeoffs);assert(events.some(e=>e.kind==='takeoff'&&e.rampCenter===770));assert(events.some(e=>e.kind==='takeoff'&&e.rampCenter===1460))}
if(scenario.startsWith('high-speed'))assert(maxSpeed>spec.cap+8);
if(scenario==='tight-rail')assert(g.hits>0);
if(scenario==='clean')assert.equal(g.hits,0);
const result={schema:1,sourceRevision:sourceReceipt.sourceRevision,sourceTree:sourceReceipt.sourceTree,ruleset,route:{id:'ridge'+index,index,layout:2,direction:1},initial,steps,sourceRampEvents:events,summary:{...observed,controlKind:"digital-held-keys",flightEnvelope:{minSourceVertical:Math.min(...Array.from({length:4801},(_,i)=>course.vertical(i*.5))),maxObservedSpeed:maxSpeed,minRequiredSpeed:Math.sqrt(1.08*9.81/(-Math.min(...Array.from({length:4801},(_,i)=>course.vertical(i*.5))))),actualAirborne:takeoffs>0},actualSourceTwin:true,sourcePreRailObserverOnly:true,noSeparateRampCollisionObjects:true,productActivation:false}};
const bytes=Buffer.from(JSON.stringify(result)+'\n');await writeFile(output,bytes,{flag:'wx'});const commandBytes=Buffer.from(commands);assert.equal(createHash('sha256').update(commandBytes).digest('hex'),observed.commandsSHA256);await writeFile(output.replace(/\.json$/,'-commands.bin'),commandBytes,{flag:'wx'});
console.log(spec.slug.toUpperCase()+'_ORIGINAL_DIGITAL_FULL_DRIVE_PASS',JSON.stringify({...result.summary,sha256:createHash('sha256').update(bytes).digest('hex')}));
