// Temporary instrumented *original* stepVehicle plus its verbatim final
// suffix. Instrumentation captures only a structured copy at the boundary.
// Direct full original vs instrumented and suffix replay are cross-checked;
// synthetic boundary rows call the exact extracted JS stage, not a JS port.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {stepVehicle} from '../../../../../../src/physics/vehicle.js'
import {getSetup,profiles} from '../../../../../../src/physics/profiles.js'
import {configureDrive} from '../../../../../../src/physics/session.js'
import {ruleset,stepSeconds} from '../../../../../../src/physics/version.js'

const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const here=new URL('./',import.meta.url)
const generated=new URL('../PassMotionData.generated.swift',here)
const lockPath=new URL('oracle-lock.json',here)
const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const files=['vehicle.js','assists.js','damping.js','drivetrain.js','burnout.js','nitro.js','suspension.js',
  'tires.js','air-chassis.js','endwise.js','roll-contact.js','version.js','session.js','profiles.js','upgrade-parts.js']
  .map(p=>'src/physics/'+p).concat('src/collection.js')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const sourceHashes=Object.fromEntries(files.map(path=>[path,sha(readFileSync(root+path))]))
const stock=profiles.map((_,id)=>getSetup(id,null))
assert.equal(stock.length,33)
assert.equal(stepSeconds,1/120)

const original=readFileSync(root+'src/physics/vehicle.js','utf8')
const marker='  // Resolve forces in a fixed tangent before rotating into the next road\n'
assert.equal(original.split(marker).length,2)
const suffix=original.slice(original.indexOf(marker))
assert(suffix.trimEnd().endsWith('return p\n}'))
const stageSHA256=sha(suffix)
const swift='// Generated from exact getSetup(id,null) mass/drag; do not edit.\n'+
  'enum PassMotionData {\n'+
  '    static let sourceRevision = "'+sourceRevision+'"\n'+
  '    static let ruleset = "'+ruleset+'"\n'+
  '    static let stageSHA256 = "'+stageSHA256+'"\n'+
  '    static let profiles: [PassMotionProfile] = [\n'+stock.map(s=>{
    assert(Number.isFinite(s.mass)&&s.mass>0&&Number.isFinite(s.drag)&&s.drag>0)
    return '        PassMotionProfile(name: '+JSON.stringify(s.name)+', mass: '+s.mass+', drag: '+s.drag+')'
  }).join(',\n')+'\n    ]\n}\n'
const lock=JSON.stringify({schemaVersion:1,sourceRevision,ruleset,sourceHashes,
  stageSHA256,stockProfileSHA256:sha(swift)},null,2)+'\n'
const mode=process.argv[2],output=process.argv[3]
if(mode==='--write'){
  for(const path of files)assert.equal(sha(execFileSync('git',['show',sourceRevision+':'+path],{cwd:root,maxBuffer:4e6})),sourceHashes[path],path)
  writeFileSync(generated,swift)
  writeFileSync(lockPath,lock)
}else if(mode==='--check'){
  assert.equal(readFileSync(generated,'utf8'),swift,'Stock data regenerated differently')
  assert.equal(readFileSync(lockPath,'utf8'),lock,'Reference source changed; requalify explicitly')
}else throw Error('Use generate-oracle.mjs --check [output.json] (or --write from pinned source).')

// Keep all original function bytes except the explicit observer insertion,
// and rebase its relative import specifiers to actual pinned file URLs.
// The duplicate stage is byte-for-byte suffix including all original code.
const capture='  __entry = {p:structuredClone(p),cs,sn,v,vx,u,w,yawRate,burn,body,road:structuredClone(road)}\n'
const replaced=original.replace(marker,capture+marker).replace(/from '(\.\/[^']+)'/g,(_match,path)=>
  "from '"+pathToFileURL(resolve(root,'src/physics',path)).href+"'")
const wrapped=replaced+
  '\nlet __entry;\nexport function __takeEntry(){const current=__entry;__entry=undefined;return current}\n'+
  'export function __exactSuffix(p,setup,road,dt,yawRate,burn=0,body=false){\n'+
  '  const d=p.dynamics, v=p.v, vx=p.vx, cs=Math.cos(p.yaw), sn=Math.sin(p.yaw),u=v*cs+vx*sn,w=vx*cs-v*sn\n'+suffix
