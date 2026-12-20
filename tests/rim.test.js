import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeAnalog} from '../src/analog.js'
import {RimInput} from '../src/rim-input.js'

test('Slide steering separates gas, coast and brake on either side of the wheel',()=>{
  const wheel=new RimInput(),opts=normalizeAnalog()
  wheel.enabled=true
  wheel.project(142,260,103,87,false,0)
  for(const x of [49,142,232]){
    assert.ok(wheel.begin(4,x,260,opts,false))
    wheel.move(4,x+55,263,opts,false)
    const turn=wheel.steer
    assert.ok(turn>.3&&wheel.pedal===1)
    wheel.move(4,x+55,299,opts,false)
    assert.equal(wheel.pedal,0)
    wheel.move(4,x+55,340,opts,false)
    assert.equal(wheel.pedal,-1)
    assert.equal(turn,wheel.steer)
    wheel.move(4,x-59,258,opts,false)
    assert.ok(wheel.steer<-.3&&wheel.pedal===1)
    wheel.cancel()
    assert.equal(wheel.steer,0)
    assert.equal(wheel.pedal,0)
  }
})

test('A lower rim grip reaches full brake within the screen and keeps steering outside the ellipse',t=>{
  const saved=Object.getOwnPropertyDescriptor(globalThis,'innerHeight')
  Object.defineProperty(globalThis,'innerHeight',{value:414,configurable:true})
  t.after(()=>saved?Object.defineProperty(globalThis,'innerHeight',saved):delete globalThis.innerHeight)
  const wheel=new RimInput(),opts=normalizeAnalog()
  wheel.enabled=true
  wheel.project(160,355,104,80,false,0)
  assert.ok(wheel.begin(4,160,386,opts,false))
  assert.equal(wheel.pedal,1)
  wheel.move(4,330,397,opts,false)
  assert.equal(wheel.pedal,0)
  assert.ok(wheel.steer>.99)
  wheel.move(9,110,408,opts,false)
  assert.equal(wheel.id,4)
  assert.equal(wheel.pedal,0)
  assert.ok(wheel.steer>.99)
  wheel.move(4,330,408,opts,false)
  assert.equal(wheel.pedal,-1)
  assert.ok(wheel.steer>.99)
  wheel.move(4,110,386,opts,false)
  assert.equal(wheel.pedal,1)
  assert.ok(wheel.steer<-.99)
  wheel.cancel()
  assert.equal(wheel.id,null)
  assert.equal(wheel.pedal,0)
  assert.equal(wheel.steer,0)
})

test('A rim grip crosses nine o’clock, ignores bounce and releases without leaving a pedal on',()=>{
  const wheel=new RimInput(),opts=normalizeAnalog({wheelArc:true})
  wheel.enabled=true
  wheel.project(135,366,104,89,false,0)
  assert.equal(wheel.begin(1,10,5,opts,false),false)
  assert.ok(wheel.begin(5,31,375,opts,false))
  assert.equal(wheel.pedal,1)
  wheel.project(140,383,104,89,false,.15)
  wheel.move(5,31,357,opts,false)
  assert.ok(Math.abs(wheel.angle-2*Math.atan2(9,89))<1e-8&&wheel.steer>0)
  wheel.move(5,135,234,opts,false)
  assert.ok(!wheel.report().nitro&&wheel.pedal===1)
  wheel.move(5,135,366-89*1.11,opts,false)
  assert.ok(!wheel.report().nitro&&wheel.pedal===1)
  wheel.move(5,135,366-89,opts,false)
  assert.ok(!wheel.report().nitro&&wheel.pedal===1)
  const lock=wheel.angle
  wheel.move(5,135,366,opts,false)
  assert.equal(wheel.angle,lock)
  assert.ok(wheel.pedal===1&&!wheel.report().nitro)
  wheel.cancel()
  assert.equal(wheel.pedal,0)
  assert.equal(wheel.steer,0)
})

test('Separate wheel pedals stay neutral during a full turn and a hub crossing',()=>{
  const wheel=new RimInput(),opts=normalizeAnalog({gripGas:false,wheelArc:true})
  wheel.enabled=true
  wheel.project(120,140,100,90,false,0)
  assert.ok(wheel.begin(1,120,50,opts,true))
  for(const [x,y] of [[180,60],[230,110],[280,155],[120,140],[20,140]]){
    wheel.move(1,x,y,opts,true)
    assert.equal(wheel.pedal,0)
    assert.equal(wheel.report().handbrake,0)
    assert.equal(wheel.report().nitro,false)
    assert.ok(wheel.steer>0)
  }
})

test('A fresh grip ignores column animation and the hub steers linearly',()=>{
  const wheel=new RimInput(),opts=normalizeAnalog({wheelArc:true})
  wheel.enabled=true
  wheel.project(120,140,100,90,false,1.3)
  assert.ok(wheel.begin(4,120,140,opts,false))
  assert.equal(wheel.steer,0)
  wheel.move(4,190,140,opts,false)
  assert.ok(wheel.steer>.5)
  wheel.move(4,50,140,opts,false)
  assert.ok(wheel.steer<-.5)
  wheel.cancel()
  assert.ok(wheel.begin(5,120,50,opts,false))
  wheel.move(5,120,90,opts,false)
  assert.equal(wheel.pedal,0)
  assert.equal(wheel.steer,0)
})
