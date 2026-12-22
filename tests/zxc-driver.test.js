import test from 'node:test'
import assert from 'node:assert/strict'
import {driverBench} from './bench-zxc-driver.mjs'

const bench=await driverBench()
const within=(n,min,max,note)=>assert.ok(n>=min&&n<=max,note+': '+n)

test('stock ZXC runs the two-second sprint on full gas, not nitro, from real standing starts',()=>{
  within(bench.garage().secondsTo100,1.9,2.1,'flat Street / Sport garage run')
  for(const preset of ['sport','pro']){
    within(bench.launch('city',preset),1.85,2.15,'City '+preset)
    within(bench.launch('pass',preset),1.83,2.17,'mountain practice '+preset)
    // The regular Highway grid begins on a real ~25% grade. Do not silently
    // flatten the route or manufacture 2.00 s by assigning a speed.
    within(bench.launch('highway',preset),2.25,2.95,'uphill Highway '+preset)
  }
  within(bench.launch('highway','classic'),2.23,2.25,'untouched Classic Arcade')
})

for(const preset of ['sport','pro'])test('ZXC '+preset+' lets the driver catch a real slide instead of moving the rack against them',()=>{
  const caught=bench.slide(preset),held=bench.slide(preset,.8)
  const mirror=bench.slide(preset,-.7,-1)
  assert.deepEqual(bench.slide(preset),caught,'the same launch and pedals must produce the same trajectory')
  assert.equal(held.entrySeconds,caught.entrySeconds,'both runs receive identical input up to 17 degrees')
  within(caught.peakDeg,20,55,'real slide, no snap-spin')
  within(caught.heldSeconds,.40,1.8,'time actually spent between 10 and 65 degrees')
  assert.ok(caught.maxStepDeg<1.6,'no discontinuous angle correction at 120 Hz')
  assert.ok(caught.endDeg<3&&caught.endKmh>55,'countersteer returns to rolling forward')
  assert.ok(held.catchAngle>caught.catchAngle+7,'holding the bend must differ from opposite lock')
  assert.ok(held.opposingRack<.58,'cannot command near-full opposite lock over sustained steering input')
  assert.ok(Math.abs(mirror.peakDeg-caught.peakDeg)<.03,'no directional bias in the same flat launch')
  assert.ok(Math.abs(mirror.endKmh-caught.endKmh)<.1)
})
