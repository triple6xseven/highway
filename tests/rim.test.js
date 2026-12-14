import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeAnalog} from '../src/analog.js'
import {RimInput} from '../src/rim-input.js'

test('A rim grip crosses nine o’clock, ignores bounce and releases without leaving a pedal on',()=>{
  const wheel=new RimInput(),opts=normalizeAnalog()
  wheel.enabled=wheel.clean=true
  wheel.project(135,366,104,89,false,0)
  assert.equal(wheel.begin(1,10,5,opts,false),false)
  assert.ok(wheel.begin(5,31,375,opts,false))
  assert.equal(wheel.pedal,1)
  wheel.project(140,383,104,89,false,.15)
  wheel.move(5,31,357,opts,false)
  assert.ok(Math.abs(wheel.angle-2*Math.atan2(9,89))<1e-8&&wheel.steer>0)
  wheel.move(5,135,234,opts,false)
  assert.ok(wheel.burn)
  wheel.move(5,135,366-89*1.11,opts,false)
  assert.ok(wheel.burn)
  wheel.move(5,135,366-89,opts,false)
  assert.ok(!wheel.burn&&wheel.pedal===1)
  const lock=wheel.angle
  wheel.move(5,135,366,opts,false)
  assert.equal(wheel.angle,lock)
  assert.ok(wheel.pedal<-.99&&!wheel.burn)
  wheel.cancel()
  assert.equal(wheel.pedal,0)
  assert.equal(wheel.steer,0)
})
