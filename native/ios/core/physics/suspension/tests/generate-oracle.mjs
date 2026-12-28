// Direct calls to the current pinned JavaScript suspension. Scripted inputs
// are component stimuli, not a simulated or ranked drive.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {profiles,getSetup} from '../../../../../../src/physics/profiles.js'
import {ruleset,stepSeconds,continuousSupport} from '../../../../../../src/physics/version.js'
import {gravity,loadAxles,suspend,liftOff,airborneRotation,touchdown} from '../../../../../../src/physics/suspension.js'
import {tougeCourse} from '../../../../../../src/touge-track.js'
import {orbitalContact} from '../../../../../../src/physics/orbital-contact.js'

const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const generated=new URL('../PassSuspensionData.generated.swift',import.meta.url)
const lockPath=new URL('oracle-lock.json',import.meta.url)
const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const sources=[
  'src/physics/suspension.js','src/physics/air-chassis.js','src/physics/endwise.js',
  'src/physics/assists.js','src/physics/damping.js','src/physics/version.js',
  'src/physics/profiles.js','src/physics/upgrade-parts.js','src/collection.js',
  // Outer call contract; not executed/reimplemented by this component.
  'src/physics/session.js','src/physics/vehicle.js','src/physics/orbital-contact.js',
  // Read-only actual Canyon/Orbital sample witnesses.
  'src/touge-track.js','src/mountain-contract.js',
  ...['saltglass','kestrel','vesper','sunline','lantern-rest','black-sun','orbital-descent',
      'bassline-highway','eclipse-cathedral','eclipse-cathedral-contract'].map(x=>'src/course-design/'+x+'.js')
]
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const sourceHashes=Object.fromEntries(sources.map(path=>[path,sha(readFileSync(root+path))]))
const stock=profiles.map((_,id)=>getSetup(id,null))
assert.equal(stock.length,33)
assert.equal(stepSeconds,1/120)
assert(continuousSupport(ruleset))
const setupFields=['mass','wheelbase','track','cgHeight','frontWeight','stiffness','damping']
const swift='// Generated from pinned getSetup(id, null) by tests/generate-oracle.mjs. Do not edit.\n'+
  'enum PassSuspensionData {\n'+
  '    static let sourceRevision = "'+sourceRevision+'"\n'+
  '    static let ruleset = "'+ruleset+'"\n'+
  '    static let profiles: [PassSuspensionProfile] = [\n'+
  stock.map(s=>'        PassSuspensionProfile(name: '+JSON.stringify(s.name)+', '+setupFields.map(k=>{
    assert(Number.isFinite(s[k])&&s[k]>0);return k+': '+String(s[k])
  }).join(', ')+')').join(',\n')+'\n    ]\n}\n'
const lock=JSON.stringify({schemaVersion:1,sourceRevision,ruleset,sourceHashes,stockProfileSHA256:sha(swift)},null,2)+'\n'
const action=process.argv[2],output=process.argv[3]
if(action==='--write'){
  for(const path of sources)assert.equal(sha(execFileSync('git',['show',sourceRevision+':'+path],{cwd:root,maxBuffer:4e6})),sourceHashes[path],path)
  writeFileSync(generated,swift)
  writeFileSync(lockPath,lock)
}else if(action==='--check'){
  assert.equal(readFileSync(generated,'utf8'),swift,'Stock data changed')
  assert.equal(readFileSync(lockPath,'utf8'),lock,'Reference source changed; qualify explicitly')
}else throw Error('Use generate-oracle.mjs --check [oracle.json] or --write on pinned source')

const bodyFields=['roll','rollRate','pitch','pitchRate','tumbleRoll','tumblePitch','airPitch']
const dynamicFields=['deflection','heaveRate','touchSpeed','airTime','flightAngle','flightRate','bankRate','endRate','wheelImpulse','preLanding','landing','gradeForce','support','frontLoad','rearLoad','transfer']
const body=(seed={})=>{
  const p={dynamics:{}}
  for(const k of bodyFields)p[k]=seed[k]??0
  for(const k of dynamicFields)p.dynamics[k]=seed[k]??0
  return p
}
const snapshot=p=>Object.fromEntries([...bodyFields.map(k=>[k,p[k]]),...dynamicFields.map(k=>[k,p.dynamics[k]])])
const coverage={accelUnloadsFront:0,brakingLoadsFront:0,lateralBothSigns:0,normalZero:0,normalCap:0,banked:0,airborneUnloaded:0,landingDecay:0,lowerStop:0,upperStop:0,roofNoTyres:0,bodyContactBypass:0,rollTouchdown:0,endTouchdown:0,bothTouchdown:0,flatTouchdown:0,clippedShock:0,nearSettles:0,actualRoadSamples:0,actualOrbitalSamples:0}
const scenarios=[]

