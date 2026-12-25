import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {curvatureAt} from '../src/drift-track.js'
import {configureDrive,chooseDrive} from '../src/physics/session.js'
import {taxiRuleset,rejoinRuleset as ruleset,scoreRulesetFor,stepSeconds as dt} from '../src/physics/version.js'
import {startPass,activatePass,stepPass} from '../src/touge-run.js'
import {PassRun} from '../src/pass-run.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {recoverFreeRoad} from '../src/free-road-recovery.js'
import {followRoad} from './pilot.js'

// A real 1.8s two-sided transfer, then an intentional spin or rail strike.
// A single input is fed identically to the released solver and the fix. No
// pose, wheel loads, slip, judge state, speed, or recovered flags are seeded.
function command(t,side=1){
  const dir=(t>=100?-1:1)*side,frame=t>=100?t-100:t
  return frame<50?{steer:.6*dir,handbrake:1}:{steer:-.33*dir,throttle:.4}
}
function ordinary(version){const g=new Drift(668,1);assert(configureDrive(g,'sport',null,{},version));return g}
function points(g){return g.score}
function motion(p){const {dynamics:{recovering,...dynamics},...body}=p;return {...body,dynamics}}
function pair(before,after,advance=(g,u)=>g.step(dt,u)){
  let releases=0
  let sawLockout=false
  function step(input){
    const p=after.player,d=p.dynamics
    const recovering=d.recovering,prior=after.score,v=p.v,slip=p.slip,yaw=p.yaw,airborne=p.airborne
    advance(before,input);advance(after,input)
    // The test inputs never stop or use the burnout clutch once rolling.
    // Only the stale latch and score may disagree. All physical state other
    // than the corrected boolean remains byte-for-byte identical here.
    assert.deepEqual(motion(after.player),motion(before.player))
    assert(after.score>=prior)
    if(p.dynamics.recovering)assert.equal(after.score,prior,'active spin remains ineligible')
    if(recovering&&!p.dynamics.recovering&&v>5){
      assert(Math.abs(yaw)<.30&&Math.abs(slip)<.08&&!airborne)
      assert(p.dynamics.frontLoad>0&&p.dynamics.rearLoad>0)
      assert.equal(after.score,prior,'no points for the settling tick')
      releases++
    }
    if(after.judge.lockout>0&&after.judge.rejoin)sawLockout=true
  }
  return {step,get releases(){return releases},get sawLockout(){return sawLockout}}
}
for(const type of ['rail','spin'])test(`Linked Sport drift resumes after a real ${type}, without restart or changed steering trajectory`,()=>{
  const old=ordinary(taxiRuleset),now=ordinary(ruleset),drive=pair(old,now)
  assert.notEqual(old.surface.version,now.surface.version)
  assert.equal(scoreRulesetFor(old),scoreRulesetFor(now),'the existing public record identity is preserved')
  assert.equal(old.surface.rollingRecovery,false);assert.equal(now.surface.rollingRecovery,true)
  assert.equal(now.surface.brakePivot,undefined);assert.equal(now.surface.forwardClutch,undefined)
  for(let t=0;t<215;t++)drive.step(command(t))
  assert.equal(now.score,351);assert.equal(old.score,351);assert.equal(now.switches,1)
  for(let t=0;t<260;t++)drive.step(type==='rail'?{steer:.95,throttle:1}:{steer:.98,handbrake:1})
  const brokenOld=old.score,brokenNew=now.score
  assert.equal(old.player.dynamics.recovering,1)
  assert.equal(old.hits,type==='rail'?2:0)
  if(type==='spin')assert.equal(now.player.dynamics.recovering,1)
  for(let t=0;t<500;t++)drive.step(followRoad(now,curvatureAt,18))
  const settled=now.player
  assert(now.player.v>17&&Math.abs(settled.slip)<.01&&Math.abs(settled.yaw)<.05)
  assert.equal(old.player.dynamics.recovering,1,'archived solver intentionally keeps the old latch semantics')
  assert.equal(now.player.dynamics.recovering,0)
  assert.equal(now.judge.rejoin,false);assert.equal(now.judge.lockout,0)
  assert(drive.releases>0)
  if(type==='spin')assert(drive.sawLockout&&old.judge.rejoin&&old.judge.lockout===.8)
  const beforeRetry=now.score
  for(let t=0;t<215;t++)drive.step(command(t))
  assert.equal(old.score,brokenOld,'release reproduction: stuck for the entire retry')
  assert(now.score>beforeRetry+100,'new natural slide is awarded normally')
  assert.equal(now.hits,old.hits)
  assert.equal(now.score,type==='rail'?1448:830)
  assert.equal(old.score,type==='rail'?968:714)
  assert.equal(brokenNew,type==='rail'?1086:714)
  // Exact checkpoint restoration keeps both the old and new input rules.
  for(const g of [old,now]){
    const copy=restoreCheckpoint(checkpoint(g))?.race
    assert(copy);assert.equal(copy.surface.version,g.surface.version)
    assert.equal(checkpoint(copy),checkpoint(g))
    for(let i=0;i<60;i++){
      const u=followRoad(g,curvatureAt,18);g.step(dt,u);copy.step(dt,u)
    }
    assert.equal(checkpoint(copy),checkpoint(g))
  }
})

