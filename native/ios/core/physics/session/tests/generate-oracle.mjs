// Genuine pinned original stepVehicle() with in-memory seam observation.
// No source edits, no synthetic port or simulated UI. Each oracle step runs
// uninstrumented original and instrumented identical source, requiring exact
// object equality. Native test consumes complete cumulative state/receipts.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {Drift} from '../../../../../../src/drift.js'
import {stepVehicle} from '../../../../../../src/physics/vehicle.js'
import {configureDrive} from '../../../../../../src/physics/session.js'
import {getSetup,profiles} from '../../../../../../src/physics/profiles.js'
import {ruleset,stepSeconds} from '../../../../../../src/physics/version.js'
import {tougeCourse} from '../../../../../../src/touge-track.js'
import {railContact} from '../../../../../../src/physics/collision.js'
import {lineLock} from '../../../../../../src/physics/burnout.js'

const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const here=new URL('./',import.meta.url),generated=new URL('../PassSessionData.generated.swift',here)
const lockPath=new URL('oracle-lock.json',here)
const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const files=readdirSync(root+'src/physics').filter(p=>p.endsWith('.js')).sort().map(p=>'src/physics/'+p)
  .concat(['src/collection.js','src/drift.js','src/touge-track.js','src/mountain-contract.js','src/touge-run.js'])
const sha=data=>createHash('sha256').update(data).digest('hex')
const sourceHashes=Object.fromEntries(files.map(path=>[path,sha(readFileSync(root+path))]))
const stock=profiles.map((_,id)=>getSetup(id,null))
assert.equal(stock.length,33);assert.equal(stepSeconds,1/120)
const swift='// Generated exact current inertia from getSetup(id,null); do not edit.\n'+
  'enum PassSessionData {\n'+
  '    static let sourceRevision = "'+sourceRevision+'"\n'+
  '    static let ruleset = "'+ruleset+'"\n'+
  '    static let profiles: [PassSessionProfile] = [\n'+stock.map(s=>{
    assert(Number.isFinite(s.inertia)&&s.inertia>0)
    return '        PassSessionProfile(name: '+JSON.stringify(s.name)+', inertia: '+s.inertia+')'
  }).join(',\n')+'\n    ]\n}\n'
const lock=JSON.stringify({schemaVersion:1,sourceRevision,ruleset,sourceHashes,
  stockProfileSHA256:sha(swift)},null,2)+'\n'
const mode=process.argv[2],output=process.argv[3]
if(mode==='--write'){
  for(const path of files)assert.equal(sha(execFileSync('git',['show',sourceRevision+':'+path],{cwd:root,maxBuffer:4e6})),sourceHashes[path],path)
  writeFileSync(generated,swift)
  writeFileSync(lockPath,lock)
}else if(mode==='--check'){
  assert.equal(readFileSync(generated,'utf8'),swift,'Stock data regenerated differently')
  assert.equal(readFileSync(lockPath,'utf8'),lock,'Reference source changed; requalify explicitly')
}else throw Error('Use generate-oracle.mjs --check [output.json] (or --write from pinned source).')