const instrumented=await import('data:text/javascript;base64,'+Buffer.from(wrapped).toString('base64'))

function state(p,oldYawRate=p.dynamics.yawRate){
  const d=p.dynamics
  return {v:p.v,vx:p.vx,x:p.x,s:p.s,yaw:p.yaw,heading:p.heading,slip:p.slip,
    longitudinal:d.longitudinal,lateral:d.lateral,frontWheel:d.frontWheel,rearWheel:d.rearWheel,
    yawRate:oldYawRate,recovering:!!d.recovering}
}
function after(p,road,burn=0,body=false){
  const d=p.dynamics
  return {ax:d.ax,ay:d.ay,gradeForce:d.gradeForce,frontLoad:d.frontLoad,rearLoad:d.rearLoad,
    yawRate:d.yawRate,frontWheel:d.frontWheel,rearWheel:d.rearWheel,boost:p.boost,
    brake:p.brake,handbrake:p.handbrake,curvature:road.curvature||0,crossSlope:road.crossSlope||0,
    impact:p.impact,railGap:p.railGap??null,airborne:!!p.airborne,modernDeflection:d.deflection!=null,
    bodyContact:!!body,prototype:!!p.prototype,tumbleRoll:p.tumbleRoll||0,tumblePitch:p.tumblePitch||0,burn}
}
function checkSupported(a){
  assert(a.modernDeflection&&!a.bodyContact&&!a.prototype&&a.tumbleRoll===0&&a.tumblePitch===0&&a.burn===0)
}
const rows=[],coverage={fullOriginal:0,synthetic:0,staticHold:0,armLatch:0,clearLatch:0,
  controlledCatch:0,blockedCatch:0,airborne:0,positiveCurvature:0,negativeCurvature:0,
  grade:0,bank:0,denominatorFloor:0,wrappedYaw:0,nonnegativeForward:0,negativeBodyTravel:0}