for(const [index,linked,stuck,recovered,eligible] of [[16,234,398,555,174],[15,236,402,561,173],[11,231,385,483,125]]){
  test(`Downhill ${index}: live PassRun HUD points recover after a Linked spin, not merely the hidden race score`,()=>{
    const make=version=>{
      const g=new Drift(668,1)
      assert(startPass(g,'practice',1,{index,preset:'sport',version}));assert(activatePass(g,{throttle:1}))
      const run=new PassRun();run.bind(g,index)
      return {g,run}
    }
    const a=make(taxiRuleset),b=make(ruleset)
    const advance=(g,u)=>{
      const run=g===a.g?a.run:b.run,before=run.score
      g.step(dt,u);stepPass(g);run.tick(g)
      if(g.player.dynamics.recovering)assert.equal(run.score,before,'PassRun awards nothing during spin')
    }
    const drive=pair(a.g,b.g,advance),g=b.g
    for(let t=0;t<3000&&g.player.v<21.5;t++)drive.step(followRoad(g,g.course.curvature,22))
    assert(g.player.v>=21.5)
    for(let t=0;t<215;t++)drive.step(command(t))
    assert.equal(a.run.score,linked);assert.equal(b.run.score,linked);assert.equal(g.switches,1)
    for(let t=0;t<(index===11?80:89);t++)drive.step({steer:.6,handbrake:index===11?1:.45,throttle:0})
    assert.equal(a.run.score,stuck);assert.equal(b.run.score,stuck);assert.equal(g.player.dynamics.recovering,1)
    let minV=Infinity
    for(let t=0;t<700;t++){
      drive.step(followRoad(g,g.course.curvature,18));minV=Math.min(minV,g.player.v)
    }
    assert(minV>2.5,'no stopped-car recovery, only ordinary rolling tyres')
    assert.equal(g.hits,0);assert.equal(a.g.player.dynamics.recovering,1)
    assert.equal(g.player.dynamics.recovering,0);assert.equal(g.judge.lockout,0);assert.equal(g.judge.rejoin,false)
    assert(drive.releases>0&&drive.sawLockout)
    assert.equal(b.run.score,stuck,'the straight recovery is not a paid drift')
    let qualified=0
    for(let t=0;t<215;t++){
      drive.step(command(t,g.player.x>1?-1:1))
      const p=g.player,d=p.dynamics,angle=Math.abs(p.slip)
      if(p.v>10&&d.longitudinal>6&&d.rearLoad>0&&-Math.sign(p.slip)*d.rearSlip>.067&&angle>.145&&angle<1.04)qualified++
    }
    assert.equal(qualified,eligible,'a real subsequent slide with loaded tyres and sufficient speed')
    assert.equal(a.run.score,stuck);assert.equal(b.run.score,recovered)
    assert.equal(g.hits,0);assert.equal(g.warps,undefined)
    assert(b.run.active&&!b.run.waiting)
  })
}

test('changing handling or using the ordinary Recover action cannot permanently suppress the next linked drift',()=>{
  for(const action of ['pro','noobies','recover']){
    const g=ordinary(ruleset)
    for(let t=0;t<215;t++)g.step(dt,command(t))
    for(let t=0;t<260;t++)g.step(dt,{steer:.98,handbrake:1})
    assert.equal(g.player.dynamics.recovering,1)
    const score=points(g)
    if(action==='recover')assert.equal(recoverFreeRoad(g),true)
    else assert(chooseDrive(g,action,null,{},true))
    assert.equal(g.score,score,'action itself is not rewarded')
    for(let t=0;t<800;t++)g.step(dt,followRoad(g,curvatureAt,18))
    assert.equal(g.player.dynamics.recovering,0)
    assert.equal(g.judge.rejoin,false);assert.equal(g.judge.lockout,0)
    assert(chooseDrive(g,'sport',null,{},true))
    const before=g.score
    for(let t=0;t<215;t++)g.step(dt,command(t))
    assert(g.score>before,'real drift after '+action)
  }
})
