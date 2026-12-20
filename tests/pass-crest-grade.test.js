import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {setupPass} from '../src/touge-run.js'
import {stepSeconds} from '../src/physics/version.js'

test('grounded Downhill ticks sample the departure grade only; takeoff through touchdown also sample the arrival',()=>{
  const game=new Drift(668,1)
  setupPass(game,1,{index:9})
  const p=game.player,base=game.course
  const grades=[]
  let vertical=0
  game.course={...base,grade(s){grades.push(s);return -.05},height:s=>-.05*s,vertical:()=>vertical}
  p.v=p.dynamics.frontWheel=p.dynamics.rearWheel=40
  const advance=()=>{
    grades.length=0
    const from=p.s
    game.step(stepSeconds,{throttle:.4})
    assert(p.s>from)
    return from
  }
  let from=advance()
  assert.equal(p.airborne,false)
  assert.deepEqual(grades,[from])
  vertical=-.12
  from=advance()
  assert.equal(p.airborne,true)
  assert.deepEqual(grades,[from,p.s])
  vertical=0
  // Force a late-flight descent, so the first touchdown step is covered too.
  p.airV=-6;p.airY=.001
  from=advance()
  assert.equal(p.airborne,false)
  assert.deepEqual(grades,[from,p.s])
  from=advance()
  assert.deepEqual(grades,[from])
})
