import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseDrive,configureDrive,recordStore } from '../src/physics/session.js'
import { TickClock,stepSeconds } from '../src/physics/version.js'
import { Arcade } from '../src/arcade.js'
import { Drift } from '../src/drift.js'
import { Race } from '../src/race.js'
import { checkpoint,restoreCheckpoint } from '../src/checkpoint.js'
import { selectPreset } from '../src/physics/profiles.js'
import { trafficOverlap } from '../src/physics/collision.js'

test('Pause can switch handling in all solo modes and preserve a resumable state',()=>{
  for(const Game of [Race,Drift,Arcade]){
    const game=new Game(152,1)
    for(const preset of ['sport','pro','classic']){
      const position=[game.player.x,game.player.s]
      const vehicle=game.player.dynamics
      assert(chooseDrive(game,preset,null,{},true))
      assert.deepEqual([game.player.x,game.player.s],position)
      if(preset==='pro')assert.equal(game.player.dynamics,vehicle)
      game.step(stepSeconds,{throttle:.6})
      const resumed=restoreCheckpoint(checkpoint(game,{mixed:game.mixed}))
      assert.equal(resumed.race.handling??'classic',preset)
      assert(resumed.extra.mixed)
    }
  }
})

const input=tick=>({
  throttle:tick%1100<900?.93:0, brake:tick%1100<900?0:.75, handbrake:tick%770<24?.68:0,
  nitro:tick%1500>1430, steer:Math.sin(tick/105)*.22
})
function simulate(Mode,variant,preset,hz){
  const game=new Mode(123,variant)
  assert.ok(configureDrive(game,preset,selectPreset(null,'grip')))
  const clock=new TickClock()
  let tick=0
  for(let n=0;n<18*hz;n++){
    const count=clock.add(1/hz)
    for(let i=0;i<count;i++)game.step(stepSeconds,input(tick++))
  }
  assert.equal(clock.ticks,18*120)
  return game
}
test('TickClock retains half a second and explicitly flags suspension',()=>{
  const clock=new TickClock()
  assert.equal(clock.add(.5),60)
  assert.equal(clock.add(.006),0)
  assert.equal(clock.add(.006),1)
  assert.equal(clock.add(1.05),-1)
  assert.equal(clock.interruptions,1)
  assert.equal(clock.add(1/120),1)
})

for(const preset of ['sport','pro'])for(const Mode of [Arcade,Drift]){
  test(Mode.name+' '+preset+' preserves all five cars across cadence and checkpoint boundaries',()=>{
    for(let i=0;i<5;i++){
      const game=simulate(Mode,i,preset,120)
      for(const hz of [30,60,90]){
        const again=simulate(Mode,i,preset,hz)
        assert.equal(again.score,game.score)
        assert.equal(again.hits,game.hits)
        for(const key of ['v','vx','s','x','yaw','rpm','slip']){
          assert(Math.abs(again.player[key]-game.player[key])<1e-6,key+' at '+hz+' Hz')
        }
      }
      const snap=checkpoint(game)
      const loaded=restoreCheckpoint(snap)?.race
      assert(loaded && loaded.handling===preset)
      assert.equal(loaded.tune.preset,'grip')
      for(let j=0;j<240;j++){
        game.step(stepSeconds,input(j))
        loaded.step(stepSeconds,input(j))
      }
      assert.equal(checkpoint(loaded),checkpoint(game))
      for(const corrupt of [
        save=>save.physics.version='old',save=>save.physics.counterAssist=2,
        save=>save.physics.tune.version++,save=>save.state.player.dynamics.yawRate=900,
        save=>save.state.player.dynamics.frontLoad='90',save=>save.physics.preset='classic'
      ]){
        const save=JSON.parse(snap)
        corrupt(save)
        assert.equal(restoreCheckpoint(JSON.stringify(save)),null)
      }
    }
  })
}
test('Classic and paired runs cannot acquire new handling or overwrite another board',()=>{
  const classic=new Arcade()
  const original=checkpoint(classic)
  assert.equal(JSON.parse(original).version,1)
  assert.equal(checkpoint(restoreCheckpoint(original).race),original)
  for(const game of [new Race(),new Arcade(1,0,{seat:1,traffic:false}),{trial:true},{match:{}}]){
    assert.equal(configureDrive(game,'pro'),false)
  }
  const scores={arcadeBest:100,driftBest:500}
  for(const handling of ['sport','pro']){
    const modern=new Arcade()
    configureDrive(modern,handling)
    assert.equal(recordStore(scores,modern).arcadeBest,0)
    recordStore(scores,modern).arcadeBest=200
  }
  assert.equal(recordStore(scores,classic).arcadeBest,100)
  assert.equal(Object.keys(scores.records).length,2)
})
test('Spun cars still contact traffic, rail impacts dissipate rotation without adding speed',()=>{
  assert.equal(trafficOverlap(.8,2,-1,0),true)
  assert.equal(trafficOverlap(0,5,-1,0),false)
  const game=new Arcade()
  configureDrive(game,'pro')
  const p=game.player
  p.x=15.8
  p.yaw=Math.PI
  p.v=22
  p.dynamics.yawRate=2
  game.step(stepSeconds,{})
  assert.equal(game.hits,1)
  assert.equal(p.dynamics.yawRate,0)
  assert(p.v<22 && Math.abs(p.x)<15.1)
})

test('Randomized 20-minute simulation across all five models keeps memory and forces bounded',()=>{
  let seed=6841
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(const Mode of [Arcade,Drift])for(let i=0;i<5;i++){
    const game=new Mode(604,i)
    configureDrive(game,i%2?'pro':'sport')
    let state={}
    for(let j=0;j<120*120;j++){
      if(j%45===0)state={steer:rand()*2-1,throttle:rand(),brake:rand()>.75?rand():0,handbrake:rand()>.88?1:0,nitro:rand()>.87}
      game.step(stepSeconds,state)
      const p=game.player
      assert(p.s>=0 && p.v>=0 && p.v<150 && Math.abs(p.x)<=16)
      assert(game.traffic.length<=40 && game.ramps.length<=4)
      if(j%600===0){
        assert(Object.values(p.dynamics).every(Number.isFinite))
        assert.ok(restoreCheckpoint(checkpoint(game)))
      }
    }
  }
})
