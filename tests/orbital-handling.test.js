import test from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Vector3} from 'three'
import {Drift} from '../src/drift.js'
import {OrbitalHorizonLean} from '../src/mountain-camera.js'
import {PassRun} from '../src/pass-run.js'
import {orbitalOrientation} from '../src/physics/orbital-contact.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {resetPassCar,resetRoadCar} from '../src/ride-contact.js'
import {startPass} from '../src/touge-run.js'
import {followRoad} from './pilot.js'

const sites=[1760,1420]
const index=14

function prepare(direction,s,speed=0,flat=false,car=0){
  const game=new Drift(22,car)
  assert(startPass(game,'practice',direction,{index}))
  if(flat)game.course={...game.course,banked:false}
  Object.assign(game.player,{s,v:speed})
  game.curvature=game.course.curvature(s)
  return game
}

function ticks(game,n,command){
  for(let i=0;i<n;i++)game.step(dt,command)
  return game.player
}

test('real driver-frame slopes pull a neutral rack downhill, mirrored uphill, but never slide a parked car or target centre',()=>{
  const cases=[]
  for(const direction of [1,-1])for(const forwardStation of sites){
    const station=direction===1?forwardStation:2400-forwardStation
    const parked=prepare(direction,station)
    parked.player.x=1.65
    const deck=parked.course.surface(station,0,{})
    assert(Math.abs(deck.bank)>.40&&Math.abs(parked.course.curvature(station))<5e-5,'use a genuinely banked straight, not centripetal tracking')
    const stopped=ticks(parked,120,{steer:0})
    assert.deepEqual([stopped.s,stopped.x,stopped.v,stopped.vx],[station,1.65,0,0])
    const d=Math.sign(deck.bank)
    for(const entry of [0,7]){
      const banked=prepare(direction,station,entry)
      const flat=prepare(direction,station,entry,true)
      const cmd={steer:0,throttle:entry?.10:.48}
      const p=ticks(banked,60,cmd),q=ticks(flat,60,cmd)
      assert.equal(Math.sign(p.x),-d)
      assert.equal(Math.sign(p.vx),-d)
      assert(p.s>station&&Math.abs(p.x)>(entry?.075:.004))
      assert(Math.abs(q.x)<.001,'same track and tires, no bank loads')
      assert(Math.abs(p.slip)<.08,'pulling away from rest is not a snap into oversteer')
      assert(p.dynamics.support>1.16&&p.dynamics.support<1.27)
      assert(q.dynamics.support>.94&&q.dynamics.support<1.05)
      const repeat=prepare(direction,station,entry)
      assert.deepEqual(ticks(repeat,60,cmd),p,'exact replay with the same tick inputs')
      cases.push({direction,entry,bank:deck.bank,x:p.x,vx:p.vx,support:p.dynamics.support})
    }
  }
  console.log('Orbital neutral',JSON.stringify(cases))
})

test('deliberate handbrake entries can climb the bank and score clean drifts both ways',()=>{
  const cases=[]
  for(const direction of [1,-1])for(const forwardStation of sites){
    const s=direction===1?forwardStation:2400-forwardStation
    const g=prepare(direction,s-30,21,false,2),side=Math.sign(g.course.bank(s)),p=g.player
    for(let n=0;n<120;n++)g.step(dt,followRoad(g,g.course.curvature,22))
    const start=p.s
    let peak=0,scoringTicks=0
    for(let n=0;n<95;n++){
      g.step(dt,{steer:side*.75,throttle:.72,handbrake:n<43?.87:0})
      peak=Math.max(peak,Math.abs(p.slip))
      scoringTicks+=+g.drifting
    }
    assert(g.hits===0&&g.score>=55&&scoringTicks>=35)
    assert(peak>.53&&peak<.95&&side*p.x>.7,'the player can drive up the bank and rotate freely')
    assert(p.s-start>14&&Math.abs(p.x)<2.1&&!p.airborne)
    cases.push({direction,side,score:g.score,peakSlip:peak,scoringTicks})
  }
  console.log('Orbital drift',JSON.stringify(cases))
})

test('the field gives a flying car no load; Recover clears flight at the same station and Retry resets the lane and timer',()=>{
  const station=1760
  const g=prepare(1,station,18),run=new PassRun(()=>{})
  run.bind(g,index)
  run.elapsed=6800
  Object.assign(g.player,{airborne:true,airY:2,airV:-1,bank:.40})
  const p=ticks(g,1,{steer:0})
  assert(p.airborne&&p.airY>1.9)
  assert.equal(p.dynamics.frontLoad+p.dynamics.rearLoad,0)
  assert.equal(g.surface.deckAttraction,0)
  const advanced=p.s
  assert(run.recover(g,resetRoadCar))
  assert.equal(run.elapsed,6800)
  assert.deepEqual([p.s,p.airborne,p.airY,p.airV,p.v],[advanced,false,0,0,0])
  assert.equal(g.warps,1)
  assert(p.bank>.40)
  ticks(g,1,{steer:0})
  assert(p.dynamics.support>1.16)
  resetPassCar(g,true)
  assert.deepEqual([p.s,p.x,p.bank,p.airY,p.airborne,g.pass.ticks,g.warps],[0,0,0,0,false,0,2])
  assert(prepare(-1,0).course.banked)
})

test('the painted chassis follows the exact surface normal through normal turns and yaw, while the camera remains readable',()=>{
  for(const yaw of [-2.4,-1.2,-.17,0,.7,1.2,2.4]){
    const deck=prepare(1,1760).course.surface(1783,3.8,{})
    const orientation=orbitalOrientation(deck,yaw,{})
    const expected=new Vector3(deck.nx,deck.ny,-deck.nz)
    const actual=new Vector3(0,1,0).applyEuler(new Euler(orientation.pitch,-yaw,orientation.roll,'YXZ'))
    assert(actual.distanceTo(expected)<1e-12,'normal stays exact even when the car rotates in a drift')
  }
  const camera=new OrbitalHorizonLean()
  let prev=0
  for(let i=0;i<120;i++){
    const bank=i<30?.42:-.42
    const roll=camera.update(bank,1/60,false,false,false,false)
    assert(Math.abs(roll)<=.105)
    assert(Math.abs(roll-prev)<.019)
    prev=roll
  }
  assert(camera.roll<-.10)
  assert.equal(camera.update(.42,.016,true,false,true,false),-.105)
  assert.equal(camera.update(.42,.016,false,true,false,true),0)
  assert.equal(camera.update(.42,.016,true,true,false,false),.145)
  camera.reset()
  assert.equal(camera.roll,0)
})
