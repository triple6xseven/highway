// Actual original practice sessions, not component input fixtures or fitted
// trajectories. An observed original Drift and an unmodified twin consume
// the same commands; verify that the observation never changes execution.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const sourceTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const lockFile=new URL('ride-oracle-lock.json',import.meta.url)
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const action=process.argv[2],output=process.argv[3]
assert(['--check','--write'].includes(action)&&process.argv.length<5,'Use --check or --write [output.json]')
let revision=sourceRevision
try{git('cat-file','-e',revision+'^{commit}')}catch{revision='HEAD'}
assert.equal(git('rev-parse',revision+':src'),sourceTree,'Missing exact pinned source tree; fetch '+sourceRevision)
const dir=await mkdtemp(join(tmpdir(),'grounded-ride-oracle-'))
try{
  const archive=join(dir,'oracle.tar')
  git('archive','--format=tar','-o',archive,revision,'src')
  execFileSync('tar',['-xf',archive,'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const load=path=>import(pathToFileURL(join(dir,'src',path)).href)
  const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{ruleset,stepSeconds},{profiles,getSetup},{tougeCourse},{gravity}]=await Promise.all([
    load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('physics/profiles.js'),load('touge-track.js'),load('physics/suspension.js')])
  const course=tougeCourse(1,0)
  assert.deepEqual([course.index,course.direction,course.layout,course.version,course.length,course.halfWidth,course.banked,course.divided],
    [0,1,1,4,2400,6.4,false,false])
  assert.equal(gravity,9.81);assert.equal(stepSeconds,1/120)
  const paths=['src/drift.js','src/touge-run.js','src/physics/session.js','src/physics/vehicle.js','src/physics/collision.js','src/physics/assists.js','src/physics/profiles.js','src/physics/suspension.js','src/physics/version.js','src/physics/tires.js','src/physics/drift-score.js','src/touge-track.js','src/mountain-contract.js','src/conditions.js']
  const lock=JSON.stringify({schemaVersion:1,sourceRevision,sourceTree,ruleset,sourceBlobs:Object.fromEntries(paths.map(path=>[path,git('rev-parse',revision+':'+path)])),
    route:{index:0,layout:1,direction:1,courseVersion:4},vehicleIDs:[1,31],handling:['sport','pro','noobies'],weather:'clear',event:'practice',seed:668,stepHz:120},null,2)+'\n'
  if(action==='--write')await writeFile(lockFile,lock)
  else assert.equal(await readFile(lockFile,'utf8'),lock,'Original source pin changed')
  // Complete state owned by the native GroundedPassSession + the outer ride
  // adapter, no player names, score, records, credentials or ranking proof.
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
      hits:g.hits,cooldown:g.cooldown,impactPeak:g.impactPeak,impact:p.impact,impactSpeed:p.impactSpeed,railGap:p.railGap??null}}}
  function groundProof(g){const p=g.player,d=p.dynamics;return !p.airborne&&!p.prototype&&[p.tumbleRoll,p.tumblePitch,p.airY,p.airV,p.airPitch,
    d.airTime,d.flightAngle,d.flightRate,d.bankRate,d.endRate,d.wheelImpulse,d.preLanding,d.landing,d.touchSpeed].every(x=>x===0)}
  const roadAt=s=>({heading:course.heading(s),curvature:course.curvature(s),height:course.height(s),grade:course.grade(s),vertical:course.vertical(s),bank:course.bank(s),crossSlope:course.surface(s,0,{}).crossSlope})
  function makeGame(id,handling){
    const g=new Drift(668,id)
    assert(startPass(g,'practice',1,{index:0,preset:handling}))
    setWeather(g,'clear')
    assert.deepEqual(g.setup,getSetup(id,null));assert.equal(g.handling,handling)
    assert.equal(g.surface.grip,1);assert.equal(g.surface.practice,true);assert(groundProof(g))
    assert.equal(g.pass.started,false);assert.equal(g.pass.ticks,0)
    return g
  }
  const command=(steer=0,throttle=0,brake=0,handbrake=0,nitro=false)=>({steer,throttle,brake,handbrake,nitro})
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
  function recipe(kind,g,n){
    const p=g.player
    if(kind==='reverse-stop')return command(0,n<200?1:0,n>=200?1:0)
    if(kind==='takeoff-stop'){
      const speed=Math.max(9,p.v),rate=(course.curvature(p.s+5)*speed*speed-1.6*p.x-2.85*p.vx)/speed
      const angle=rate*(g.setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip
      const rack=g.setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
      return command(clamp(angle/rack,-1,1),1,0,0,true)
    }
    // Deliberate rail approach and release at grounded speed, both sides.
    // These are actual controls for the real source vehicle starting at rest.
    const side=p.variant===31?-1:1
    const steer=n<130?0:n<330?side*.55:n<440?0:n<650?-side*.65:0
    const target=n<700?14:7
    return command(steer,clamp(.12+.4*(target-p.v),0,1),clamp(.3*(p.v-target-.2),0,.5))
  }
  const coverage={waiting:0,active:0,contacts:0,newHits:0,cooldownContact:0,left:0,right:0,postHitContinuation:0,sourceAwardChanged:0,
    reverseBlocked:0,takeoffBlocked:0,braking:0,positiveSteer:0,negativeSteer:0,recovering:0,sourceTwinTicks:0}
  const scenarios=[]
  function run(vehicleID,handling,kind,maxTicks){
    const g=makeGame(vehicleID,handling),twin=makeGame(vehicleID,handling)
    // A genuine observation of the original seam, not an alternative solver.
    // Drift.step and driveCourse remain unchanged. The twin has no wrappers.
    let preRail,railResult,afterRail,awardCalls=0,awardChanged=0
    const originalGuardrail=g.guardrail,originalAward=g.award
    g.guardrail=function(fromX){
      preRail={state:capture(this),fromX,curvature:this.curvature,ground:groundProof(this),airborne:this.player.airborne}
      const before=this.hits
      const result=originalGuardrail.call(this,fromX)
      railResult={touched:result,newHit:this.hits!==before}
      afterRail=capture(this)
      return result
    }
    g.award=function(...args){
      const before=capture(this),score=this.score
      const result=originalAward.apply(this,args)
      assert.deepEqual(capture(this),before,'Scoring changed physics-owned state; unsupported')
      if(this.score!==score)awardChanged++
      awardCalls++
      return result
    }
    const initial=capture(g),steps=[]
    let blocked=false,scenarioHits=0
    const runCommand=cmd=>{
      const before=capture(g),attempted=before.history.ticks+1
      preRail=railResult=afterRail=undefined
      const started=activatePass(g,cmd),mirror=activatePass(twin,cmd)
      assert.equal(started,mirror)
      const nullReceipt={attemptedTick:attempted,committedTick:before.history.ticks,departure:null,reverse:null,takeoff:null,preRail:null,rail:null,component:null,scoringAvailable:false}
      if(!started){
        assert.deepEqual(capture(g),before);assert.deepEqual(capture(twin),before)
        steps.push({command:cmd,expected:before,receipt:{...nullReceipt,disposition:'waiting'}})
        coverage.waiting++;return
      }
      assert(groundProof(g),'unsupported start state')
      const departure=roadAt(before.ground.motion.s),previousScore=g.score
      assert.equal(g.curvature,departure.curvature)
      g.step(stepSeconds,passCommand(g,cmd));stepPass(g)
      twin.step(stepSeconds,passCommand(twin,cmd));stepPass(twin)
      const actual=capture(g)
      assert.deepEqual(actual,capture(twin),'Instrumented source differs from untouched original')
      assert.deepEqual(g.player,twin.player);assert.deepEqual(g.judge,twin.judge);assert.equal(g.score,twin.score)
      assert(preRail&&railResult&&afterRail)
      assert.equal(preRail.fromX,before.ground.motion.x)
      assert.equal(preRail.curvature,course.curvature(preRail.state.ground.motion.s))
      assert.equal(g.surface.vertical,departure.vertical)
      assert.equal(g.surface.slope,departure.grade)
      const reverse={hold:actual.history.reverseHold,speed:actual.history.reverseSpeed,station:before.ground.motion.s,
        wouldReverse:actual.history.reverseSpeed>0&&before.ground.motion.s>0}
      const speed=preRail.state.ground.motion.v,support=preRail.state.ground.suspension.support
      const takeoff={speed,departureVertical:departure.vertical,support,wouldLiftOff:speed>19&&departure.vertical*speed*speed<-1.08*gravity&&support<.3}
      coverage.sourceTwinTicks++
      if(reverse.wouldReverse){
        assert(kind==='reverse-stop'&&actual.ground.motion.s<before.ground.motion.s,'Unexpected source reverse')
        steps.push({command:cmd,expected:before,receipt:{...nullReceipt,disposition:'unsupportedReverse',departure,reverse}})
        coverage.reverseBlocked++;blocked=true;return
      }
      if(takeoff.wouldLiftOff||!preRail.ground){
        assert(kind==='takeoff-stop'&&takeoff.wouldLiftOff&&preRail.airborne,'Unexpected source flight or body contact')
        steps.push({command:cmd,expected:before,receipt:{...nullReceipt,disposition:'unsupportedTakeoff',departure,reverse,takeoff}})
        coverage.takeoffBlocked++;blocked=true;return
      }
      assert(groundProof(g)&&preRail.ground,'Grounded mode proof')
      assert.equal(actual.history.ticks,before.history.ticks+1);assert.equal(actual.history.time,before.history.time+stepSeconds)
      assert.equal(actual.ground.motion.s,preRail.state.ground.motion.s)
      assert.equal(actual.ground.motion.yaw,preRail.state.ground.motion.yaw)
      assert.equal(actual.ground.scrub.frontFlex,preRail.state.ground.scrub.frontFlex)
      assert.equal(actual.ground.scrub.rearFlex,preRail.state.ground.scrub.rearFlex)
      // Outer rail stage must not rewrite drivetrain/tyres/loads/histories.
      assert.deepEqual(actual.ground.assists,preRail.state.ground.assists)
      assert.deepEqual(actual.ground.drivetrain,preRail.state.ground.drivetrain)
      assert.deepEqual(actual.ground.force,preRail.state.ground.force)
      assert.equal(actual.ground.motion.frontWheel,preRail.state.ground.motion.frontWheel)
      assert.equal(actual.ground.motion.rearWheel,preRail.state.ground.motion.rearWheel)
      assert.deepEqual(actual.ground.scrub,preRail.state.ground.scrub)
      const {rollRate,pitchRate,...afterSuspension}=actual.ground.suspension
      const {rollRate:oldRoll,pitchRate:oldPitch,...beforeSuspension}=preRail.state.ground.suspension
      assert.deepEqual(afterSuspension,beforeSuspension)
      assert.equal(railResult.newHit,actual.history.hits!==before.history.hits)
      if(railResult.touched){coverage.contacts++;if(preRail.state.ground.motion.x<0)coverage.left++;else coverage.right++}
      if(railResult.newHit){coverage.newHits++;scenarioHits++}
      if(railResult.touched&&!railResult.newHit)coverage.cooldownContact++
      if(before.history.hits>0)coverage.postHitContinuation++
      if(g.score!==previousScore)coverage.sourceAwardChanged++
      if(cmd.brake>0)coverage.braking++
      if(cmd.steer>0)coverage.positiveSteer++
      if(cmd.steer<0)coverage.negativeSteer++
      if(actual.ground.motion.recovering)coverage.recovering++
      coverage.active++
      const witness={motion:preRail.state.ground.motion,rollRate:preRail.state.ground.suspension.rollRate,pitchRate:preRail.state.ground.suspension.pitchRate,input:{fromX:preRail.fromX,curvature:preRail.curvature}}
      steps.push({command:cmd,expected:actual,receipt:{...nullReceipt,disposition:'advanced',committedTick:actual.history.ticks,departure,reverse,takeoff,preRail:witness,rail:railResult}})
    }
    for(const cmd of [command(.5),command(0,.01),command(0,0,1)])runCommand(cmd)
    for(let n=0;n<maxTicks&&!blocked;n++)runCommand(recipe(kind,g,n))
    if(kind==='rail-scrapes'){assert(!blocked&&scenarioHits>=2&&g.pass.ticks===960,'Missing grounded rail trace');assert.equal(g.pass.finished,false)}
    else assert(blocked,kind+' did not reach actual unsupported source branch')
    assert.equal(awardCalls,steps.filter(s=>s.receipt.disposition!=='waiting').length)
    scenarios.push({vehicleID,vehicleName:profiles[vehicleID].name,handling,kind,initial,steps})
  }
  for(const id of [1,31])for(const handling of ['sport','pro','noobies'])run(id,handling,'rail-scrapes',960)
  for(const id of [1,31])run(id,'sport','reverse-stop',900)
  run(31,'sport','takeoff-stop',800)
  assert(Object.values(coverage).every(n=>n>0),JSON.stringify(coverage))
  const result={schemaVersion:1,sourceRevision,ruleset,coverage,scenarios}
  const bytes=JSON.stringify(result)
  if(output)await writeFile(output,bytes)
  console.log(JSON.stringify({scenarios:scenarios.length,commands:scenarios.reduce((n,s)=>n+s.steps.length,0),coverage,
    totals:scenarios.map(s=>({id:s.vehicleID,handling:s.handling,kind:s.kind,steps:s.steps.length,last:s.steps.at(-1).receipt.disposition,station:s.steps.at(-1).expected.ground.motion.s,hits:s.steps.at(-1).expected.history.hits})),
    bytes:Buffer.byteLength(bytes),localSHA256:sha(bytes)}))
}finally{await rm(dir,{recursive:true,force:true})}
