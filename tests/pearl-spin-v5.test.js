// Inputs only: touch the Pearl Viaduct rail during a jump. On the NEXT free
// tick the scored spin is physically continuous even at > 12 rad/s of yaw.
import assert from 'node:assert/strict'
import test from 'node:test'
import {Drift} from '../src/drift.js'
import {PassRun} from '../src/pass-run.js'
import {startPass,activatePass,stepPass} from '../src/touge-run.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {followRoad} from './pilot.js'
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
for(const [id,target,start] of [[4,52,820],[26,46,822]])test(`A real >360 degree airborne spin is not a teleport on vehicle ${id}`,()=>{
  const g=new Drift(668,id),p=g.player,r=new PassRun()
  assert(startPass(g,'practice',1,{index:3,preset:'sport'}));assert(activatePass(g,{throttle:1}));r.bind(g,3)
  let first=null,spin=0,air=0,airAward=0,passAirAward=0
  const step=u=>{const before={s:p.s,x:p.x,yaw:p.yaw,heading:p.heading,slip:p.slip,
    rate:p.dynamics.yawRate,air:p.airborne,k:g.curvature,lock:g.judge.lockout,rejoin:g.judge.rejoin,score:g.score,pass:r.score,
    synced:p.s===g.judge.s&&p.x===g.judge.x&&p.slip===g.judge.slip,hits:g.hits}
    g.step(dt,u);stepPass(g);r.tick(g)
    if(p.s<835||p.s>890)return
    if(p.airborne||before.air)spin+=wrap(p.yaw-before.yaw)
    if(p.airborne){air++;airAward+=g.score-before.score;passAirAward+=r.score-before.pass}
    if(!first&&p.airborne&&before.air&&!before.lock&&!before.rejoin&&p.railGap>.02&&
        Math.abs(p.slip-before.slip)>.085&&Math.abs(p.slip-before.slip)<.2){
      const yawStep=.5*(before.rate+p.dynamics.yawRate)*dt-before.k*(p.s-before.s)
      const delta=wrap(p.slip-before.slip)
      const actual=wrap(p.yaw-before.yaw)
      first={s:p.s,x:p.x,prior:before,delta,actual,yawStep,afterYaw:p.yaw,afterHeading:p.heading,afterRate:p.dynamics.yawRate,
        signedError:wrap(delta+(p.heading-before.heading)-yawStep),lock:g.judge.lockout,rejoin:g.judge.rejoin,gap:p.railGap,
        actualHits:g.hits,priorState:before.synced}
    }}
  const follow=t=>followRoad(g,g.course.curvature,t)
  const linked=(t,sign=1)=>{const dir=(t>=100?-1:1)*sign,frame=t>=100?t-100:t
    return frame<50?{steer:.6*dir,handbrake:1}:{steer:-.33*dir,throttle:.4}}
  for(let i=0;i<3000&&p.v<21.5;i++)step(follow(22))
  for(let i=0;i<215;i++)step(linked(i))
  assert(g.switches)
  for(let i=0;i<8000&&p.s<start;i++)step(follow(target))
  for(let i=0;i<1100&&p.s<start+128;i++)step({steer:1,handbrake:1})
  assert(first?.priorState&&first.actualHits===first.prior.hits)
  assert(Math.abs(first.signedError)<1e-8&&Math.abs(wrap(first.actual-first.yawStep))<1e-8)
  assert(Math.abs(spin)>2*Math.PI&&air>50);assert.equal(airAward,0);assert.equal(passAirAward,0)
  for(let i=0;i<3000;i++){step(follow(22));if(i>600&&p.v>=21.5&&!p.airborne&&Math.abs(p.slip)<.08)break}
  const a=g.score,b=r.score,sign=p.x>1?-1:1
  for(let i=0;i<215;i++)step(linked(i,sign))
  console.log(JSON.stringify({id,first,spin,air,airAward,passAirAward,after:g.score-a,passAfter:r.score-b}))
  assert(g.score>a&&r.score>b)
  assert(!first.rejoin);assert.equal(first.lock,0)
})
