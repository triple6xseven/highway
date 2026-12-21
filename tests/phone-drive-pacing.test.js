import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../src/frame-budget.js'
import {Pacer} from '../src/graphics.js'

function phoneDrive({phoneCadence=true,adaptive=false,automatic=true,target=0}={}){
  const budget=new FrameBudget(),pacer=new Pacer()
  budget.reset(target,.8,adaptive)
  let now=1000,previousDraw=now,draws=0,gaps50=0,caps=0
  return {
    budget,
    sample(dt){
      now+=dt
      const capped=budget.capped,limit=capped?30:target
      if(!pacer.due(now,limit,phoneCadence&&automatic&&capped))return
      draws++
      const gap=now-previousDraw
      gaps50+=gap>=50
      budget.sample(Math.min(.15,gap/1000),automatic,0,phoneCadence)
      if(!capped&&budget.capped)caps++
      previousDraw=now
    },
    metrics:()=>({draws,gaps50,caps})
  }
}

test('marginal phone callback cadence is preserved outside Downhill as well',()=>{
  // Synthetic 60 Hz refresh skips, not phone FPS. No mountain reserve
  // is passed in either case: the first ride uses the flat City/Race path.
  const phone=phoneDrive(),desktop=phoneDrive({phoneCadence:false})
  const cadence=[2,2,1,2,2,2,2,1]
  const wobble=i=>Math.sin(i*.72)*1.6+Math.sin(i*.29)*1.1
  for(let i=0;i<1800;i++){
    const dt=cadence[i%cadence.length]*1000/60+wobble(i)-wobble(i-1)
    phone.sample(dt)
    desktop.sample(dt)
  }
  assert.deepEqual(phone.metrics(),{draws:1800,gaps50:0,caps:0})
  assert.deepEqual(desktop.metrics(),{draws:1618,gaps50:49,caps:4})
})

test('phone Auto still measures smaller surfaces under load and paces genuinely slow delivery',()=>{
  const adaptive=phoneDrive({adaptive:true})
  for(let i=0;i<560;i++)adaptive.sample(1000/34)
  assert.equal(adaptive.budget.level,4)
  assert.equal(adaptive.budget.reserve,0,'only Downhill can use the pass-specific cadence reserve')
  assert.equal(adaptive.budget.capped,false)
  for(let i=0;i<160;i++)adaptive.sample(1000/27)
  assert.equal(adaptive.budget.capped,true,'below 29 FPS Auto can still enter its fallback')
  // When the display begins delivering usable refreshes again, first
  // honor the 30 Hz cap and then restore unrestricted presentation.
  for(let i=0;i<1200;i++)adaptive.sample(1000/120)
  assert.equal(adaptive.budget.capped,false)
  const before=adaptive.metrics().draws
  for(let i=0;i<120;i++)adaptive.sample(1000/120)
  assert.equal(adaptive.metrics().draws-before,120)
})

test('explicit 30, 60 and 120 stay separate from phone Auto cadence recovery',()=>{
  for(const target of [30,60,120]){
    const ride=phoneDrive({automatic:false,target})
    for(let i=0;i<720;i++)ride.sample(1000/120)
    assert.equal(ride.budget.capped,false)
    const before=ride.metrics().draws
    for(let i=0;i<120;i++)ride.sample(1000/120)
    assert.equal(ride.metrics().draws-before,target)
  }
})
