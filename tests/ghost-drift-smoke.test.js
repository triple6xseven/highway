import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {createGhostDriftSmoke,ghostDriftStrength,ghostSmokeCapacity,liveGhostSmoking} from '../src/ghost-drift-smoke.js'
import {directionSlip} from '../src/observed-drift.js'
import {readTape,storePose,stampTape,ghostHeader,poseSize} from '../src/world-ghost.js'
import {carAt} from '../src/city/record-identity.js'
import {recordedMotion} from '../src/recorded-motion.js'
import {sampleGhost} from '../src/ghost.js'

const drive={v:27,slip:.43,airY:0,s:20,x:2,yaw:.43},point=(d,x,out)=>out.set(x,0,-d)
const smokeMesh=scene=>scene.children.find(o=>o.name==='recorded tyre smoke')

test('smoke requires observed grounded lateral motion, not steering, reverse, brake, speed or rank',()=>{
  assert(ghostDriftStrength(drive)>.8)
  for(const p of [{slip:0,steer:1,brake:1},{slip:.09,steer:1},{slip:Math.PI},
    {v:0},{airY:.06},{airborne:true},{tumbleRoll:Math.PI},{alive:false},{impact:.2},
    {observedDrift:0},{mx:0,mz:0},{slip:undefined}])assert.equal(ghostDriftStrength({...drive,...p}),0,JSON.stringify(p))
  assert(Math.abs(directionSlip(Math.PI,0))<1e-8)
  const peer={previous:{},lastReceived:100}
  assert(liveGhostSmoking(peer,670));assert(!liveGhostSmoking(peer,671))
  assert(!liveGhostSmoking({previous:{}},100));assert(!liveGhostSmoking({...peer,away:true},120))
  assert(!liveGhostSmoking({...peer,previous:{done:true}},120))
})

test('instant road film has zero-filled City motion fields but real road speed',()=>{
  const replay={...drive,v:19.451574,vx:1.593624,mx:0,mz:0,slip:.301962}
  assert(ghostDriftStrength(replay,true)>.3)
  assert.equal(ghostDriftStrength(replay,false),0,'stationary City car must not emit')
  const scene=new Scene(),effect=createGhostDriftSmoke(point)
  assert.equal(effect.update(scene,replay,{s:0},{time:900,onRoad:true}),2)
  effect.dispose()
})

function tape({yaw=.55,cut=false,reverse=false,turn=false}){
  const count=21,step=50,duration=(count-1)*step,kind='drift',points=1000,variant=0,weather='clear',handling='sport'
  const bytes=new Uint8Array(ghostHeader+count*poseSize),view=new DataView(bytes.buffer)
  for(let i=0;i<count;i++){
    const t=i*.05,a=t*2,theta=turn?a:0
    const x=turn?13.5*(1-Math.cos(a)):0,z=turn?-13.5*Math.sin(a):-i*1.35
    storePose(view,ghostHeader+i*poseSize,x+(cut&&i>=10?1:0),z,0,theta+yaw+(reverse?Math.PI:0),0,
      {v:27,roll:0,steer:.8,brake:1},cut&&i===10)
  }
  stampTape(bytes,{step,duration,kind,points,weather,handling,variant})
  return readTape(bytes.buffer,kind,null,{value:points,weather,handling,car:carAt(variant)})
}
test('recorded evidence: equal valid old HWG1 geometry, only actual drifting knots emit (ordinary bend and cut controls)',()=>{
  const evidence=(film,ms)=>{
    assert(film);const motion=recordedMotion(film),p={rack:{},airY:0};motion.pose(ms,p);motion.sample(ms,p);return p
  }
  assert(ghostDriftStrength(evidence(tape({}),325))>.8)
  assert.equal(ghostDriftStrength(evidence(tape({yaw:0}),325)),0)
  assert.equal(ghostDriftStrength(evidence(tape({yaw:0,turn:true}),325)),0)
  assert.equal(ghostDriftStrength(evidence(tape({yaw:0,reverse:true}),325)),0)
  assert.equal(ghostDriftStrength(evidence(tape({cut:true}),475)),0)
  assert.equal(ghostDriftStrength(evidence(tape({}),1000)),0)
  // Read only: sampling and seeking cannot change record bytes or score.
  const a=tape({}),first=evidence(a,325),later=evidence(a,875),back=evidence(a,325)
  assert.deepEqual(first,back);assert.equal(a.points,1000);assert(later.observedDrift>.5)
})

test('exchanged old Sprint films infer motion from saved x/s/yaw only, sparse frames abstain',()=>{
  const view=new DataView(new ArrayBuffer(18)),p={}
  view.setUint16(9,256);view.setInt8(4,45);view.setInt8(13,45)
  const film={view,interval:24,frames:2,ticks:24}
  sampleGhost(film,12,p);assert(p.observedDrift>.4);assert(ghostDriftStrength(p)>.6)
  view.setInt8(4,0);view.setInt8(13,0);view.setInt8(7,120);view.setInt8(16,120)
  sampleGhost(film,12,p);assert.equal(p.observedDrift,0)
  view.setInt8(4,45);view.setInt8(13,45)
  sampleGhost({...film,interval:60,ticks:60},30,p);assert.equal(p.observedDrift,0)
  sampleGhost(film,24,p);assert.equal(p.observedDrift,0)
})

test('fixed particle pool, road origin shift, pause, fade, visibility, seat/scene independence and release',()=>{
  const a=new Scene(),b=new Scene(),effect=createGhostDriftSmoke(point),other=createGhostDriftSmoke(point)
  const p={...drive},eye={s:0},source={}
  const update=(time,options={})=>effect.update(a,p,eye,{time,source,...options})
  assert.equal(update(0),2)
  const mesh=smokeMesh(a),geo=mesh.geometry
  for(let time=48;time<=480;time+=48){p.s+=p.v*.048;assert(update(time)<=ghostSmokeCapacity)}
  assert.equal(a.children.length,1);assert.equal(mesh.geometry,geo)
  const n=geo.instanceCount,old=geo.attributes.origin.array.slice()
  assert.equal(update(480),n);assert.deepEqual(geo.attributes.origin.array,old)
  eye.s+=2;update(480)
  for(let i=0;i<n;i++)assert(Math.abs(geo.attributes.origin.getZ(i)-old[4*i+2]-2)<.00001)
  assert(update(480,{eco:true})<=12)
  other.update(b,p,eye,{time:480,source});assert.equal(b.children.length,1)
  assert.equal(update(480,{enabled:false}),0);assert.equal(a.children.length,0);assert.equal(b.children.length,1)
  p.slip=0;update(500);assert.equal(a.children.length,0)
  p.slip=.45;update(530);assert.equal(geo.instanceCount,2)
  update(580);assert.equal(geo.instanceCount,4)
  update(100,{epoch:1});assert.equal(geo.instanceCount,2) // backward seek/new warp
  p.slip=0
  for(let i=1;i<=16;i++)update(100+i*40,{epoch:1})
  assert.equal(a.children.length,0)
  // Strong slip after a stale update starts a new trail, never bridges time.
  p.slip=.5;update(1000,{epoch:1});assert.equal(geo.instanceCount,2)
  let releases=0;geo.addEventListener('dispose',()=>releases++);mesh.material.addEventListener('dispose',()=>releases++)
  effect.dispose();effect.dispose();assert.equal(releases,2);assert.equal(a.children.length,0)
  other.dispose();assert.equal(b.children.length,0)
})
