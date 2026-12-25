// Exact paired test: a genuine tuned-car touchdown is not a teleport.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {startPass,activatePass,stepPass} from '../src/touge-run.js'
import {PassRun} from '../src/pass-run.js'
import {stepSeconds as dt,ruleset,rejoinRuleset} from '../src/physics/version.js'
import {followRoad} from './pilot.js'
for(const version of [rejoinRuleset,ruleset])test(`Actual high-speed touchdown: ${version===ruleset?'corrected':'archived'} judge`,()=>{
const g=new Drift(668,32),p=g.player,pr=new PassRun()
const tuning={version:2,preset:'drift',parts:{engine:3,gearbox:3,brakes:3,suspension:3,weight:3,compound:'drift'}}
assert(startPass(g,'practice',1,{index:16,preset:'sport',tuning,version}));assert(activatePass(g,{throttle:1}))
pr.bind(g,16)
let flight=0,touch=null
const step=u=>{const air=p.airborne,s=p.s,x=p.x,v=p.v,vx=p.vx,slip=p.slip,lock=g.judge.lockout,rejoin=g.judge.rejoin,score=g.score,pass=pr.score,rail=g.hits,grade=g.curvature
  g.step(dt,u);stepPass(g);pr.tick(g)
  if(p.airborne)flight++
  if(air&&!p.airborne&&p.s>700&&p.s<900){
    const advance=(p.s-s)*(1-g.curvature*p.x)
    touch={s:p.s,flight,vBefore:v,vAfter:p.v,slipBefore:slip,slip:p.slip,rail:p.railGap,
      residualPrior:Math.abs(advance-dt*v),residualAfter:Math.abs(advance-dt*p.v),
      limit:.018+dt*dt*60,priorLock:lock,priorRejoin:rejoin,afterLock:g.judge.lockout,
      afterRejoin:g.judge.rejoin,airAward:g.score-score,passAward:pr.score-pass}
    assert.equal(g.hits,rail)
  }}
const follow=t=>followRoad(g,g.course.curvature,t)
for(let t=0;t<3000&&p.v<21.5;t++)step(follow(22))
for(let t=0;t<215;t++){const sign=t>=100?-1:1,frame=t>=100?t-100:t
  step(frame<50?{steer:.6*sign,handbrake:1}:{steer:-.33*sign,throttle:.4})}
for(let t=0;t<8000&&p.s<740;t++)step(p.s>550?{...follow(88),nitro:true}:follow(88))
for(let t=0;t<1100&&!touch;t++)step({steer:-1,handbrake:1})
assert(touch);assert.equal(touch.priorLock,0);assert.equal(touch.priorRejoin,false)
assert(touch.residualPrior<touch.limit&&touch.residualAfter>touch.limit)
assert(touch.rail>5&&Math.abs(touch.slip-touch.slipBefore)<.02)
assert.equal(touch.airAward,0);assert.equal(touch.passAward,0)
console.log(JSON.stringify(touch))
assert.equal(touch.afterLock,version===ruleset?0:.8);assert.equal(touch.afterRejoin,version!==ruleset)
})
