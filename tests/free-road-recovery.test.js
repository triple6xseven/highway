import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {Drift} from '../src/drift.js'
import {Race} from '../src/race.js'
import {chooseDrive} from '../src/physics/session.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {freeRoadRecovery,recoverFreeRoad} from '../src/free-road-recovery.js'
import {hudLayoutItems} from '../src/hud-layout-registry.js'

test('Highway and Switchback expose Recover in their layout; race/online/prototype ownership cannot use the solo path',()=>{
  for(const device of ['touch','thumb','desktop'])assert(hudLayoutItems('highway',device).includes('recoverCity'))
  assert(!hudLayoutItems('academy','touch').includes('recoverCity'))
  const drive=new Arcade(37),drift=new Drift(37)
  for(const ride of [drive,drift]){
    assert(freeRoadRecovery(ride))
    const {warps}=ride
    for(const key of ['city','course','pass','trial','lesson','match','openLAN','duel']){
      Object.defineProperty(ride,key,{value:{},configurable:true})
      assert.equal(recoverFreeRoad(ride),false,key)
      delete ride[key]
    }
    assert.equal(recoverFreeRoad(ride,true),false)
    ride.player.prototype=2;assert.equal(recoverFreeRoad(ride),false)
    delete ride.player.prototype
    ride.player.alive=false;assert.equal(recoverFreeRoad(ride),false)
    assert.equal(ride.warps,warps)
  }
  assert.equal(recoverFreeRoad(new Race()),false)
  const abandoned=new Arcade(17,0,{seat:0,traffic:true})
  abandoned.lanFallback=true // the road keeps the old shared traffic clock
  abandoned.openLAN={};assert.equal(recoverFreeRoad(abandoned),false)
  abandoned.openLAN=null;abandoned.match={};assert.equal(recoverFreeRoad(abandoned),false)
  abandoned.match=null;assert.equal(recoverFreeRoad(abandoned),true)
})

for(const preset of ['classic','noobies','sport','pro'])test(preset+' sideways Highway recovery clears stale spin/velocity and can actually drive forward',()=>{
  const g=new Arcade(37,11),p=g.player
  assert(chooseDrive(g,preset))
  // Just behind the next bend, pointing at the barrier on a depleted tank.
  Object.assign(p,{s:32.24,x:14,v:0,vx:3,heading:1.55,yaw:2.68,slip:1.13,roll:.18,
    pitch:.11,tank:.24,reverse:true,reverseSpeed:3})
  if(p.dynamics)Object.assign(p.dynamics,{yawRate:2.1,longitudinal:0,lateral:3})
  Object.assign(g,{time:14,score:867,combo:3,hits:2})
  assert.equal(recoverFreeRoad(g),true)
  assert.deepEqual([p.x,p.s,p.yaw,p.v,p.vx,p.heading,p.roll,p.reverse,p.tank,g.time,g.score,g.combo,g.hits],
    [1.9,32.24,0,0,0,0,0,false,.24,14,867,0,2])
  assert.equal(g.warps,1)
  assert.equal(p.invulnerable,1.5)
  for(let i=0;i<120;i++)g.step(dt,{boost:true,throttle:1})
  assert(p.s>34&&p.v>3,'holding gas works after Recover')
  const grace=p.invulnerable
  assert.equal(recoverFreeRoad(g),'Already back on the road')
  assert.equal(g.warps,1);assert.equal(p.invulnerable,grace)
  for(let i=0;i<121;i++)g.step(dt,{})
  assert.equal(recoverFreeRoad(g),true)
  assert.equal(g.warps,2)
})

test('re-entry selects a clear nearby lane at the same progress or declines if all eight are occupied',()=>{
  const g=new Arcade(41),p=g.player
  Object.assign(p,{s:50,x:12.5});g.traffic=[{x:1.9,s:54,v:8},{x:-1.9,s:38,v:20}]
  assert.equal(recoverFreeRoad(g),true);assert.equal(p.x,5.7);assert.equal(p.s,50)
  g.time+=2
  g.traffic=[-13.3,-9.5,-5.7,-1.9,1.9,5.7,9.5,13.3].map(x=>({x,s:50,v:10}))
  const before=JSON.stringify(p)
  assert.equal(recoverFreeRoad(g),'Wait for a clear lane');assert.equal(JSON.stringify(p),before);assert.equal(g.warps,1)
  g.traffic=[];p.airborne=true;p.airY=4
  assert.equal(recoverFreeRoad(g),'Land before resetting');assert.equal(g.warps,1);assert.equal(p.airY,4)
  p.airborne=false
  assert.equal(recoverFreeRoad(g),true)
})