// Insert only observations around exact seam markers. Rebase relative
// imports to actual source modules; the executable is an in-memory data URL.
let source=readFileSync(root+'src/physics/vehicle.js','utf8')
function before(marker,code){
  assert.equal(source.split(marker).length,2,'source seam '+marker)
  source=source.replace(marker,code+'\n'+marker)
}
before('  if (Math.abs(u-d.longitudinal)>3) d.frontWheel=d.rearWheel=u','  __receipt={}; const __sync = Math.abs(u-d.longitudinal)>3')
before('  const burn=lineLock(p,d,road,command)','  __receipt.body={longitudinal:u,lateral:w,frontWheel:d.frontWheel,rearWheel:d.rearWheel,wheelSynchronized:__sync}')
before('  const extra=activeSoloNitro(road,p)','  __receipt.assists=__assist(p)')
before('  // The Highway ribbon cannot roll backwards.','  __receipt.drivetrain=__drive(p); __receipt.supportProof={burn,extra}')
before('  const boostFront=burn?burnShare(setup.driveFront):extra>0&&road.preset!==\'adrenaline\'?soloDriveShare(p,d,setup,extra):undefined','  __receipt.load=__suspension(p)')
before('  const body=!p.airborne&&(p.tumbleRoll||d.bankRate)&&!p.prototype&&','  __receipt.tire={...__force(p),yawMoment:moment};__receipt.scrub=__scrub(p);__receipt.frontWheel=d.frontWheel;__receipt.rearWheel=d.rearWheel;__receipt.newYawRate=d.yawRate')
before('  // Resolve forces in a fixed tangent before rotating into the next road','  __receipt.suspension=__suspension(p);__receipt.supportProof.body=!!body;__receipt.supportProof.flying=!!flying')
source=source.replace(/from '(\.\/[^']+)'/g,(_match,path)=>"from '"+pathToFileURL(resolve(root,'src/physics',path)).href+"'")
const helpers=`
let __receipt;
function __assist(p){return {wheelAngle:p.dynamics.wheelAngle,steer:p.steer,boost:p.boost,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,tank:p.tank,empty:p.empty}}
function __drive(p){const d=p.dynamics;return {rpm:p.rpm,gear:p.gear,shift:p.shift,turbo:d.turbo,torque:d.torque,axleTorque:d.axleTorque,overrun:d.overrun}}
function __suspension(p){const d=p.dynamics;return {
 roll:p.roll,rollRate:p.rollRate,pitch:p.pitch,pitchRate:p.pitchRate,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,airPitch:p.airPitch,
 deflection:d.deflection,heaveRate:d.heaveRate,touchSpeed:d.touchSpeed,airTime:d.airTime,
 flightAngle:d.flightAngle,flightRate:d.flightRate,bankRate:d.bankRate,endRate:d.endRate,wheelImpulse:d.wheelImpulse,
 preLanding:d.preLanding,landing:d.landing,gradeForce:d.gradeForce,support:d.support,frontLoad:d.frontLoad,rearLoad:d.rearLoad,transfer:d.transfer}}
function __scrub(p){const d=p.dynamics;return {frontFlex:d.frontFlex,rearFlex:d.rearFlex,frontSlide:d.frontSlide,rearSlide:d.rearSlide}}
function __force(p){const d=p.dynamics;return {front:{fx:d.frontFx,fy:d.frontFy,limit:d.frontLimit,slip:d.frontSlip,longSlip:d.frontLongSlip},rear:{fx:d.rearFx,fy:d.rearFy,limit:d.rearLimit,slip:d.rearSlip,longSlip:d.rearLongSlip},ax:d.ax,ay:d.ay}}
export function snapshot(p,vehicleID,handling,tick){const d=p.dynamics;return {vehicleID,handling,tick,
 motion:{v:p.v,vx:p.vx,x:p.x,s:p.s,yaw:p.yaw,heading:p.heading,slip:p.slip,longitudinal:d.longitudinal,lateral:d.lateral,frontWheel:d.frontWheel,rearWheel:d.rearWheel,yawRate:d.yawRate,recovering:!!d.recovering},
 assists:__assist(p),drivetrain:__drive(p),suspension:__suspension(p),scrub:__scrub(p),force:__force(p)}}
export function takeReceipt(){const r=__receipt;__receipt=undefined;return r}
`
const instrumented=await import('data:text/javascript;base64,'+Buffer.from(source+helpers).toString('base64'))

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const wrap=x=>x>Math.PI?x-2*Math.PI:x< -Math.PI?x+2*Math.PI:x
const c=(steer=0,throttle=0,brake=0,handbrake=0,nitro=false)=>({steer,throttle,brake,handbrake,nitro})
const course=tougeCourse(1,0)
const ids=[0,1,3,28,31,32],primary=[1,31]
const scenarios=[],coverage={sourceSteps:0,wheelSync:0,stationAdvance:0,positiveSteer:0,negativeSteer:0,
  braking:0,handbrake:0,gearShift:0,depletion:0,emptyHeld:0,emptyGas:0,rearm:0,
  recoveryArm:0,recoveryClear:0,staticHold:0,nonzeroSlip:0,positiveCurvature:0,
  previousAcceleration:0,tireScrub:0,loadTransfer:0,sprungAttitude:0}
