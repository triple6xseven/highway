// The oracle imports the original pinned controls and configureDrive.
// All motion/tyre observations are scripted component INPUTS, not a second
// game or simulation. No saves, live player, network or graphics involved.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {controls} from '../../../../../../src/physics/assists.js'
import {getSetup,profiles} from '../../../../../../src/physics/profiles.js'
import {configureDrive} from '../../../../../../src/physics/session.js'
import {ruleset,stepSeconds} from '../../../../../../src/physics/version.js'

const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const here=new URL('./',import.meta.url)
const generated=new URL('../PassAssistData.generated.swift',here)
const lockPath=new URL('oracle-lock.json',here)
const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const files=['src/physics/assists.js','src/physics/damping.js','src/physics/version.js',
  'src/physics/session.js','src/physics/profiles.js','src/physics/upgrade-parts.js','src/collection.js']
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const sourceHashes=Object.fromEntries(files.map(path=>[path,sha(readFileSync(root+path))]))
const stock=profiles.map((_,id)=>getSetup(id,null))
assert.equal(stock.length,33)
assert.equal(stepSeconds,1/120)
const fields=['lock','steeringRate','wheelbase','frontWeight']
const row=s=>{
  const properties=fields.map(k=>{assert(Number.isFinite(s[k])&&s[k]>0);return k+': '+s[k]})
  return '        PassAssistProfile(name: '+JSON.stringify(s.name)+', '+properties.join(', ')+
    ', rackTrail: '+(s.rackTrail??0)+', driftPack: '+!!s.driftPack+', splitDrift: '+!!s.splitDrift+')'
}
const swift='// Generated from exact getSetup(id,null) rack data; do not edit.\n'+
  'enum PassAssistData {\n'+
  '    static let sourceRevision = "'+sourceRevision+'"\n'+
  '    static let ruleset = "'+ruleset+'"\n'+
  '    static let profiles: [PassAssistProfile] = [\n'+stock.map(row).join(',\n')+'\n    ]\n}\n'
const lock=JSON.stringify({schemaVersion:1,sourceRevision,ruleset,sourceHashes,
  stockProfileSHA256:sha(swift)},null,2)+'\n'
const mode=process.argv[2],output=process.argv[3]
if(mode==='--write'){
  for(const path of files)assert.equal(sha(execFileSync('git',['show',sourceRevision+':'+path],{cwd:root,maxBuffer:4e6})),sourceHashes[path],path)
  writeFileSync(generated,swift)
  writeFileSync(lockPath,lock)
}else if(mode==='--check'){
  assert.equal(readFileSync(generated,'utf8'),swift,'Stock rack data regenerated differently')
  assert.equal(readFileSync(lockPath,'utf8'),lock,'Reference source changed; requalify explicitly')
}else throw Error('Use generate-oracle.mjs --check [output.json] (or --write from pinned source).')

const command=(steer=0,throttle=0,brake=0,handbrake=0,nitro=false)=>({steer,throttle,brake,handbrake,nitro})
const observation=(v=0,heading=0,slip=0,yawRate=0,longitudinal=v,lateral=0,ay=0,rearLoad=4000,airborne=false)=>
  ({v,heading,slip,yawRate,longitudinal,lateral,ay,rearLoad,airborne})
