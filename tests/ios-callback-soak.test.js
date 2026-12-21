// Long-running (simulated time) frame pacing checks. This drives the same
// Pacer -> FrameBudget order as animate() without WebGL or hardware timing.
// Run directly with --report for detailed per-window before/after numbers.
import assert from 'node:assert/strict'
import test from 'node:test'
import {FrameBudget} from '../src/frame-budget.js'
import {Pacer} from '../src/graphics.js'

const vsync=1000/60
const round=n=>Math.round(n*100)/100
const mixed=[1,3,1,3,1,3,1,3,1,2]

function soak(pattern,wide=false,manual=0){
  const budget=new FrameBudget(),pacer=new Pacer()
  budget.reset(manual,.8,true)
  budget.setWidePass(wide)
  const maximum=wide?2.36:0,phone=!manual
  let now=1000,lastDraw=now,revision=budget.revision,start,windowStart,arrivals=0,draws=0,skips=0
  const changes=[],windows=[]
  function callback(ms,measure=false){
    now+=ms
    const limit=budget.capped?30:manual
    const due=pacer.due(now,limit,phone&&limit===30&&(wide?'wide':true))
    if(measure){arrivals++;if(due)draws++;else skips++}
    if(due){
      budget.sample(Math.min(.15,(now-lastDraw)/1000),!manual,maximum,phone,pacer.callbackRate)
      if(measure&&revision!==budget.revision)changes.push({seconds:round((now-start)/1000),
        reason:budget.reason,level:budget.level,reserve:budget.reserve,cap:budget.capped})
      lastDraw=now
      revision=budget.revision
    }
    if(measure&&now-windowStart>=5000){
      const seconds=(now-windowStart)/1000
      windows.push({callbacks:round(arrivals/seconds),draws:round(draws/seconds),skips,
        target:budget.capped?30:manual||'display',passthrough:pacer.passthrough})
      windowStart=now
      arrivals=draws=skips=0
    }
  }
  for(let i=0;i<800;i++)callback(manual?vsync:40)
  const admittedCap=budget.capped
  // A return-to-foreground-sized hole clears the Pacer evidence, while
  // preserving the drive's active graphics policy, just like animate().
  start=windowStart=now
  callback(700,true)
  for(let i=0;now-start<71000;i++)callback(vsync*pattern[i%pattern.length],true)
  return {admittedCap,changes,windows}
}

const results={cityAuto:soak(mixed),wideAuto:soak(mixed,true),
  browser30:soak([2]),browser60:soak([1]),fixed30:soak([1],false,30),fixed60:soak([1],false,60)}
if(process.argv.includes('--report'))console.log(JSON.stringify(results,null,2))

test('a real shortage of callbacks and explicit targets are not mistaken for pacing starvation',()=>{
  for(const name of ['browser30','browser60','fixed30','fixed60']){
    const expected=name.endsWith('30')?30:60
    for(const window of results[name].windows.slice(-8)){
      assert.ok(Math.abs(window.draws-expected)<1,`${name} must submit about ${expected} FPS: ${JSON.stringify(window)}`)
    }
  }
})
test('Auto on phones does not spend the next minute dropping near-30 Hz callbacks after a foreground gap',()=>{
  for(const name of ['cityAuto','wideAuto'])for(const window of results[name].windows.slice(-8)){
    assert.ok(window.callbacks>=31&&window.callbacks<=32.2,name+' should reproduce the scarce browser cadence')
    assert.ok(window.draws>=window.callbacks*.9,
      `${name} soft cap must not discard scarce callbacks for a minute: ${JSON.stringify(window)}`)
  }
})
