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
