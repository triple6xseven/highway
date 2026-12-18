import test from 'node:test'
import assert from 'node:assert/strict'
import { FrameBudget } from '../src/frame-budget.js'
import {detectDevice,normalizeGraphics,renderPlan,Pacer,displayProfile,selectProfile} from '../src/graphics.js'
function stream(b,fps,seconds){
  let changes=0
  for(let i=0;i<fps*seconds;i++)changes+=Number(b.sample(1/fps))
  return changes
}
test('One active graphics profile, one remembered custom setup and reversible battery mode',()=>{
  const graphics=normalizeGraphics({telemetry:true,aa:'none',effects:'low',resolution:80})
  const saved={graphics,quality:'ultra',drawDistance:'far'}
  assert.equal(displayProfile(saved),'custom')
  selectProfile(saved,'eco')
  assert.equal(saved.graphics,graphics)
  assert.equal(graphics.effects,'auto')
  assert.equal(saved.drawDistance,'auto')
  assert.ok(graphics.telemetry)
  selectProfile(saved,'custom')
  assert.equal(saved.quality,'ultra')
  assert.equal(saved.graphics.effects,'low')
  assert.equal(saved.drawDistance,'far')
  selectProfile(saved,'saver')
  const plan=renderPlan(detectDevice(),saved.quality,saved.graphics)
  assert.equal(plan.target,30)
  assert.equal(plan.resolution,1)
  selectProfile(saved,'saver')
  assert.equal(graphics.resolution,80)
  assert.equal(displayProfile(saved),'custom')
})

test('a budget Android starts light, honours overrides and counts 30 FPS as healthy',()=>{
  const device=detectDevice({userAgent:'Mozilla (Linux Google Android)',deviceMemory:4,hardwareConcurrency:8})
  const g=normalizeGraphics({aa:'other',resolution:NaN})
  const plan=renderPlan(device,'auto',g)
  assert.equal(plan.target,30)
  assert.equal(plan.scale,1.18)
  assert.equal(g.resolution,100)
  assert.equal(g.aa,'auto')
  assert.equal(renderPlan(device,'ultra',g).scale,3)
  assert.equal(renderPlan(detectDevice({userAgent:'iPhone'}),'auto',g).scale,2.1)
  const b=new FrameBudget()
  b.reset(plan.target,.68)
  assert.equal(stream(b,30,12),0)
  assert.ok(stream(b,22,6)>0)
  for(const hz of [60,90,120]){
    const p=new Pacer()
    let submitted=0
    for(let n=0;n<hz*4;n++)submitted+=Number(p.due(1000*n/hz,30))
    assert.equal(submitted,120)
  }
})
test('isolated stutters and a short stall do not lower resolution',()=>{
  const b=new FrameBudget()
  stream(b,60,8)
  stream(b,20,1)
  stream(b,60,9)
  assert.equal(b.level,0)
})
test('sustained load drops to a bounded budget, recovery is gradual',()=>{
  const b=new FrameBudget()
  assert.equal(stream(b,30,30),2)
  assert.equal(b.level,4)
  assert.equal(b.scale(1.1),.8)
  assert.equal(stream(b,60,10),0)
  assert.equal(stream(b,60,8),1)
  assert.equal(b.level,3)
  assert.equal(stream(b,60,80),3)
  assert.equal(b.scale(3),3)
  assert.equal(stream(b,48,5),1)
  b.reset()
  assert.equal(b.level,0)
})

test('The 120 FPS profile has a bounded fallback and a way back after a prolonged 16 FPS valley',()=>{
  const b=new FrameBudget()
  b.reset(120)
  stream(b,16,2.4)
  assert.equal(b.level,4)
  const normal=b.scale(3.3)
  stream(b,16,1.3)
  assert.ok(b.capped&&b.reserve===1&&b.scale(3.3)<normal)
  stream(b,16,1.3)
  assert.ok(b.capped&&b.reserve===2&&b.scale(3.3)<=1.04&&b.scale(.85)>=.8)
  const slow=b.scale(3.3)
  assert.equal(stream(b,15,7),0)
  assert.equal(b.scale(3.3),slow)
  stream(b,30,5)
  assert.equal(b.capped,false)
  assert.equal(b.reserve,2)
  stream(b,60,17)
  assert.equal(b.reserve,0)
  assert.equal(b.scale(3.3),normal)
  b.reset(30)
  stream(b,30,8)
  assert.equal(b.reserve,0)
})

test('The reserve can release after irregular 30 Hz pacing and a 48 Hz recovery',()=>{
  const b=new FrameBudget()
  b.reset(120)
  stream(b,16,6)
  assert.ok(b.capped&&b.reserve===2)
  for(let i=0;i<80;i++){b.sample(1/60);b.sample(3/60)}
  assert.equal(b.capped,false)
  stream(b,48,9)
  assert.equal(b.reserve,1)
  stream(b,48,12)
  assert.equal(b.reserve,1)
})

test('sustained severe stalls after resume bypass the normal cooldown',()=>{
  const b=new FrameBudget()
  b.rest()
  assert.equal(stream(b,15,1),0)
  assert.equal(stream(b,15,.3),1)
  assert.equal(b.level,2)
  assert.equal(stream(b,60,4),0)
})