const step=(c,d,overlap=0)=>({command:c,observation:d,overlap})
const empty=()=>({wheelAngle:0,steer:0,boost:0,brake:0,handbrake:0,nitro:0,tank:1,empty:false})
function mixed(){
  const rev=[]
  // Rack response from rest, steering release and simultaneous pedal overlap.
  for(let i=0;i<8;i++)rev.push(step(command(i<4?1:-1,.8,.9,0),observation(i*.1),[0,.25,.5,1][i%4]))
  for(const v of [0,1.999999,2,2.000001,2.999999,3,3.000001,4.999999,5,5.000001,8,14,25,55,120]){
    const slip=[.0259999,.026,.0260001,.0279999,.028,.0280001,.0349999,.035,.0350001,.1049999,.105,.1050001,.4,.92,1.4][rev.length%15]
    rev.push(step(command(-1,.9),observation(v,.024,slip,.8,v,2,1.3)))
    rev.push(step(command(1,.9,0,.4),observation(v,-.043,-slip,-.8,v,-2,-1.3)))
    rev.push(step(command(0,.3,.2,0),observation(v,.35,slip,-.7,v,3,4)))
  }
  // Opposite lock, same-direction steering, and release at real slip speeds.
  for(const slip of [-Math.PI,-1.4,-.36,-.105,-.035,0,.035,.105,.36,1.4,Math.PI]){
    for(const x of [-1,0,1]){
      const v=23+Math.abs(slip)
      rev.push(step(command(x,.43,0,Math.abs(slip)>.5?.7:0),observation(v,.12,slip,1.3*slip,v*.7,-4*slip,7*slip)))
    }
  }
  // Zero load, flight, signed body velocity during a spin, positive load.
  for(let i=0;i<16;i++){
    const sign=i%2===0?1:-1
    rev.push(step(command(sign,.9,.14,.3,i%3===0),observation(17,-.2*sign,.6*sign,.6*sign,
      i<8?-4:7,3*sign,9*sign,i%4===0?0:4500,i%3===0)))
  }
  for(let i=0;i<20;i++)rev.push(step(command(0,0,i<10?.7:0,i<10?.5:0),observation(12-i*.6,.1,.42,.3)))
  return rev
}
function fullBottle(){
  const seq=[]
  for(let i=0;i<455;i++)seq.push(step(command(0,0,0,0,true),observation(22)))
  // Brake while held nitro: reset empty + refill, gas no longer forced.
  for(let i=0;i<24;i++)seq.push(step(command(0,0,.6,0,true),observation(20)))
  for(let i=0;i<28;i++)seq.push(step(command(0,0,0,0,true),observation(19)))
  for(let i=0;i<50;i++)seq.push(step(command(0,0),observation(15)))
  for(let i=0;i<28;i++)seq.push(step(command(0,0,0,0,true),observation(19)))
  return seq
}
function almostEmpty(){
  return [
    ...Array.from({length:14},()=>step(command(-.3,0,0,0,true),observation(18,.22,.35,.1))),
    ...Array.from({length:10},()=>step(command(0,.3),observation(18))),
    ...Array.from({length:14},()=>step(command(.2,.2,0,0,true),observation(18))),
    step(command(0,1,1,0),observation(2),1),
    step(command(0,1,1,0),observation(2),0)
  ]
}
const settings=[
  {name:'practice-default',practice:true,speedAssist:1,lockAssist:1,counterAssist:1},
  {name:'nonpractice-default',practice:false,speedAssist:1,lockAssist:1,counterAssist:1},
  {name:'practice-partial',practice:true,speedAssist:.31,lockAssist:.82,counterAssist:.27}
]
const disabled={name:'practice-disabled',practice:true,speedAssist:0,lockAssist:0,counterAssist:0}
const scenarios=[],coverage={positiveSteer:0,negativeSteer:0,overlap:0,airborne:0,unloaded:0,
  bodyReverseSpin:0,oppositeSlip:0,nitroDepletion:0,nitroEmptyHeld:0,nitroRearm:0,nitroBrakeRearm:0,
  sportNoobiesDifference:0,proSportDifference:0}
