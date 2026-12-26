import {PhoneFeedback} from '../src/phone-feedback.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {DriveCamera} from '../src/drive-camera.js'
import {City} from '../src/city/drive.js'
import {curbHeight} from '../src/city/curbs.js'
import {forest} from '../src/city/street-plan.js'

test('Wheel contact compresses suspension, has a dropped crossing and cannot fake a jump',()=>{
  assert.equal(curbHeight(0,60),0)
  assert.ok(curbHeight(11,60)>.2)
  assert.equal(curbHeight(11,10),0)
  assert.equal(curbHeight(-469,660),0)
  const g=new City(43)
  g.travel('orbital',0,{x:6,z:60,azimuth:Math.PI*.5})
  const p=g.player
  p.v=p.mx=32
  let top=0,compression=0
  for(let i=0;i<36;i++){
    g.step(1/120)
    top=Math.max(top,p.kerbLift)
    compression=Math.min(compression,p.strut)
    assert.equal(p.airborne,false)
  }
  assert.ok(top>.08&&compression<-.019&&p.roadPulse>0)
  assert.equal(p.landings,0)
})

test('A tree impact is felt once while the trunk falls',()=>{
  const game=new City(21)
  const site=forest.palm[1],p=game.player
  game.travel('orbital',0,{x:site.x+.5,z:site.z+1.6,azimuth:0})
  Object.assign(p,{mz:-27,v:27,altitude:site.y})
  game.streets.tick(game,1/120)
  const v=p.v
  assert.ok(v<26&&v>19&&p.roadKick<0&&p.rollRate!==0)
  game.streets.tick(game,1/120)
  assert.equal(p.v,v)
})

test('Camera motion is continuous across render rates, releases in flight and resets on warp',()=>{
  const traces=[]
  for(const fps of [30,60,120]){
    const rig=new DriveCamera(),p={v:67,nitro:.5},trace=[]
    rig.advance(p,0,true,true)
    for(let i=1;i<=fps*3;i++){
      rig.advance(p,1/fps,true)
      if(i%(fps/30)===0)trace.push(rig.y)
    }
    assert.ok(Math.max(...trace)>.008&&Math.max(...trace)<.041)
    p.airborne=true
    for(let i=0;i<fps*.6;i++)rig.advance(p,1/fps,true)
    assert.ok(rig.energy<.001)
    rig.advance(p,0,true,true)
    assert.ok(rig.y===0)
    traces.push(trace)
  }
  for(const run of traces)run.forEach((v,i)=>assert.ok(Math.abs(traces[0][i]-v)<1e-7))
})

test('Load transfer eases back to centre and motor events cancel on exit',()=>{
  const rig=new DriveCamera(),calls=[]
  const motor=new PhoneFeedback(p=>calls.push(p))
  const p={v:19,gear:2,hits:0,nitro:0,dynamics:{ax:-9,ay:6}}
  rig.advance(p,0,true,true,true)
  motor.frame(0,p)
  for(let i=0;i<30;i++)rig.advance(p,1/60,true,false,true)
  assert.ok(rig.z<-.04&&rig.z>-.15&&rig.x<0)
  p.dynamics.ax=p.dynamics.ay=0
  for(let i=0;i<90;i++)rig.advance(p,1/60,true,false,true)
  assert.ok(Math.abs(rig.z)<.001&&Math.abs(rig.lean)<.001)
  p.nitro=1
  motor.frame(41,p)
  p.hits=1;p.impactSpeed=10
  motor.frame(62,p)
  motor.frame(65,p)
  motor.frame(70,null)
  assert.deepEqual(calls,[[10,31,16],[29,24,16],0])
  rig.advance(p,0,false,false,true)
  assert.equal(rig.z,0)
})

test('low actual render cadence reduces procedural bob without killing slow road feel',()=>{
  const thresholds=[[14,.008],[15,.008],[20,.012],[24,.014]]
  for(const [hz,limit] of thresholds){
    const rig=new DriveCamera(),p={v:67,nitro:.5},heights=[],deltas=[]
    rig.advance(p,0,true,true)
    let previous=0
    for(let i=1;i<=hz*10;i++){
      rig.advance(p,1/hz,true)
      if(i>hz*2){heights.push(rig.y);deltas.push(Math.abs(rig.y-previous))}
      previous=rig.y
    }
    deltas.sort((a,b)=>a-b)
    assert(deltas[Math.floor(.95*deltas.length)]<limit,`${hz}Hz has a visible procedural jump`)
    assert(Math.max(...heights)-Math.min(...heights)>.015,'The low road swell stays present')
  }
})

test('cadence relief never attenuates the actual wheel-impact spring or allows a stale shake after a reset',()=>{
  for(const hz of [14,20,30,60]){
    const quiet=new DriveCamera(),bump=new DriveCamera(),p={v:50,nitro:0,roadPulse:0,roadKick:0,roadSide:0},q={...p}
    for(let i=0;i<3*hz;i++){
      quiet.advance(p,1/hz,true,i===0,true);bump.advance(q,1/hz,true,i===0,true)
    }
    q.roadPulse=1;q.roadKick=-2;q.roadSide=1
    let peak=0
    for(let i=0;i<2*hz;i++){
      quiet.advance(p,1/hz,true,false,true);bump.advance(q,1/hz,true,false,true)
      assert(Math.abs((bump.y-quiet.y)-bump.lift)<1e-10)
      assert(Math.abs((bump.x-quiet.x)-bump.sway)<1e-10)
      peak=Math.max(peak,Math.abs(bump.lift))
    }
    assert(peak>.025,'Real road impact must still reach the camera')
    bump.advance(q,0,true,true,true);assert.equal(bump.y,0);assert.equal(bump.displayInterval,1/60)
  }
})
