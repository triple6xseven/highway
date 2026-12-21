import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ghostHeader,poseSize,readTape,stampTape,storePose} from '../src/world-ghost.js'
import {recordedMotion} from '../src/recorded-motion.js'
import {unpackLines} from '../src/pass-ghosts.js'
import {leaderReplay} from '../src/replay/leader.js'
import {SteeringPose} from '../src/steering-pose.js'
import {carAt} from '../src/city/record-identity.js'

function street(variant,knots){
  const step=50,duration=(knots.length-1)*step,points=1800
  const tape=new Uint8Array(ghostHeader+knots.length*poseSize)
  const data=new DataView(tape.buffer)
  for(const [i,{x,z,yaw=0,steer=0,cut}] of knots.entries())
    storePose(data,ghostHeader+i*poseSize,x,z,8,yaw,0,{roll:0,steer,v:20},cut)
  const kind='radar',weather='clear',handling='sport'
  stampTape(tape,{kind,variant,duration,step,points,weather,handling})
  return readTape(tape.buffer,kind,null,{value:points,weather,handling,car:carAt(variant)})
}
const close=(actual,wanted,tol=.005)=>assert(Math.abs(actual-wanted)<=tol,actual+' != '+wanted)

test('physical yaw, velocity and recorded countersteer do not become cosmetic drift',()=>{
  const trace=street(4,[
    {x:0,z:0,steer:-.5},{x:-.6,z:-.8,steer:-.5},{x:-1.2,z:-1.6,steer:-.5},
    {x:0,z:0,cut:true},{x:0,z:-1},{x:0,z:-2},{x:0,z:-3}
  ])
  const motion=recordedMotion(trace),rack={},p={}
  function at(ms){return motion.sample(ms,motion.pose(ms,p),rack)}
  at(75)
  close(p.x,-.9)
  assert.equal(p.yaw,0)
  close(p.slip,Math.atan(.75))
  close(p.longitudinal,16)
  close(p.lateral,-12)
  assert.equal(rack.angle,-.5)
  assert.notEqual(rack.frontSpin,rack.rearSpin)
  const remembered={...p,...rack}
  const liveRack=new SteeringPose()
  const real={...p,recordedRack:rack,steer:1,dynamics:{wheelAngle:1}}
  liveRack.update(real,1,false,false,1)
  assert.equal(liveRack.angle,-.5,'do not add live countersteer on the recorded rack')
  assert.equal(liveRack.frontSpin,rack.frontSpin)

  at(125)
  assert.equal(p.x,-1.2)
  assert.equal(p.slip,0,'a recovery is not a drift')
  assert.equal(p.mx,0)
  const held={...rack}
  at(150)
  assert.equal(p.cuts,1)
  assert.equal(p.x,0)
  assert.deepEqual(rack,{...held,angle:0})
  at(201)
  assert.equal(p.slip,0,'drift does not persist onto a straight line')
  at(75)
  assert.deepEqual({...p,...rack},remembered,'reverse and random seeks preserve exact pose and wheel phase')
})

test('crossing the wrapped city seam or reversing does not create drift',()=>{
  const trace=street(9,[
    {x:1079.5,z:100,yaw:Math.PI/2},{x:-1079.5,z:100,yaw:Math.PI/2},
    {x:-1078.5,z:100,yaw:Math.PI/2},{x:-1079.5,z:100,yaw:Math.PI/2,cut:true},
    {x:1079.5,z:100,yaw:Math.PI/2},{x:1078.5,z:100,yaw:Math.PI/2}
  ])
  const motion=recordedMotion(trace),rack={},p={}
  motion.sample(25,motion.pose(25,p),rack)
  close(p.mx,20)
  close(p.slip,0)
  const first=rack.rearSpin
  motion.sample(225,motion.pose(225,p),rack)
  close(p.mx,-20)
  close(p.slip,0)
  assert(p.reverse)
  assert.notEqual(rack.rearSpin,first)
})

test('Watch uses the validated recording model and real Solo vs City route without switching either source',()=>{
  for(const city of [false,true])for(const direction of [1,-1]){
    const pack=Uint8Array.from(readFileSync(new URL('../public/'+(city?'paces.hwg':'solo-paces.hwg'),import.meta.url)))
    const clip=unpackLines(pack.buffer,2,direction,city).drift
    assert(clip)
    const film=leaderReplay(clip),g=film.read(20,true),p=g.player
    assert.equal(g.city,city)
    assert.equal(g.worldReplay,true)
    assert.equal(p.variant,clip.variant)
    assert.equal(p.recordedRack.angle,clip.sample(20000,{}).steer)
    assert.equal(city?!!p.ridge:g.course.index===2&&g.course.direction===direction,true)
    assert.equal(city?g.course:!!p.ridge,city?undefined:false)
    assert([p.x,p.s,p.airPitch,p.slip,p.recordedRack.frontSpin,p.recordedRack.rearSpin].every(Number.isFinite))
  }
  for(const variant of [4,9]){
    const clip=street(variant,[{x:0,z:0},{x:0,z:-1},{x:0,z:-2}])
    const g=leaderReplay(clip).read(.05)
    assert.equal(g.player.variant,variant)
    assert.equal(g.setup.name,carAt(variant))
  }
})

test('late acquisition projects a shared road knot only once (Solo and City)',()=>{
  for(const city of [false,true]){
    const pack=Uint8Array.from(readFileSync(new URL('../public/'+(city?'paces.hwg':'solo-paces.hwg'),import.meta.url)))
    const clip=unpackLines(pack.buffer,2,1,city).drift
    let projected=0
    const motion=recordedMotion({...clip,sample(ms,out){projected++;return clip.sample(ms,out)}})
    const p={},rack={},at=ms=>motion.sample(ms,motion.pose(ms,p),rack)
    const t=Math.floor(clip.duration*.8/clip.step)*clip.step
    at(t)
    // Includes the exact display pose and its separate live interval.
    // Recovery cuts can need fewer knots.
    assert(projected<=t/clip.step+4,projected+' projections for '+t/clip.step+' intervals')
    const expected={...p,...rack}
    at(0);at(clip.duration);at(t)
    assert.deepEqual({...p,...rack},expected)
  }
})
