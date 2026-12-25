import {test} from 'node:test'
import assert from 'node:assert/strict'
import {detectDevice,normalizeGraphics,renderPlan,Pacer,displayProfile,selectProfile} from '../src/graphics.js'
import {FrameBudget} from '../src/frame-budget.js'
import {FrameStats} from '../src/frame-stats.js'

const devices=[detectDevice(),detectDevice({userAgent:'Mozilla (iPhone)'}),detectDevice({userAgent:'Android',deviceMemory:4})]

test('Unlimited persists explicitly and follows all available callbacks on desktop and phones',()=>{
  for(const device of devices){
    const g=normalizeGraphics({target:'unlimited'})
    assert.equal(g.target,'unlimited')
    const plan=renderPlan(device,'auto',g)
    assert.equal(plan.target,0)
    assert.equal(plan.phoneAuto,false)
    for(const hz of [60,90,120,144,165,240,360]){
      const p=new Pacer()
      let frames=0
      for(let i=0;i<hz*5;i++)frames+=+p.due(1000+i*1000/hz,plan.target)
      assert.equal(frames,hz*5)
    }
  }
})

test('Unlimited releases inherited Auto cap; Saver and explicit numeric caps still win when selected',()=>{
  const device=devices[2],g=normalizeGraphics({target:'unlimited'}),saved={graphics:g,quality:'auto',drawDistance:'auto'}
  const b=new FrameBudget()
  b.reset(0)
  for(let i=0;i<200;i++)b.sample(1/19,true)
  assert(b.capped)
  b.reconfigure(renderPlan(device,'auto',g).target,.8,2,2,true,false)
  assert(!b.capped)
  for(let i=0;i<200;i++)b.sample(1/19,false)
  assert(!b.capped)
  assert.equal(displayProfile(saved),'custom')
  selectProfile(saved,'saver')
  assert.equal(renderPlan(device,'auto',g).target,30)
  selectProfile(saved,'saver')
  assert.equal(renderPlan(device,'auto',g).target,0)
  selectProfile(saved,'eco');selectProfile(saved,'custom')
  assert.equal(g.target,'unlimited')
  assert.equal(normalizeGraphics({target:'bogus'}).target,'auto')
  for(const hz of [60,120,144,240]){
    const p=new Pacer();let frames=0
    for(let i=0;i<hz*5;i++)frames+=+p.due(1000+i*1000/hz,120)
    assert.equal(frames,Math.min(hz,120)*5)
  }
})

test('diagnostics distinguish received animation callbacks from actual submitted draws',()=>{
  for(const [hz,cap] of [[60,120],[144,120],[240,60],[165,0]]){
    const p=new Pacer(),stats=new FrameStats()
    for(let i=0;i<hz*6;i++){
      const now=1000+i*1000/hz
      stats.simulation(1,1)
      if(p.due(now,cap))stats.record(now,2)
    }
    const r=stats.report()
    assert(Math.abs(r.callbackFps-hz)<1,JSON.stringify(r))
    assert(Math.abs(r.fps-(cap?Math.min(hz,cap):hz))<1,JSON.stringify(r))
    stats.reset();assert.equal(stats.report().callbackFps,null)
  }
})

test('Unlimited does not inherit pacing debt across refresh changes, jitter or a foreground restart',()=>{
  const p=new Pacer(),stats=new FrameStats()
  let now=1000
  for(let i=0;i<240;i++){
    now+=1000/240
    p.due(now,60)
  }
  // Variable refresh and a few delayed callbacks should each submit once,
  // including the very first callback after changing the setting.
  const gaps=[1000/59.94,1000/143.98,5.7,12.4,8.2,38,4.2,7.1]
  for(let i=0;i<360;i++){
    now+=gaps[i%gaps.length]
    stats.simulation(1,1)
    assert(p.due(now,0))
    stats.record(now,2)
  }
  assert.equal(stats.report().fps,stats.report().callbackFps)
  // The actual page resets observations when a ride is resumed. A hidden
  // interval must not be reported as a slow monitor or an active game cap.
  stats.reset();now+=30000
  for(let i=0;i<240;i++){
    now+=1000/144
    stats.simulation(1,1);assert(p.due(now,0));stats.record(now,2)
  }
  assert.equal(stats.report().fps,144)
  assert.equal(stats.report().callbackFps,144)
})
