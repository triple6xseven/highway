// Execute the actual, unchanged standalone web game, not a second copy of the crest equations.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274', tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const output=process.argv[2];assert(output&&process.argv.length===3)
let rev=pin
try {git('cat-file','-e',pin+'^{commit}')} catch {rev='HEAD'}
assert.equal(git('rev-parse',rev+':src'),tree,'Unqualified source tree')
const dir=await mkdtemp(join(tmpdir(),'ios-crest-'))
try {
  const archive=join(dir,'src.tar')
  git('archive','-o',archive,rev,'src');execFileSync('tar',['-xf',archive,'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const load=(p)=>import(pathToFileURL(join(dir,'src',p)).href)
  const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{stepSeconds,ruleset}]=await Promise.all([
    load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js')])
  const cmd=(steer=0,throttle=0,brake=0,handbrake=0)=>({steer,throttle,brake,handbrake,nitro:false})
  const assist=p=>({wheelAngle:p.dynamics.wheelAngle,steer:p.steer,boost:p.boost,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,tank:p.tank,empty:p.empty})
  const drive=p=>{const d=p.dynamics;return {rpm:p.rpm,gear:p.gear,shift:p.shift,turbo:d.turbo,torque:d.torque,axleTorque:d.axleTorque,overrun:d.overrun}}
  const suspension=p=>{const d=p.dynamics;return {
    roll:p.roll,rollRate:p.rollRate,pitch:p.pitch,pitchRate:p.pitchRate,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,airPitch:p.airPitch,
    deflection:d.deflection,heaveRate:d.heaveRate,touchSpeed:d.touchSpeed,airTime:d.airTime,flightAngle:d.flightAngle,flightRate:d.flightRate,bankRate:d.bankRate,
    endRate:d.endRate,wheelImpulse:d.wheelImpulse,preLanding:d.preLanding,landing:d.landing,gradeForce:d.gradeForce,support:d.support,
    frontLoad:d.frontLoad,rearLoad:d.rearLoad,transfer:d.transfer}}
  const scrub=p=>{const d=p.dynamics;return {frontFlex:d.frontFlex,rearFlex:d.rearFlex,frontSlide:d.frontSlide,rearSlide:d.rearSlide}}
  const force=p=>{const d=p.dynamics;return {front:{fx:d.frontFx,fy:d.frontFy,limit:d.frontLimit,slip:d.frontSlip,longSlip:d.frontLongSlip},
    rear:{fx:d.rearFx,fy:d.rearFy,limit:d.rearLimit,slip:d.rearSlip,longSlip:d.rearLongSlip},ax:d.ax,ay:d.ay}}
  function capture(g){const p=g.player,d=p.dynamics,pass=g.pass;return {ground:{vehicleID:p.variant,handling:g.handling,tick:pass.ticks,
    motion:{v:p.v,vx:p.vx,x:p.x,s:p.s,yaw:p.yaw,heading:p.heading,slip:p.slip,longitudinal:d.longitudinal,lateral:d.lateral,frontWheel:d.frontWheel,rearWheel:d.rearWheel,yawRate:d.yawRate,recovering:!!d.recovering},
    assists:assist(p),drivetrain:drive(p),suspension:suspension(p),scrub:scrub(p),force:force(p)},
    history:{started:pass.started,ticks:pass.ticks,time:g.time,reverseHold:p.reverseHold??0,reverseSpeed:p.reverseSpeed??0,
      hits:g.hits,cooldown:g.cooldown,impactPeak:g.impactPeak,impact:p.impact,impactSpeed:p.impactSpeed,railGap:p.railGap??null},crest:{airborne:p.airborne,airY:p.airY,airV:p.airV,landings:p.landings}}}
  function run(name) {
    const make=()=>{const g=new Drift(668,31);assert(startPass(g,'practice',1,{index:0,preset:'sport'}));setWeather(g,'clear');return g}
    const g=make(),twin=make(),rows=[];let lift=0,land=0,air=0,maxY=0
    const guardrail=g.guardrail;let beforeRail,rail
    g.guardrail=function(fromX){beforeRail=capture(this);const hits=this.hits;const touched=guardrail.call(this,fromX);rail={touched,newHit:this.hits!==hits};return touched}
    for(let i=0;i<520;i++) {
      const p=g.player
      let command={...cmd(0,1),nitro:true}
      if(p.airborne&&name==='brake')command=cmd(0,0,1)
      if(p.airborne&&name==='coast')command=cmd()
      if(p.airborne&&name==='air-steer')command={...cmd(.35,1),nitro:true}
      if(name==='rolled-refusal'&&i>=310)command={...cmd(.15,1),nitro:true}
      if(land)command=cmd(0,0,.3)
      const wasAir=p.airborne
      for(const driver of [g,twin]){assert(activatePass(driver,command));driver.step(stepSeconds,passCommand(driver,command));stepPass(driver)}
      assert.deepEqual(g.player,twin.player);assert.deepEqual(capture(g),capture(twin));assert.deepEqual(g.judge,twin.judge);assert.equal(g.score,twin.score)
      if(!wasAir&&p.airborne){lift=i+1}
      if(wasAir&&!p.airborne){land=i+1}
      if(p.airborne){air++;maxY=Math.max(maxY,p.airY)}
      rows.push({command,expected:capture(g),beforeRail,rail})
      if(name==='rolled-refusal'&&lift){assert(p.tumbleRoll!==0);break}
      assert.equal(p.tumbleRoll,0);assert.equal(p.tumblePitch,0);assert.equal(p.dynamics.bankRate,0);assert.equal(p.dynamics.endRate,0)
    }
    assert(lift>0)
    if(name!=='rolled-refusal'){
      assert.equal(lift,321);assert.equal(land,371);assert.equal(air,50);assert(maxY>.12 && maxY<.14)
      assert(rows[land-1].expected.ground.suspension.preLanding>2)
      assert.equal(rows[land].expected.ground.suspension.preLanding,0)
      assert(rows[land].expected.ground.suspension.landing>4)
      assert.equal(rows.at(-1).expected.crest.landings,1)
    }
    return {name,rows,lift,land,air,maxY}
  }
  // Actual longer zero-steering full Nitro ride. It lands the first crest,
  // but later rail travel launches a tilted body. This trace is a negative
  // scope boundary, not a qualification of full Canyon or contact dynamics.
  const long=(()=>{
    const g=new Drift(668,31);assert(startPass(g,'practice',1,{index:0,preset:'sport'}));setWeather(g,'clear')
    const rows=[];let lastAir=false
    for(let i=0;i<3000;i++){
      const command={...cmd(0,1),nitro:true};assert(activatePass(g,command));g.step(stepSeconds,passCommand(g,command));stepPass(g)
      const p=g.player;rows.push({command,expected:capture(g)})
      if(!lastAir&&p.airborne&&p.tumbleRoll!==0){assert.equal(i+1,2184);assert.equal(p.landings,1);return rows}
      lastAir=p.airborne
    }
    assert.fail('Expected later rolled takeoff')
  })()
  const scenarios=['nitro','brake','coast','air-steer','rolled-refusal'].map(run)
  await writeFile(output,JSON.stringify({pin,ruleset,scenarios,long}))
  console.log('Pinned web crest oracle:',scenarios.map(x=>`${x.name}:${x.rows.length} lift=${x.lift} land=${x.land} maxY=${x.maxY}`).join(', '))
} finally {await rm(dir,{recursive:true,force:true})}
