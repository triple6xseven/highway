import test from 'node:test'
import assert from 'node:assert/strict'
import {RideTrace} from '../src/ride-trace.js'
import {spikeColumns} from '../diagnostics/format.js'

function recorder(t){
  let end
  t.mock.method(performance,'now',()=>end)
  const times={bins:new Uint32Array(501),add(gap){this.peak=Math.max(this.peak,gap)}}
  const trace=new RideTrace(90,()=>({transport:{sent:0,skipped:0},extra:{area:()=>'Ember Circuit',slide:()=>false}}),
    {changed(){},add(){}},times,[])
  const game={city:true,player:{ridge:true}}
  const world={target:30,renderer:{info:{render:{calls:1,triangles:2}}}}
  return {
    trace,
    draw(now){trace.callback(now,1);trace.simulation(1,1);end=now+4;trace.draw(now,1,1,game,world)},
    skip(now,sim,rest){trace.callback(now,1);trace.simulation(sim,1);end=now+1+sim+rest;trace.skip()},
    worst(name){return trace.worst[spikeColumns.indexOf(name)]}
  }
}

test('capped diagnostics separate skipped callback CPU from the longest gap outside game work',t=>{
  const {trace,draw,skip,worst}=recorder(t)
  draw(100)                  // ends at 104
  skip(117,8,2)             // enters 118, ends 128: 14 ms outside, 10 ms inside
  skip(133,1,6)             // enters 134, ends 141: 6 ms outside
  draw(153)                  // enters 154: another 13 ms outside
  assert.equal(worst('gap10'),530)
  assert.equal(worst('skips'),2)
  assert.equal(worst('outsideFrame10'),140)
  assert.equal(trace.free,14)
  assert.equal(trace.work,10)
  assert.equal(trace.otherWork,6)
  // No skip: an actual long interruption still appears as a single wait.
  draw(230)
  assert.equal(worst('skips'),0)
  assert.equal(worst('outsideFrame10'),740)
  assert.equal(trace.free,74)
})

test('the interval crosses sample windows but never crosses a hidden or paused period',t=>{
  const {trace,draw,skip,worst}=recorder(t)
  draw(100)
  skip(125,1,1)              // first wait = 22 ms
  trace.clearWindow()        // simulated one-second report boundary
  draw(141)
  assert.equal(worst('outsideFrame10'),220)
  assert.equal(trace.free,22)
  trace.visibility(150,true)
  trace.visibility(1080,false)
  draw(1100)
  trace.clearWindow()
  draw(1117)
  assert.equal(worst('outsideFrame10'),140)
  assert.equal(trace.free,14)
})
