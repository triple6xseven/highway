// Fresh/current and archived use identical actions. Press into a spin at the
// Bassline ramp; begin the next real drift as soon as the car has been caught.
import assert from 'node:assert/strict'
import test from 'node:test'
import {Drift} from '../src/drift.js'
import {PassRun} from '../src/pass-run.js'
import {startPass,activatePass,stepPass} from '../src/touge-run.js'
import {stepSeconds as dt,rejoinRuleset,ruleset} from '../src/physics/version.js'
import {followRoad} from './pilot.js'
for(const version of [rejoinRuleset,ruleset])test(`Next drift after real flight: ${version===ruleset?'corrected':'archive'}`,()=>{
const g=new Drift(668,4),p=g.player,r=new PassRun()
assert(startPass(g,'practice',1,{index:16,preset:'sport',version}));assert(activatePass(g,{throttle:1}));r.bind(g,16)
let flight=0,land=false
const step=input=>{const air=p.airborne;g.step(dt,input);stepPass(g);r.tick(g)
  if(p.airborne)flight++;if(air&&!p.airborne&&p.s>700)land=true}
const follow=t=>followRoad(g,g.course.curvature,t)
const linked=(t,sign=1)=>{const dir=(t>=100?-1:1)*sign,frame=t>=100?t-100:t
  return frame<50?{steer:.6*dir,handbrake:1}:{steer:-.33*dir,throttle:.4}}
for(let t=0;t<3000&&p.v<21.5;t++)step(follow(22))
for(let t=0;t<215;t++)step(linked(t))
assert(g.switches)
for(let t=0;t<8000&&p.s<702;t++)step(follow(50))
for(let t=0;t<1100&&!land;t++)step({steer:-1,handbrake:1})
assert(land&&flight===97)
for(let t=0;t<2000;t++){if(!p.dynamics.recovering&&p.v>16&&!p.airborne&&Math.abs(p.yaw)<.35)break;step(follow(25))}
const caught={s:p.s,v:p.v,yaw:p.yaw,slip:p.slip,recovering:p.dynamics.recovering,lock:g.judge.lockout,rejoin:g.judge.rejoin}
assert(caught.v>22&&Math.abs(caught.yaw)<.02&&Math.abs(caught.slip)<.04&&!caught.recovering)
const base=g.score,pass=r.score
for(let t=0;t<215;t++)step(linked(t,p.x>1?-1:1))
console.log(JSON.stringify({version,flight,caught,from:base,to:g.score,native:g.score-base,pass:r.score-pass,s:p.s,v:p.v,hits:g.hits}))
assert.equal(r.score-pass,254)
assert.equal(base,1250)
assert.equal(g.score,version===ruleset?1417:1250)
})
