import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {climbs,crest} from '../src/city/climbs.js'
import {PassRun} from '../src/pass-run.js'
import {setWeather} from '../src/conditions.js'
import {stepSeconds} from '../src/physics/version.js'
import {downhillPilot} from './downhill-pilot.js'

function finishAndExit(){
  const gate=climbs[9],game=new City(7,1,'sport'),results=[]
  const run=new PassRun(row=>results.push(row))
  setWeather(game,'clear')
  assert.ok(game.startRidge(gate,1))
  const warp=game.warps
  run.bind(game,gate.index)
  const step=()=>{
    game.step(stepSeconds,game.player.ridge?
      downhillPilot(game,game.player.climb<295?36:15):{throttle:0,brake:1,steer:0})
    run.tick(game)
  }
  for(let i=0;i<20000&&game.player.ridge;i++)step()
  assert.equal(game.player.ridge,0,'The car must really drive out of the pass')
  assert.equal(game.warps,warp,'Not a fast travel')
  assert.equal(results.length,1)
  assert.ok(results[0].valid)
  assert.equal(results[0].index,gate.index)
  assert.ok(game.player.s>crest)
  return {game,run,gate,step,results}
}

test('a fast City finish stays visible through the original 4.5-second window without retaining a timed course',()=>{
  const {game,run,step,results}=finishAndExit()
  assert.equal(run.result,results[0])
  assert.equal(run.index,-1)
  assert.equal(run.armed,false)
  assert.equal(run.active,false)
  assert.equal(run.elapsed,0)
  assert.ok(run.displayUntil-game.time>.5,'Regression: the car must exit before the receipt expires')
  const expiry=run.displayUntil
  while(game.time+stepSeconds<expiry){step();assert.equal(run.result,results[0])}
  step()
  assert.equal(run.result,null)
  assert.equal(run.displayUntil,-1)
  assert.equal(results.length,1)
})

test('restarting, switching passes, or leaving a session never carries over its finish receipt',()=>{
  for(const action of ['restart','switch','travel','session']){
    const {game,run,gate,results}=finishAndExit()
    assert.equal(run.result,results[0])
    let next=game
    if(action==='restart')assert.ok(game.startRidge(gate,1))
    else if(action==='switch')assert.ok(game.startRidge(climbs[3],1))
    else if(action==='travel')assert.ok(game.travel('orbital'))
    else{
      next=new City(7,1,'sport')
      next.warps=game.warps // Coincidentally equal warp ID, different session.
      next.time=game.time
    }
    run.tick(next)
    assert.equal(run.result,null,action)
    assert.equal(results.length,1,action)
  }
})