function scenario(vehicleID,handling,label,seed,run){
  const setup=stock[vehicleID],p=body(seed),initial=snapshot(p),steps=[]
  const preset=handling==='noobies'?'sport':handling,version=ruleset
  const push=(kind,input,loss)=>{
    const state=snapshot(p)
    assert(Object.values(state).every(Number.isFinite),[vehicleID,handling,label,kind])
    assert(state.deflection>=-.131&&state.deflection<=.081)
    assert(state.frontLoad>=0&&state.rearLoad>=0&&state.support>=0&&state.support<=3)
    assert(Math.abs(state.transfer)<=.48*setup.mass*3*gravity+1e-8)
    steps.push({kind,input,expected:state,...loss!==undefined?{loss}:{}})
    return state
  }
  function load({speed=23,airV=0,ax=0,ay=0,airborne=false,slope=0,vertical=0,deck}={}){
    const road={slope,vertical,preset,version}
    if(deck){Object.assign(road,{deckGrade:deck.grade,deckGravity:deck.gravity,deckAttraction:deck.attraction,normalAccel:deck.normalAccel});coverage.banked++}
    Object.assign(p,{v:speed,airV,airborne})
    Object.assign(p.dynamics,{ax,ay})
    loadAxles(p,p.dynamics,setup,road,stepSeconds)
    const s=push('load',{speed,airV,ax,ay,airborne,road:{slope,vertical,deck:deck??null}})
    if(s.support===0&&!airborne)coverage.normalZero++
    if(s.support===3)coverage.normalCap++
    if(s.deflection===-.131)coverage.lowerStop++
    if(s.deflection===.081)coverage.upperStop++
    if(airborne){
      assert.equal(s.gradeForce,0);assert.equal(s.frontLoad,0);assert.equal(s.rearLoad,0)
      assert.equal(s.support,0);assert.equal(s.transfer,0)
      coverage.airborneUnloaded++
    }
    return s
  }
  function attitude(ax=0,ay=0,bodyContact=false){
    const old=snapshot(p)
    Object.assign(p.dynamics,{ax,ay})
    suspend(p,p.dynamics,setup,stepSeconds,{preset,version},bodyContact)
    const s=push('suspend',{ax,ay,bodyContact})
    if(bodyContact&&old.tumblePitch===0&&old.endRate===0){
      assert.equal(s.tumbleRoll,old.tumbleRoll)
      assert.equal(s.bankRate,old.bankRate)
      coverage.bodyContactBypass++
    }
    if((old.bankRate!==0||old.endRate!==0)&&s.bankRate===0&&s.endRate===0)coverage.nearSettles++
    return s
  }
  function lift(grade){
    liftOff(p,grade,setup)
    const s=push('lift',{grade})
    assert.equal(s.pitchRate,0);assert.equal(s.rollRate,0);assert.equal(s.wheelImpulse,0)
    return s
  }
  function flight(speed,airV,grade){
    p.airV=airV
    airborneRotation(p,stepSeconds,speed,grade)
    return push('flight',{speed,airV,grade})
  }
  function land(closing,pitchError,slip){
    const before=snapshot(p)
    p.slip=slip
    const loss=touchdown(p,closing,pitchError,setup,true)
    const after=push('touchdown',{closing,pitchError,slip},loss)
    assert(loss>=0&&loss<=.13)
    if(Math.abs(before.tumbleRoll)>.03&&Math.abs(before.tumblePitch)>.03)coverage.bothTouchdown++
    else if(before.tumbleRoll!==0)coverage.rollTouchdown++
    else if(before.tumblePitch!==0||before.endRate!==0)coverage.endTouchdown++
    else coverage.flatTouchdown++
    if(closing>32){assert.equal(after.touchSpeed,32);coverage.clippedShock++}
    return after
  }
  run({load,attitude,lift,flight,land,setup,p})
  scenarios.push({vehicleID,handling,vehicleName:setup.name,label,initial,steps})
}

