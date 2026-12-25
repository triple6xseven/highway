import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {PassRun} from '../src/pass-run.js'
import {driftGauge} from '../src/drift-gauge.js'
import {startPass,activatePass,stepPass} from '../src/touge-run.js'
import {rejoinRuleset,ruleset,stepSeconds} from '../src/physics/version.js'
import {followRoad} from './pilot.js'

function swing(t,sign=1){
  const side=(t>=100?-1:1)*sign
  return (t>=100?t-100:t)<50?{steer:.6*side,handbrake:1}:{steer:-.33*side,throttle:.4}
}
function start(version){
  const g=new Drift(668,3),run=new PassRun()
  assert(startPass(g,'practice',1,{index:16,preset:'pro',version}))
  assert(activatePass(g,{throttle:1}))
  run.bind(g,16)
  const chain={classList:{toggle(){}}},previous=globalThis.document
  let draw
  try{
    globalThis.document={createElement:()=>chain}
    draw=driftGauge({querySelector:()=>({style:{}}),firstElementChild:{},append(){}},{})
  }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous}
  return {g,run,chain,draw}
}
test('a Bassline rail strike and red-zone spin can be caught into a new clean slide, without stopping',()=>{
  const old=start(rejoinRuleset),live=start(ruleset)
  let t=0,spins=0,contacts=0,firstRelease=0
  const forward=(r,u)=>{
    const {g,run,draw}=r,p=g.player,priorPass=run.score,priorRace=g.score,priorRecover=p.dynamics.recovering,hits=g.hits
    g.step(stepSeconds,u);run.tick(g);stepPass(g);draw(g,true,run)
    if(p.airborne||p.impact>.02||p.railGap<=.01||Math.abs(p.slip)>=1.04||g.hits!==hits){
      assert.equal(run.score,priorPass,'no HUD points in an actual spin or at the boundary')
      assert.equal(g.score,priorRace,'no judge points during the rejected action')
    }
    if(r===live){
      if(g.hits!==hits){contacts++;assert.equal(t,582)}
      if(Math.abs(p.slip)>1.04)spins++
      if(priorRecover&&!p.dynamics.recovering){
        firstRelease ||= t
        assert.equal(run.score,priorPass);assert.equal(g.score,priorRace)
        assert(!p.airborne&&p.v>5&&p.railGap>.05&&p.impact<.02)
      }
    }
  }
  const step=u=>{
    t++;forward(old,u);forward(live,u)
    const a=old.g.player,b=live.g.player
    for(const n of ['s','x','v','vx','yaw','slip','heading','airborne'])assert.equal(a[n],b[n])
  }
  const g=live.g,p=g.player
  while(t<1400&&p.v<21.5)step(followRoad(g,g.course.curvature,22))
  for(let n=0;n<215;n++)step(swing(n))
  assert.equal(t,511);assert.equal(live.run.score,61);assert.equal(old.run.score,61)
  for(let n=0;n<90;n++)step({steer:.95,throttle:1,handbrake:.45})
  for(let n=0;n<220;n++){
    step(followRoad(g,g.course.curvature,18))
    if(t===718)assert.equal(live.chain.textContent,'Clean ×1.00')
  }
  const side=p.x>1?-1:1
  for(let n=0;n<120;n++){
    step(swing(n,side))
    if(t===864)assert.equal(live.chain.textContent,'Clean ×1.31')
  }
  assert.equal(t,941);assert.equal(contacts,1);assert.equal(spins,218);assert.equal(firstRelease,703)
  assert.deepEqual([old.run.score,old.g.score,old.g.switches],[61,57,0])
  assert.deepEqual([live.run.score,g.score,g.switches],[195,278,1])
})
