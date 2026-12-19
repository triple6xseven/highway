import test from 'node:test'
import assert from 'node:assert/strict'
import {DriveRewind,allowsRewind} from '../src/drive-rewind.js'
import {City} from '../src/city/drive.js'
import {Arcade} from '../src/arcade.js'
import {PadFeedback} from '../src/pad-feedback.js'
import {axis,padBindings,padDefaults} from '../src/pad-controls.js'

test('controller defaults, intentional swaps and calibrated dead zones',()=>{
  const legacy=Array.from({length:16},(_,i)=>i)
  assert.deepEqual(padBindings({padKeys:legacy}),padDefaults)
  assert.deepEqual(padBindings({padKeys:legacy,padVersion:2}),legacy)
  assert.deepEqual(padBindings({padKeys:Array(16).fill(0)}),padDefaults)
  assert.equal(axis(.16,.18),0)
  assert.equal(axis(-1,.18),-1)
  assert.equal(axis(undefined,.18),0)
})
test('motor limits, quiet air, landing response and disconnect',()=>{
  const calls=[]
  let resets=0
  const pad=new PadFeedback()
  const car={gear:1,v:30,rpm:5000,boost:.65}
  pad.bind({index:0,id:'Wireless Controller',vibrationActuator:{
    playEffect(type,e){assert.equal(type,'dual-rumble');calls.push({...e})},reset(){resets++}
  }})
  for(let t=0;t<1000;t+=5)pad.frame(t,car,1)
  assert.ok(calls.length<=18&&calls.length>10)
  const ground=calls.at(-1)
  car.airborne=true
  pad.frame(1100,car,1)
  assert.ok(calls.at(-1).strongMagnitude<ground.strongMagnitude)
  car.airborne=false
  car.landings=1
  pad.frame(1110,car,1)
  assert.equal(calls.at(-1).strongMagnitude,1)
  car.hits=1
  pad.frame(1120,car,.4)
  assert.equal(calls.at(-1).strongMagnitude,.4)
  pad.bind(null)
  assert.equal(resets,1)
  assert.doesNotThrow(()=>pad.bind({index:2,id:'Generic'}))
})
test('DualSense feedback isolates tyre slip, lift-off and the strength limit',()=>{
  let last
  const pad=new PadFeedback()
  pad.bind({index:2,id:'Wireless Controller (Vendor: 054c Product: 0ce6)',
    vibrationActuator:{playEffect(_,e){last={...e}}}})
  assert.equal(pad.sense,true)
  const car={v:44,dynamics:{rearSlide:0}}
  pad.frame(1000,car,.75)
  const grip=last.weakMagnitude
  car.dynamics.rearSlide=1
  pad.frame(1060,car,.75)
  assert.ok(last.weakMagnitude>grip)
  car.airborne=true
  car.nitro=1
  pad.frame(1070,car,.75)
  assert.ok(last.strongMagnitude<=.75&&last.weakMagnitude<=.75)
  car.nitro=0
  pad.frame(1370,car,.75)
  assert.ok(last.weakMagnitude<grip)
})
test('rewind follows a new branch, respects consumables, teleports and time trials',()=>{
  for(const g of [new City(42),new Arcade(77)]){
    const history=new DriveRewind()
    for(let i=0;i<1580;i++){
      g.step(1/120,{throttle:.55,boost:true,steer:0,brake:0,handbrake:0})
      history.record(g)
    }
    const p=g.player,end=p.s
    p.tank=.22
    assert.ok(history.data.byteLength<100000)
    assert.ok(history.begin(g))
    for(let i=0;i<17;i++)history.step(g,1/60)
    assert.ok(p.s<end)
    assert.equal(p.tank,.22)
    history.end(g)
    const cut=p.s
    for(let i=0;i<16;i++){
      g.step(1/120,{throttle:0,brake:1,steer:0,handbrake:0})
      history.record(g)
    }
    assert.ok(Number.isFinite(p.x+p.v+p.s))
    assert.ok(history.begin(g))
    history.step(g,.18)
    assert.ok(p.s<=cut)
    history.end(g)
    g.warps++
    assert.ok(!history.begin(g))
    g.trial=true
    assert.equal(allowsRewind(g),false)
  }
})
