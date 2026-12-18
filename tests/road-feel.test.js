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