let expectedCaseCount=0
function run(id,handling,setting,recipe,initial){
  const game={player:{variant:id}}
  const {speedAssist,lockAssist,counterAssist,practice}=setting
  assert(configureDrive(game,handling,null,{speedAssist,lockAssist,counterAssist},ruleset))
  assert.equal(game.setup,stock[id])
  assert.equal(game.surface.preset,handling==='noobies'?'sport':handling)
  assert.equal(game.surface.driverSport,handling==='sport')
  const road={...game.surface,practice}
  assert(!road.reverse&&!road.citySport&&!road.brakePivot&&!road.streetClutch)
  const {wheelAngle,...state}=initial,p={...state},d={wheelAngle}
  const steps=[]
  for(const entry of recipe){
    const c=entry.command,o=entry.observation
    const {v,heading,slip,airborne,...dyn}=o
    Object.assign(p,{v,heading,slip,airborne});Object.assign(d,dyn)
    const priorTank=p.tank,priorEmpty=p.empty
    controls(p,d,c,stock[id],road,stepSeconds,entry.overlap)
    const expected={wheelAngle:d.wheelAngle,steer:p.steer,boost:p.boost,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,tank:p.tank,empty:p.empty}
    assert(Object.values(expected).every(v=>typeof v==='boolean'||Number.isFinite(v)))
    // Controls must not mutate supplied movement observations.
    for(const [k,value] of Object.entries({v,heading,slip,airborne}))assert.equal(p[k],value)
    for(const [k,value] of Object.entries(dyn))assert.equal(d[k],value)
    if(expected.steer>0)coverage.positiveSteer++
    if(expected.steer<0)coverage.negativeSteer++
    if(entry.overlap>0)coverage.overlap++
    if(o.airborne)coverage.airborne++
    if(o.rearLoad===0)coverage.unloaded++
    if(o.longitudinal<0)coverage.bodyReverseSpin++
    if(c.steer*o.slip<0)coverage.oppositeSlip++
    if(priorTank>0&&expected.tank===0&&expected.empty)coverage.nitroDepletion++
    if(priorEmpty&&c.nitro&&c.brake===0&&expected.empty&&expected.tank===0)coverage.nitroEmptyHeld++
    if(priorEmpty&&!expected.empty&&expected.tank>0){
      coverage.nitroRearm++
      if(c.brake>0&&c.nitro)coverage.nitroBrakeRearm++
    }
    steps.push({...entry,expected})
  }
  const scenario={vehicleID:id,vehicleName:stock[id].name,handling,setting,initial,steps}
  scenarios.push(scenario);expectedCaseCount+=steps.length
  return scenario
}

const traffic=mixed()
for(let id=0;id<stock.length;id++){
  for(const setting of settings){
    const [sport,pro,noobies]=['sport','pro','noobies'].map(h=>run(id,h,setting,traffic,empty()))
    for(let i=0;i<traffic.length;i++){
      if(sport.steps[i].expected.wheelAngle!==noobies.steps[i].expected.wheelAngle)coverage.sportNoobiesDifference++
      if(sport.steps[i].expected.wheelAngle!==pro.steps[i].expected.wheelAngle)coverage.proSportDifference++
    }
  }
}
for(const id of [0,28,31])for(const handling of ['sport','pro','noobies']){
  run(id,handling,disabled,traffic,empty())
  const bottle=run(id,handling,{...settings[0],name:'full-bottle'},fullBottle(),empty())
  const lastHeld=bottle.steps[454].expected
  assert(lastHeld.empty&&lastHeld.tank===0&&lastHeld.boost>.999&&lastHeld.nitro<.002,
    'Holding nitro empty must still hold gas and decay nitro')
  assert(!bottle.steps[455].expected.empty&&bottle.steps[455].expected.tank>0)
  run(id,handling,{...settings[0],name:'low-bottle'},almostEmpty(),{...empty(),tank:.003})
}
assert(Object.values(coverage).every(n=>n>0),coverage)
const result={schemaVersion:1,sourceRevision,ruleset,coverage,scenarios}
const bytes=JSON.stringify(result)
if(output)writeFileSync(output,bytes)
console.log(JSON.stringify({profileCount:stock.length,scenarioCount:scenarios.length,controlTicks:expectedCaseCount,
  coverage,oracleBytes:bytes.length,localOracleSHA256:sha(bytes)}))
