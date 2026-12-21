import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {startPass,activatePass,passCommand,stepPass,encodePass,passCheck,verifyPass} from '../src/touge-run.js'
import {followRoad} from './pilot.js'
import {selectPass} from '../src/touge-track.js'

function finish(){
  const g=new Drift(668,0)
  assert(startPass(g,'attack',1))
  assert(activatePass(g,{throttle:.6}))
  for(let n=0;n<24000&&!g.pass.finished;n++){
    g.step(1/120,passCommand(g,followRoad(g,g.course.curvature,15)))
    stepPass(g)
  }
  assert(g.pass.finished&&!g.pass.invalid)
  return [encodePass(g),g.pass.ticks+240*g.hits,g.pass.ticks]
}
test('saved Time Attack verifies identical inputs across real task boundaries; cancellation cannot approve a record',async()=>{
  const [json,score,ticks]=finish()
  // Count true physics steps, not calls to a test substitute for the verifier.
  const step=Drift.prototype.step
  let steps=0
  Drift.prototype.step=function(...args){steps++;return step.apply(this,args)}
  try{
    let yields=0,last=0,maximum=0
    const pause=async()=>{
      if(++yields===1)assert.equal(steps,0,'must return to the event loop before replaying')
      maximum=Math.max(maximum,steps-last);last=steps
    }
    const job=passCheck(json,1,0)
    assert.equal(await job.read(undefined,pause),score)
    maximum=Math.max(maximum,steps-last)
    assert(yields>=Math.ceil(ticks/512))
    assert(maximum<=512)
    assert.equal(steps,ticks)
    assert(verifyPass(json,1,0))
    assert.equal(steps,ticks,'retry uses the successful exact record')
    assert.equal(await passCheck(json,-1,0).read(),null,'do not borrow a verdict for another direction')
    const bad=JSON.stringify({...JSON.parse(json),hits:1})
    assert.equal(await passCheck(bad,1,0).read(undefined,pause),null,'must verify the physics finish')
    let active=true,n=0
    const canceled=passCheck(json+' ',1,0)
    steps=0
    assert.equal(await canceled.read(()=>active,async()=>{if(++n===3)active=false}),null)
    assert(steps>0&&steps<=1024)
    const partial=steps
    assert(verifyPass(json+' ',1,0))
    assert.equal(steps,partial+ticks,'a cancelled result cannot mark an unverified tape as valid')

    // A different positive cache entry must not make an already validated
    // menu action replay all its physics in the user's tap callback.
    steps=0
    const launch=new Drift(668,0)
    assert(startPass(launch,'attack',1,{},job.replay));assert(launch.ghost)
    assert.equal(steps,0)
    for(const invalid of [{},canceled.replay]){
      const other=new Drift(668,0)
      startPass(other,'attack',1,{},invalid);assert(!other.ghost)
    }
    const uphill=new Drift(668,0)
    startPass(uphill,'attack',-1,{},job.replay);assert(!uphill.ghost)
    const anotherRoute=new Drift(668,0)
    try{selectPass(1);startPass(anotherRoute,'attack',1,{},job.replay);assert(!anotherRoute.ghost)}
    finally{selectPass(0)}
    assert.equal(steps,0)

    // Terminal pagehide/visibility can finish the same pending job in-place.
    const pending=passCheck(json+'  ',1,0)
    steps=0;n=0
    assert.equal(await pending.read(undefined,async()=>{
      if(++n===3){assert(steps>0&&steps<ticks);assert.equal(pending.flush(),score)}
    }),score)
    assert.equal(steps,ticks,'foreground chunks and lifecycle flush cannot duplicate ticks')
    assert.equal(pending.flush(),score)
    assert.equal(steps,ticks)
  }finally{Drift.prototype.step=step}
})
