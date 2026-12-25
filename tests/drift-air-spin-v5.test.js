// All cases feed real inputs through the same simulation and score paths.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {startPass,activatePass,passCommand,stepPass} from '../src/touge-run.js'
import {selectPass} from '../src/touge-track.js'
import {PassRun} from '../src/pass-run.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {followRoad} from './pilot.js'
for(const [car,sign,kind,v,start] of [[1,1,'practice',44,736],[2,-1,'practice',52,735],[1,1,'attack',44,736],[4,-1,'attack',50,733]])test(`Actual airborne slip wrap is not a teleport in ${kind}, vehicle ${car}`,()=>{
  selectPass(16)
  const g=new Drift(668,car),run=new PassRun(),p=g.player
  assert(startPass(g,kind,1,{index:16,preset:'sport'}));assert(activatePass(g,{throttle:1}));run.bind(g,16)
  const step=u=>{g.step(dt,passCommand(g,u));stepPass(g);run.tick(g)}
  const follow=t=>followRoad(g,g.course.curvature,t)
  const linked=(t,sign=1)=>{const dir=(t>=100?-1:1)*sign,frame=t>=100?t-100:t
    return frame<50?{steer:.6*dir,handbrake:1}:{steer:-.33*dir,throttle:.4}}
  for(let i=0;p.v<21.5&&i<3000;i++)step(follow(22))
  for(let i=0;i<215;i++)step(linked(i))
  assert(g.switches>=1)
  for(let i=0;p.s<start&&i<8000;i++)step(follow(v))
  const priorInvalid=g.pass.invalid
  let airTicks=0,spin=0,first=null,touch=null,airScore=0,passAirScore=0
  for(let t=0;t<1100&&p.s<start+100;t++){
    const prev=p.slip,yaw=p.yaw,air=p.airborne,invalid=g.pass.invalid,score=g.score,pp=run.score,prevS=p.s
    step({steer:sign,handbrake:1})
    if(p.airborne||air){
      spin+=Math.atan2(Math.sin(p.yaw-yaw),Math.cos(p.yaw-yaw))
      if(p.airborne){airTicks++;airScore+=g.score-score;passAirScore+=run.score-pp}
    }
    const raw=p.slip-prev
    if(air&&p.airborne&&Math.abs(raw)>6&&!first) first={s:p.s,prev,slip:p.slip,raw,circular:Math.atan2(Math.sin(raw),Math.cos(raw)),lock:g.judge.lockout,rejoin:g.judge.rejoin,invalidBefore:invalid,invalidAfter:g.pass.invalid,rail:p.railGap}
    if(air&&!p.airborne)touch={s:p.s,speed:p.v,closing:p.dynamics.touchSpeed,physicalError:Math.abs((p.s-prevS)*(1-g.curvature*p.x)-p.v*dt),lock:g.judge.lockout}
  }
  assert(first&&airTicks>70)
  assert.equal(airScore,0);assert.equal(passAirScore,0)
  for(let i=0;i<3000;i++){step(follow(22));if(i>600&&p.v>=21.5&&!p.airborne&&Math.abs(p.slip)<.08)break}
  const before=g.score,pp=run.score,side=p.x>1?-1:1
  for(let i=0;i<215;i++)step(linked(i,side))
  const gained=g.score-before,passGained=run.score-pp
  console.log(JSON.stringify({car,sign,kind,priorInvalid,first,touch,airTicks,spin,airScore,passAirScore,gained,passGained}))
  assert(gained>0&&passGained>0)
  assert.equal(first.rejoin,false);assert.equal(first.lock,0);assert.equal(first.invalidAfter,false)
})