for(let vehicleID=0;vehicleID<stock.length;vehicleID++){
  for(const handling of ['sport','pro','noobies']){
    scenario(vehicleID,handling,'transfer-and-crest',{},({load,attitude,setup})=>{
      const staticLoad=load()
      assert(Math.abs(staticLoad.frontLoad+staticLoad.rearLoad-setup.mass*gravity)<1e-8)
      const driven=load({ax:8})
      assert(driven.frontLoad<staticLoad.frontLoad);coverage.accelUnloadsFront++
      const braking=load({ax:-10})
      assert(braking.frontLoad>staticLoad.frontLoad);coverage.brakingLoadsFront++
      const right=load({ay:8}),left=load({ay:-8})
      assert(right.transfer>0&&left.transfer<0);coverage.lateralBothSigns++
      for(let i=0;i<8;i++){
        const ax=i<4?5:-9,ay=i%2?7:-7,slope=i%2?.13:-.13
        load({speed:26+i*2,slope,vertical:i%3===0?.01:-.002,ax,ay});attitude(ax,ay)
      }
      load({speed:62,vertical:-.1,slope:-.12})
      load({speed:62,vertical:.1,slope:.12})
      // Saturated front fraction and side load; scripted component extremes.
      load({ax:900,ay:900});load({ax:-900,ay:-900})
      load({speed:40,slope:.18,vertical:.009,deck:{grade:.12,gravity:8.6,attraction:1.55,normalAccel:7.5}})
      load({speed:40,slope:-.18,vertical:-.009,deck:{grade:-.12,gravity:8.6,attraction:1.55,normalAccel:-21}})
    })
    scenario(vehicleID,handling,'free-body-flight-and-landing',{
      roll:.018,pitch:-.027,rollRate:.8,pitchRate:1.1,tumbleRoll:.27,tumblePitch:-.24,
      bankRate:.73,endRate:1.05,airPitch:.03,heaveRate:-.9,wheelImpulse:.06
    },({load,attitude,lift,flight,land})=>{
      lift(-.10)
      for(let i=0;i<10;i++){
        const speed=34+i*.2,airV=3-i*.8,grade=-.11+i*.003
        load({speed,airV,airborne:true,slope:Math.tan(grade),vertical:-.006})
        flight(speed,airV,grade)
      }
      land(9.7,-.21,.65)
      const impact=load({speed:37,ax:-4,ay:8,slope:-.13})
      assert(impact.landing>0);coverage.landingDecay++
      attitude(-4,8)
      const next=load({speed:36,ax:-3,ay:6,slope:-.12})
      assert(next.landing<impact.landing);coverage.landingDecay++
      attitude(-3,6)
      for(let i=0;i<8;i++){load({speed:35-i,ax:-2,ay:-.5});attitude(-2,-.5)}
    })
  }
}

// Stock endpoints including user's primary ID31, and focused rare branch
// witnesses that independent road playback may not hit in a short drive.
for(const vehicleID of [0,1,31,32])for(const handling of ['sport','pro','noobies']){
  scenario(vehicleID,handling,'roll-only',{
    tumbleRoll:.7,bankRate:.8,rollRate:.12,flightRate:-.2,pitch:.1
  },({load,attitude,land})=>{
    load();attitude(0,0,true);land(8,.22,-.9);load();attitude()
  })
  scenario(vehicleID,handling,'end-only-and-clamp',{
    tumblePitch:-.8,endRate:-.7,bankRate:0,flightRate:.31,pitchRate:.2
  },({load,attitude,land})=>{
    load();attitude();land(50,-.22,.9);load();attitude()
  })
  scenario(vehicleID,handling,'flat-landing',{},({land,load})=>{
    land(-4,.13,0);land(2,.13,0);load()
  })
  scenario(vehicleID,handling,'roof-and-near-roll-settle',{
    tumbleRoll:Math.PI-.0002,bankRate:.001,deflection:-.13,heaveRate:-3.3
  },({load,attitude})=>{
    const roof=load({speed:60,vertical:.02});assert.equal(roof.frontLoad,0);assert.equal(roof.rearLoad,0);coverage.roofNoTyres++
    attitude();load()
  })
  scenario(vehicleID,handling,'droop-and-end-settle',{
    tumblePitch:-Math.PI+.0002,endRate:-.001,deflection:.08,heaveRate:3.3,touchSpeed:0
  },({load,attitude})=>{
    load({airborne:true,airV:3});attitude();load()
  })
}
// Actual authored deck geometry witnesses for the primary ZXC. These are
// independent sampled normal-load inputs, not a live drive or contact path.
for(const handling of ['sport','pro','noobies'])for(const index of [0,14])for(const direction of [1,-1]){
  const course=tougeCourse(direction,index)
  scenario(31,handling,'source-route-'+index+'-direction-'+direction,{},({load})=>{
    for(const [i,s] of [0,45,120,199,398,600,851,1090,1312,1777,2192,2399].entries()){
      const speed=[22,41,66][i%3],x=[-3.1,0,3.2][i%3]
      if(course.banked){
        const road={}
        orbitalContact(course,{s,x,v:speed,vx:i%2?2:-2,airborne:false},road)
        load({speed,slope:road.slope,vertical:road.vertical,deck:{grade:road.deckGrade,
          gravity:road.deckGravity,attraction:road.deckAttraction,normalAccel:road.normalAccel}})
        coverage.actualOrbitalSamples++
      }else load({speed,slope:course.grade(s),vertical:course.vertical(s)})
      coverage.actualRoadSamples++
    }
  })
}
assert(Object.values(coverage).every(v=>v>0),JSON.stringify(coverage))
for(let i=0;i<198;i+=6){
  // Mode differences outside this subcomponent must not alter suspension.
  for(const offset of [0,1]){
    assert.deepEqual(scenarios[i+offset].steps,scenarios[i+2+offset].steps)
    assert.deepEqual(scenarios[i+offset].steps,scenarios[i+4+offset].steps)
  }
}
const result={schemaVersion:1,sourceRevision,ruleset,coverage,scenarios}
const bytes=JSON.stringify(result)
if(output)writeFileSync(output,bytes)
console.log(JSON.stringify({profileCount:stock.length,scenarioCount:scenarios.length,operations:scenarios.reduce((n,s)=>n+s.steps.length,0),coverage,oracleBytes:bytes.length,oracleSHA256:sha(bytes)}))