function add(id,handling,label,before,a,expected,kind){
  checkSupported(a)
  assert(Object.values(expected).every(x=>typeof x==='boolean'||Number.isFinite(x)))
  assert(expected.s>=before.s&&expected.v>=0)
  coverage[kind==='full'?'fullOriginal':'synthetic']++
  if(expected.s===before.s&&expected.x===before.x&&expected.v===0&&expected.vx===0&&
      expected.frontWheel===0&&expected.rearWheel===0&&expected.yawRate===0)coverage.staticHold++
  if(!before.recovering&&expected.recovering)coverage.armLatch++
  if(before.recovering&&!expected.recovering){
    coverage.clearLatch++
    if(Math.abs(before.yaw)>=.3&&before.v>5)coverage.controlledCatch++
  }
  if(label.startsWith('blocked-')&&expected.recovering)coverage.blockedCatch++
  if(a.airborne)coverage.airborne++
  if(a.curvature>0)coverage.positiveCurvature++
  if(a.curvature<0)coverage.negativeCurvature++
  if(a.gradeForce!==0)coverage.grade++
  if(a.crossSlope!==0&&!a.airborne)coverage.bank++
  if(1-a.curvature*before.x<=.2)coverage.denominatorFloor++
  if(Math.abs(expected.yaw-before.yaw)>Math.PI)coverage.wrappedYaw++
  if(before.v>=.28&&expected.v===0)coverage.nonnegativeForward++
  if(expected.longitudinal<0)coverage.negativeBodyTravel++
  rows.push({vehicleID:id,vehicleName:stock[id].name,handling,label,kind,before,after:a,expected})
}
const wrap=x=>x>Math.PI?x-2*Math.PI:x< -Math.PI?x+2*Math.PI:x
function full(id,handling){
  const yaw=id%2===0?.34:-.35,vx=id%2===0?2:-2,v=22+id*.15
  const heading=Math.atan2(vx,v)
  const race={bestChain:0,player:{variant:id,v,vx,x:.2,s:40,yaw,heading,slip:wrap(yaw-heading),airborne:false,
    impact:0,railGap:1.5,airV:0,airY:0,airPitch:0}}
  assert(configureDrive(race,handling,null,{},ruleset))
  assert.equal(race.setup,stock[id])
  assert(race.surface.rollingRecovery&&race.surface.controlledRecovery)
  assert(!race.surface.free&&!race.surface.reverse&&!race.surface.brakePivot&&!race.surface.citySport)
  const p=race.player,q=structuredClone(p),r=race.surface,r2=structuredClone(r)
  for(let n=0;n<96;n++){
    const ground=n<38||n>=46
    p.airborne=q.airborne=!ground
    p.impact=q.impact=n%23===0?.1:0
    p.railGap=q.railGap=n%19===0?.02:1.5
    Object.assign(r,{curvature:(n%9-4)*.0028,slope:(n%11-5)*.021,crossSlope:(n%7-3)*.035,
      vertical:0,practice:n<50})
    Object.assign(r2,structuredClone(r))
    const command={steer:n%24<8?.5:n%24<16?-.5:0,
      throttle:n%30<22?.63:0,brake:n%30<22?0:.45,handbrake:n%17===0?.22:0,nitro:n%30===0}
    const before=state(p)
    const result=stepVehicle(p,stepSeconds,command,stock[id],r)
    const observed=instrumented.stepVehicle(q,stepSeconds,command,stock[id],r2)
    assert.deepEqual(observed,result,'instrumented original changed full-step output')
    const entry=instrumented.__takeEntry()
    assert(entry&&entry.yawRate===before.yawRate&&entry.v===before.v&&entry.vx===before.vx&&entry.p.yaw===before.yaw)
    assert.equal(entry.cs,Math.cos(before.yaw));assert.equal(entry.sn,Math.sin(before.yaw))
    assert.equal(!!entry.p.dynamics.recovering,before.recovering)
    assert.equal(entry.u,before.v*entry.cs+before.vx*entry.sn)
    for(const k of ['v','vx','s','x','yaw','heading','slip'])assert.equal(entry.p[k],before[k],'stage prior pose changed')
    assert.equal(entry.p.dynamics.longitudinal,entry.u)
    assert.equal(entry.p.dynamics.lateral,entry.w)
    const a=after(entry.p,entry.road,entry.burn,entry.body)
    const replay=instrumented.__exactSuffix(structuredClone(entry.p),stock[id],entry.road,stepSeconds,entry.yawRate,entry.burn,entry.body)
    assert.deepEqual(replay,result,'verbatim suffix disagrees with uninstrumented full-step')
    add(id,handling,'full-'+n,before,a,state(result),'full')
  }
}
function initial(overrides={}){
  const base={v:22,vx:0,x:0,s:100,yaw:0,heading:0,slip:0,longitudinal:22,lateral:0,frontWheel:22,
    rearWheel:22,yawRate:0,recovering:false,...overrides}
  return base
}
function forces(id,overrides={}){
  const m=stock[id].mass
  return {ax:1.1,ay:.45,gradeForce:-m*.15,frontLoad:m*4.8,rearLoad:m*4.9,yawRate:.12,
    frontWheel:22.3,rearWheel:22.5,boost:.5,brake:0,handbrake:0,curvature:.01,crossSlope:.05,
    impact:0,railGap:1,airborne:false,modernDeflection:true,bodyContact:false,prototype:false,tumbleRoll:0,tumblePitch:0,burn:0,...overrides}
}
function synthetic(id,handling,label,prior={},post={}){
  const before=initial(prior),a=forces(id,post)
  const {v,vx,x,s,yaw,heading,slip,recovering,yawRate}=before
  const p={v,vx,x,s,yaw,heading,slip,boost:a.boost,brake:a.brake,handbrake:a.handbrake,airborne:a.airborne,
    railGap:a.railGap,impact:a.impact,prototype:a.prototype,tumbleRoll:a.tumbleRoll,tumblePitch:a.tumblePitch}
  const longitudinal=v*Math.cos(yaw)+vx*Math.sin(yaw),lateral=vx*Math.cos(yaw)-v*Math.sin(yaw)
  p.dynamics={ax:a.ax,ay:a.ay,gradeForce:a.gradeForce,frontLoad:a.frontLoad,rearLoad:a.rearLoad,
    yawRate:a.yawRate,frontWheel:a.frontWheel,rearWheel:a.rearWheel,longitudinal,lateral,recovering:recovering?1:0,deflection:0}
  const road={curvature:a.curvature,crossSlope:a.crossSlope,rollingRecovery:true,controlledRecovery:true}
  const expected=state(instrumented.__exactSuffix(p,stock[id],road,stepSeconds,yawRate))
  add(id,handling,label,before,a,expected,'synthetic')
  return expected
}
for(let id=0;id<stock.length;id++)for(const handling of ['sport','pro','noobies']){
  full(id,handling)
  const one=(label,p,a)=>synthetic(id,handling,label,p,a)
  const m=stock[id].mass
  for(const sign of [-1,1]){
    for(const angle of [1.149999999,1.15,1.150000001,Math.PI-1e-4])
      one('arm-'+sign+'-'+angle,{yaw:sign*angle,slip:sign*angle,yawRate:sign*.3},
        {yawRate:sign*.6,curvature:-sign*.025})
    one('tangent-'+sign,{v:37,vx:sign*4,x:sign*3,yaw:sign*.5,heading:sign*.1,slip:sign*.4,yawRate:sign*.7},
      {yawRate:-sign*.8,curvature:sign*.032,crossSlope:sign*.4,ay:sign*4.2,gradeForce:sign*m*2})
    one('denominator-floor-'+sign,{x:sign*17.2,v:36,vx:sign*2,yaw:sign*.4,slip:sign*.4},
      {curvature:sign*.06})
    one('static-recover-'+sign,{v:.12,yaw:sign*.025,slip:sign*.025,recovering:true},
      {boost:1,brake:0,handbrake:0})
    one('static-recover-rotates-'+sign,{v:.25,vx:sign*.02,yaw:sign*1.6,recovering:true,slip:sign*1.6},
      {boost:1,brake:0})
  }
  const catchPose={recovering:true,yaw:.45,heading:.15,slip:.30,v:25,vx:3,yawRate:.23}
  const catchForces={yawRate:.349999999,railGap:.050000001,impact:.019999999}
  assert.equal(one('controlled-catch',catchPose,catchForces).recovering,false)
  assert.equal(one('controlled-catch-no-rail',catchPose,{...catchForces,railGap:null}).recovering,false)
  assert.equal(one('straight-catch',{...catchPose,yaw:.25,heading:.20,slip:.05},{...catchForces,railGap:0,impact:.2}).recovering,false)
  const blocks=[
    ['yaw',{yaw:.60},{}],['slip',{slip:.42},{}],['heading',{heading:.22},{}],
    ['rail',{}, {railGap:.05}],['impact',{}, {impact:.02}],['yaw-rate',{}, {yawRate:.35}],
    ['front-load',{}, {frontLoad:0}],['rear-load',{}, {rearLoad:0}],
    ['airborne',{}, {airborne:true,frontLoad:0,rearLoad:0,gradeForce:0}],
    ['v',{v:5},{}],['u',{v:6,vx:-10,yaw:.58,heading:.2,slip:.38},{}]
  ]
  for(const [label,p,a] of blocks)assert.equal(one('blocked-'+label,{...catchPose,...p},{...catchForces,...a}).recovering,true,label)
  for(const v of [.049999999,.05,.050000001,.279999999,.28,.280000001]){
    for(const [boost,brake,handbrake] of [[.009999999,0,0],[.01,0,0],[.009,.030000001,0],[.009,.03,0],[.009,0,.030000001]])
      one('static-threshold-'+[v,boost,brake,handbrake].join('-'),{v},{boost,brake,handbrake})
  }
  one('airborne-bank-exclusion',{v:31,vx:2,yaw:.4,heading:.06,slip:.34},
    {airborne:true,crossSlope:.7,frontLoad:0,rearLoad:0,gradeForce:0})
  one('forward-clamp',{v:.3,yaw:0,heading:0,slip:0,vx:0},{boost:1,ax:-900,ay:0,gradeForce:0,crossSlope:0,curvature:0})
}
assert(Object.values(coverage).every(n=>n>0),coverage)
const result={schemaVersion:1,sourceRevision,ruleset,stageSHA256,coverage,rows}
const bytes=JSON.stringify(result)
if(output)writeFileSync(output,bytes)
console.log(JSON.stringify({profileCount:stock.length,rows:rows.length,coverage,stageSHA256,
  oracleBytes:bytes.length,localOracleSHA256:sha(bytes)}))
