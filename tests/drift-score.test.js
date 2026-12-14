import test from 'node:test'
import assert from 'node:assert/strict'
import { Drift } from '../src/drift.js'
import { Arcade } from '../src/arcade.js'
import { checkpoint,restoreCheckpoint } from '../src/checkpoint.js'
import { configureDrive,recordStore } from '../src/physics/session.js'
import { driftFeedback,scoreDrift } from '../src/physics/drift-score.js'
import { rulesetFor,firstRuleset,ruleset,stepSeconds as dt } from '../src/physics/version.js'

const make=(variant=0,preset='sport',version=ruleset)=>{
  const g=new Drift(668,variant)
  configureDrive(g,preset,null,{},version)
  return g
}
const command=t=>{
  const dir=t>=100?-1:1, frame=t>=100?t-100:t
  return frame<50?{steer:.6*dir,handbrake:1}:{steer:-.33*dir,throttle:.4}
}
const play=(g,start=0,end=215)=>{
  for(let t=start;t<end;t++)g.step(dt,command(t))
}
test('Two actual handbrake entries with countersteer link exactly once in all five Sport cars',()=>{
  for(let i=0;i<5;i++){
    const game=make(i)
    play(game,0,100)
    assert(game.score>30 && game.score<120)
    assert.equal(game.switches,0)
    const saved=restoreCheckpoint(checkpoint(game)).race
    play(game,100)
    play(saved,100)
    assert.equal(game.switches,1)
    assert.equal(game.multiplier,2)
    assert.equal(game.hits,0)
    assert.equal(driftFeedback(game),'Transition')
    assert(game.score>=300)
    assert.equal(checkpoint(saved),checkpoint(game))
  }
})

test('A spin, stop, teleport, rear axle without load and a guardrail cannot farm a chain',()=>{
  for(const trouble of ['spin','stop','teleport','air','rail','pose','no slip']){
    const game=make(1)
    play(game,0,77)
    const p=game.player,score=game.score
    assert(score>0 && game.drifting)
    if(trouble==='spin')p.dynamics.recovering=1
    if(trouble==='stop')p.v=0
    if(trouble==='teleport')p.s+=200
    if(trouble==='air')p.dynamics.rearLoad=0
    if(trouble==='rail'){p.x=8;game.guardrail()}
    if(trouble==='pose')p.yaw=0
    if(trouble==='no slip')p.dynamics.rearSlip=0
    for(let i=0;i<220;i++){
      p.s+=p.v*dt
      p.x+=p.vx*dt
      scoreDrift(game,dt)
    }
    assert.equal(game.score,score,trouble)
    assert.equal(game.chain,0,trouble)
    assert.equal(game.switches,0)
  }
})
test('Steering noise, brake lock in a straight line and an uncorrected Pro spin cannot build a multiplier',()=>{
  for(const type of ['chatter','braking','spin']){
    const game=make(1,'pro')
    for(let i=0;i<480;i++){
      game.step(dt,{steer:type==='spin'?.75:type==='chatter'?((i%2)*2-1)*.2:0,handbrake:type==='chatter'?0:1})
    }
    assert.equal(game.multiplier,1)
    assert.equal(game.chain,0)
    assert.equal(game.switches,0)
    if(type!=='spin')assert.equal(game.score,0)
  }
})
test('A stable inside line clips only once and a clean sector requires sustained forward motion',()=>{
  function arc(x,sign){
    const game=make(1),p=game.player
    game.curvature=.016
    p.x=game.judge.x=x
    p.slip=p.yaw=game.judge.slip=sign*.31
    Object.assign(p.dynamics,{rearSlip:-sign*.3,rearLoad:4500})
    for(let t=0;t<270;t++){
      p.s+=p.v*dt/(1-game.curvature*p.x)
      game.time+=dt
      game.award(dt)
    }
    return game
  }
  const clean=arc(5.8,1),outside=arc(-5.8,1),wrong=arc(5.8,-1)
  assert.equal(clean.judge.clips,1)
  assert.equal(clean.judge.cleanSectors,1)
  assert.equal(outside.judge.clips,0)
  assert.equal(wrong.judge.clips,0)
  assert(clean.score>outside.score && outside.score>wrong.score)
})
test('v1 checkpoints keep their judge and personal best, fresh Sport runs use the new board',()=>{
  const old=make(1,'sport',firstRuleset)
  play(old,0,96)
  const resume=restoreCheckpoint(checkpoint(old)).race
  assert.equal(resume.judge,undefined)
  play(resume,96)
  play(old,96)
  assert.equal(checkpoint(resume),checkpoint(old))
  const fresh=make(1),free=new Arcade()
  configureDrive(free,'sport')
  const saved={driftBest:91}
  recordStore(saved,resume).driftBest=551
  assert.equal(recordStore(saved,fresh).driftBest,0)
  assert.equal(recordStore(saved,new Drift()).driftBest,91)
  const olderFree=new Arcade()
  configureDrive(olderFree,'sport',null,{},firstRuleset)
  assert.equal(rulesetFor(olderFree),firstRuleset)
  const previous=restoreCheckpoint(checkpoint(olderFree)).race
  assert.equal(rulesetFor(previous),firstRuleset)
  assert.equal(rulesetFor(free),ruleset)
  recordStore(saved,previous).arcadeBest=734
  assert.equal(recordStore(saved,free).arcadeBest,0)
  assert.equal(rulesetFor(fresh),ruleset)
  for(const change of [s=>s.physics.version=firstRuleset,s=>s.state.judge.reason=999,
     s=>s.state.judge.s+=8,s=>s.state.judge.smooth=-.1,s=>s.state.links=80]){
    const snapshot=JSON.parse(checkpoint(fresh))
    change(snapshot)
    assert.equal(restoreCheckpoint(JSON.stringify(snapshot)),null)
  }
})