function referenceSteer(p,setup){
  const speed=Math.max(9,p.v)
  const rate=(course.curvature(p.s+5)*speed*speed-1.6*p.x-2.85*p.vx)/speed
  const angle=rate*(setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip
  const rack=setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
  return clamp(angle/rack,-1,1)
}
function create(id,handling,type){
  const race=new Drift(668,id);race.course=course
  const p=race.player
  if(type==='launch'||type==='full-bottle')Object.assign(p,{s:0,x:0,v:0,vx:0,yaw:0,heading:0,slip:0,gear:1,rpm:900,boost:0,brake:0,handbrake:0,nitro:0})
  else if(type==='corner')Object.assign(p,{s:135,x:0,v:20,vx:0,yaw:.55,heading:0,slip:.55,gear:2,rpm:3000})
  else Object.assign(p,{s:0,x:0,v:.12,vx:0,yaw:id===1?-1.26:1.26,heading:0,slip:id===1?-1.26:1.26,gear:1,rpm:900})
  assert(configureDrive(race,handling,null,{},ruleset));race.surface.practice=true;race.surface.grip=1
  assert.equal(race.setup,stock[id]);assert(race.surface.rollingRecovery&&race.surface.controlledRecovery)
  if(type==='launch')p.tank=.22
  if(type==='corner')p.dynamics.recovering=1
  // Explicit discontinuity boundary fixture: stale contact speed retained
  // from a previous pose while starting a grounded validation segment.
  // This is a supplied checkpoint, not a collision/teleport implementation.
  if(type==='recover'){p.dynamics.longitudinal=10;p.dynamics.frontWheel=20;p.dynamics.rearWheel=30}
  return race
}
function recipe(type,p,setup,n){
  if(type==='launch'||type==='full-bottle'){
    const full=type==='full-bottle',hold=full?435:125,coastEnd=full?480:190
    return c(referenceSteer(p,setup),0,n>=coastEnd?.5:0,0,n<hold)
  }
  if(type==='corner'){
    return c(n<10?-.5:referenceSteer(p,setup),clamp(.15+.3*(20-p.v),0,1),
      clamp(.2*(p.v-20-.25),0,.5),n>=4&&n<16?.4:0,false)
  }
  return c(0,.60,0,0,false)
}
function run(id,handling,type,count){
  const g=create(id,handling,type),p=g.player,q=structuredClone(p),r=g.surface,r2=structuredClone(r)
  const initial=instrumented.snapshot(p,id,handling,0),steps=[]
  // Initial source state and every later step preserve original contact
  // scalars. All supplied commands are exactly what the original consumes.
  let previous=initial
  for(let n=0;n<count;n++){
    const cmd=recipe(type,p,g.setup,n)
    const road={curvature:course.curvature(p.s),slope:course.grade(p.s),vertical:course.vertical(p.s),
      grip:1,crossSlope:0,impact:p.impact,railGap:p.railGap??null,airborne:false,
      railContact:false,flightContact:false,banked:false,prototype:false,reverse:false}
    assert.equal(p.airborne,false);assert.equal(p.impact,0)
    if(road.railGap!==null)assert(road.railGap>0)
    Object.assign(r,{curvature:road.curvature,slope:road.slope,vertical:road.vertical,grip:1})
    Object.assign(r2,structuredClone(r))
    const result=stepVehicle(p,stepSeconds,cmd,g.setup,r)
    const observed=instrumented.stepVehicle(q,stepSeconds,cmd,g.setup,r2)
    assert.deepEqual(observed,result,'instrumented source diverged')
    const receipt=instrumented.takeReceipt()
    assert.deepEqual(receipt.supportProof,{burn:0,extra:0,body:false,flying:false})
    delete receipt.supportProof
    const expected=instrumented.snapshot(result,id,handling,n+1)
    // Check original outer boundaries without replacing their implementation:
    // current passCrest predicate must not request takeoff; actual railContact
    // must return false and only refresh railGap for the next input.
    assert(!(p.v>19&&r.vertical*p.v*p.v<-1.08*9.81&&p.dynamics.support<.3),'would activate flight')
    const beforeRail=structuredClone(p)
    g.curvature=course.curvature(p.s)
    assert.equal(railContact(g),false,'would contact rail')
    const {railGap,...afterRail}=p,{railGap:oldGap,...preRail}=beforeRail
    assert.deepEqual(afterRail,preRail,'rail check changed motion')
    assert(railGap>0);q.railGap=railGap
    assert.deepEqual(p,q,'rail gap witness differs')
    assert(expected.motion.s>=previous.motion.s&&expected.motion.s<course.length)
    coverage.sourceSteps++
    if(receipt.body.wheelSynchronized)coverage.wheelSync++
    if(expected.motion.s>previous.motion.s)coverage.stationAdvance++
    if(expected.assists.steer>0)coverage.positiveSteer++
    if(expected.assists.steer<0)coverage.negativeSteer++
    if(expected.assists.brake>0)coverage.braking++
    if(expected.assists.handbrake>0)coverage.handbrake++
    if(expected.drivetrain.gear!==previous.drivetrain.gear)coverage.gearShift++
    if(expected.assists.empty&&!previous.assists.empty)coverage.depletion++
    if(expected.assists.empty&&previous.assists.empty&&cmd.nitro)coverage.emptyHeld++
    if(expected.assists.empty&&cmd.nitro&&expected.assists.boost>.95)coverage.emptyGas++
    if(previous.assists.empty&&!expected.assists.empty)coverage.rearm++
    if(expected.motion.recovering&&!previous.motion.recovering)coverage.recoveryArm++
    if(previous.motion.recovering&&!expected.motion.recovering)coverage.recoveryClear++
    if(expected.motion.v===0&&expected.motion.frontWheel===0&&expected.motion.rearWheel===0&&expected.motion.s===previous.motion.s)coverage.staticHold++
    if(Math.abs(expected.motion.slip)>.02)coverage.nonzeroSlip++
    if(road.curvature>0)coverage.positiveCurvature++
    if(previous.force.ax!==0||previous.force.ay!==0)coverage.previousAcceleration++
    if(expected.scrub.frontSlide!==0||expected.scrub.rearSlide!==0)coverage.tireScrub++
    if(expected.suspension.transfer!==0)coverage.loadTransfer++
    if(expected.suspension.roll!==0||expected.suspension.pitch!==0)coverage.sprungAttitude++
    previous=expected
    steps.push({command:cmd,road,expected,receipt})
  }
  scenarios.push({vehicleID:id,vehicleName:stock[id].name,handling,type,initial,steps})
}
for(const id of ids)for(const handling of ['sport','pro','noobies']){
  run(id,handling,'launch',310)
  run(id,handling,'corner',150)
  if(primary.includes(id))run(id,handling,'recover',120)
}
// A true full-bottle depletion on the actual Canyon road, chosen because
// Kaido remains grounded and does not reach unsupported outer events.
run(1,'sport','full-bottle',580)
assert(Object.values(coverage).every(n=>n>0),coverage)
// Original lineLock truth boundary from the actual pre-load state; allowed
// neighbors must still run a real step rather than be rejected wholesale.
const lineLockCases=[]
for(const [label,overrides,cmd,priorLoads,expectBurn] of [
  ['unloaded',{},c(0,.8,.8),[0,0],false],
  ['loaded',{},c(0,.8,.8),[3500,4000],true],
  ['speed-at-seven',{v:7},c(0,.8,.8),[3500,4000],false],
  ['speed-below-seven',{v:6.999999},c(0,.8,.8),[3500,4000],true],
  ['second-gear',{gear:2},c(0,.8,.8),[3500,4000],false],
  ['nitro-held',{},c(0,.8,.8,0,true),[3500,4000],false],
  ['handbrake-threshold',{},c(0,.8,.8,.08),[3500,4000],false],
  ['throttle-below-threshold',{},c(0,.719999,.8),[3500,4000],false],
  ['recovering',{recovering:1},c(0,.8,.8),[3500,4000],false],
  ['one-axle-unloaded',{},c(0,.8,.8),[3500,0],false]
]){
  const id=31,handling='sport',g=create(id,handling,'launch'),p=g.player,r=g.surface
  p.v=overrides.v??2;p.gear=overrides.gear??1;p.dynamics.recovering=overrides.recovering??0
  p.dynamics.longitudinal=p.v;p.dynamics.lateral=0;p.dynamics.frontWheel=p.v;p.dynamics.rearWheel=p.v
  ;[p.dynamics.frontLoad,p.dynamics.rearLoad]=priorLoads
  Object.assign(r,{curvature:course.curvature(p.s),slope:course.grade(p.s),vertical:course.vertical(p.s),grip:1})
  const originalBurn=lineLock(p,p.dynamics,r,cmd)
  assert.equal(originalBurn>0,expectBurn,label)
  const road={curvature:r.curvature,slope:r.slope,vertical:r.vertical,grip:1,crossSlope:0,impact:0,railGap:null,
    airborne:false,railContact:false,flightContact:false,banked:false,prototype:false,reverse:false}
  const initial=instrumented.snapshot(p,id,handling,0)
  let expected=null,receipt=null
  if(!expectBurn){
    const q=structuredClone(p)
    const result=stepVehicle(p,stepSeconds,cmd,stock[id],r)
    assert.deepEqual(instrumented.stepVehicle(q,stepSeconds,cmd,stock[id],structuredClone(r)),result)
    receipt=instrumented.takeReceipt();assert.deepEqual(receipt.supportProof,{burn:0,extra:0,body:false,flying:false})
    delete receipt.supportProof;expected=instrumented.snapshot(result,id,handling,1)
  }
  lineLockCases.push({vehicleID:id,handling,label,initial,command:cmd,road,expectBurn,expected,receipt})
}
const result={schemaVersion:1,sourceRevision,ruleset,coverage,scenarios,lineLockCases}
const bytes=JSON.stringify(result)
if(output)writeFileSync(output,bytes)
console.log(JSON.stringify({profileCount:stock.length,scenarioCount:scenarios.length,coverage,
  oracleBytes:bytes.length,localOracleSHA256:sha(bytes)}))
