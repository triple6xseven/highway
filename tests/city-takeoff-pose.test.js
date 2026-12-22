import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {configureDrive} from '../src/physics/session.js'
import {ruleset,stepSeconds} from '../src/physics/version.js'
import {markCityTakeoff,cityTakeoffPose,cityBodyPitch} from '../src/city/takeoff-pose.js'

test('City body pitch correction is finite, leaves the player untouched and expires across warps',()=>{
  const player=Object.freeze({airPitch:.25,grade:.36}),g={player,time:1,warps:0}
  assert.equal(cityTakeoffPose(g),null)
  markCityTakeoff(g,stepSeconds)
  const launch=cityTakeoffPose(g)
  assert(launch)
  g.player=Object.freeze({...player,airPitch:.36})
  assert.equal(cityTakeoffPose(g),null,'a different car never inherits the offset')
  g.player=player
  g.time=1.07
  assert(Math.abs(cityBodyPitch(g,launch)-.195)<1e-12)
  g.time=1.15
  assert.equal(cityBodyPitch(g,launch),player.airPitch)
  g.warps++
  assert.equal(cityTakeoffPose(g),null)
  assert.equal(cityBodyPitch(g,cityTakeoffPose(g)),player.airPitch)
})

function roofs(version){
  const g=new City(101,0,'sport')
  if(version){assert(configureDrive(g,'sport',null,{},version));assert(!('tumbleRoll'in g.player));g.surface.free=true}
  g.travel('roofs')
  const p=g.player
  let prev=p.airPitch+p.pitch,canonical=prev,airborne=p.airborne
  let largest=0,raw=0,takeoffs=0,airMotion=0
  for(let i=0;i<1650;i++){
    g.step(stepSeconds,{throttle:1})
    const root=cityBodyPitch(g,cityTakeoffPose(g))
    const pose=root+p.pitch,actual=p.airPitch+p.pitch
    if(p.airborne&&!airborne){
      takeoffs++
      largest=Math.max(largest,Math.abs(pose-prev))
      raw=Math.max(raw,Math.abs(actual-canonical))
    }else if(p.airborne){
      airMotion=Math.max(airMotion,Math.abs(pose-prev))
    }
    prev=pose;canonical=actual;airborne=p.airborne
  }
  return {takeoffs,largest,raw,airMotion}
}

test('historical City roofs lift retains its original solver and corrected visible pitch',()=>{
  const tune2='3.1.1.1.2.1.2-air2-zxc2-tune2'
  assert.notEqual(tune2,ruleset)
  const {takeoffs,largest,raw,airMotion}=roofs(tune2)
  assert.equal(takeoffs,3)
  assert(raw>4.5*Math.PI/180,'this historical fixture contains the old authoritative snap')
  assert(largest<.35*Math.PI/180)
  assert(airMotion>.05*Math.PI/180)
})

test('current City roofs transfer no longer snaps physical or visible pitch onto the ramp tangent',()=>{
  const {takeoffs,largest,raw,airMotion}=roofs()
  assert.equal(takeoffs,3)
  assert(raw<.35*Math.PI/180,'the physics itself remains continuous on takeoff')
  assert(largest<.35*Math.PI/180,'the renderer also stays continuous')
  assert(airMotion>.05*Math.PI/180,'continuous movement is retained, not frozen')
})
