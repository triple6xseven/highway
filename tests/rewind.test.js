import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {DriveRewind} from '../src/drive-rewind.js'
import {startPass} from '../src/touge-run.js'
import {stepSeconds as dt} from '../src/physics/version.js'

const coast=Object.freeze({})
const brake=Object.freeze({brake:1})

function practice(){
  const game=new Drift(668,0)
  assert(startPass(game,'practice',1))
  game.player.s=30
  game.curvature=game.course.curvature(game.player.s)
  return game
}

function run(game,ticks,command,history){
  for(let i=0;i<ticks;i++){
    game.step(dt,command)
    history?.record(game)
  }
}

function rewindToFirst(game,history){
  assert(history.begin(game))
  for(let frame=0;frame<120;frame++)history.step(game,1/60)
  history.end(game)
}

test('rewinding a reversing mountain practice car to a parked frame clears the reverse state',()=>{
  const game=practice(),history=new DriveRewind(),p=game.player
  run(game,60,coast,history)
  const parked=p.s
  run(game,240,brake,history)
  assert(p.reverseSpeed>0)
  rewindToFirst(game,history)
  assert.equal(p.s,parked)
  assert.equal(p.reverseSpeed,0)
  assert.equal(p.reverseHold,0)
  game.step(dt,coast)
  assert.equal(p.s,parked)
  game.step(dt,brake)
  assert.equal(p.reverseSpeed,0)
  assert.equal(p.reverseHold,dt)
})

test('rewinding to an active reverse frame restores speed and the engaged brake hold',()=>{
  const game=practice(),history=new DriveRewind(),p=game.player
  run(game,100,brake)
  const [station,speed,hold]=[p.s,p.reverseSpeed,p.reverseHold].map(Math.fround)
  assert(speed>0&&speed<5&&hold>.38)
  history.record(game)
  run(game,120,coast,history)
  assert.equal(p.reverseSpeed,0)
  rewindToFirst(game,history)
  assert.equal(p.s,station)
  assert.equal(p.reverseSpeed,speed)
  assert.equal(p.reverseHold,hold)
  game.step(dt,brake)
  assert(p.s<station&&p.reverseSpeed>speed)
})
